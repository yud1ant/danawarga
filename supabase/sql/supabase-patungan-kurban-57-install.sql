-- =====================================================================
-- SQL 57: Patungan Kurban, khusus komunitas jenis Masjid
--
-- Tiga tabel baru yang tertutup: kurban (satu musim), hewannya, dan peserta (satu baris = satu slot).
-- Memesan slot BUKAN uang: tidak ada fungsi di sini yang menulis saldo, transaksi, atau dompet.
-- "Sudah dibayar" dihitung dari transaksi yang memang tercatat (metadata.kurban_peserta_id),
-- pengembalian mengurangi, dan transaksi yang dihapus otomatis tidak dihitung lagi.
-- Tagihan per slot selalu dihitung dari harga hewannya, jadi ikut berubah saat harga asli diisi.
--
--   dw_kurban_daftar  -> anggota: daftar hewan + slot miliknya. Admin/bendahara: semua peserta.
--   dw_kurban_simpan  -> admin: membuat dan mengubah kurban, termasuk harga asli hewan.
--   dw_kurban_ikut    -> anggota mengambil satu slot; admin/bendahara mencatat untuk orang lain.
--   dw_kurban_atur    -> tutup, buka, hapus; batalkan, pindahkan, ganti nama, ikhlaskan sisa.
--   dw_kurban_lihat   -> halaman publik tanpa login. Nama dan nomor peserta tidak pernah dikirim.
--   dw_kurban_niat    -> pilihan pendaftar baru; mendapat slot setelah pengurus menyetujuinya bergabung.
--
-- Butuh SQL 23 dan 52. Aman dijalankan ulang. Pembatalan: supabase-patungan-kurban-57-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text, text[])') IS NULL
     OR to_regprocedure('danawarga_rls.dw_my_warga_ids(text)') IS NULL
     OR to_regclass('danawarga_private.komunitas_nonaktif') IS NULL THEN
    RAISE EXCEPTION 'SQL 23 atau 52 belum dijalankan. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE TABLE IF NOT EXISTS danawarga_private.kurban (
  id          uuid PRIMARY KEY,
  tenant_id   text NOT NULL,
  kode        text NOT NULL UNIQUE CHECK (kode ~ '^[0-9a-f]{20}$'),
  judul       text NOT NULL CHECK (length(judul) BETWEEN 1 AND 80),
  keterangan  text NOT NULL DEFAULT '' CHECK (length(keterangan) <= 500),
  fund_id     text NOT NULL,
  batas       date,                      -- terakhir mendaftar
  batas_lunas date,
  wa          text NOT NULL DEFAULT '' CHECK (wa = '' OR wa ~ '^62[0-9]{7,13}$'),
  dibuat_oleh text NOT NULL,
  dibuat_at   timestamptz NOT NULL DEFAULT now(),
  ditutup_at  timestamptz
);
CREATE INDEX IF NOT EXISTS kurban_tenant_idx ON danawarga_private.kurban (tenant_id, dibuat_at DESC);

CREATE TABLE IF NOT EXISTS danawarga_private.kurban_hewan (
  id          uuid PRIMARY KEY,
  kurban_id   uuid NOT NULL REFERENCES danawarga_private.kurban (id) ON DELETE CASCADE,
  jenis       text NOT NULL CHECK (jenis IN ('sapi', 'kambing')),
  nama        text NOT NULL CHECK (length(nama) BETWEEN 1 AND 40),
  slot        integer NOT NULL,
  harga       numeric NOT NULL CHECK (harga BETWEEN 1 AND 10000000000 AND harga = trunc(harga)),
  operasional numeric NOT NULL DEFAULT 0 CHECK (operasional BETWEEN 0 AND 100000000 AND operasional = trunc(operasional)),
  harga_asli  numeric CHECK (harga_asli BETWEEN 1 AND 10000000000 AND harga_asli = trunc(harga_asli)),
  urut        integer NOT NULL DEFAULT 0,
  -- Satu sapi paling banyak tujuh orang, satu kambing satu orang.
  CONSTRAINT kurban_hewan_slot CHECK (slot BETWEEN 1 AND CASE jenis WHEN 'sapi' THEN 7 ELSE 1 END)
);
CREATE INDEX IF NOT EXISTS kurban_hewan_kurban_idx ON danawarga_private.kurban_hewan (kurban_id);

