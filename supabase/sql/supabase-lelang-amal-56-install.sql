-- =====================================================================
-- SQL 56: Lelang Amal, khusus komunitas jenis Masjid
--
-- Tiga tabel baru yang tertutup: lelang, barang yang dibutuhkan, dan kesanggupan jamaah.
-- Kesanggupan BUKAN uang: tidak ada fungsi di sini yang menulis saldo, transaksi, atau dompet.
-- "Sudah dibayar" dihitung dari transaksi yang memang tercatat (metadata.lelang_ikut_id),
-- jadi bila transaksinya dihapus, kesanggupannya otomatis kembali belum dibayar.
--
--   dw_lelang_daftar  -> anggota: daftar lelang + kesanggupan miliknya. Admin/bendahara: semua peserta.
--   dw_lelang_simpan  -> admin: membuat dan mengubah lelang.
--   dw_lelang_ikut    -> anggota menyanggupi untuk dirinya; admin/bendahara mencatat untuk orang lain.
--   dw_lelang_atur    -> tutup, buka, hapus lelang; batalkan atau terima berupa barang.
--   dw_lelang_lihat   -> halaman publik tanpa login. Nama dan nomor peserta tidak pernah dikirim.
--   dw_lelang_niat    -> pilihan pendaftar baru; baru dihitung setelah pengurus menyetujuinya bergabung.
--
-- Butuh SQL 23 dan 52. Aman dijalankan ulang. Pembatalan: supabase-lelang-amal-56-rollback.sql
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

CREATE TABLE IF NOT EXISTS danawarga_private.lelang (
  id          uuid PRIMARY KEY,
  tenant_id   text NOT NULL,
  kode        text NOT NULL UNIQUE CHECK (kode ~ '^[0-9a-f]{20}$'),
  judul       text NOT NULL CHECK (length(judul) BETWEEN 1 AND 80),
  keterangan  text NOT NULL DEFAULT '' CHECK (length(keterangan) <= 500),
  fund_id     text NOT NULL,
  batas       date,
  wa          text NOT NULL DEFAULT '' CHECK (wa = '' OR wa ~ '^62[0-9]{7,13}$'),
  dibuat_oleh text NOT NULL,
  dibuat_at   timestamptz NOT NULL DEFAULT now(),
  ditutup_at  timestamptz
);
CREATE INDEX IF NOT EXISTS lelang_tenant_idx ON danawarga_private.lelang (tenant_id, dibuat_at DESC);

