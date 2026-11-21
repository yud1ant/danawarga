-- ═══════════════════════════════════════════════════════════════
-- DanaWargaX — FIX MISSING COLUMNS (v3)
-- Jalankan ini di Supabase Dashboard → SQL Editor
-- Tanggal: 2026-04-30
-- Fix: kolom yang hilang menyebabkan 400 Bad Request saat sync
-- ═══════════════════════════════════════════════════════════════

-- ── TRANSAKSI ─────────────────────────────────────────────────
-- Error: "Could not find the 'bukti' column of 'transaksi' in the schema cache"
-- Kolom yang dipakai appStore tapi belum ada di Supabase:
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS jenis_txn TEXT;
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS jenis TEXT;          -- 'MASUK' / 'KELUAR'
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS dana TEXT;           -- fund id (SP, LL, dll)
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS keterangan TEXT;
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS warga_id TEXT;
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS jenis_simpanan TEXT DEFAULT 'reguler';
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS bulan TEXT;
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS bukti TEXT;          -- base64 bukti transfer
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS talangan JSONB;      -- {type, source}
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS metode TEXT DEFAULT 'cash';

-- ── PAYMENTS ──────────────────────────────────────────────────
-- Kolom yang dipakai appStore.addPayment():
ALTER TABLE payments ADD COLUMN IF NOT EXISTS jumlah_bayar DECIMAL DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS admin_fee_bayar DECIMAL DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS total_bayar DECIMAL DEFAULT 0;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS bukti TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS warga_id TEXT;

-- ── WITHDRAWALS ───────────────────────────────────────────────
-- Kolom yang dipakai appStore.submitWithdrawal():
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS nama TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS nama_penarik TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS keterangan TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS metode TEXT DEFAULT 'cash';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS nama_rek TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS no_rek TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS bank TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS allocation JSONB DEFAULT '[]';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS tanggal_approve DATE;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS tanggal_dicairkan DATE;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS bukti_admin TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS alasan_tolak TEXT;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS tanggal_ditolak DATE;

-- ── LOANS ─────────────────────────────────────────────────────
-- Kolom tambahan yang dipakai:
ALTER TABLE loans ADD COLUMN IF NOT EXISTS alasan_tolak TEXT;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS tanggal_ditolak DATE;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS tanggal_dicairkan DATE;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS bukti_pencairan TEXT;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS admin_fee_lunas BOOLEAN DEFAULT false;

-- ── TRANSFER_REPORTS ──────────────────────────────────────────
-- Kolom dari appStore (loan status) + TransferPaymentPage (bayar iuran/simpanan):
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS nominal DECIMAL;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS tgl DATE;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS read BOOLEAN DEFAULT false;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS type TEXT;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS alasan TEXT;
-- Kolom untuk bayar iuran warga (TransferPaymentPage & BayarTransferForm):
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS nama TEXT;           -- nama warga pengirim
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'; -- [{jenis, label, nominal, meta}]
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS bukti TEXT;           -- base64 foto bukti transfer
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS total DECIMAL DEFAULT 0;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS diproses_at TIMESTAMPTZ;
ALTER TABLE transfer_reports ADD COLUMN IF NOT EXISTS catatan_admin TEXT;   -- alasan tolak dari admin

-- ── ADMIN_NOTIFS ──────────────────────────────────────────────
-- Kolom yang dipakai addAdminNotif():
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS tenant_id TEXT;
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS judul TEXT;
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS waktu TIMESTAMPTZ DEFAULT now();
ALTER TABLE admin_notifs ADD COLUMN IF NOT EXISTS is_new BOOLEAN DEFAULT true;

-- ── ARISAN ────────────────────────────────────────────────────
-- Error: Could not find the 'tgl_kocok' column of 'arisan'
-- createArisan() mengirim: {nama, nominal, tgl_kocok, participants, history, status, created_at}
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS participants JSONB DEFAULT '[]';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS history JSONB DEFAULT '[]';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS nominal DECIMAL DEFAULT 0;
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS frekuensi TEXT DEFAULT 'bulanan';
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS winners_per_draw INTEGER DEFAULT 1;
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS tgl_kocok TEXT DEFAULT '1';   -- tanggal kocokan (1-31)
ALTER TABLE arisan ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'RECRUITING'; -- RECRUITING, ACTIVE, CLOSED

-- ── KATA_WARGA ────────────────────────────────────────────────
-- Data yang dikirim: {id, senderId, senderName, text, timestamp}
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS "senderId" TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS "senderName" TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS text TEXT;
ALTER TABLE kata_warga ADD COLUMN IF NOT EXISTS timestamp TIMESTAMPTZ;

-- ── NOMOR_PENTING ─────────────────────────────────────────────
-- Data yang dikirim: {id, judul, nomor, keterangan, creatorId, created_at}
ALTER TABLE nomor_penting ADD COLUMN IF NOT EXISTS "creatorId" TEXT;

-- ── FAMILY_GROUPS ─────────────────────────────────────────────
-- Error: Could not find the 'admin_id' column of 'family_groups'
-- appStore.createFamily() mengirim: {id, nama, admin_id, anggota, created_at}
ALTER TABLE family_groups ADD COLUMN IF NOT EXISTS admin_id TEXT;  -- kepala keluarga / pembuat grup

-- ── FUNDS ─────────────────────────────────────────────────────
ALTER TABLE funds ADD COLUMN IF NOT EXISTS is_arisan BOOLEAN DEFAULT false;
ALTER TABLE funds ADD COLUMN IF NOT EXISTS arisan_id TEXT;

-- ── POLLING ───────────────────────────────────────────────────
-- Error: Could not find the 'creatorId' column of 'polling'
-- addPolling() mengirim: {id, pertanyaan, opsi, creatorId, status, created_at}
ALTER TABLE polling ADD COLUMN IF NOT EXISTS pertanyaan TEXT;
ALTER TABLE polling ADD COLUMN IF NOT EXISTS opsi JSONB DEFAULT '[]';   -- [{id, teks, votes:[]}]
ALTER TABLE polling ADD COLUMN IF NOT EXISTS "creatorId" TEXT;
ALTER TABLE polling ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active'; -- active, closed

-- ═══════════════════════════════════════════════════════════════
-- SELESAI! Jalankan SQL ini di:
-- Supabase Dashboard → SQL Editor → New Query → Paste → Run
-- ═══════════════════════════════════════════════════════════════
