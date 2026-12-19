-- Pengecekan SQL 23 (Fase B Tahap 2A, kamera pengawas). Semua query hanya membaca.
-- Jalankan per bagian.

-- 1. Terpasang? (harapan: 30 trigger, 5 fungsi bantu, 30 baris saklar)
SELECT (SELECT count(*) FROM pg_trigger WHERE tgname = 'zz_fase_b_shadow') AS trigger_kamera,
       (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'danawarga_rls') AS fungsi_bantu,
       (SELECT count(*) FROM danawarga_private.fase_b_legacy) AS saklar;

-- 2. Ringkasan hari ini: siapa menulis apa, dan putusannya.
SELECT tabel, operasi, peran, putusan, alasan, jalur, jumlah, terakhir
  FROM danawarga_private.fase_b_shadow_stats
 WHERE hari = current_date
 ORDER BY peran, putusan DESC, jumlah DESC;

-- 3. PENTING: penulisan ber-kartu yang akan DITOLAK aturan Tahap 3 (7 hari terakhir).
--    Setiap baris di sini = aturan perlu diperbaiki atau fitur perlu diubah sebelum Tahap 3.
SELECT tabel, operasi, alasan, kolom_berubah, jalur, build, count(*) AS kali, max(dicatat_pada) AS terakhir
  FROM danawarga_private.fase_b_shadow_detail
 WHERE dicatat_pada > now() - interval '7 days'
 GROUP BY 1, 2, 3, 4, 5, 6
 ORDER BY kali DESC;

-- 4. Kesiapan: porsi penulisan ber-kartu vs anon per hari (tanpa noop).
SELECT hari,
       sum(jumlah) FILTER (WHERE peran = 'kartu')               AS kartu,
       sum(jumlah) FILTER (WHERE peran = 'anon')                AS anon,
       sum(jumlah) FILTER (WHERE peran = 'kartu' AND putusan = 'tolak') AS kartu_ditolak,
       sum(jumlah) FILTER (WHERE putusan = 'noop')              AS noop_simpan_ulang,
       sum(jumlah) FILTER (WHERE putusan = 'error')             AS error_kamera
  FROM danawarga_private.fase_b_shadow_stats
 GROUP BY hari ORDER BY hari DESC;

-- 5. Error kamera (harapan: kosong). Kamera tidak pernah menggagalkan simpanan,
--    tapi error berarti penilaian untuk baris itu tidak tercatat.
SELECT * FROM danawarga_private.fase_b_shadow_stats WHERE putusan = 'error' ORDER BY terakhir DESC;

-- 6. Saldo tetap (bandingkan dengan angka sebelum SQL 23).
SELECT count(*) AS dompet, sum(saldo) AS total_saldo FROM public.funds;

-- 7. (Opsional, bersih-bersih) hapus catatan lebih dari 60 hari:
-- DELETE FROM danawarga_private.fase_b_shadow_stats  WHERE hari < current_date - 60;
-- DELETE FROM danawarga_private.fase_b_shadow_detail WHERE dicatat_pada < now() - interval '60 days';