CREATE TABLE IF NOT EXISTS danawarga_private.lelang_barang (
  id        uuid PRIMARY KEY,
  lelang_id uuid NOT NULL REFERENCES danawarga_private.lelang (id) ON DELETE CASCADE,
  nama      text NOT NULL CHECK (length(nama) BETWEEN 1 AND 60),
  satuan    text NOT NULL CHECK (length(satuan) BETWEEN 1 AND 20),
  jumlah    integer NOT NULL CHECK (jumlah BETWEEN 1 AND 1000000),
  harga     numeric NOT NULL CHECK (harga BETWEEN 1 AND 100000000000 AND harga = trunc(harga)),
  urut      integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS lelang_barang_lelang_idx ON danawarga_private.lelang_barang (lelang_id);

CREATE TABLE IF NOT EXISTS danawarga_private.lelang_ikut (
  id          uuid PRIMARY KEY,
  lelang_id   uuid NOT NULL REFERENCES danawarga_private.lelang (id) ON DELETE CASCADE,
  barang_id   uuid NOT NULL REFERENCES danawarga_private.lelang_barang (id) ON DELETE CASCADE,
  tenant_id   text NOT NULL,
  warga_id    text,
  nama        text NOT NULL CHECK (length(nama) BETWEEN 1 AND 100),
  hp          text NOT NULL DEFAULT '' CHECK (length(hp) <= 30),
  jumlah      integer NOT NULL CHECK (jumlah > 0),
  harga       numeric NOT NULL,          -- harga saat menyanggupi
  sumber      text NOT NULL CHECK (sumber IN ('jamaah', 'pengurus', 'daftar')),
  dibuat_oleh text,
  dibuat_at   timestamptz NOT NULL DEFAULT now(),
  barang_at   timestamptz,               -- diterima berupa barang, bukan uang
  batal_at    timestamptz
);
CREATE INDEX IF NOT EXISTS lelang_ikut_lelang_idx ON danawarga_private.lelang_ikut (lelang_id);

ALTER TABLE danawarga_private.lelang ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.lelang_barang ENABLE ROW LEVEL SECURITY;
ALTER TABLE danawarga_private.lelang_ikut ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.lelang, danawarga_private.lelang_barang, danawarga_private.lelang_ikut FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION danawarga_private.lelang_aktif(p_tenant text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = p_tenant AND s.jenis_komunitas = 'Masjid')
     AND NOT EXISTS (SELECT 1 FROM danawarga_private.komunitas_nonaktif n WHERE n.tenant_id = p_tenant)
$$;

-- Kesanggupan yang belum dibatalkan. sah = false: pendaftar yang belum disetujui bergabung.
CREATE OR REPLACE FUNCTION danawarga_private.lelang_peserta(p_tenant text)
RETURNS TABLE (id uuid, lelang_id uuid, barang_id uuid, warga_id text, nama text, hp text, jumlah integer, harga numeric,
               dibuat_at timestamptz, barang boolean, sah boolean, dibayar numeric, menunggu numeric)
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH bayar AS (
    SELECT t.metadata ->> 'lelang_ikut_id' AS ikut, sum(CASE t.jenis WHEN 'MASUK' THEN t.jumlah WHEN 'KELUAR' THEN -t.jumlah ELSE 0 END) AS total
      FROM public.transaksi t
     WHERE t.tenant_id = p_tenant AND t.metadata ? 'lelang_ikut_id' GROUP BY 1
  ), tunggu AS (
    SELECT x -> 'meta' ->> 'lelang_ikut_id' AS ikut, sum((x ->> 'nominal')::numeric) AS total
      FROM public.transfer_reports r,
           jsonb_array_elements(CASE WHEN jsonb_typeof(r.items) = 'array' THEN r.items ELSE '[]'::jsonb END) x
     WHERE r.tenant_id = p_tenant AND r.status = 'MENUNGGU_KONFIRMASI' AND x -> 'meta' ->> 'lelang_ikut_id' IS NOT NULL
       AND jsonb_typeof(x -> 'nominal') = 'number' GROUP BY 1
  )
  SELECT i.id, i.lelang_id, i.barang_id, i.warga_id, i.nama, i.hp, i.jumlah, i.harga, i.dibuat_at, i.barang_at IS NOT NULL,
         i.sumber <> 'daftar' OR EXISTS (SELECT 1 FROM public.memberships m
            WHERE m.tenant_id = i.tenant_id AND m.warga_id = i.warga_id AND m.aktif IS NOT FALSE
              AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')),
         greatest(coalesce(b.total, 0), 0), coalesce(t.total, 0)
    FROM danawarga_private.lelang_ikut i
    LEFT JOIN bayar b ON b.ikut = i.id::text
    LEFT JOIN tunggu t ON t.ikut = i.id::text
   WHERE i.tenant_id = p_tenant AND i.batal_at IS NULL
     -- Pendaftar yang ditolak pengurus tidak ikut tampil.
     AND (i.sumber <> 'daftar' OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.tenant_id = i.tenant_id AND m.warga_id = i.warga_id
            AND (m.aktif IS NOT FALSE OR m.status IN ('pending', 'pending_join')) AND coalesce(m.status, '') NOT IN ('rejected', 'ditolak')))
$$;

-- Isi satu lelang tanpa data orang. Dipakai daftar anggota dan halaman publik.
CREATE OR REPLACE FUNCTION danawarga_private.lelang_isi(p_lelang uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH l AS (SELECT * FROM danawarga_private.lelang WHERE id = p_lelang),
  p AS (SELECT p.* FROM l, danawarga_private.lelang_peserta(l.tenant_id) p WHERE p.lelang_id = l.id AND p.sah),
  b AS (
    SELECT b.*, coalesce((SELECT sum(p.jumlah) FROM p WHERE p.barang_id = b.id), 0) AS disanggupi,
           coalesce((SELECT sum(CASE WHEN p.barang THEN p.jumlah ELSE least(p.jumlah, floor(p.dibayar / p.harga)) END) FROM p WHERE p.barang_id = b.id), 0) AS diterima
      FROM danawarga_private.lelang_barang b WHERE b.lelang_id = p_lelang
  )
  SELECT jsonb_build_object(
    'kode', l.kode, 'judul', l.judul, 'keterangan', l.keterangan, 'batas', l.batas, 'wa', l.wa,
    'tutup', l.ditutup_at IS NOT NULL OR (l.batas IS NOT NULL AND l.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date),
    'uang', coalesce((SELECT sum(p.dibayar) FROM p), 0),
    'barang', coalesce((SELECT jsonb_agg(jsonb_build_object('id', b.id, 'nama', b.nama, 'satuan', b.satuan, 'jumlah', b.jumlah, 'harga', b.harga,
                'disanggupi', b.disanggupi, 'diterima', b.diterima) ORDER BY b.urut, b.id) FROM b), '[]'::jsonb))
  FROM l
$$;
REVOKE ALL ON FUNCTION danawarga_private.lelang_aktif(text), danawarga_private.lelang_peserta(text), danawarga_private.lelang_isi(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dw_lelang_daftar(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']);
  v_saya text[] := danawarga_rls.dw_my_warga_ids(p_tenant);
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.lelang_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  RETURN jsonb_build_object('ok', true, 'lelang', coalesce((
    SELECT jsonb_agg(danawarga_private.lelang_isi(l.id) || jsonb_build_object(
        'id', l.id, 'fund_id', l.fund_id, 'ditutup', l.ditutup_at IS NOT NULL,
        'ikut', coalesce((SELECT jsonb_agg(jsonb_build_object(
              'id', p.id, 'barang_id', p.barang_id, 'jumlah', p.jumlah, 'harga', p.harga, 'dibuat_at', p.dibuat_at,
              'barang', p.barang, 'sah', p.sah, 'dibayar', p.dibayar, 'menunggu', p.menunggu,
              'milikku', coalesce(p.warga_id = ANY (v_saya), false), 'nama', p.nama, 'warga_id', p.warga_id,
              'hp', CASE WHEN v_pengurus THEN coalesce(nullif(p.hp, ''),
                      (SELECT coalesce(w.hp2, '') FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = p.warga_id), '') ELSE '' END)
              ORDER BY p.dibuat_at DESC, p.id)
            FROM danawarga_private.lelang_peserta(p_tenant) p
           WHERE p.lelang_id = l.id AND (v_pengurus OR (p.sah AND p.warga_id = ANY (v_saya)))), '[]'::jsonb))
      ORDER BY l.dibuat_at DESC, l.id)
    FROM (SELECT * FROM danawarga_private.lelang x WHERE x.tenant_id = p_tenant ORDER BY x.dibuat_at DESC LIMIT 50) l), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.dw_lelang_simpan(p_tenant text, p_id uuid, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_lama  danawarga_private.lelang;
  v_fund  text := btrim(coalesce(p_data ->> 'fund_id', ''));
  v_judul text := btrim(coalesce(p_data ->> 'judul', ''));
  v_ket   text := btrim(coalesce(p_data ->> 'keterangan', ''));
  v_wa    text := btrim(coalesce(p_data ->> 'wa', ''));
  v_batas date;
  v_uuid  text := replace(gen_random_uuid()::text, '-', '');
  v_n     integer;
  x       record;
BEGIN
  IF danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.lelang_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  IF p_id IS NULL OR jsonb_typeof(p_data -> 'barang') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;
  v_n := jsonb_array_length(p_data -> 'barang');
  IF v_n NOT BETWEEN 1 AND 30 OR length(v_judul) NOT BETWEEN 1 AND 80 OR length(v_ket) > 500 OR (v_wa <> '' AND v_wa !~ '^62[0-9]{7,13}$') THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END IF;
  BEGIN
    v_batas := nullif(p_data ->> 'batas', '')::date;
  EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
  END;
  IF v_fund IN ('SP', 'JASA_ADMIN', 'BUNGA') OR v_fund LIKE 'FUND-%'
     OR NOT EXISTS (SELECT 1 FROM public.funds f WHERE f.tenant_id = p_tenant AND f.id = v_fund) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'dana');
  END IF;

  SELECT * INTO v_lama FROM danawarga_private.lelang WHERE id = p_id FOR UPDATE;
  IF v_lama.id IS NULL THEN
    INSERT INTO danawarga_private.lelang (id, tenant_id, kode, judul, keterangan, fund_id, batas, wa, dibuat_oleh)
    VALUES (p_id, p_tenant, left(v_uuid, 10) || right(v_uuid, 10), v_judul, v_ket, v_fund, v_batas, v_wa, danawarga_rls.dw_account_id());
  ELSIF v_lama.tenant_id <> p_tenant THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  ELSE
    IF v_lama.fund_id <> v_fund AND EXISTS (SELECT 1 FROM danawarga_private.lelang_ikut i WHERE i.lelang_id = p_id AND i.batal_at IS NULL) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'dana_terkunci');
    END IF;
    UPDATE danawarga_private.lelang SET judul = v_judul, keterangan = v_ket, fund_id = v_fund, batas = v_batas, wa = v_wa WHERE id = p_id;
  END IF;

  -- Barang yang sudah disanggupi tidak bisa dihapus atau dikurangi di bawah jumlah kesanggupannya.
  FOR x IN SELECT b.id, b.nama, sum(i.jumlah) AS dipakai FROM danawarga_private.lelang_barang b
             JOIN danawarga_private.lelang_ikut i ON i.barang_id = b.id AND i.batal_at IS NULL
            WHERE b.lelang_id = p_id GROUP BY b.id, b.nama LOOP
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_data -> 'barang') j WHERE j ->> 'id' = x.id::text AND (j ->> 'jumlah')::numeric >= x.dipakai) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0056', MESSAGE = 'barang_dipakai', DETAIL = x.nama;
    END IF;
  END LOOP;
  DELETE FROM danawarga_private.lelang_barang b WHERE b.lelang_id = p_id
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_data -> 'barang') j WHERE j ->> 'id' = b.id::text);
  INSERT INTO danawarga_private.lelang_barang AS b (id, lelang_id, nama, satuan, jumlah, harga, urut)
  SELECT (j ->> 'id')::uuid, p_id, btrim(j ->> 'nama'), btrim(j ->> 'satuan'), (j ->> 'jumlah')::integer, (j ->> 'harga')::numeric, urut
    FROM jsonb_array_elements(p_data -> 'barang') WITH ORDINALITY AS y(j, urut)
  ON CONFLICT (id) DO UPDATE SET nama = excluded.nama, satuan = excluded.satuan, jumlah = excluded.jumlah, harga = excluded.harga, urut = excluded.urut
   WHERE b.lelang_id = p_id;
  IF (SELECT count(*) FROM danawarga_private.lelang_barang b WHERE b.lelang_id = p_id) <> v_n THEN
    RAISE EXCEPTION USING ERRCODE = 'P0056', MESSAGE = 'tidak_sah';
  END IF;
  RETURN jsonb_build_object('ok', true, 'kode', (SELECT l.kode FROM danawarga_private.lelang l WHERE l.id = p_id));
EXCEPTION
  WHEN SQLSTATE 'P0056' THEN RETURN jsonb_build_object('ok', false, 'alasan', SQLERRM);
  WHEN check_violation OR not_null_violation OR invalid_text_representation OR numeric_value_out_of_range OR cardinality_violation THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
END $$;

-- p_id dibuat di HP: kiriman yang diulang karena sinyal putus tidak tercatat dua kali.
CREATE OR REPLACE FUNCTION public.dw_lelang_ikut(p_tenant text, p_id uuid, p_barang uuid, p_jumlah integer,
  p_orang_lain boolean DEFAULT false, p_nama text DEFAULT '', p_hp text DEFAULT '', p_warga text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_barang danawarga_private.lelang_barang;
  v_lelang danawarga_private.lelang;
  v_warga  text;
  v_nama   text := btrim(coalesce(p_nama, ''));
  v_sisa   numeric;
  v_ada    danawarga_private.lelang_ikut;
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE
     OR (p_orang_lain AND NOT danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara'])) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF NOT danawarga_private.lelang_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;
  IF p_id IS NULL OR p_jumlah IS NULL OR p_jumlah < 1 OR length(coalesce(p_hp, '')) > 30 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah'); END IF;

  -- Dikunci supaya dua orang yang menekan bersamaan tidak melebihi kebutuhan.
  SELECT b.* INTO v_barang FROM danawarga_private.lelang_barang b JOIN danawarga_private.lelang l ON l.id = b.lelang_id
   WHERE b.id = p_barang AND l.tenant_id = p_tenant FOR UPDATE OF b;
  IF v_barang.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  SELECT * INTO v_lelang FROM danawarga_private.lelang WHERE id = v_barang.lelang_id;

  SELECT * INTO v_ada FROM danawarga_private.lelang_ikut i WHERE i.id = p_id;
  IF v_ada.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', v_ada.tenant_id = p_tenant AND v_ada.barang_id = p_barang AND v_ada.dibuat_oleh = danawarga_rls.dw_account_id(), 'alasan', 'tidak_sah');
  END IF;
  IF v_lelang.ditutup_at IS NOT NULL OR (NOT p_orang_lain AND v_lelang.batas < (now() AT TIME ZONE 'Asia/Jakarta')::date) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'tutup');
  END IF;

  IF p_orang_lain THEN
    v_warga := nullif(btrim(coalesce(p_warga, '')), '');
    IF length(v_nama) NOT BETWEEN 1 AND 100
       OR (v_warga IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.warga w WHERE w.tenant_id = p_tenant AND w.id = v_warga)) THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
    END IF;
  ELSE
    SELECT w.id, left(coalesce(nullif(btrim(w.nama), ''), 'Jamaah'), 100) INTO v_warga, v_nama
      FROM public.memberships m JOIN public.warga w ON w.tenant_id = m.tenant_id AND w.id = m.warga_id
     WHERE m.tenant_id = p_tenant AND m.account_id = danawarga_rls.dw_account_id() AND m.aktif IS NOT FALSE LIMIT 1;
    IF v_warga IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
    IF (SELECT count(*) FROM danawarga_private.lelang_ikut i WHERE i.lelang_id = v_lelang.id AND i.warga_id = v_warga AND i.batal_at IS NULL) >= 50 THEN
      RETURN jsonb_build_object('ok', false, 'alasan', 'tidak_sah');
    END IF;
  END IF;

  SELECT v_barang.jumlah - coalesce(sum(p.jumlah), 0) INTO v_sisa
    FROM danawarga_private.lelang_peserta(p_tenant) p WHERE p.barang_id = p_barang AND p.sah;
  IF p_jumlah > v_sisa THEN RETURN jsonb_build_object('ok', false, 'alasan', 'sisa', 'sisa', greatest(v_sisa, 0)); END IF;

  INSERT INTO danawarga_private.lelang_ikut (id, lelang_id, barang_id, tenant_id, warga_id, nama, hp, jumlah, harga, sumber, dibuat_oleh)
  VALUES (p_id, v_lelang.id, p_barang, p_tenant, v_warga, v_nama, CASE WHEN p_orang_lain THEN btrim(coalesce(p_hp, '')) ELSE '' END,
          p_jumlah, v_barang.harga, CASE WHEN p_orang_lain THEN 'pengurus' ELSE 'jamaah' END, danawarga_rls.dw_account_id());
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_lelang_atur(p_tenant text, p_aksi text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_admin    boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']);
  v_pengurus boolean := danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']);
  v_uang     numeric;
  i          danawarga_private.lelang_ikut;
BEGIN
  IF danawarga_rls.dw_is_member(p_tenant) IS NOT TRUE THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
  IF NOT danawarga_private.lelang_aktif(p_tenant) THEN RETURN jsonb_build_object('ok', false, 'alasan', 'bukan_masjid'); END IF;

  IF p_aksi IN ('tutup', 'buka', 'hapus') THEN
    IF NOT v_admin THEN RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak'); END IF;
    PERFORM 1 FROM danawarga_private.lelang l WHERE l.id = p_id AND l.tenant_id = p_tenant FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
    IF p_aksi = 'hapus' THEN
      IF EXISTS (SELECT 1 FROM danawarga_private.lelang_ikut x WHERE x.lelang_id = p_id AND x.batal_at IS NULL) THEN
        RETURN jsonb_build_object('ok', false, 'alasan', 'ada_peserta');
      END IF;
      DELETE FROM danawarga_private.lelang WHERE id = p_id;
    ELSE
      UPDATE danawarga_private.lelang SET ditutup_at = CASE p_aksi WHEN 'tutup' THEN now() END WHERE id = p_id;
    END IF;
    RETURN jsonb_build_object('ok', true);
  END IF;

  SELECT * INTO i FROM danawarga_private.lelang_ikut x WHERE x.id = p_id AND x.tenant_id = p_tenant FOR UPDATE;
  IF i.id IS NULL OR p_aksi NOT IN ('batal', 'barang', 'barang_urung') THEN RETURN jsonb_build_object('ok', false, 'alasan', 'hilang'); END IF;
  IF NOT v_pengurus AND (p_aksi <> 'batal' OR (i.warga_id = ANY (danawarga_rls.dw_my_warga_ids(p_tenant))) IS NOT TRUE) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'ditolak');
  END IF;
  IF p_aksi = 'barang_urung' THEN
    UPDATE danawarga_private.lelang_ikut SET barang_at = NULL WHERE id = p_id;
    RETURN jsonb_build_object('ok', true);
  END IF;
  SELECT p.dibayar + p.menunggu INTO v_uang FROM danawarga_private.lelang_peserta(p_tenant) p WHERE p.id = p_id;
  IF v_uang > 0 THEN RETURN jsonb_build_object('ok', false, 'alasan', 'sudah_bayar'); END IF;
  IF p_aksi = 'barang' THEN
    UPDATE danawarga_private.lelang_ikut SET barang_at = coalesce(barang_at, now()) WHERE id = p_id AND batal_at IS NULL;
  ELSIF i.barang_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'sudah_bayar');
  ELSE
    UPDATE danawarga_private.lelang_ikut SET batal_at = coalesce(batal_at, now()) WHERE id = p_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.dw_lelang_lihat(p_kode text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  l danawarga_private.lelang;
  v_ref text;
  v_nama text;
  v_sebutan text;
BEGIN
  IF p_kode IS NULL OR p_kode !~ '^[0-9a-f]{20}$' THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT * INTO l FROM danawarga_private.lelang x WHERE x.kode = p_kode;
  IF l.id IS NULL OR NOT danawarga_private.lelang_aktif(l.tenant_id) THEN RETURN jsonb_build_object('ada', false); END IF;
  SELECT nullif(btrim(s.nama_komunitas), ''), nullif(btrim(to_jsonb(s) ->> 'sebutan_anggota'), '') INTO v_nama, v_sebutan
    FROM public.settings s WHERE s.tenant_id = l.tenant_id LIMIT 1;
  -- Pengundang untuk tombol "Gabung": pembuat lelang, atau admin lain bila ia sudah tidak aktif.
  SELECT m.warga_id INTO v_ref FROM public.memberships m
   WHERE m.tenant_id = l.tenant_id AND m.warga_id IS NOT NULL AND m.aktif IS NOT FALSE AND 'admin' = ANY (m.roles)
     AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak')
   ORDER BY (m.account_id = l.dibuat_oleh) DESC, m.warga_id LIMIT 1;
  RETURN danawarga_private.lelang_isi(l.id) || jsonb_build_object('ada', true, 'nama', coalesce(v_nama, 'Masjid'),
    'sebutan', coalesce(v_sebutan, 'Jamaah'), 'tenant', l.tenant_id, 'ref', v_ref);
END $$;

-- Dipanggil tepat setelah mendaftar lewat link lelang. Jawabannya selalu sama supaya tidak bisa dipakai
-- menebak username; yang tercatat hanya bila pendaftarannya memang baru saja masuk di masjid ini.
CREATE OR REPLACE FUNCTION public.dw_lelang_niat(p_kode text, p_barang uuid, p_jumlah integer, p_username text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  l danawarga_private.lelang;
  b danawarga_private.lelang_barang;
  w record;
BEGIN
  SELECT * INTO l FROM danawarga_private.lelang x WHERE x.kode = p_kode AND x.ditutup_at IS NULL;
  SELECT * INTO b FROM danawarga_private.lelang_barang x WHERE x.id = p_barang AND x.lelang_id = l.id;
  IF b.id IS NULL OR p_jumlah IS NULL OR p_jumlah NOT BETWEEN 1 AND b.jumlah OR NOT danawarga_private.lelang_aktif(l.tenant_id) THEN
    RETURN jsonb_build_object('ok', true);
  END IF;
  SELECT g.id, left(coalesce(nullif(btrim(g.nama), ''), 'Jamaah'), 100) AS nama INTO w
    FROM public.warga g JOIN public.memberships m ON m.tenant_id = g.tenant_id AND m.warga_id = g.id
   WHERE g.tenant_id = l.tenant_id AND g.hp = btrim(coalesce(p_username, '')) AND g.status = 'pending_join'
     AND m.status = 'pending_join' AND m.joined_at > now() - interval '15 minutes' LIMIT 1;
  IF w.id IS NULL THEN RETURN jsonb_build_object('ok', true); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_lelang_niat:' || w.id || p_barang::text));
  IF NOT EXISTS (SELECT 1 FROM danawarga_private.lelang_ikut i WHERE i.barang_id = p_barang AND i.warga_id = w.id AND i.batal_at IS NULL) THEN
    INSERT INTO danawarga_private.lelang_ikut (id, lelang_id, barang_id, tenant_id, warga_id, nama, jumlah, harga, sumber)
    VALUES (gen_random_uuid(), l.id, b.id, l.tenant_id, w.id, w.nama, p_jumlah, b.harga, 'daftar');
    INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
    VALUES (replace(gen_random_uuid()::text, '-', ''), format('%s mendaftar dan ingin ikut Lelang Amal: %s %s %s', w.nama, b.nama, p_jumlah, b.satuan), now(), l.tenant_id);
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION public.dw_lelang_daftar(text), public.dw_lelang_simpan(text, uuid, jsonb), public.dw_lelang_atur(text, text, uuid),
  public.dw_lelang_ikut(text, uuid, uuid, integer, boolean, text, text, text), public.dw_lelang_lihat(text), public.dw_lelang_niat(text, uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dw_lelang_daftar(text), public.dw_lelang_simpan(text, uuid, jsonb), public.dw_lelang_atur(text, text, uuid),
  public.dw_lelang_ikut(text, uuid, uuid, integer, boolean, text, text, text), public.dw_lelang_lihat(text), public.dw_lelang_niat(text, uuid, integer, text) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 3 | 6 | false
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'danawarga_private' AND tablename IN ('lelang', 'lelang_barang', 'lelang_ikut')) AS tabel_harus_3,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'dw\_lelang\_%') AS fungsi_harus_6,
  (public.dw_lelang_lihat('00000000000000000000') ->> 'ada')::boolean AS kode_palsu_harus_false;
