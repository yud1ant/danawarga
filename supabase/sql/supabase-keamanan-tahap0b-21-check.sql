-- SQL 21 (cek): hanya membaca. Jalankan SATU query per kali (tempel satu, Run).

-- A) SESUDAH install: 6 tabel tak terpakai tidak punya policy lagi (harapan: 0 baris).
SELECT c.relname, pol.polname
  FROM pg_policy pol JOIN pg_class c ON c.oid = pol.polrelid
 WHERE c.relname IN ('notification_broadcasts', 'notification_broadcast_targets', 'arisan_history',
                     'arisan_participants', 'platform_donations', 'super_settings');

-- B) SESUDAH install: anon tidak bisa hapus, tapi masih bisa baca/tambah/ubah
--    (harapan: semua bisa_hapus = false; bisa_baca/tambah/ubah = true).
SELECT t AS tabel,
       has_table_privilege('anon', 'public.' || t, 'DELETE') AS bisa_hapus,
       has_table_privilege('anon', 'public.' || t, 'SELECT') AS bisa_baca,
       has_table_privilege('anon', 'public.' || t, 'INSERT') AS bisa_tambah,
       has_table_privilege('anon', 'public.' || t, 'UPDATE') AS bisa_ubah
  FROM unnest(ARRAY['accounts', 'memberships', 'komunitas', 'settings', 'funds', 'warga']) AS t;

-- C) SESUDAH install: 3 trigger kunci terpasang (harapan: 3 baris).
SELECT c.relname AS tabel, t.tgname AS trigger_name
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
 WHERE t.tgname IN ('aa_lock_membership_identity', 'aa_lock_account_identity', 'aa_lock_warga_tenant')
 ORDER BY 1;

-- D) Saldo tidak terpengaruh: harus sama dengan sebelum install.
SELECT tenant_id, count(*) AS dompet, sum(saldo) AS total_saldo
  FROM public.funds
 GROUP BY tenant_id
 ORDER BY tenant_id;
