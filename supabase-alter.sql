-- ═══════════════════════════════════════════════════════════════
-- DanaWargaX — ALTER TABLE Script (v2)
-- Jalankan ini di Supabase SQL Editor jika table sudah ada
-- Tanggal: 2026-04-30
-- ═══════════════════════════════════════════════════════════════

-- ── 1. WARGA ──────────────────────────────────────────────────
ALTER TABLE warga ADD COLUMN IF NOT EXISTS hp2 TEXT DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS alamat TEXT DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS dawis TEXT DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS foto TEXT DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS nama_tabungan TEXT DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS target_nominal NUMERIC DEFAULT 0;
ALTER TABLE warga ADD COLUMN IF NOT EXISTS penabung_external BOOLEAN DEFAULT false;
ALTER TABLE warga ADD COLUMN IF NOT EXISTS custom_values JSONB DEFAULT '{}';

-- ── 2. KOMUNITAS ──────────────────────────────────────────────
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS nama TEXT DEFAULT 'Komunitas';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS alamat TEXT DEFAULT '';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS admin_nama TEXT DEFAULT '';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS admin_hp TEXT DEFAULT '';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS logo_url TEXT DEFAULT '';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS sebutan_anggota TEXT DEFAULT 'Warga';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS sebutan_dana TEXT DEFAULT 'Dana';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS iuran_wajib NUMERIC DEFAULT 0;
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS iuran_opsional NUMERIC DEFAULT 0;
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS admin_pass TEXT DEFAULT 'admin';
ALTER TABLE komunitas ADD COLUMN IF NOT EXISTS bendahara_pass TEXT DEFAULT 'bendahara';

-- Template ucapan ulang tahun otomatis
ALTER TABLE settings ADD COLUMN IF NOT EXISTS birthday_template TEXT DEFAULT 'Selamat ulang tahun untuk {nama}. Semoga sehat, berkah, dan selalu guyub bersama warga.';

-- ── 3. FUNDS ──────────────────────────────────────────────────
ALTER TABLE funds ADD COLUMN IF NOT EXISTS nama TEXT DEFAULT '';
ALTER TABLE funds ADD COLUMN IF NOT EXISTS saldo NUMERIC DEFAULT 0;
ALTER TABLE funds ADD COLUMN IF NOT EXISTS tipe TEXT DEFAULT 'REGULER';

-- ── 4. TRANSAKSI ──────────────────────────────────────────────
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS tanggal TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS deskripsi TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS jumlah NUMERIC DEFAULT 0;
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS tipe TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS dana_id TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS dana_nama TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT '';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS created_by TEXT DEFAULT '';

-- ── 5. LOANS ──────────────────────────────────────────────────
ALTER TABLE loans ADD COLUMN IF NOT EXISTS jumlah NUMERIC DEFAULT 0;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS sisa NUMERIC DEFAULT 0;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS alasan TEXT DEFAULT '';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS penjamin_id TEXT DEFAULT '';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS proporsi_dana JSONB DEFAULT '{}';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS approved_at TEXT DEFAULT '';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS approved_by TEXT DEFAULT '';

-- ── 6. PAYMENTS ───────────────────────────────────────────────
ALTER TABLE payments ADD COLUMN IF NOT EXISTS loan_id TEXT DEFAULT '';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS jumlah NUMERIC DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS tanggal TEXT DEFAULT '';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS keterangan TEXT DEFAULT '';

-- ── 7. WITHDRAWALS ────────────────────────────────────────────
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS warga_id TEXT DEFAULT '';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS jumlah NUMERIC DEFAULT 0;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS tanggal TEXT DEFAULT '';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';

-- ── 8. ARISAN ─────────────────────────────────────────────────
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS nama TEXT DEFAULT '';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS iuran NUMERIC DEFAULT 0;
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS jadwal TEXT DEFAULT '';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'aktif';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS creator_id TEXT DEFAULT '';

-- ── 9. ARISAN_PARTICIPANTS ────────────────────────────────────
ALTER TABLE arisan_participants ADD COLUMN IF NOT EXISTS arisan_id TEXT DEFAULT '';
ALTER TABLE arisan_participants ADD COLUMN IF NOT EXISTS warga_id TEXT DEFAULT '';

-- ── 10. ARISAN_HISTORY ────────────────────────────────────────
ALTER TABLE arisan_history ADD COLUMN IF NOT EXISTS arisan_id TEXT DEFAULT '';
ALTER TABLE arisan_history ADD COLUMN IF NOT EXISTS winner_id TEXT DEFAULT '';
ALTER TABLE arisan_history ADD COLUMN IF NOT EXISTS tanggal TEXT DEFAULT '';
ALTER TABLE arisan_history ADD COLUMN IF NOT EXISTS putaran INTEGER DEFAULT 0;

-- ── 11. KATA_WARGA ────────────────────────────────────────────
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS sender_id TEXT DEFAULT '';
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS pesan TEXT DEFAULT '';
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT 'umum';
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS parent_id TEXT DEFAULT '';
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS likes JSONB DEFAULT '[]';

-- ── 12. NOMOR_PENTING ─────────────────────────────────────────
ALTER TABLE nomor_penting ADD COLUMN IF NOT EXISTS nama TEXT DEFAULT '';
ALTER TABLE nomor_penting ADD COLUMN IF NOT EXISTS hp TEXT DEFAULT '';
ALTER TABLE nomor_penting ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT '';
ALTER TABLE nomor_penting ADD COLUMN IF NOT EXISTS creator_id TEXT DEFAULT '';

-- ── 13. BROADCASTS ────────────────────────────────────────────
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS judul TEXT DEFAULT '';
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS isi TEXT DEFAULT '';
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS target TEXT DEFAULT 'all';
ALTER TABLE broadcasts ADD COLUMN IF NOT EXISTS creator_id TEXT DEFAULT '';

-- ── 14. POLLING ───────────────────────────────────────────────
ALTER TABLE polling ADD COLUMN IF NOT EXISTS pertanyaan TEXT DEFAULT '';
ALTER TABLE polling ADD COLUMN IF NOT EXISTS opsi JSONB DEFAULT '[]';
ALTER TABLE polling ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'aktif';
ALTER TABLE polling ADD COLUMN IF NOT EXISTS creator_id TEXT DEFAULT '';

-- ── 15. FAMILY_GROUPS ─────────────────────────────────────────
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS nama TEXT DEFAULT '';
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS kepala_keluarga_id TEXT DEFAULT '';
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS anggota JSONB DEFAULT '[]';
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS alamat TEXT DEFAULT '';
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS rt TEXT DEFAULT '';
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS rw TEXT DEFAULT '';

-- ── 16. ADMIN_NOTIFS ──────────────────────────────────────────
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS tipe TEXT DEFAULT '';
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS pesan TEXT DEFAULT '';
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS data JSONB DEFAULT '{}';
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS dibaca BOOLEAN DEFAULT false;
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS isNew BOOLEAN DEFAULT true;
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS judul TEXT DEFAULT '';
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS isi TEXT DEFAULT '';
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS waktu TIMESTAMPTZ DEFAULT now();

-- ── 17. TRANSFER_REPORTS ──────────────────────────────────────
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS from_nama TEXT DEFAULT '';
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS to_nama TEXT DEFAULT '';
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS jumlah NUMERIC DEFAULT 0;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS keterangan TEXT DEFAULT '';
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS waktu TIMESTAMPTZ DEFAULT now();

-- ═══════════════════════════════════════════════════════════════
-- SELESAI! Semua kolom sudah ditambahkan.
-- ═══════════════════════════════════════════════════════════════