CREATE TABLE IF NOT EXISTS danawarga_private.kurban_peserta (
  id          uuid PRIMARY KEY,
  kurban_id   uuid NOT NULL REFERENCES danawarga_private.kurban (id) ON DELETE CASCADE,
  hewan_id    uuid NOT NULL REFERENCES danawarga_private.kurban_hewan (id) ON DELETE CASCADE,
  tenant_id   text NOT NULL,
  warga_id    text,
  pemesan     text NOT NULL CHECK (length(pemesan) BETWEEN 1 AND 100),
  atas_nama   text NOT NULL CHECK (length(atas_nama) BETWEEN 1 AND 100),
  hp          text NOT NULL DEFAULT '' CHECK (length(hp) <= 30),
  sumber      text NOT NULL CHECK (sumber IN ('jamaah', 'pengurus', 'daftar')),
  dibuat_oleh text,
  dibuat_at   timestamptz NOT NULL DEFAULT now(),
  masuk_at    timestamptz,               -- resmi memegang slot; kosong = pendaftar yang belum disetujui
  ikhlas_at   timestamptz,               -- sisa uangnya diikhlaskan peserta
  batal_at    timestamptz
);
CREATE INDEX IF NOT EXISTS kurban_peserta_kurban_idx ON danawarga_private.kurban_peserta (kurban_id);

ALTER TABLE danawarga_private.kurban ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.kurban_hewan ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.kurban_peserta ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.kurban, danawarga_private.kurban_hewan, danawarga_private.kurban_peserta FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION danawarga_private.kurban_aktif(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = p_tenant AND s.jenis_komunitas = 'Masjid')
     AND NOT EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant)
$$;

CREATE OR REPLACE FUNCTION danawarga_private.kurban_terisi(p_hewan uuid)
RETURNS integer LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT count(*)::integer FROM danawarga_private.kurban_peserta p WHERE p.hewan_id = p_hewan AND p.masuk_at IS NOT NULL AND p.batal_at IS NULL
$$;

-- Tagihan satu slot: harga dibagi slot, dibulatkan ke atas ke ribuan, ditambah biaya operasional.
CREATE OR REPLACE FUNCTION danawarga_private.kurban_per_slot(h danawarga_private.kurban_hewan)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT ceil(coalesce(h.harga_asli, h.harga) / h.slot / 1000) * 1000 + h.operasional
$$;

-- Pendaftar dari link yang sudah disetujui bergabung mendapat slotnya, urut waktu mendaftar, selama masih ada.
CREATE OR REPLACE FUNCTION danawarga_private.kurban_masukkan(p_tenant text)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
DECLARE x record; v_slot integer;
BEGIN
  FOR x IN SELECT p.id, p.hewan_id FROM danawarga_private.kurban_peserta p
            WHERE p.tenant_id = p_tenant AND p.masuk_at IS NULL AND p.batal_at IS NULL
              AND EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = p.tenant_id AND m.warga_id = p.warga_id AND m.aktif IS NOT FALSE
                            AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))
            ORDER BY p.hewan_id, p.dibuat_at, p.id LOOP
    SELECT h.slot INTO v_slot FROM danawarga_private.kurban_hewan h WHERE h.id = x.hewan_id FOR UPDATE;
    IF danawarga_private.kurban_terisi(x.hewan_id) < v_slot THEN
      UPDATE danawarga_private.kurban_peserta SET masuk_at = now() WHERE id = x.id AND masuk_at IS NULL AND batal_at IS NULL;
    END IF;
  END LOOP;
END $$;

