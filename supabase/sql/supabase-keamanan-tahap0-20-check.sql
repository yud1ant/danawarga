-- SQL 20 (cek): jalankan per bagian di SQL Editor. Hanya membaca, tidak mengubah apa pun.

-- 1) SEBELUM install: kondisi awal.
--    Harapan 18 Des: komunitas_n = 65, admin_default = 65, bend_default = 65, lain = 0.
SELECT count(*)                                                         AS komunitas_n,
       count(*) FILTER (WHERE admin_pass = 'admin')                     AS admin_default,
       count(*) FILTER (WHERE bendahara_pass = 'bendahara')             AS bend_default,
       count(*) FILTER (WHERE admin_pass NOT IN ('admin')
                           OR bendahara_pass NOT IN ('bendahara'))      AS lain
  FROM public.komunitas;

-- 2) SESUDAH install: kolom sudah kosong, nilai bawaan hilang, trigger terpasang.
--    Harapan: masih_terisi = 0, kedua default NULL, 4 trigger ada.
SELECT count(*) FILTER (WHERE admin_pass IS NOT NULL OR bendahara_pass IS NOT NULL) AS masih_terisi
  FROM public.komunitas;

SELECT column_name, column_default
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'komunitas'
   AND column_name IN ('admin_pass', 'bendahara_pass');

SELECT c.relname AS tabel, t.tgname AS trigger_name
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
 WHERE t.tgname IN ('aa_blank_legacy_pass', 'zz_audit_memberships', 'zz_audit_warga', 'zz_audit_funds')
 ORDER BY 1;

-- 3) Uji audit: di aplikasi, ubah peran satu warga uji (mis. tambah lalu hapus peran koordinator),
--    lalu lihat catatan terbaru. Harapan: ada baris tabel 'memberships'/'warga' operasi UPDATE
--    dengan perubahan roles lama -> baru, peran_db = 'anon'.
SELECT id, dicatat_pada, tabel, operasi, tenant_id, row_id, perubahan, peran_db, klien ->> 'x_client_info' AS klien
  FROM danawarga_private.audit_log
 ORDER BY id DESC
 LIMIT 20;

-- 4) Saldo tidak terpengaruh: bandingkan dengan hasil yang sama SEBELUM install (harus identik).
SELECT tenant_id, count(*) AS dompet, sum(saldo) AS total_saldo
  FROM public.funds
 GROUP BY tenant_id
 ORDER BY tenant_id;

-- 5) Pantauan rutin: perubahan peran admin/bendahara 7 hari terakhir.
SELECT dicatat_pada, tabel, operasi, tenant_id, row_id, perubahan -> 'roles' AS roles, peran_db, klien
  FROM danawarga_private.audit_log
 WHERE tabel IN ('memberships', 'warga')
   AND perubahan ? 'roles'
   AND perubahan::text ~ '(admin|bendahara)'
   AND dicatat_pada > now() - interval '7 days'
 ORDER BY dicatat_pada DESC;

-- 6) Ukuran log (perkiraan baris per tabel per hari, 7 hari terakhir).
SELECT date_trunc('day', dicatat_pada) AS hari, tabel, count(*)
  FROM danawarga_private.audit_log
 WHERE dicatat_pada > now() - interval '7 days'
 GROUP BY 1, 2 ORDER BY 1 DESC, 2;

-- 7) Bersih-bersih (OPSIONAL, ini MENGHAPUS): simpan 180 hari saja. Jalankan hanya bila log sudah besar.
-- DELETE FROM danawarga_private.audit_log WHERE dicatat_pada < now() - interval '180 days';
