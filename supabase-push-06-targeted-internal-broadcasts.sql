-- Tambahan untuk notifikasi internal yang hanya muncul ke warga tertentu.
-- Jalankan sekali di Supabase SQL Editor sebelum deploy Edge Function terbaru.

ALTER TABLE broadcasts
ADD COLUMN IF NOT EXISTS target_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_broadcasts_target_user_ids
ON broadcasts USING GIN (target_user_ids);

COMMENT ON COLUMN broadcasts.target_user_ids IS
'Daftar id warga untuk notifikasi internal bertarget. Kosong berarti mengikuti kolom target.';
