-- =====================================================================
-- DANAWARGA - Fase A keamanan password: CEK STATUS (read-only, aman kapan saja)
-- Tidak mengubah data apa pun dan tidak menampilkan password/hash.
-- =====================================================================
SELECT
  (SELECT count(*) FROM public.accounts)                                        AS jumlah_akun,
  (SELECT count(*) FROM danawarga_private.credentials)                          AS jumlah_hash,
  (SELECT count(*) FROM public.accounts a
     WHERE NOT EXISTS (SELECT 1 FROM danawarga_private.credentials c
                        WHERE c.username = a.username))                         AS akun_tanpa_hash,
  (SELECT count(*) FROM danawarga_private.credentials
     WHERE password_hash LIKE '$2_$08$%')                                       AS hash_cost8_belum_login,
  (SELECT count(*) FROM public.accounts WHERE password IS NOT NULL)             AS akun_masih_teks_biasa,
  (SELECT count(*) FROM public.warga WHERE password IS NOT NULL)                AS warga_masih_teks_biasa,
  (SELECT count(*) FROM public.super_admin_auth
     WHERE password_hash NOT LIKE '$2_$%')                                      AS superadmin_belum_hash,
  (SELECT count(*) FROM danawarga_private.login_attempts
     WHERE locked_until > now())                                                AS akun_sedang_terkunci,
  (SELECT strip_plaintext FROM danawarga_private.password_settings)             AS sudah_finalize,
  (SELECT count(*) FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'super_admin_auth')            AS policy_superadmin_tersisa;