-- Peserta yang belum dibatalkan, dengan uang yang sungguh tercatat. jejak = sidik transaksinya, dipakai sebagai
-- nomor kiriman uang: menekan ulang tidak mencatat dua kali, tetapi bayar lagi setelah dikembalikan tetap tercatat.
CREATE OR REPLACE FUNCTION danawarga_private.kurban_orang(p_tenant text)
RETURNS TABLE (id uuid, kurban_id uuid, hewan_id uuid, warga_id text, pemesan text, atas_nama text, hp text, dibuat_at timestamptz,
               masuk boolean, anggota boolean, ikhlas boolean, dibayar numeric, menunggu numeric, jejak text)
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH bayar AS (
    SELECT t.metadata ->> 'kurban_peserta_id' AS peserta, sum(CASE t.jenis WHEN 'MASUK' THEN t.jumlah WHEN 'KELUAR' THEN -t.jumlah ELSE 0 END) AS total,
           left(md5(string_agg(t.id, ',' ORDER BY t.id)), 12) AS jejak
      FROM public.transaksi t
     WHERE t.tenant_id = p_tenant AND t.metadata ? 'kurban_peserta_id' GROUP BY 1
  ), tunggu AS (
    SELECT x -> 'meta' ->> 'kurban_peserta_id' AS peserta, sum((x ->> 'nominal')::numeric) AS total
      FROM public.transfer_reports r,
           jsonb_array_elements(CASE WHEN jsonb_typeof(r.items) = 'array' THEN r.items ELSE '[]'::jsonb END) x
     WHERE r.tenant_id = p_tenant AND r.status = 'MENUNGGU_KONFIRMASI' AND x -> 'meta' ->> 'kurban_peserta_id' IS NOT NULL
       AND jsonb_typeof(x -> 'nominal') = 'number' GROUP BY 1
  )
  SELECT p.id, p.kurban_id, p.hewan_id, p.warga_id, p.pemesan, p.atas_nama, p.hp, p.dibuat_at, p.masuk_at IS NOT NULL,
         p.masuk_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = p.tenant_id AND m.warga_id = p.warga_id AND m.aktif IS NOT FALSE
            AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')),
         p.ikhlas_at IS NOT NULL, greatest(coalesce(b.total, 0), 0), coalesce(t.total, 0), coalesce(b.jejak, 'awal')
    FROM danawarga_private.kurban_peserta p
    LEFT JOIN bayar b ON b.peserta = p.id::text
    LEFT JOIN tunggu t ON t.peserta = p.id::text
   WHERE p.tenant_id = p_tenant AND p.batal_at IS NULL
     -- Pendaftar yang ditolak pengurus tidak ikut tampil.
     AND (p.masuk_at IS NOT NULL OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = p.tenant_id AND m.warga_id = p.warga_id
            AND (m.aktif IS NOT FALSE OR m.status IN ('pending', 'pending_join')) AND coalesce(m.status, '') NOT IN ('rejected', 'ditolak')))
$$;

-- Isi satu kurban tanpa data orang. Dipakai daftar anggota dan halaman publik.
CREATE OR REPLACE FUNCTION danawarga_private.kurban_isi(p_kurban uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'kode', k.kode, 'judul', k.judul, 'keterangan', k.keterangan, 'batas', k.batas, 'batas_lunas', k.batas_lunas, 'wa', k.wa,
    'tutup', k.ditutup_at IS NOT NULL OR (k.batas IS NOT NULL AND k.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date),
    'hewan', coalesce((SELECT jsonb_agg(jsonb_build_object('id', h.id, 'jenis', h.jenis, 'nama', h.nama, 'slot', h.slot, 'harga', h.harga,
                'operasional', h.operasional, 'harga_asli', h.harga_asli, 'per_slot', danawarga_private.kurban_per_slot(h),
                'terisi', danawarga_private.kurban_terisi(h.id)) ORDER BY h.urut, h.id)
              FROM danawarga_private.kurban_hewan h WHERE h.kurban_id = k.id), '[]'::jsonb))
  FROM danawarga_private.kurban k WHERE k.id = p_kurban
