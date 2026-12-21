-- SQL 28 cek: hanya membaca. Harapan: 1 baris, terpasang = true, mode = 'tolak'.
SELECT EXISTS (
         SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
         WHERE c.relname = 'warga' AND t.tgname = 'aa_lock_warga_tenant' AND NOT t.tgisinternal
       ) AS terpasang,
       CASE WHEN p.prosrc ILIKE '%RAISE EXCEPTION%' THEN 'tolak' ELSE 'diam-diam (SQL 21)' END AS mode
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'danawarga_private' AND p.proname = 'lock_warga_tenant';
