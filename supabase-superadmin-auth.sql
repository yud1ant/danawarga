-- ============================================================
-- SuperAdmin Auth Table
-- Menggantikan hardcoded credentials di client bundle
-- ============================================================

-- 1. Buat tabel super_admin_auth
CREATE TABLE IF NOT EXISTS super_admin_auth (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  aktif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Insert SuperAdmin default (plain text sementara, harus di-hash nanti)
--    Password: superadmin → akan di-compare di client dengan bcryptjs
--    Untuk keamanan, ganti password_hash ini dengan bcrypt hash setelah login pertama.
INSERT INTO super_admin_auth (id, username, password_hash, aktif)
VALUES ('sa-default', 'danawarga', 'superadmin', true)
ON CONFLICT (username) DO NOTHING;

-- 3. RLS: Hanya bisa SELECT (read-only dari client)
ALTER TABLE super_admin_auth ENABLE ROW LEVEL SECURITY;

-- Policy: Siapapun bisa membaca (untuk login check)
-- Tapi TIDAK bisa INSERT/UPDATE/DELETE dari client
CREATE POLICY "Allow read for login" ON super_admin_auth
  FOR SELECT USING (true);

-- Tidak ada policy untuk INSERT/UPDATE/DELETE
-- Artinya hanya service_role key (server-side) yang bisa modify

-- ============================================================
-- CATATAN PENTING:
-- 
-- Setelah menjalankan SQL ini di Supabase Dashboard:
-- 1. Login ke SuperAdmin panel dengan danawarga/superadmin
-- 2. Segera ganti password via Supabase Dashboard (SQL Editor):
--
--    UPDATE super_admin_auth 
--    SET password_hash = '$2a$12$...(bcrypt hash)...'
--    WHERE username = 'danawarga';
--
-- Untuk generate bcrypt hash, gunakan:
--    node -e "require('bcryptjs').hash('PASSWORD_BARU', 12).then(console.log)"
-- ============================================================
