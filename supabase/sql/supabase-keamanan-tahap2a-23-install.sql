-- SQL 23: Keamanan Fase B, Tahap 2A "kamera pengawas" (19 Des 2026)
-- Analisa: ANALISIS-FASE-B-TAHAP2-2026-12-19.md (bagian 3.2)
--
-- HANYA MENCATAT. Tidak ada policy yang diubah, tidak ada penulisan yang ditolak,
-- RPC keuangan tidak disentuh, saldo/transaksi tidak diubah.
--
-- Isi:
--   1. Schema danawarga_rls + fungsi bantu identitas (dipakai lagi oleh policy Tahap 3):
--      dw_account_id(), dw_roles(tenant), dw_has_role(tenant, roles[]),
--      dw_is_member(tenant), dw_my_warga_ids(tenant)
--   2. Tabel saklar danawarga_private.fase_b_legacy (semua true; belum dipakai policy).
--   3. Penilai danawarga_private.fase_b_judge(): "seandainya aturan Tahap 3 sudah berlaku,
--      apakah penulisan ini lolos?" + alasannya.
--   4. Trigger BEFORE ... FOR EACH ROW di tabel DanaWarga (bukan sinoman_*), yang mencatat.
--      BEFORE dipilih supaya penilaian memakai keadaan SEBELUM perubahan (sama seperti policy
--      RLS sungguhan). Nama 'zz_' membuatnya jalan paling akhir di antara trigger BEFORE, dan
--      baris selalu diteruskan apa adanya. Upsert dihitung sebagai INSERT lalu UPDATE, sama
--      seperti cara RLS memeriksa upsert. Yang dicatat:
--      - hitungan harian: danawarga_private.fase_b_shadow_stats
--      - rincian HANYA untuk penulisan ber-kartu yang akan ditolak: fase_b_shadow_detail
--        (tanpa isi data pribadi: id baris, nama kolom yang berubah, account_id, jalur, build)
--      Semua error ditelan: kamera tidak pernah bisa menggagalkan simpanan.
--
-- Aman dijalankan ulang. Pembatalan: supabase-keamanan-tahap2a-23-rollback.sql
-- Pengecekan:   supabase-keamanan-tahap2a-23-check.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── 1. Fungsi bantu identitas ───────────────────────────────────
CREATE SCHEMA IF NOT EXISTS danawarga_rls;
REVOKE ALL ON SCHEMA danawarga_rls FROM public;
GRANT USAGE ON SCHEMA danawarga_rls TO anon, authenticated, service_role;

-- account_id dari kartu identitas (null = anon / HP tanpa kartu).
CREATE OR REPLACE FUNCTION danawarga_rls.dw_account_id()
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT nullif(btrim(coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'account_id', '')), '')
$$;

-- Peran saya di tenant: HANYA dari membership aktif yang disetujui.
-- Sengaja tidak memakai warga.roles: kolom itu masih bisa ditulis dari HP, sehingga
-- warga bisa "mengangkat diri" (terbukti di uji lokal 19 Des). Hasil cek: peran di
-- memberships dan warga sama untuk 488 dari 489 pasangan aktif.
CREATE OR REPLACE FUNCTION danawarga_rls.dw_roles(p_tenant text)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT coalesce(array_agg(DISTINCT lower(r)) FILTER (WHERE r IS NOT NULL AND r <> ''), '{}'::text[])
    FROM public.memberships m, unnest(m.roles) AS r
   WHERE m.account_id = danawarga_rls.dw_account_id() AND m.tenant_id = p_tenant
     AND m.aktif IS NOT FALSE
     AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
$$;

CREATE OR REPLACE FUNCTION danawarga_rls.dw_has_role(p_tenant text, p_roles text[])
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT danawarga_rls.dw_roles(p_tenant) && p_roles
$$;

