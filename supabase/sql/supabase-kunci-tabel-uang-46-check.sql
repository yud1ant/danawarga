-- SQL 46 cek: siapa yang sudah siap dikunci. HANYA MEMBACA.
-- Baris per komunitas yang ada transaksi 90 hari terakhir atau kuncinya sudah nyala.
-- "belum" harus 0 untuk admin & bendahara sebelum saklar komunitas itu dinyalakan.
WITH kartu AS (
  SELECT DISTINCT raw_app_meta_data ->> 'account_id' AS acc FROM auth.users
   WHERE raw_app_meta_data ->> 'account_id' IS NOT NULL
), anggota AS (
  SELECT m.tenant_id, m.roles, (k.acc IS NOT NULL) AS punya
    FROM public.memberships m LEFT JOIN kartu k ON k.acc = m.account_id
   WHERE danawarga_private.kunci_uang_aktif(m.status, m.aktif)
), aktif AS (
  SELECT tenant_id, count(*) AS n FROM public.transaksi
   WHERE created_at > now() - interval '90 days' GROUP BY 1
)
SELECT k.nama AS komunitas, k.id AS id_komunitas,
       CASE WHEN danawarga_private.kunci_uang_nyala(k.id) THEN 'NYALA' ELSE 'mati' END AS kunci,
       coalesce(max(t.n), 0) AS transaksi_90_hari,
       count(*) FILTER (WHERE a.roles && ARRAY['admin', 'bendahara'] AND a.punya) AS pengurus_siap,
       count(*) FILTER (WHERE a.roles && ARRAY['admin', 'bendahara'] AND NOT a.punya) AS pengurus_belum,
       count(*) FILTER (WHERE a.roles && ARRAY['koordinator', 'kolektor'] AND a.punya) AS koordinator_siap,
       count(*) FILTER (WHERE a.roles && ARRAY['koordinator', 'kolektor'] AND NOT a.punya) AS koordinator_belum
  FROM public.komunitas k
  LEFT JOIN aktif t ON t.tenant_id = k.id
  LEFT JOIN anggota a ON a.tenant_id = k.id
 WHERE t.n > 0 OR danawarga_private.kunci_uang_nyala(k.id)
 GROUP BY k.id, k.nama
 ORDER BY transaksi_90_hari DESC, k.nama;
