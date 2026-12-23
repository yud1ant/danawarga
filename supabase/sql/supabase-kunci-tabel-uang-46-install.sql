-- SQL 46: kunci tulis tabel uang & peran (23 Des 2026). DIPASANG DENGAN SAKLAR MATI.
--
-- Selama saklar mati tidak ada satu pun simpanan yang ditolak. Setelah saklar sebuah komunitas
-- dinyalakan, server hanya menerima perubahan dari HP yang memegang kartu identitas, sesuai
-- perannya di komunitas itu sendiri:
--   admin                : semua, termasuk peran warga
--   bendahara            : semua data uang
--   koordinator/kolektor : setoran koordinator miliknya (tidak bisa "menerima" sendiri)
--   warga                : ajukan pinjaman/penarikan (status PENDING) dan laporan transfer miliknya
--   tanpa kartu          : tidak bisa menulis; daftar komunitas baru & gabung tetap bisa
--
-- Tabel: transaksi, funds, loans, payments, withdrawals, transfer_reports, dawis_collections,
--        loan_unlocks, accounts, memberships, warga.
-- Bentuknya trigger (bukan RLS) supaya fungsi server SECURITY DEFINER ikut diperiksa dan HP
-- mendapat pesan error, bukan "berhasil 0 baris".
--
-- TIDAK mengubah saldo, transaksi, atau baris data apa pun. Pemasangan dibatalkan sendiri bila
-- total saldo/transaksi berbeda sebelum dan sesudahnya.
--
-- Saklar (jalankan satu baris saja):
--   SELECT danawarga_private.kunci_uang_saklar('<id komunitas>', true);   -- nyalakan satu komunitas
--   SELECT danawarga_private.kunci_uang_saklar('<id komunitas>', false);  -- matikan satu komunitas
--   SELECT danawarga_private.kunci_uang_saklar('SEMUA', true);            -- semua + komunitas baru
--   SELECT danawarga_private.kunci_uang_saklar('SEMUA', false);           -- matikan semuanya
--
-- Butuh SQL 20 (catatan audit), 23 (penilai kartu), 35 dan 43. Aman dijalankan ulang (saklar tidak berubah).
-- Pembatalan: supabase-kunci-tabel-uang-46-rollback.sql
-- Pengecekan kesiapan kartu: supabase-kunci-tabel-uang-46-check.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text,text[])') IS NULL
     OR to_regprocedure('danawarga_private.fase_b_changed_cols(jsonb,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 belum terpasang.';
  END IF;
  IF to_regprocedure('danawarga_private.audit_capture()') IS NULL THEN
    RAISE EXCEPTION 'SQL 20 belum terpasang.';
  END IF;
  IF to_regprocedure('danawarga_private.pengurus_akun(text)') IS NULL THEN
    RAISE EXCEPTION 'SQL 35 belum terpasang.';
  END IF;
END $$;

CREATE TEMP TABLE kunci46_sebelum ON COMMIT DROP AS
SELECT (SELECT coalesce(sum(saldo), 0) FROM public.funds) AS saldo,
       (SELECT count(*) FROM public.transaksi) AS n_txn,
       (SELECT coalesce(sum(jumlah), 0) FROM public.transaksi) AS jumlah_txn;

-- ── 1. Saklar ───────────────────────────────────────────────────
-- tenant_id '*' = bawaan untuk komunitas yang tidak punya baris sendiri (termasuk komunitas baru).
CREATE TABLE IF NOT EXISTS danawarga_private.kunci_uang_saklar_tenant (
  tenant_id   text PRIMARY KEY,
  nyala       boolean NOT NULL DEFAULT false,
  diubah_pada timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE danawarga_private.kunci_uang_saklar_tenant ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE danawarga_private.kunci_uang_saklar_tenant FROM public, anon, authenticated;
INSERT INTO danawarga_private.kunci_uang_saklar_tenant (tenant_id, nyala) VALUES ('*', false)
ON CONFLICT (tenant_id) DO NOTHING;

CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_nyala(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT coalesce(
    (SELECT s.nyala FROM danawarga_private.kunci_uang_saklar_tenant s WHERE s.tenant_id = p_tenant),
    (SELECT s.nyala FROM danawarga_private.kunci_uang_saklar_tenant s WHERE s.tenant_id = '*'),
    false)
$$;

CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_saklar(p_tenant text, p_nyala boolean)
RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE v_tenant text := btrim(coalesce(p_tenant, ''));
BEGIN
  IF p_nyala IS NULL THEN RAISE EXCEPTION 'Isi true atau false.'; END IF;
  IF upper(v_tenant) = 'SEMUA' THEN
    DELETE FROM danawarga_private.kunci_uang_saklar_tenant WHERE tenant_id <> '*';
    v_tenant := '*';
  ELSIF NOT EXISTS (SELECT 1 FROM public.komunitas WHERE id = v_tenant) THEN
    RAISE EXCEPTION 'Komunitas "%" tidak ditemukan.', v_tenant;
  END IF;
  INSERT INTO danawarga_private.kunci_uang_saklar_tenant AS s (tenant_id, nyala, diubah_pada)
  VALUES (v_tenant, p_nyala, now())
  ON CONFLICT (tenant_id) DO UPDATE SET nyala = EXCLUDED.nyala, diubah_pada = now();
  RETURN CASE WHEN v_tenant = '*' THEN 'Semua komunitas (termasuk yang baru)' ELSE 'Komunitas ' || v_tenant END
         || ': kunci ' || CASE WHEN p_nyala THEN 'NYALA' ELSE 'MATI' END;
END $$;

-- ── 2. Fungsi bantu ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_aktif(p_status text, p_aktif boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT p_aktif IS NOT FALSE
     AND coalesce(p_status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
$$;

-- Warga saya + anggota aktif keluarga yang saya kepalai.
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_keluarga(p_tenant text, p_mine text[])
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p_mine || coalesce(array_agg(DISTINCT e ->> 'id'), '{}'::text[])
    FROM public.family_groups fg,
         jsonb_array_elements(CASE WHEN jsonb_typeof(fg.anggota) = 'array' THEN fg.anggota ELSE '[]'::jsonb END) e
   WHERE fg.tenant_id = p_tenant AND fg.admin_id = ANY (p_mine)
     AND coalesce(e ->> 'status', 'active') = 'active' AND e ->> 'id' IS NOT NULL
$$;

-- Isi setoran tanpa tanda "sudah dibaca koordinator".
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_isi_setoran(p_items jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT CASE WHEN jsonb_typeof(p_items) = 'array'
    THEN (SELECT coalesce(jsonb_agg(e.v - 'coordinatorReadAt' ORDER BY e.n), '[]'::jsonb)
            FROM jsonb_array_elements(p_items) WITH ORDINALITY e(v, n))
    ELSE p_items END
$$;

-- ── 3. Penilai: 'lolos:<alasan>' / 'tolak:<alasan>' / 'noop' ────
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_nilai(p_tbl text, p_op text, p_old jsonb, p_new jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_acc      text := danawarga_rls.dw_account_id();
  v_row      jsonb := coalesce(p_new, p_old);
  v_tenant   text := v_row ->> 'tenant_id';
  v_changed  text[] := '{}';
  v_status   text;
  v_lama     text;
  v_mine     text[];
  v_boleh    text[];
  v_admin    boolean;
  v_pengurus boolean;
BEGIN
  IF p_op = 'UPDATE' THEN
    v_changed := danawarga_private.fase_b_changed_cols(p_old, p_new);
    IF cardinality(v_changed) = 0 THEN RETURN 'noop'; END IF;
  END IF;
  IF v_acc IS NULL THEN RETURN 'tolak:tanpa_kartu'; END IF;

  -- ── accounts (tanpa tenant_id) ──
  IF p_tbl = 'accounts' THEN
    IF p_op = 'DELETE' THEN RETURN 'tolak:hapus_akun'; END IF;
    IF p_op = 'INSERT' THEN
      RETURN CASE WHEN EXISTS (
        SELECT 1 FROM public.memberships m
         WHERE m.account_id = v_acc AND 'admin' = ANY (m.roles)
           AND danawarga_private.kunci_uang_aktif(m.status, m.aktif))
        THEN 'lolos:admin_tambah_akun' ELSE 'tolak:tambah_akun_bukan_admin' END;
    END IF;
    IF v_row ->> 'id' = v_acc AND v_changed <@ ARRAY['nama', 'no_hp', 'password'] THEN
      RETURN 'lolos:akun_sendiri';
    END IF;
    IF NOT v_changed <@ ARRAY['username', 'nama', 'no_hp', 'password'] THEN RETURN 'tolak:akun_kolom_terlarang'; END IF;
    -- Harus admin di komunitas TERKUNCI tempat akun itu menjadi anggota. Komunitas yang belum
    -- terkunci tidak dihitung: di sana siapa pun masih bisa menulis keanggotaan.
    IF NOT EXISTS (
      SELECT 1 FROM public.memberships m
       WHERE m.account_id = v_row ->> 'id' AND danawarga_private.kunci_uang_nyala(m.tenant_id)
         AND danawarga_rls.dw_has_role(m.tenant_id, ARRAY['admin'])) THEN
      RETURN 'tolak:akun_orang_lain';
    END IF;
    IF v_row ->> 'id' <> v_acc AND EXISTS (
      SELECT 1 FROM public.memberships m
       WHERE m.account_id = v_row ->> 'id'
         AND m.roles && ARRAY['admin', 'bendahara', 'koordinator', 'kolektor']
         AND danawarga_private.kunci_uang_aktif(m.status, m.aktif)
         AND NOT danawarga_rls.dw_has_role(m.tenant_id, ARRAY['admin'])) THEN
      RETURN 'tolak:pengurus_komunitas_lain';
    END IF;
    RETURN 'lolos:admin_komunitasnya';
  END IF;

  -- Baris tidak boleh berpindah komunitas.
  IF p_op = 'UPDATE' AND p_old ->> 'tenant_id' IS DISTINCT FROM p_new ->> 'tenant_id' THEN
    RETURN 'tolak:pindah_komunitas';
  END IF;

  -- ── memberships ──
  IF p_tbl = 'memberships' THEN
    IF p_op = 'INSERT' THEN
      -- Diperiksa setelah baris masuk (AFTER), jadi baris barunya sendiri tidak dihitung.
      IF EXISTS (SELECT 1 FROM public.memberships m
                  WHERE m.account_id = v_acc AND m.tenant_id = v_tenant AND m.id <> v_row ->> 'id'
                    AND 'admin' = ANY (m.roles) AND danawarga_private.kunci_uang_aktif(m.status, m.aktif)) THEN
        -- Akun yang sudah punya komunitas lain harus gabung sendiri lewat link undangan.
        RETURN CASE WHEN EXISTS (SELECT 1 FROM public.memberships m
                                  WHERE m.account_id = v_row ->> 'account_id' AND m.id <> v_row ->> 'id')
                    THEN 'tolak:akun_milik_komunitas_lain' ELSE 'lolos:admin' END;
      END IF;
      IF v_row ->> 'account_id' = v_acc AND coalesce(v_row ->> 'status', '') IN ('pending', 'pending_join')
         AND coalesce(ARRAY(SELECT jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(v_row -> 'roles') = 'array' THEN v_row -> 'roles' ELSE '[]'::jsonb END)), '{}') <@ ARRAY['warga'] THEN
        RETURN 'lolos:gabung_pending';
      END IF;
      RETURN 'tolak:bukan_admin';
    END IF;
    RETURN CASE WHEN danawarga_rls.dw_has_role(v_tenant, ARRAY['admin']) THEN 'lolos:admin' ELSE 'tolak:bukan_admin' END;
  END IF;

  -- Username warga disamakan dengan akunnya (admin mengganti username warga yang ikut >1 komunitas).
  IF p_tbl = 'warga' AND p_op = 'UPDATE' AND v_changed = ARRAY['hp'] AND EXISTS (
       SELECT 1 FROM public.accounts a
        WHERE a.id = v_row ->> 'account_id' AND a.username = v_row ->> 'hp') THEN
    RETURN 'lolos:samakan_username';
  END IF;

  IF v_tenant IS NULL OR NOT danawarga_rls.dw_is_member(v_tenant) THEN RETURN 'tolak:bukan_anggota'; END IF;
  v_admin    := danawarga_rls.dw_has_role(v_tenant, ARRAY['admin']);
  v_pengurus := danawarga_rls.dw_has_role(v_tenant, ARRAY['admin', 'bendahara']);

  IF p_tbl <> 'warga' AND v_pengurus THEN RETURN 'lolos:pengurus'; END IF;
  IF p_tbl IN ('transaksi', 'funds', 'payments', 'loan_unlocks') THEN RETURN 'tolak:bukan_pengurus'; END IF;

  v_mine   := danawarga_rls.dw_my_warga_ids(v_tenant);
  v_status := upper(regexp_replace(btrim(coalesce(v_row ->> 'status', '')), '\s+', '_', 'g'));
  v_lama   := upper(regexp_replace(btrim(coalesce(p_old ->> 'status', '')), '\s+', '_', 'g'));

  -- ── warga ──
  IF p_tbl = 'warga' THEN
    IF v_admin THEN RETURN 'lolos:admin'; END IF;
    IF p_op = 'INSERT' THEN
      RETURN CASE WHEN coalesce((v_row ->> 'is_sub_account')::boolean, false)
                   AND v_row ->> 'parent_id' = ANY (v_mine) AND v_row ->> 'parent_id' <> v_row ->> 'id'
                   AND v_row ->> 'account_id' IS NULL AND coalesce(v_row ->> 'hp', '') = ''
                   AND v_row -> 'roles' = '["warga"]'::jsonb
                  THEN 'lolos:sub_akun_sendiri' ELSE 'tolak:tambah_warga_bukan_admin' END;
    END IF;
    IF p_op = 'DELETE' THEN RETURN 'tolak:hapus_warga_bukan_admin'; END IF;
    IF v_changed = ARRAY['iuran'] THEN
      IF v_pengurus THEN RETURN 'lolos:bendahara_atur_iuran'; END IF;
      IF danawarga_rls.dw_has_role(v_tenant, ARRAY['koordinator', 'kolektor'])
         AND coalesce(p_old -> 'iuran', 'null'::jsonb) <> 'null'::jsonb
         AND jsonb_typeof(p_old -> 'iuran') = 'object' AND jsonb_typeof(p_new -> 'iuran') = 'object'
         AND (p_old -> 'iuran') - '_mulai' = (p_new -> 'iuran') - '_mulai' THEN
        RETURN 'lolos:koordinator_bulan_mulai';
      END IF;
      IF danawarga_rls.dw_has_role(v_tenant, ARRAY['koordinator', 'kolektor'])
         AND coalesce(p_old -> 'iuran', 'null'::jsonb) = 'null'::jsonb
         AND jsonb_typeof(p_new -> 'iuran') = 'object' AND (p_new -> 'iuran') - '_mulai' = '{}'::jsonb THEN
        RETURN 'lolos:koordinator_bulan_mulai';
      END IF;
      RETURN 'tolak:iuran_bukan_pengurus';
    END IF;
    IF v_row ->> 'id' = ANY (danawarga_private.kunci_uang_keluarga(v_tenant, v_mine)) THEN
      IF v_changed <@ ARRAY['nama', 'alamat', 'custom_values', 'foto', 'hp2', 'password'] THEN
        RETURN 'lolos:profil_sendiri_atau_keluarga';
      END IF;
      -- Menautkan baris warga sendiri (yang ditunjuk keanggotaan) ke akun sendiri.
      IF v_changed <@ ARRAY['nama', 'alamat', 'custom_values', 'foto', 'hp2', 'password', 'account_id']
         AND p_old ->> 'account_id' IS NULL AND p_new ->> 'account_id' = v_acc
         AND EXISTS (SELECT 1 FROM public.memberships m WHERE m.account_id = v_acc AND m.tenant_id = v_tenant
                      AND m.warga_id = v_row ->> 'id') THEN
        RETURN 'lolos:tautkan_akun_sendiri';
      END IF;
      RETURN 'tolak:profil_kolom_terlarang';
    END IF;
    RETURN 'tolak:warga_orang_lain';
  END IF;

  -- ── pinjaman: warga hanya boleh MENGAJUKAN (approved_at/by bawaannya teks kosong) ──
  IF p_tbl = 'loans' THEN
    IF p_op <> 'INSERT' THEN RETURN 'tolak:bukan_pengurus'; END IF;
    IF NOT coalesce(v_row ->> 'warga_id' = ANY (v_mine), false) THEN RETURN 'tolak:pinjaman_orang_lain'; END IF;
    RETURN CASE WHEN v_status = 'PENDING' AND coalesce((v_row ->> 'jumlah')::numeric, 0) > 0
                 AND (v_row ->> 'sisa')::numeric IS NOT DISTINCT FROM (v_row ->> 'jumlah')::numeric
                 AND coalesce((v_row ->> 'bunga_terbayar')::numeric, 0) = 0
                 AND coalesce((v_row ->> 'admin_fee_lunas')::boolean, false) = false
                 AND coalesce(v_row ->> 'tanggal_disetujui', v_row ->> 'tanggal_disetujui_admin',
                              v_row ->> 'tanggal_dicairkan', nullif(v_row ->> 'approved_at', ''), nullif(v_row ->> 'approved_by', '')) IS NULL
                THEN 'lolos:ajukan_sendiri' ELSE 'tolak:pengajuan_bukan_status_awal' END;
  END IF;

  IF p_tbl = 'withdrawals' THEN
    IF p_op <> 'INSERT' THEN RETURN 'tolak:bukan_pengurus'; END IF;
    v_boleh := danawarga_private.kunci_uang_keluarga(v_tenant, v_mine);
    IF NOT coalesce(v_row ->> 'warga_id' = ANY (v_mine), false)
       OR (jsonb_typeof(v_row -> 'allocation') = 'array' AND EXISTS (
             SELECT 1 FROM jsonb_array_elements(v_row -> 'allocation') a
              WHERE NOT coalesce(a ->> 'warga_id' = ANY (v_boleh), false))) THEN
      RETURN 'tolak:penarikan_orang_lain';
    END IF;
    RETURN CASE WHEN v_status = 'PENDING' AND coalesce((v_row ->> 'jumlah')::numeric, 0) > 0
                 AND coalesce(v_row ->> 'tanggal_approve', v_row ->> 'tanggal_dicairkan', v_row ->> 'tanggal_proses') IS NULL
                 AND coalesce(v_row ->> 'bukti_admin', '') = ''
                 AND coalesce(v_row -> 'talangan_plan', 'null'::jsonb) IN ('null'::jsonb, '[]'::jsonb)
                THEN 'lolos:ajukan_sendiri' ELSE 'tolak:pengajuan_bukan_status_awal' END;
  END IF;

  -- ── laporan transfer: milik sendiri, selama belum diproses pengurus ──
  IF p_tbl = 'transfer_reports' THEN
    IF NOT coalesce(coalesce(p_old, p_new) ->> 'warga_id' = ANY (v_mine), false)
       OR NOT coalesce(v_row ->> 'warga_id' = ANY (v_mine), false) THEN
      RETURN 'tolak:laporan_orang_lain';
    END IF;
    IF p_op = 'INSERT' THEN
      RETURN CASE WHEN v_status IN ('DRAFT', 'MENUNGGU_KONFIRMASI') AND v_row ->> 'diproses_at' IS NULL
                  THEN 'lolos:lapor_sendiri' ELSE 'tolak:laporan_bukan_status_awal' END;
    END IF;
    IF p_op = 'DELETE' THEN
      RETURN CASE WHEN v_lama IN ('DRAFT', 'MENUNGGU_KONFIRMASI', 'DITOLAK') THEN 'lolos:hapus_laporan_sendiri'
                  ELSE 'tolak:laporan_sudah_diproses' END;
    END IF;
    IF v_changed <@ ARRAY['read'] THEN RETURN 'lolos:tandai_dibaca'; END IF;
    IF v_lama = 'DRAFT' AND v_status IN ('DRAFT', 'MENUNGGU_KONFIRMASI')
       AND NOT v_changed && ARRAY['id', 'tenant_id', 'warga_id', 'diproses_at'] THEN
      RETURN 'lolos:lanjutkan_draf_sendiri';
    END IF;
    -- Tombol kirim tertekan dua kali: hanya waktunya yang berbeda.
    IF v_lama = 'MENUNGGU_KONFIRMASI' AND v_changed <@ ARRAY['created_at', 'submitted_at', 'read'] THEN
      RETURN 'lolos:kirim_ulang_sama';
    END IF;
    RETURN 'tolak:laporan_sudah_dikirim';
  END IF;

  -- ── setoran koordinator ──
  IF p_tbl = 'dawis_collections' THEN
    IF NOT danawarga_rls.dw_has_role(v_tenant, ARRAY['koordinator', 'kolektor']) THEN RETURN 'tolak:bukan_koordinator'; END IF;
    IF NOT coalesce(v_row ->> 'coordinator_id' = ANY (v_mine), false)
       OR (p_old IS NOT NULL AND NOT coalesce(p_old ->> 'coordinator_id' = ANY (v_mine), false)) THEN
      RETURN 'tolak:setoran_koordinator_lain';
    END IF;
    IF p_op = 'INSERT' THEN
      RETURN CASE WHEN v_status IN ('DRAFT', 'SUBMITTED') AND v_row ->> 'accepted_at' IS NULL
                   AND coalesce(v_row -> 'transaction_ids', '[]'::jsonb) IN ('null'::jsonb, '[]'::jsonb)
                  THEN 'lolos:koordinator' ELSE 'tolak:setoran_bukan_status_awal' END;
    END IF;
    IF v_lama = 'DRAFT' THEN
      IF p_op = 'DELETE' THEN RETURN 'lolos:hapus_draf_setoran'; END IF;
      RETURN CASE WHEN v_status IN ('DRAFT', 'SUBMITTED')
                   AND NOT v_changed && ARRAY['accepted_at', 'accepted_by', 'rejected_at', 'rejected_by', 'reject_reason', 'transaction_ids']
                  THEN 'lolos:koordinator' ELSE 'tolak:setoran_kolom_terlarang' END;
    END IF;
    IF p_op = 'UPDATE' AND v_changed = ARRAY['items']
       AND danawarga_private.kunci_uang_isi_setoran(p_old -> 'items') = danawarga_private.kunci_uang_isi_setoran(p_new -> 'items') THEN
      RETURN 'lolos:tandai_dibaca';
    END IF;
    RETURN 'tolak:setoran_sudah_dikirim';
  END IF;

  RETURN 'tolak:tabel_tidak_dikenal';
END $$;

-- ── 4. Trigger kunci ────────────────────────────────────────────
-- UPDATE/DELETE diperiksa BEFORE (memakai keadaan sebelum perubahan). INSERT diperiksa AFTER:
-- upsert atas baris yang sudah ada dinilai sebagai UPDATE saja, dan baris yang benar-benar
-- masuk pasti diperiksa. Penolakan membatalkan seluruh permintaan, termasuk perubahan saldo.
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_old    jsonb;
  v_new    jsonb;
  v_kunci  boolean;
  v_hasil  text;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_old := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN v_new := to_jsonb(NEW); END IF;

  -- SQL Editor/cron (bukan lewat API) dan fungsi server ber-kunci rahasia tidak diperiksa.
  IF (v_claims IS NULL AND session_user <> 'authenticator') OR v_claims ->> 'role' = 'service_role' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'accounts' THEN
    v_kunci := danawarga_private.kunci_uang_nyala('*')
      OR (TG_OP <> 'INSERT' AND EXISTS (
            SELECT 1 FROM public.memberships m
             WHERE m.account_id = v_old ->> 'id' AND danawarga_private.kunci_uang_nyala(m.tenant_id)));
  ELSE
    v_kunci := (v_old IS NOT NULL AND danawarga_private.kunci_uang_nyala(v_old ->> 'tenant_id'))
            OR (v_new IS NOT NULL AND danawarga_private.kunci_uang_nyala(v_new ->> 'tenant_id'));
  END IF;

  -- Pendaftaran komunitas baru dan gabung: fungsinya sendiri yang memeriksa.
  IF v_kunci AND NOT coalesce(current_setting('request.path', true), '') IN
       ('/rpc/dw_register_community', '/rpc/dw_join', '/rpc/dw_join_existing') THEN
    v_hasil := danawarga_private.kunci_uang_nilai(TG_TABLE_NAME, TG_OP, v_old, v_new);
    IF v_hasil IS NULL OR v_hasil LIKE 'tolak:%' THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = CASE WHEN v_hasil = 'tolak:tanpa_kartu'
          THEN 'Belum tersimpan: HP ini perlu konfirmasi password dulu. Tutup lalu buka lagi aplikasinya, masukkan password, kemudian ulangi.'
          ELSE 'Belum tersimpan: akun Anda tidak punya izin untuk perubahan ini.' END,
        HINT = 'kunci_uang',
        DETAIL = TG_TABLE_NAME || ' ' || TG_OP || ' ' || coalesce(v_hasil, 'kosong');
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transaksi', 'funds', 'loans', 'payments', 'withdrawals', 'transfer_reports',
                           'dawis_collections', 'loan_unlocks', 'accounts', 'memberships', 'warga'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zzz_kunci_uang ON public.%I', t);
    EXECUTE format('CREATE TRIGGER zzz_kunci_uang BEFORE UPDATE OR DELETE ON public.%I
                      FOR EACH ROW EXECUTE FUNCTION danawarga_private.kunci_uang()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS zzz_kunci_uang_tambah ON public.%I', t);
    EXECUTE format('CREATE TRIGGER zzz_kunci_uang_tambah AFTER INSERT ON public.%I
                      FOR EACH ROW EXECUTE FUNCTION danawarga_private.kunci_uang()', t);
  END LOOP;
END $$;

-- ── 5. Catatan audit uang (hanya mencatat, langsung aktif) ──────
DROP TRIGGER IF EXISTS zz_audit_transaksi ON public.transaksi;
CREATE TRIGGER zz_audit_transaksi AFTER INSERT OR UPDATE OR DELETE ON public.transaksi
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'jenis_txn', 'jenis', 'dana', 'jumlah', 'tanggal', 'warga_id', 'bulan', 'jenis_simpanan', 'keterangan', 'loan_id', 'arisan_id');
DROP TRIGGER IF EXISTS zz_audit_loans ON public.loans;
CREATE TRIGGER zz_audit_loans AFTER INSERT OR UPDATE OR DELETE ON public.loans
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'warga_id', 'jumlah', 'sisa', 'status', 'admin_fee', 'admin_fee_lunas', 'bunga_total', 'bunga_terbayar');
DROP TRIGGER IF EXISTS zz_audit_payments ON public.payments;
CREATE TRIGGER zz_audit_payments AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'loan_id', 'warga_id', 'jumlah', 'jumlah_bayar', 'admin_fee_bayar', 'total_bayar', 'tanggal');
DROP TRIGGER IF EXISTS zz_audit_withdrawals ON public.withdrawals;
CREATE TRIGGER zz_audit_withdrawals AFTER INSERT OR UPDATE OR DELETE ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.audit_capture(
    'warga_id', 'jumlah', 'status', 'jenis_simpanan', 'metode', 'allocation');

-- ── 6. Atur ulang password warga oleh admin ─────────────────────
-- Boleh/tidaknya: null = boleh, selain itu pesan penolakan. Hanya berlaku untuk komunitas terkunci,
-- supaya orang tidak bisa mengambil alih akun warga lewat komunitas lain yang belum terkunci.
CREATE OR REPLACE FUNCTION danawarga_private.kunci_uang_cek_reset(p_admin text, p_tenant text, p_target text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_admin_acc text := (SELECT a.id FROM public.accounts a WHERE a.username = p_admin LIMIT 1);
  v_admin_di  text[];
BEGIN
  SELECT coalesce(array_agg(m.tenant_id), '{}') INTO v_admin_di FROM public.memberships m
   WHERE m.account_id = v_admin_acc AND 'admin' = ANY (m.roles)
     AND danawarga_private.kunci_uang_aktif(m.status, m.aktif);

  -- Komunitas terkunci: peran admin hanya dari keanggotaan, bukan dari kolom warga.
  IF danawarga_private.kunci_uang_nyala(p_tenant) AND NOT p_tenant = ANY (v_admin_di) THEN
    RETURN 'Hanya admin komunitas ini yang bisa mengatur ulang password.';
  END IF;
  IF btrim(p_target) = btrim(p_admin) THEN RETURN NULL; END IF;

  IF EXISTS (SELECT 1 FROM public.accounts a WHERE btrim(a.username) = btrim(p_target)) THEN
    IF EXISTS (SELECT 1 FROM public.accounts a JOIN public.memberships m ON m.account_id = a.id
                WHERE btrim(a.username) = btrim(p_target) AND danawarga_private.kunci_uang_nyala(m.tenant_id))
       AND NOT EXISTS (SELECT 1 FROM public.accounts a JOIN public.memberships m ON m.account_id = a.id
                WHERE btrim(a.username) = btrim(p_target) AND danawarga_private.kunci_uang_nyala(m.tenant_id)
                  AND m.tenant_id = ANY (v_admin_di)) THEN
      RETURN 'Akun ini anggota komunitas lain. Minta admin komunitas tersebut untuk mengatur ulang passwordnya.';
    END IF;
  ELSIF EXISTS (SELECT 1 FROM public.warga w
                 WHERE btrim(w.hp) = btrim(p_target) AND danawarga_private.kunci_uang_nyala(w.tenant_id)
                   AND NOT w.tenant_id = ANY (v_admin_di)) THEN
    RETURN 'Username ini dipakai di komunitas lain. Minta admin komunitas tersebut untuk mengatur ulang passwordnya.';
  END IF;
  RETURN NULL;
END $$;

-- Sama dengan SQL 43, ditambah satu pemeriksaan di atas (ditandai SQL 46).
CREATE OR REPLACE FUNCTION public.dw_admin_set_password(
  p_admin_username text, p_admin_password text, p_tenant_id text, p_target_username text, p_new_password text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'danawarga_private' AS $function$
DECLARE
  v        record;
  v_admin  text;
  v_target text := btrim(coalesce(p_target_username, ''));
  v_pesan  text;
BEGIN
  IF length(btrim(coalesce(p_new_password, ''))) < 6 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Password baru minimal 6 karakter.');
  END IF;
  IF v_target = '' OR coalesce(p_tenant_id, '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Data warga tidak lengkap.');
  END IF;
  IF password_weakness(p_new_password, v_target) IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error',
      'Password baru terlalu mudah ditebak (misalnya 123456, angka berurutan, atau sama dengan username). Pilih password lain.');
  END IF;

  SELECT * INTO v FROM verify_user(p_admin_username, p_admin_password);
  IF NOT v.ok THEN
    RETURN jsonb_build_object('ok', false, 'error',
      CASE WHEN v.message LIKE 'Terlalu banyak%' THEN v.message ELSE 'Password admin salah.' END);
  END IF;
  v_admin := (v.cred).username;

  IF NOT (
    EXISTS (SELECT 1 FROM memberships m JOIN accounts a ON a.id = m.account_id
             WHERE a.username = v_admin AND m.tenant_id = p_tenant_id
               AND 'admin' = ANY(m.roles) AND m.aktif IS NOT FALSE
               AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
    OR EXISTS (SELECT 1 FROM warga w
             WHERE w.hp = v_admin AND w.tenant_id = p_tenant_id
               AND 'admin' = ANY(w.roles) AND w.aktif IS NOT FALSE
               AND coalesce(w.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya admin komunitas ini yang bisa mengatur ulang password.');
  END IF;

  IF NOT (
    EXISTS (SELECT 1 FROM warga w WHERE w.tenant_id = p_tenant_id AND w.hp = v_target)
    OR EXISTS (SELECT 1 FROM memberships m JOIN accounts a ON a.id = m.account_id
                WHERE m.tenant_id = p_tenant_id AND a.username = v_target)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Warga tidak ditemukan di komunitas ini.');
  END IF;

  -- Password akun berlaku di semua komunitasnya. Pengurus di komunitas lain tidak bisa
  -- diatur ulang dari sini, kecuali akun sendiri atau admin yang juga admin di sana.
  IF v_target <> v_admin AND EXISTS (
    SELECT 1 FROM pengurus_akun(v_target) p
     WHERE p.tenant_id <> p_tenant_id
       AND NOT EXISTS (SELECT 1 FROM pengurus_akun(v_admin) s
                        WHERE s.tenant_id = p.tenant_id AND s.admin)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'perlu_superadmin', true, 'error',
      'Akun ini juga pengurus di komunitas lain, jadi passwordnya tidak bisa diatur ulang dari sini. Minta superadmin DANAWARGA untuk mengatur ulang.');
  END IF;

  -- SQL 46: komunitas yang sudah dikunci.
  v_pesan := kunci_uang_cek_reset(v_admin, p_tenant_id, v_target);
  IF v_pesan IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', v_pesan);
  END IF;

  INSERT INTO credentials(username, account_id, password_hash, password_changed_at)
  VALUES (v_target, (SELECT id FROM accounts WHERE username = v_target), hash_password(p_new_password, 10), NULL)
  ON CONFLICT (username) DO UPDATE
    SET password_hash       = EXCLUDED.password_hash,
        account_id          = coalesce(credentials.account_id, EXCLUDED.account_id),
        password_changed_at = NULL,
        updated_at          = now();
  DELETE FROM login_attempts WHERE key = 'u:' || v_target;
  RETURN jsonb_build_object('ok', true);
END $function$;

REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_nyala(text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_saklar(text, boolean) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_aktif(text, boolean) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_keluarga(text, text[]) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_isi_setoran(jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_nilai(text, text, jsonb, jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.kunci_uang_cek_reset(text, text, text) FROM public, anon, authenticated;

-- ── 7. Pastikan uang tidak berubah ──────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM kunci46_sebelum s
              WHERE s.saldo <> (SELECT coalesce(sum(saldo), 0) FROM public.funds)
                 OR s.n_txn <> (SELECT count(*) FROM public.transaksi)
                 OR s.jumlah_txn <> (SELECT coalesce(sum(jumlah), 0) FROM public.transaksi)) THEN
    RAISE EXCEPTION 'Saldo/transaksi berubah saat pemasangan. Pemasangan dibatalkan; jalankan lagi saat sepi.';
  END IF;
END $$;

COMMIT;

SELECT 'Trigger kunci terpasang (harus 22)' AS cek,
       (SELECT count(*) FROM pg_trigger WHERE tgname IN ('zzz_kunci_uang', 'zzz_kunci_uang_tambah') AND tgenabled = 'O')::text AS hasil
UNION ALL
SELECT 'Trigger catatan audit uang (harus 4)',
       (SELECT count(*) FROM pg_trigger WHERE tgname IN ('zz_audit_transaksi', 'zz_audit_loans', 'zz_audit_payments', 'zz_audit_withdrawals'))::text
UNION ALL
SELECT 'Saklar bawaan (harus MATI)',
       CASE WHEN danawarga_private.kunci_uang_nyala('*') THEN 'NYALA' ELSE 'MATI' END
UNION ALL
SELECT 'Komunitas yang kuncinya nyala',
       (SELECT count(*) FROM public.komunitas k WHERE danawarga_private.kunci_uang_nyala(k.id))::text
UNION ALL
SELECT 'Saldo & transaksi', 'Tidak berubah';