CREATE OR REPLACE FUNCTION danawarga_rls.dw_is_member(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships m
     WHERE m.account_id = danawarga_rls.dw_account_id() AND m.tenant_id = p_tenant
       AND m.aktif IS NOT FALSE
       AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
$$;

-- Baris warga milik saya di tenant: tertaut ke akun saya, ditunjuk membership saya,
-- dan sub-akun (parent_id) dari keduanya.
CREATE OR REPLACE FUNCTION danawarga_rls.dw_my_warga_ids(p_tenant text)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH me AS (SELECT danawarga_rls.dw_account_id() AS acc),
  base AS (
    SELECT w.id FROM public.warga w, me
     WHERE me.acc IS NOT NULL AND w.tenant_id = p_tenant AND w.account_id = me.acc
    UNION
    SELECT m.warga_id FROM public.memberships m, me
     WHERE me.acc IS NOT NULL AND m.tenant_id = p_tenant AND m.account_id = me.acc AND m.warga_id IS NOT NULL
  )
  SELECT coalesce(array_agg(DISTINCT id), '{}'::text[]) FROM (
    SELECT id FROM base
    UNION
    SELECT s.id FROM public.warga s WHERE s.tenant_id = p_tenant AND s.parent_id IN (SELECT id FROM base)
  ) x
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA danawarga_rls FROM public;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA danawarga_rls TO anon, authenticated, service_role;

-- ── 2. Saklar per tabel (belum dipakai policy apa pun di Tahap 2) ──
CREATE TABLE IF NOT EXISTS danawarga_private.fase_b_legacy (
  tbl          text PRIMARY KEY,
  read_legacy  boolean NOT NULL DEFAULT true,
  write_legacy boolean NOT NULL DEFAULT true,
  diubah_pada  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE danawarga_private.fase_b_legacy ENABLE ROW LEVEL SECURITY;
INSERT INTO danawarga_private.fase_b_legacy (tbl)
SELECT unnest(ARRAY[
  'accounts','memberships','komunitas','settings','warga','funds','transaksi','loans','payments',
  'withdrawals','transfer_reports','dawis_collections','arisan','loan_unlocks','kata_warga','kata_saya',
  'broadcasts','broadcast_dismissals','polling','nomor_penting','family_groups','admin_notifs',
  'inventaris','barang_warga','gallery_albums','community_archives','push_subscriptions',
  'personal_finance_setups','personal_finance_transactions','personal_finance_monthly_targets'])
ON CONFLICT (tbl) DO NOTHING;

-- ── 3. Catatan kamera ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS danawarga_private.fase_b_shadow_stats (
  hari     date   NOT NULL,
  tabel    text   NOT NULL,
  operasi  text   NOT NULL,
  peran    text   NOT NULL,   -- kartu / anon / kartu_tanpa_akun / service_role / sistem
  putusan  text   NOT NULL,   -- lolos / tolak / noop / anon / lewati / error
  alasan   text   NOT NULL,
  jalur    text   NOT NULL,   -- 'rest' atau '/rpc/<nama>'
  jumlah   bigint NOT NULL DEFAULT 0,
  terakhir timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hari, tabel, operasi, peran, putusan, alasan, jalur)
);
ALTER TABLE danawarga_private.fase_b_shadow_stats ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS danawarga_private.fase_b_shadow_detail (
  id            bigserial PRIMARY KEY,
  dicatat_pada  timestamptz NOT NULL DEFAULT now(),
  tabel         text NOT NULL,
  operasi       text NOT NULL,
  tenant_id     text,
  row_id        text,
  account_id    text,
  alasan        text,
  kolom_berubah text[],
  jalur         text,
  build         text
);
CREATE INDEX IF NOT EXISTS fase_b_shadow_detail_waktu_idx ON danawarga_private.fase_b_shadow_detail (dicatat_pada DESC);
ALTER TABLE danawarga_private.fase_b_shadow_detail ENABLE ROW LEVEL SECURITY;

-- Kolom yang berubah antara dua versi baris (tanpa updated_at).
CREATE OR REPLACE FUNCTION danawarga_private.fase_b_changed_cols(p_old jsonb, p_new jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(array_agg(k ORDER BY k), '{}'::text[])
    FROM (SELECT jsonb_object_keys(coalesce(p_old, '{}') || coalesce(p_new, '{}')) AS k) keys
   WHERE k <> 'updated_at' AND (p_old -> k) IS DISTINCT FROM (p_new -> k)
$$;

-- ── 4. Penilai: aturan usulan Tahap 3 (lihat matriks analisa induk §4.2 + temuan Tahap 2) ──
-- Mengembalikan 'lolos:<alasan>' / 'tolak:<alasan>' / 'noop'. Dipanggil hanya untuk penulisan ber-kartu.
CREATE OR REPLACE FUNCTION danawarga_private.fase_b_judge(p_tbl text, p_op text, p_old jsonb, p_new jsonb)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_acc      text := danawarga_rls.dw_account_id();
  v_row      jsonb := coalesce(p_new, p_old);
  v_tenant   text := v_row ->> 'tenant_id';
  v_changed  text[] := CASE WHEN p_op = 'UPDATE' THEN danawarga_private.fase_b_changed_cols(p_old, p_new) ELSE NULL END;
  v_mine     text[];
  v_pengurus boolean;
  v_admin    boolean;
  v_owner    text;
BEGIN
  IF p_op = 'UPDATE' AND cardinality(v_changed) = 0 THEN
    RETURN 'noop';
  END IF;

  -- Tabel tanpa tenant_id langsung.
  IF p_tbl = 'accounts' THEN
    IF p_op = 'INSERT' THEN RETURN 'tolak:akun_baru_harus_lewat_rpc'; END IF;
    IF v_row ->> 'id' = v_acc THEN
      RETURN CASE WHEN v_changed <@ ARRAY['nama','no_hp','password'] THEN 'lolos:akun_sendiri'
                  ELSE 'tolak:akun_sendiri_kolom_terlarang' END;
    END IF;
    IF EXISTS (SELECT 1 FROM public.memberships m
                WHERE m.account_id = v_row ->> 'id'
                  AND danawarga_rls.dw_has_role(m.tenant_id, ARRAY['admin'])) THEN
      RETURN 'lolos:admin_komunitasnya';
    END IF;
    RETURN 'tolak:akun_orang_lain';
  END IF;

  IF p_tbl = 'komunitas' THEN
    IF p_op = 'INSERT' THEN RETURN 'lolos:komunitas_baru'; END IF;
    RETURN CASE WHEN danawarga_rls.dw_has_role(v_row ->> 'id', ARRAY['admin']) THEN 'lolos:admin' ELSE 'tolak:bukan_admin' END;
  END IF;

  IF p_tbl = 'memberships' THEN
    IF danawarga_rls.dw_has_role(v_tenant, ARRAY['admin']) THEN RETURN 'lolos:admin'; END IF;
    IF p_op = 'INSERT' AND v_row ->> 'account_id' = v_acc
       AND coalesce(v_row ->> 'status', '') IN ('pending', 'pending_join')
       AND coalesce(ARRAY(SELECT jsonb_array_elements_text(v_row -> 'roles')), '{}') <@ ARRAY['warga'] THEN
      RETURN 'lolos:gabung_pending';
    END IF;
    IF v_row ->> 'account_id' = v_acc THEN RETURN 'tolak:ubah_membership_sendiri'; END IF;
    RETURN 'tolak:bukan_admin';
  END IF;

  -- Tabel per tenant.
  IF v_tenant IS NULL OR NOT danawarga_rls.dw_is_member(v_tenant) THEN
    RETURN 'tolak:bukan_anggota';
  END IF;
  v_pengurus := danawarga_rls.dw_has_role(v_tenant, ARRAY['admin', 'bendahara']);
  v_admin    := danawarga_rls.dw_has_role(v_tenant, ARRAY['admin']);
  v_mine     := danawarga_rls.dw_my_warga_ids(v_tenant);

  IF p_tbl = 'settings' THEN
    RETURN CASE WHEN v_admin THEN 'lolos:admin' ELSE 'tolak:bukan_admin' END;
  END IF;

  IF p_tbl IN ('transaksi', 'funds', 'payments', 'loan_unlocks', 'inventaris', 'community_archives', 'broadcasts') THEN
    RETURN CASE WHEN v_pengurus THEN 'lolos:pengurus' ELSE 'tolak:bukan_pengurus' END;
  END IF;

  IF p_tbl = 'admin_notifs' THEN
    IF p_op = 'INSERT' THEN RETURN 'lolos:anggota_kirim_notif'; END IF;
    RETURN CASE WHEN v_pengurus THEN 'lolos:pengurus' ELSE 'tolak:bukan_pengurus' END;
  END IF;

  IF p_tbl = 'arisan' THEN
    IF v_pengurus THEN RETURN 'lolos:pengurus'; END IF;
    RETURN CASE WHEN p_op = 'UPDATE' THEN 'lolos:anggota_arisan' ELSE 'tolak:bukan_pengurus' END;
  END IF;

  IF p_tbl = 'warga' THEN
    IF v_admin THEN RETURN 'lolos:admin'; END IF;
    IF p_op = 'INSERT' THEN
      RETURN CASE WHEN coalesce((v_row ->> 'is_sub_account')::boolean, false) AND v_row ->> 'parent_id' = ANY (v_mine)
                  THEN 'lolos:sub_akun_sendiri' ELSE 'tolak:tambah_warga_bukan_admin' END;
    END IF;
    IF p_op = 'UPDATE' AND (
         v_row ->> 'id' = ANY (v_mine)
         OR EXISTS (SELECT 1 FROM public.family_groups fg, jsonb_array_elements(coalesce(fg.anggota, '[]'::jsonb)) e
                     WHERE fg.tenant_id = v_tenant AND fg.admin_id = ANY (v_mine)
                       AND e ->> 'id' = v_row ->> 'id')) THEN
      RETURN CASE WHEN v_changed <@ ARRAY['nama','alamat','custom_values','foto','hp2'] THEN 'lolos:profil_sendiri_atau_keluarga'
                  ELSE 'tolak:profil_kolom_terlarang' END;
    END IF;
    RETURN 'tolak:warga_orang_lain';
  END IF;

  IF p_tbl IN ('loans', 'withdrawals') THEN
    IF v_pengurus THEN RETURN 'lolos:pengurus'; END IF;
    RETURN CASE WHEN p_op = 'INSERT' AND v_row ->> 'warga_id' = ANY (v_mine) THEN 'lolos:ajukan_sendiri'
                ELSE 'tolak:bukan_pengurus' END;
  END IF;

  IF p_tbl = 'transfer_reports' THEN
    IF v_pengurus THEN RETURN 'lolos:pengurus'; END IF;
    IF v_row ->> 'warga_id' = ANY (v_mine) THEN
      IF p_op = 'INSERT' THEN RETURN 'lolos:lapor_sendiri'; END IF;
      IF p_op = 'UPDATE' AND v_changed <@ ARRAY['read'] THEN RETURN 'lolos:tandai_dibaca'; END IF;
      RETURN 'tolak:laporan_sendiri_kolom_terlarang';
    END IF;
    RETURN 'tolak:laporan_orang_lain';
  END IF;

  IF p_tbl = 'dawis_collections' THEN
    RETURN CASE WHEN v_pengurus OR danawarga_rls.dw_has_role(v_tenant, ARRAY['koordinator', 'kolektor'])
                THEN 'lolos:koordinator_atau_pengurus' ELSE 'tolak:bukan_koordinator' END;
  END IF;

  IF p_tbl = 'gallery_albums' THEN
    RETURN CASE WHEN danawarga_rls.dw_has_role(v_tenant, ARRAY['admin','bendahara','koordinator','kolektor','fotografer'])
                THEN 'lolos:pengelola_galeri' ELSE 'tolak:bukan_pengelola_galeri' END;
  END IF;

  IF p_tbl = 'kata_warga' THEN
    IF p_op = 'INSERT' OR v_admin THEN RETURN 'lolos:anggota'; END IF;
    v_owner := coalesce(v_row ->> 'sender_id', v_row ->> 'senderId', v_row ->> 'senderid');
    IF v_owner = ANY (v_mine) THEN RETURN 'lolos:penulis'; END IF;
    RETURN CASE WHEN p_op = 'UPDATE' AND v_changed <@ ARRAY['likes'] THEN 'lolos:suka' ELSE 'tolak:pesan_orang_lain' END;
  END IF;

  IF p_tbl = 'kata_saya' THEN
    IF v_pengurus THEN RETURN 'lolos:pengurus'; END IF;
    RETURN CASE WHEN coalesce(v_row ->> 'warga_id', v_row ->> 'user_id', v_row ->> 'senderId') = ANY (v_mine)
                THEN 'lolos:milik_sendiri' ELSE 'tolak:bukan_milik' END;
  END IF;

  IF p_tbl = 'polling' THEN
    IF p_op = 'INSERT' OR v_admin THEN RETURN 'lolos:anggota'; END IF;
    v_owner := coalesce(v_row ->> 'creator_id', v_row ->> 'creatorId', v_row ->> 'creatorid');
    IF v_owner = ANY (v_mine) THEN RETURN 'lolos:pembuat'; END IF;
    RETURN CASE WHEN p_op = 'UPDATE' AND v_changed <@ ARRAY['opsi'] THEN 'lolos:voting' ELSE 'tolak:polling_orang_lain' END;
  END IF;

  IF p_tbl IN ('barang_warga', 'nomor_penting') THEN
    IF p_op = 'INSERT' OR v_admin THEN RETURN 'lolos:anggota'; END IF;
    v_owner := coalesce(v_row ->> 'owner_id', v_row ->> 'creator_id', v_row ->> 'creatorId', v_row ->> 'creatorid');
    RETURN CASE WHEN v_owner = ANY (v_mine) THEN 'lolos:pemilik' ELSE 'tolak:milik_orang_lain' END;
  END IF;

  IF p_tbl IN ('broadcast_dismissals', 'push_subscriptions',
               'personal_finance_setups', 'personal_finance_transactions', 'personal_finance_monthly_targets') THEN
    v_owner := coalesce(v_row ->> 'user_key', v_row ->> 'user_id', v_row ->> 'owner_key', v_row ->> 'warga_id');
    RETURN CASE WHEN v_owner = ANY (v_mine) OR v_owner = v_acc
                     OR (v_row ->> 'warga_id') = ANY (v_mine)
                THEN 'lolos:milik_sendiri' ELSE 'tolak:bukan_milik(' || coalesce(left(v_owner, 4), '-') || '…)' END;
  END IF;

  -- family_groups dan tabel lain: cukup anggota (diperhalus setelah melihat hasil kamera).
  RETURN 'lolos:anggota';
END $$;

-- ── 5. Trigger kamera ───────────────────────────────────────────
-- INSERT yang bentrok dengan baris yang sudah ada (upsert yang akan menjadi UPDATE, atau
-- "insert jika belum ada" yang akan dilewati). RLS sungguhan TIDAK memeriksa aturan INSERT
-- untuk baris seperti ini, jadi kamera juga tidak menilainya sebagai INSERT.
CREATE OR REPLACE FUNCTION danawarga_private.fase_b_insert_conflicts(p_rel regclass, p_row jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_cond   text;
  v_exists boolean;
BEGIN
  FOR v_cond IN
    SELECT string_agg(format('%I = ($1 ->> %L)::%s', a.attname, a.attname,
                             format_type(a.atttypid, a.atttypmod)), ' AND ')
      FROM pg_index i
      JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(attnum, ord) ON true
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
     WHERE i.indrelid = p_rel AND i.indisunique AND i.indpred IS NULL AND i.indexprs IS NULL
     GROUP BY i.indexrelid
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %s)', p_rel, v_cond) INTO v_exists USING p_row;
    IF v_exists THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.fase_b_shadow()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_old     jsonb;
  v_new     jsonb;
  v_claims  jsonb;
  v_headers jsonb;
  v_role    text;
  v_acc     text;
  v_peran   text;
  v_hasil   text;
  v_putusan text;
  v_alasan  text;
  v_jalur   text;
BEGIN
  BEGIN
    v_old := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
    v_new := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
    v_claims  := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    v_role    := v_claims ->> 'role';
    v_acc     := danawarga_rls.dw_account_id();
    v_jalur   := coalesce(nullif(current_setting('request.path', true), ''), '');
    v_jalur   := CASE WHEN v_jalur LIKE '/rpc/%' THEN left(v_jalur, 80) ELSE 'rest' END;

    IF v_claims IS NULL THEN
      v_peran := 'sistem'; v_putusan := 'lewati'; v_alasan := '-';
    ELSIF TG_OP = 'INSERT' AND danawarga_private.fase_b_insert_conflicts(TG_RELID, v_new) THEN
      -- Bagian "tambah" dari upsert yang barisnya sudah ada: dinilai di UPDATE-nya (bila ada).
      v_peran := CASE WHEN v_acc IS NOT NULL THEN 'kartu' WHEN v_role = 'service_role' THEN 'service_role' ELSE 'anon' END;
      v_putusan := 'lewati'; v_alasan := 'upsert_baris_sudah_ada';
    ELSIF v_role = 'service_role' THEN
      v_peran := 'service_role'; v_putusan := 'lewati'; v_alasan := '-';
    ELSIF v_acc IS NULL THEN
      v_peran := CASE WHEN v_role = 'authenticated' THEN 'kartu_tanpa_akun' ELSE 'anon' END;
      v_putusan := CASE WHEN TG_OP = 'UPDATE'
                         AND cardinality(danawarga_private.fase_b_changed_cols(v_old, v_new)) = 0
                        THEN 'noop' ELSE 'anon' END;
      v_alasan := '-';
    ELSE
      v_peran := 'kartu';
      v_hasil := danawarga_private.fase_b_judge(TG_TABLE_NAME, TG_OP, v_old, v_new);
      v_putusan := split_part(v_hasil, ':', 1);
      v_alasan  := coalesce(nullif(substr(v_hasil, length(v_putusan) + 2), ''), '-');
    END IF;

    INSERT INTO danawarga_private.fase_b_shadow_stats AS s
      (hari, tabel, operasi, peran, putusan, alasan, jalur, jumlah, terakhir)
    VALUES (current_date, TG_TABLE_NAME, TG_OP, v_peran, v_putusan, v_alasan, v_jalur, 1, now())
    ON CONFLICT (hari, tabel, operasi, peran, putusan, alasan, jalur)
    DO UPDATE SET jumlah = s.jumlah + 1, terakhir = now();

    IF v_peran = 'kartu' AND v_putusan = 'tolak'
       AND (SELECT count(*) FROM danawarga_private.fase_b_shadow_detail
             WHERE dicatat_pada > now() - interval '1 day') < 5000 THEN
      v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
      INSERT INTO danawarga_private.fase_b_shadow_detail
        (tabel, operasi, tenant_id, row_id, account_id, alasan, kolom_berubah, jalur, build)
      VALUES (
        TG_TABLE_NAME, TG_OP,
        coalesce(v_new, v_old) ->> 'tenant_id',
        coalesce(v_new, v_old) ->> 'id',
        v_acc, v_alasan,
        CASE WHEN TG_OP = 'UPDATE' THEN danawarga_private.fase_b_changed_cols(v_old, v_new) END,
        v_jalur,
        left(coalesce(v_headers ->> 'x-dw-build', v_headers ->> 'x-client-info'), 60)
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Kamera tidak boleh pernah menggagalkan simpanan.
    BEGIN
      INSERT INTO danawarga_private.fase_b_shadow_stats AS s
        (hari, tabel, operasi, peran, putusan, alasan, jalur, jumlah, terakhir)
      VALUES (current_date, TG_TABLE_NAME, TG_OP, coalesce(v_peran, '?'), 'error', left(SQLSTATE || ' ' || SQLERRM, 120), coalesce(v_jalur, '?'), 1, now())
      ON CONFLICT (hari, tabel, operasi, peran, putusan, alasan, jalur)
      DO UPDATE SET jumlah = s.jumlah + 1, terakhir = now();
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'fase_b_shadow % % dilewati: %', TG_TABLE_NAME, TG_OP, SQLERRM;
    END;
  END;
  -- Trigger BEFORE: baris selalu diteruskan apa adanya (tidak pernah diubah atau dibatalkan).
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.fase_b_changed_cols(jsonb, jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.fase_b_judge(text, text, jsonb, jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.fase_b_shadow() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.fase_b_insert_conflicts(regclass, jsonb) FROM public, anon, authenticated;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'accounts','memberships','komunitas','settings','warga','funds','transaksi','loans','payments',
    'withdrawals','transfer_reports','dawis_collections','arisan','loan_unlocks','kata_warga','kata_saya',
    'broadcasts','broadcast_dismissals','polling','nomor_penting','family_groups','admin_notifs',
    'inventaris','barang_warga','gallery_albums','community_archives','push_subscriptions',
    'personal_finance_setups','personal_finance_transactions','personal_finance_monthly_targets']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS zz_fase_b_shadow ON public.%I', t);
      EXECUTE format('CREATE TRIGGER zz_fase_b_shadow BEFORE INSERT OR UPDATE OR DELETE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION danawarga_private.fase_b_shadow()', t);
    END IF;
  END LOOP;
END $$;

COMMIT;
