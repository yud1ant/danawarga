-- SQL 48: warga yang sudah nonaktif, akses loginnya ikut ditutup.
--
-- Sisa versi aplikasi lama: data warga sudah nonaktif, tetapi keanggotaannya (memberships)
-- masih aktif sehingga masih bisa login. Versi sekarang sudah menutup keduanya sekaligus.
--
-- Hanya mengubah memberships.aktif. Saldo, transaksi, pinjaman, tabungan, dan data warga
-- tidak disentuh. Aman dijalankan berulang. Kalau warga diaktifkan lagi oleh admin dari
-- form warga, aksesnya terbuka lagi.

BEGIN;

DO $$
DECLARE
  v_pengurus integer;
  v_jumlah integer;
BEGIN
  SELECT count(*) FILTER (WHERE m.roles && ARRAY['admin', 'bendahara']::text[]), count(*)
    INTO v_pengurus, v_jumlah
    FROM public.memberships m
    JOIN public.warga w ON w.id = m.warga_id AND w.tenant_id = m.tenant_id
   WHERE w.aktif = false AND m.aktif IS NOT FALSE
     AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join');

  -- Penjaga: jangan sampai komunitas kehilangan pengurus, dan jangan berjalan bila jumlahnya janggal.
  IF v_pengurus > 0 THEN
    RAISE EXCEPTION 'Berhenti: ada % admin/bendahara yang datanya nonaktif. Periksa dulu.', v_pengurus;
  END IF;
  IF v_jumlah > 20 THEN
    RAISE EXCEPTION 'Berhenti: % warga akan ditutup, lebih banyak dari perkiraan. Periksa dulu.', v_jumlah;
  END IF;

  UPDATE public.memberships m
     SET aktif = false
    FROM public.warga w
   WHERE w.id = m.warga_id AND w.tenant_id = m.tenant_id
     AND w.aktif = false AND m.aktif IS NOT FALSE
     AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join');
END $$;

COMMIT;

SELECT 'Warga nonaktif yang masih bisa login (harus 0)' AS cek,
       count(*) AS jumlah
  FROM public.memberships m
  JOIN public.warga w ON w.id = m.warga_id AND w.tenant_id = m.tenant_id
 WHERE w.aktif = false AND m.aktif IS NOT FALSE
   AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join');