$$;
REVOKE ALL ON FUNCTION danawarga_private.kurban_aktif(text), danawarga_private.kurban_terisi(uuid), danawarga_private.kurban_per_slot(danawarga_private.kurban_hewan),
  danawarga_private.kurban_masukkan(text), danawarga_private.kurban_orang(text), danawarga_private.kurban_isi(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_kurban_daftar(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']);
  v_saya text[] := danawarga_rls.dw_my_warga_ids(p_tenant);
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.kurban_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  PERFORM danawarga_private.kurban_masukkan(p_tenant);
  RETURN jsonb_build_object('ok', true, 'kurban', coalesce((
    SELECT jsonb_agg(danawarga_private.kurban_isi(k.id) || jsonb_build_object(
        'id', k.id, 'fund_id', k.fund_id, 'ditutup', k.ditutup_at IS NOT NULL,
        'peserta', coalesce((SELECT jsonb_agg(jsonb_build_object(
              'id', p.id, 'hewan_id', p.hewan_id, 'atas_nama', p.atas_nama, 'pemesan', p.pemesan, 'warga_id', p.warga_id, 'dibuat_at', p.dibuat_at,
              'masuk', p.masuk, 'anggota', p.anggota, 'ikhlas', p.ikhlas, 'dibayar', p.dibayar, 'menunggu', p.menunggu, 'jejak', p.jejak,
              'milikku', coalesce(p.warga_id = ANY (v_saya), false),
              'hp', CASE WHEN v_pengurus THEN coalesce(nullif(p.hp, ''),
                      (SELECT coalesce(w.hp2, '') FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = p.warga_id), '') ELSE '' END)
              ORDER BY p.dibuat_at, p.id)
            FROM danawarga_private.kurban_orang(p_tenant) p
           WHERE p.kurban_id = k.id AND (v_pengurus OR p.warga_id = ANY (v_saya))), '[]'::jsonb))
      ORDER BY k.dibuat_at DESC, k.id)
    FROM (SELECT * FROM danawarga_private.kurban x WHERE x.tenant_id = p_tenant ORDER BY x.dibuat_at DESC LIMIT 20) k), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.dw_kurban_simpan(p_tenant text, p_id uuid, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_lama  danawarga_private.kurban;
  v_fund  text := btrim(coalesce(p_data ->> 'fund_id', ''));
  v_judul text := btrim(coalesce(p_data ->> 'judul', ''));
  v_ket   text := btrim(coalesce(p_data ->> 'keterangan', ''));
  v_wa    text := btrim(coalesce(p_data ->> 'wa', ''));
  v_batas date;
  v_lunas date;
  v_uuid  text := replace(gen_random_uuid()::text, '-', '');
  v_n     integer;
  x       record;
BEGIN
  IF danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.kurban_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  IF p_id IS NULL OR jsonb_typeof(p_data -> 'hewan') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
  v_n := jsonb_array_length(p_data -> 'hewan');
  IF v_n NOT BETWEEN 1 AND 60 OR length(v_judul) NOT BETWEEN 1 AND 80 OR length(v_ket) > 500 OR (v_wa <> '' AND v_wa !~ '^62[0-9]{7,13}$') THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  BEGIN
    v_batas := nullif(p_data ->> 'batas', '')::date;
    v_lunas := nullif(p_data ->> 'batas_lunas', '')::date;
  EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END;
  IF v_fund IN ('SP', 'JASA_ADMIN', 'BUNGA') OR v_fund LIKE 'FUND-%'
     OR NOT EXISTS (SELECT 1 FROM public.funds f WHERE f.tenant_id = p_tenant AND f.id = v_fund) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'dana');
  END IF;

  SELECT * INTO v_lama FROM danawarga_private.kurban WHERE id = p_id FOR UPDATE;
  IF v_lama.id IS NULL THEN
    INSERT INTO danawarga_private.kurban (id, tenant_id, kode, judul, keterangan, fund_id, batas, batas_lunas, wa, dibuat_oleh)
    VALUES (p_id, p_tenant, left(v_uuid, 10) || right(v_uuid, 10), v_judul, v_ket, v_fund, v_batas, v_lunas, v_wa, danawarga_rls.dw_account_id());
  ELSIF v_lama.tenant_id <> p_tenant THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  ELSE
    IF v_lama.fund_id <> v_fund AND EXISTS (SELECT 1 FROM danawarga_private.kurban_orang(p_tenant) o WHERE o.kurban_id = p_id) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'dana_terkunci');
    END IF;
    UPDATE danawarga_private.kurban SET judul = v_judul, keterangan = v_ket, fund_id = v_fund, batas = v_batas, batas_lunas = v_lunas, wa = v_wa WHERE id = p_id;
  END IF;

  -- Hewan yang sudah berisi tidak bisa dihapus, dan slotnya tidak bisa kurang dari yang terisi.
  -- Baris hewan dikunci supaya slot yang diambil bersamaan tetap terhitung.
  PERFORM 1 FROM danawarga_private.kurban_hewan h WHERE h.kurban_id = p_id ORDER BY h.id FOR UPDATE;
  FOR x IN SELECT o.hewan_id, count(*) FILTER (WHERE o.masuk) AS dipakai
             FROM danawarga_private.kurban_orang(p_tenant) o WHERE o.kurban_id = p_id GROUP BY o.hewan_id LOOP
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_data -> 'hewan') j WHERE j ->> 'id' = x.hewan_id::text AND (j ->> 'slot')::numeric >= x.dipakai) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0057', MESSAGE = 'hewan_dipakai';
    END IF;
  END LOOP;
  DELETE FROM danawarga_private.kurban_hewan h WHERE h.kurban_id = p_id
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_data -> 'hewan') j WHERE j ->> 'id' = h.id::text);
  INSERT INTO danawarga_private.kurban_hewan AS h (id, kurban_id, jenis, nama, slot, harga, operasional, harga_asli, urut)
  SELECT (j ->> 'id')::uuid, p_id, j ->> 'jenis', btrim(j ->> 'nama'), (j ->> 'slot')::integer, (j ->> 'harga')::numeric,
         coalesce((j ->> 'operasional')::numeric, 0), nullif((j ->> 'harga_asli')::numeric, 0), urut
    FROM jsonb_array_elements(p_data -> 'hewan') WITH ORDINALITY AS y(j, urut)
  ON CONFLICT (id) DO UPDATE SET jenis = excluded.jenis, nama = excluded.nama, slot = excluded.slot, harga = excluded.harga,
     operasional = excluded.operasional, harga_asli = excluded.harga_asli, urut = excluded.urut
   WHERE h.kurban_id = p_id;
  IF (SELECT count(*) FROM danawarga_private.kurban_hewan h WHERE h.kurban_id = p_id) <> v_n THEN
    RAISE EXCEPTION USING ERRCODE = 'P0057', MESSAGE = 'tidak_sah';
  END IF;
  RETURN jsonb_build_object('ok', true, 'kode', (SELECT k.kode FROM danawarga_private.kurban k WHERE k.id = p_id));
EXCEPTION
  WHEN SQLSTATE 'P0057' THEN RETURN jsonb_build_object('ok', false, 'alasan', SQLERRM);
  WHEN check_violation OR not_null_violation OR invalid_text_representation OR numeric_value_out_of_range OR cardinality_violation THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

-- Satu panggilan = satu slot. p_id dibuat di HP: kiriman yang diulang karena sinyal putus tidak mengambil dua slot.
CREATE OR REPLACE FUNCTION public.dw_kurban_ikut(p_tenant text, p_id uuid, p_hewan uuid, p_atas_nama text,
  p_orang_lain boolean DEFAULT false, p_pemesan text DEFAULT '', p_hp text DEFAULT '', p_warga text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_hewan   danawarga_private.kurban_hewan;
  v_kurban  danawarga_private.kurban;
  v_ada     danawarga_private.kurban_peserta;
  v_warga   text;
  v_pemesan text := btrim(coalesce(p_pemesan, ''));
  v_atas    text := btrim(coalesce(p_atas_nama, ''));
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE
     OR (p_orang_lain AND NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara'])) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF NOT danawarga_private.kurban_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  IF p_id IS NULL OR length(v_atas) NOT BETWEEN 1 AND 100 OR length(coalesce(p_hp, '')) > 30 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
  PERFORM danawarga_private.kurban_masukkan(p_tenant);

  -- Dikunci supaya dua orang yang menekan bersamaan tidak memegang slot yang sama.
  SELECT h.* INTO v_hewan FROM danawarga_private.kurban_hewan h JOIN danawarga_private.kurban k ON k.id = h.kurban_id
   WHERE h.id = p_hewan AND k.tenant_id = p_tenant FOR UPDATE OF h;
  IF v_hewan.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  SELECT * INTO v_kurban FROM danawarga_private.kurban WHERE id = v_hewan.kurban_id;

  SELECT * INTO v_ada FROM danawarga_private.kurban_peserta p WHERE p.id = p_id;
  IF v_ada.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', v_ada.tenant_id = p_tenant AND v_ada.kurban_id = v_kurban.id AND v_ada.dibuat_oleh = danawarga_rls.dw_account_id(), 'alasan', 'tidak_sah');
  END IF;
  IF v_kurban.ditutup_at IS NOT NULL OR (NOT p_orang_lain AND v_kurban.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tutup');
  END IF;

  IF p_orang_lain THEN
    v_warga := nullif(btrim(coalesce(p_warga, '')), '');
    IF length(v_pemesan) NOT BETWEEN 1 AND 100
       OR (v_warga IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = v_warga)) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
    END IF;
  ELSE
    SELECT w.id, left(coalesce(nullif(btrim(w.nama), ''), 'Jamaah'), 100) INTO v_warga, v_pemesan
      FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
     WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() AND m.aktif IS NOT FALSE LIMIT 1;
    IF v_warga IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
    IF (SELECT count(*) FROM danawarga_private.kurban_peserta p WHERE p.kurban_id = v_kurban.id AND p.warga_id = v_warga AND p.batal_at IS NULL) >= 21 THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'terlalu_banyak');
    END IF;
  END IF;
  IF danawarga_private.kurban_terisi(p_hewan) >= v_hewan.slot THEN RETURN jsonb_build_object('ok', false, 'alasan', 'penuh'); END IF;

  INSERT INTO danawarga_private.kurban_peserta (id, kurban_id, hewan_id, tenant_id, warga_id, pemesan, atas_nama, hp, sumber, dibuat_oleh, masuk_at)
  VALUES (p_id, v_kurban.id, p_hewan, p_tenant, v_warga, v_pemesan, v_atas, CASE WHEN p_orang_lain THEN btrim(coalesce(p_hp, '')) ELSE '' END,
          CASE WHEN p_orang_lain THEN 'pengurus' ELSE 'jamaah' END, danawarga_rls.dw_account_id(), now());
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_kurban_atur(p_tenant text, p_aksi text, p_id uuid, p_hewan uuid DEFAULT NULL, p_teks text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_admin    boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']);
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']);
  v_uang     numeric;
  v_hewan    danawarga_private.kurban_hewan;
  p          danawarga_private.kurban_peserta;
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.kurban_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;

  IF p_aksi IN ('tutup', 'buka', 'hapus') THEN
    IF NOT v_admin THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
    PERFORM 1 FROM danawarga_private.kurban k WHERE k.id = p_id AND k.tenant_id = p_tenant FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
    IF p_aksi = 'hapus' THEN
      IF EXISTS (SELECT 1 FROM danawarga_private.kurban_orang(p_tenant) o WHERE o.kurban_id = p_id) THEN
        RETURN jsonb_build_object('ok', false, 'alasan', 'ada_peserta');
      END IF;
      DELETE FROM danawarga_private.kurban WHERE id = p_id;
    ELSE
      UPDATE danawarga_private.kurban SET ditutup_at = CASE p_aksi WHEN 'tutup' THEN now() END WHERE id = p_id;
    END IF;
    RETURN jsonb_build_object('ok', true);
  END IF;

  IF p_aksi IS NULL OR p_aksi NOT IN ('batal', 'nama', 'pindah', 'ikhlas', 'ikhlas_urung') THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  SELECT * INTO p FROM danawarga_private.kurban_peserta x WHERE x.id = p_id AND x.tenant_id = p_tenant;
  IF p.id IS NULL OR (p.batal_at IS NOT NULL AND p_aksi <> 'batal') THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  -- Peserta boleh membatalkan, mengganti nama, dan mengikhlaskan miliknya sendiri. Memindahkan hanya pengurus.
  IF NOT v_pengurus AND (p_aksi = 'pindah' OR (p.warga_id = ANY (danawarga_rls.dw_my_warga_ids(p_tenant))) IS NOT TRUE) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;

  IF p_aksi = 'pindah' THEN
    -- Urutan kunci sama dengan saat mengambil slot: hewan dulu, baru pesertanya.
    SELECT h.* INTO v_hewan FROM danawarga_private.kurban_hewan h WHERE h.id = p_hewan AND h.kurban_id = p.kurban_id FOR UPDATE;
    IF v_hewan.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
    IF p.warga_id IS NOT NULL AND p.masuk_at IS NULL AND NOT EXISTS (SELECT 1 FROM danawarga_private.kurban_orang(p_tenant) o WHERE o.id = p_id AND o.anggota) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'belum_anggota');
    END IF;
    IF p.hewan_id = p_hewan AND p.masuk_at IS NOT NULL THEN RETURN jsonb_build_object('ok', true); END IF;
    IF danawarga_private.kurban_terisi(p_hewan) >= v_hewan.slot THEN RETURN jsonb_build_object('ok', false, 'alasan', 'penuh'); END IF;
    UPDATE danawarga_private.kurban_peserta SET hewan_id = p_hewan, masuk_at = coalesce(masuk_at, now()) WHERE id = p_id AND batal_at IS NULL;
    RETURN jsonb_build_object('ok', true);
  END IF;

  IF p_aksi = 'nama' THEN
    IF length(btrim(coalesce(p_teks, ''))) NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
    UPDATE danawarga_private.kurban_peserta SET atas_nama = btrim(p_teks) WHERE id = p_id;
  ELSIF p_aksi = 'ikhlas' THEN
    UPDATE danawarga_private.kurban_peserta SET ikhlas_at = coalesce(ikhlas_at, now()) WHERE id = p_id;
  ELSIF p_aksi = 'ikhlas_urung' THEN
    UPDATE danawarga_private.kurban_peserta SET ikhlas_at = NULL WHERE id = p_id;
  ELSE
    -- Yang uangnya masih ada di kas tidak bisa dibatalkan: kembalikan dulu lewat bendahara.
    SELECT o.dibayar + o.menunggu INTO v_uang FROM danawarga_private.kurban_orang(p_tenant) o WHERE o.id = p_id;
    IF v_uang > 0 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'sudah_bayar'); END IF;
    UPDATE danawarga_private.kurban_peserta SET batal_at = coalesce(batal_at, now()) WHERE id = p_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_kurban_lihat(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  k danawarga_private.kurban;
  v_ref text;
  v_nama text;
  v_sebutan text;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT * INTO k FROM danawarga_private.kurban x WHERE x.kode = p_kode;
  IF k.id IS NULL OR NOT danawarga_private.kurban_aktif(k.tenant_id) THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT nullif(btrim(s.nama_komunitas), ''), nullif(btrim(to_jsonb(s) ->> 'sebutan_anggota'), '') INTO v_nama, v_sebutan
    FROM public.settings s WHERE s.tenant_id = k.tenant_id LIMIT 1;
  -- Pengundang untuk tombol "Gabung": pembuatnya, atau admin lain bila ia sudah tidak aktif.
  SELECT m.warga_id INTO v_ref FROM public.memberships m
   WHERE m.tenant_id = k.tenant_id AND m.warga_id IS NOT NULL AND m.aktif IS NOT FALSE AND 'admin' = ANY (m.roles)
     AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
   ORDER BY (m.account_id = k.dibuat_oleh) DESC, m.warga_id LIMIT 1;
  RETURN danawarga_private.kurban_isi(k.id) || jsonb_build_object('ada', true, 'nama', coalesce(v_nama, 'Masjid'),
    'sebutan', coalesce(v_sebutan, 'Jamaah'), 'tenant', k.tenant_id, 'ref', v_ref);
END $$;

-- Dipanggil tepat setelah mendaftar lewat link kurban. Jawabannya selalu sama supaya tidak bisa dipakai
-- menebak username; yang tercatat hanya bila pendaftarannya memang baru saja masuk di masjid ini.
CREATE OR REPLACE FUNCTION public.dw_kurban_niat(p_kode text, p_hewan uuid, p_jumlah integer, p_username text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  k danawarga_private.kurban;
  h danawarga_private.kurban_hewan;
  w record;
BEGIN
  SELECT * INTO k FROM danawarga_private.kurban x WHERE x.kode = p_kode AND x.ditutup_at IS NULL;
  SELECT * INTO h FROM danawarga_private.kurban_hewan x WHERE x.id = p_hewan AND x.kurban_id = k.id;
  IF h.id IS NULL OR p_jumlah IS NULL OR p_jumlah NOT BETWEEN 1 AND h.slot OR NOT danawarga_private.kurban_aktif(k.tenant_id) THEN
    RETURN jsonb_build_object('ok', true);
  END IF;
  SELECT g.id, left(coalesce(nullif(btrim(g.nama), ''), 'Jamaah'), 100) AS nama INTO w
    FROM public.warga g JOIN public.memberships m ON m.tenant_id = g.tenant_id AND m.warga_id = g.id
   WHERE g.tenant_id = k.tenant_id AND g.hp = btrim(coalesce(p_username, '')) AND g.status = 'pending_join'
     AND m.status = 'pending_join' AND m.joined_at > now() - interval '15 minutes' LIMIT 1;
  IF w.id IS NULL THEN RETURN jsonb_build_object('ok', true); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_kurban_niat:' || w.id || p_hewan::text));
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.kurban_peserta p WHERE p.hewan_id = p_hewan AND p.warga_id = w.id AND p.batal_at IS NULL) THEN
    INSERT INTO danawarga_private.kurban_peserta (id, kurban_id, hewan_id, tenant_id, warga_id, pemesan, atas_nama, sumber)
    SELECT gen_random_uuid(), k.id, h.id, k.tenant_id, w.id, w.nama, w.nama, 'daftar' FROM generate_series(1, p_jumlah);
    INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
    VALUES (replace(gen_random_uuid()::text, '-', ''), format('%s mendaftar dan ingin ikut patungan kurban: %s, %s slot', w.nama, h.nama, p_jumlah), now(), k.tenant_id);
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION public.dw_kurban_daftar(text), public.dw_kurban_simpan(text, uuid, jsonb), public.dw_kurban_atur(text, text, uuid, uuid, text),
  public.dw_kurban_ikut(text, uuid, uuid, text, boolean, text, text, text), public.dw_kurban_lihat(text), public.dw_kurban_niat(text, uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_kurban_daftar(text), public.dw_kurban_simpan(text, uuid, jsonb), public.dw_kurban_atur(text, text, uuid, uuid, text),
  public.dw_kurban_ikut(text, uuid, uuid, text, boolean, text, text, text), public.dw_kurban_lihat(text), public.dw_kurban_niat(text, uuid, integer, text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 3 | 6 | false
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('kurban', 'kurban_hewan', 'kurban_peserta')) AS tabel_harus_3,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_kurban\_%') AS fungsi_harus_6,
  (public.dw_kurban_lihat('00000000000000000000') ->> 'ada')::boolean AS kode_palsu_harus_false;
