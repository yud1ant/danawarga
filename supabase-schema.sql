-- ============================================================
-- DANAWARGAX - Supabase Schema (Final & Lengkap)
-- Generated: 2025-01-21
-- Based on: danawargax/src/store/appStore.js (1081 lines)
-- ============================================================

-- ── Extensions ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── 1. KOMUNITAS (Multi-tenant) ─────────────────────────────
CREATE TABLE komunitas (
    id TEXT PRIMARY KEY, -- Format: 'dw_xxxxx' or custom
    nama TEXT NOT NULL,
    alamat TEXT,
    admin_nama TEXT,
    admin_hp TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 2. WARGA ────────────────────────────────────────────────
CREATE TABLE warga (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    nama TEXT NOT NULL,
    hp TEXT NOT NULL,
    hp2 TEXT DEFAULT '',
    password TEXT DEFAULT '123456',
    alamat TEXT DEFAULT '',
    dawis TEXT DEFAULT '',
    roles TEXT[] DEFAULT '{warga}', -- ['warga'], ['admin','bendahara'], etc
    aktif BOOLEAN DEFAULT true,
    status TEXT DEFAULT 'approved', -- 'pending', 'approved', 'rejected'
    is_sub_account BOOLEAN DEFAULT false,
    parent_id TEXT REFERENCES warga(id),
    source TEXT,
    registered_by TEXT,
    foto TEXT DEFAULT '',
    nama_tabungan TEXT DEFAULT '',
    target_nominal NUMERIC DEFAULT 0,
    penabung_external BOOLEAN DEFAULT false,
    custom_values JSONB DEFAULT '{}',
    iuran JSONB DEFAULT '{}', -- {jenis_id: {nominal, aktif}} per warga
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, hp)
);

-- ── 3. SETTINGS (Per Komunitas) ─────────────────────────────
CREATE TABLE settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id TEXT UNIQUE REFERENCES komunitas(id) ON DELETE CASCADE,
    iuran_wajib_bulanan DECIMAL DEFAULT 0,
    jenis_iuran JSONB DEFAULT '[]', -- [{id, nama, nominal, frekuensi}]
    dana_kelola JSONB DEFAULT '[]', -- [{id, nama, saldo}]
    kota_komunitas TEXT DEFAULT '',
    ketua_komunitas TEXT DEFAULT '',
    bendahara_komunitas TEXT DEFAULT '',
    admin_fee_aktif BOOLEAN DEFAULT false,
    admin_fee_persen DECIMAL DEFAULT 0,
    approval_2tahap BOOLEAN DEFAULT false,
    pinjaman_max_cicilan INTEGER DEFAULT 12,
    pinjaman_boleh_aktif_ganda BOOLEAN DEFAULT true,
    sinoman_integration JSONB DEFAULT '{"enabled":false,"iuran_id":"","per_family_member":false,"require_sinoman_member_no":false}'::jsonb,
    shu_split_penabung DECIMAL DEFAULT 60,
    shu_split_peminjam DECIMAL DEFAULT 30,
    shu_split_pengurus DECIMAL DEFAULT 10,
    birthday_template TEXT DEFAULT 'Selamat ulang tahun untuk {nama}. Semoga sehat, berkah, dan selalu guyub bersama warga.',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 4. FUNDS (Akun Dana) ────────────────────────────────────
CREATE TABLE funds (
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    id TEXT NOT NULL, -- 'SP', 'JASA_ADMIN', 'FUND-xxx', etc; unique per tenant
    nama TEXT NOT NULL,
    saldo DECIMAL DEFAULT 0,
    is_arisan BOOLEAN DEFAULT false,
    arisan_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (tenant_id, id)
);

-- ── 5. TRANSAKSI (Buku Besar) ───────────────────────────────
CREATE TABLE transaksi (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL,
    jenis_txn TEXT NOT NULL, -- 'SIMPANAN', 'IURAN', 'PENARIKAN', 'PINJAMAN', 'PENGELUARAN', etc
    jenis TEXT NOT NULL, -- 'MASUK' atau 'KELUAR'
    dana TEXT, -- Akun dana terkait; constrained by (tenant_id, dana) -> funds(tenant_id, id)
    jumlah DECIMAL NOT NULL,
    keterangan TEXT,
    warga_id TEXT REFERENCES warga(id),
    metode TEXT DEFAULT 'reguler', -- 'reguler', 'qris', 'transfer'
    jenis_simpanan TEXT DEFAULT 'reguler', -- 'reguler', 'pokok', 'wajib', 'sukarela'
    bulan TEXT, -- Untuk iuran bulanan
    bukti TEXT, -- Bukti transaksi (base64 atau URL)
    bukti_url TEXT,
    loan_id TEXT,
    talangan JSONB, -- {type: 'BAILOUT'|'REPAYMENT', source: string}
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 6. LOANS (Pinjaman) ─────────────────────────────────────
ALTER TABLE transaksi
ADD CONSTRAINT transaksi_tenant_dana_fkey
FOREIGN KEY (tenant_id, dana) REFERENCES funds(tenant_id, id);

CREATE TABLE loans (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id),
    nama_peminjam TEXT NOT NULL,
    jumlah DECIMAL NOT NULL,
    sisa DECIMAL NOT NULL,
    status TEXT DEFAULT 'PENDING', -- 'PENDING', 'MENUNGGU_BENDAHARA', 'DISETUJUI', 'CAIR', 'LUNAS', 'DITOLAK'
    tanggal DATE,
    tgl_lunas DATE,
    tujuan TEXT,
    jenis_pelunasan TEXT DEFAULT 'angsur', -- 'angsur' atau 'tempo'
    jumlah_cicilan INTEGER DEFAULT 1,
    penjamin_nama TEXT,
    penjamin_hp TEXT,
    metode TEXT DEFAULT 'cash', -- 'cash', 'transfer'
    admin_fee DECIMAL DEFAULT 0,
    admin_fee_lunas BOOLEAN DEFAULT false,
    proporsi JSONB, -- {fund_id: proportion, ...}
    keterangan TEXT,
    rek_bank TEXT,
    rek_nomor TEXT,
    rek_nama TEXT,
    tanggal_disetujui DATE,
    tanggal_disetujui_admin DATE,
    bukti_cair_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 7. PAYMENTS (Cicilan Pinjaman) ──────────────────────────
CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    loan_id TEXT REFERENCES loans(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id),
    jumlah DECIMAL NOT NULL,
    tanggal DATE NOT NULL,
    metode TEXT DEFAULT 'cash',
    bukti_url TEXT,
    keterangan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 8. WITHDRAWALS (Penarikan Simpanan) ─────────────────────
CREATE TABLE withdrawals (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id),
    nama_penarik TEXT NOT NULL,
    jumlah DECIMAL NOT NULL,
    jenis_simpanan TEXT, -- 'pokok', 'wajib', 'sukarela'
    status TEXT DEFAULT 'PENDING', -- 'PENDING', 'DISETUJUI', 'DITRANSFER', 'SELESAI', 'DITOLAK'
    tanggal DATE,
    tanggal_proses DATE,
    keterangan TEXT,
    rek_bank TEXT,
    rek_nomor TEXT,
    rek_nama TEXT,
    bukti_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 9. TRANSFER REPORTS (Notifikasi & Laporan Transfer) ─────
CREATE TABLE transfer_reports (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id),
    status TEXT NOT NULL, -- 'DISETUJUI', 'DITRANSFER', 'SELESAI', 'DITOLAK', etc
    label TEXT,
    nominal DECIMAL,
    tgl DATE,
    read BOOLEAN DEFAULT false,
    type TEXT, -- 'loan_status', 'withdrawal_status', 'payment_confirmation'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 10. ARISAN ──────────────────────────────────────────────
CREATE TABLE arisan (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    nama TEXT NOT NULL,
    nominal DECIMAL NOT NULL,
    frekuensi TEXT DEFAULT 'bulanan', -- 'mingguan', 'bulanan'
    winners_per_draw INTEGER DEFAULT 1,
    status TEXT DEFAULT 'RECRUITING', -- 'RECRUITING', 'ACTIVE', 'CLOSED'
    creator_id TEXT REFERENCES warga(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 11. ARISAN PARTICIPANTS ─────────────────────────────────
CREATE TABLE arisan_participants (
    id TEXT PRIMARY KEY,
    arisan_id TEXT REFERENCES arisan(id) ON DELETE CASCADE,
    warga_id TEXT REFERENCES warga(id),
    status TEXT DEFAULT 'INVITED', -- 'INVITED', 'ACCEPTED', 'DECLINED', 'EXPIRED'
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    UNIQUE(arisan_id, warga_id)
);

-- ── 12. ARISAN HISTORY (Riwayat Pengundian) ─────────────────
CREATE TABLE arisan_history (
    id TEXT PRIMARY KEY,
    arisan_id TEXT REFERENCES arisan(id) ON DELETE CASCADE,
    period_no INTEGER NOT NULL,
    winner_id TEXT REFERENCES warga(id),
    amount DECIMAL NOT NULL,
    date TIMESTAMPTZ DEFAULT NOW()
);

-- ── 13. KATA WARGA (Chat/Forum) ─────────────────────────────
CREATE TABLE kata_warga (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    sender_id TEXT REFERENCES warga(id),
    sender_name TEXT,
    text TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- ── 14. NOMOR PENTING ───────────────────────────────────────
CREATE TABLE nomor_penting (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    judul TEXT NOT NULL,
    nomor TEXT NOT NULL,
    keterangan TEXT,
    creator_id TEXT REFERENCES warga(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 15. BROADCASTS (Pengumuman) ─────────────────────────────
CREATE TABLE broadcasts (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    judul TEXT NOT NULL,
    pesan TEXT NOT NULL,
    tipe TEXT DEFAULT 'info', -- 'info', 'urgent', 'reminder'
    target TEXT DEFAULT 'all', -- 'all', 'admin', 'warga', specific role
    target_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 16. POLLING ─────────────────────────────────────────────
CREATE TABLE polling (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    pertanyaan TEXT NOT NULL,
    opsi JSONB NOT NULL, -- [{id, teks, votes: [warga_id, ...]}]
    creator_id TEXT REFERENCES warga(id),
    status TEXT DEFAULT 'ACTIVE', -- 'ACTIVE', 'CLOSED'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 17. FAMILY GROUPS (Grup Keluarga) ───────────────────────
CREATE TABLE family_groups (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    nama TEXT NOT NULL,
    kepala_keluarga_id TEXT REFERENCES warga(id),
    anggota JSONB DEFAULT '[]', -- [{warga_id, hubungan}]
    alamat TEXT,
    rt TEXT,
    rw TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 18. COMMUNITY GALLERY ALBUMS ──────────────────────────────
CREATE TABLE gallery_albums (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Kegiatan',
    event_date DATE DEFAULT CURRENT_DATE,
    location TEXT DEFAULT '',
    description TEXT DEFAULT '',
    cover_photo_id TEXT DEFAULT '',
    created_by TEXT REFERENCES warga(id),
    created_by_name TEXT DEFAULT '',
    photos JSONB DEFAULT '[]', -- [{id, url, caption, uploaded_at}]
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 18. ADMIN NOTIFICATIONS (Super Admin) ───────────────────
CREATE TABLE community_archives (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES komunitas(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Lainnya',
    document_date DATE DEFAULT CURRENT_DATE,
    visibility TEXT DEFAULT 'public',
    description TEXT DEFAULT '',
    file JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by TEXT REFERENCES warga(id),
    created_by_name TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE admin_notifs (
    id TEXT PRIMARY KEY,
    judul TEXT NOT NULL,
    waktu TIMESTAMPTZ DEFAULT NOW(),
    is_new BOOLEAN DEFAULT true
);

-- ── 19. PLATFORM DONATIONS ──────────────────────────────────
CREATE TABLE platform_donations (
    id TEXT PRIMARY KEY,
    nama TEXT,
    nominal DECIMAL NOT NULL,
    pesan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 20. SUPER SETTINGS (Global Platform Settings) ───────────
CREATE TABLE super_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    qris TEXT DEFAULT '',
    msg TEXT DEFAULT 'Dukung pengembangan DanaWarga agar tetap gratis dan bisa melayani lebih banyak warga.',
    goals JSONB DEFAULT '[]', -- [{target, current, description}]
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default super_settings
INSERT INTO super_settings (id) VALUES (uuid_generate_v4()) ON CONFLICT DO NOTHING;

-- ============================================================
-- INDEXES (Performance)
-- ============================================================
CREATE INDEX idx_warga_tenant ON warga(tenant_id);
CREATE INDEX idx_warga_hp ON warga(hp);
CREATE INDEX idx_transaksi_tenant ON transaksi(tenant_id);
CREATE INDEX idx_transaksi_tanggal ON transaksi(tanggal);
CREATE INDEX idx_transaksi_warga ON transaksi(warga_id);
CREATE INDEX idx_loans_tenant ON loans(tenant_id);
CREATE INDEX idx_loans_warga ON loans(warga_id);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_payments_loan ON payments(loan_id);
CREATE INDEX idx_withdrawals_tenant ON withdrawals(tenant_id);
CREATE INDEX idx_transfer_reports_warga ON transfer_reports(warga_id);
CREATE INDEX idx_arisan_tenant ON arisan(tenant_id);
CREATE INDEX idx_arisan_participants_arisan ON arisan_participants(arisan_id);
CREATE INDEX idx_kata_warga_tenant ON kata_warga(tenant_id);
CREATE INDEX idx_family_groups_tenant ON family_groups(tenant_id);
CREATE INDEX idx_gallery_albums_tenant ON gallery_albums(tenant_id);
CREATE INDEX idx_community_archives_tenant ON community_archives(tenant_id);
CREATE INDEX idx_community_archives_visibility ON community_archives(visibility);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) - Multi-tenant isolation
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE komunitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE warga ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaksi ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfer_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE arisan ENABLE ROW LEVEL SECURITY;
ALTER TABLE arisan_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE arisan_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE kata_warga ENABLE ROW LEVEL SECURITY;
ALTER TABLE nomor_penting ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE polling ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE super_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies (tenant_id based isolation)
-- Note: For now, we use a simple policy. In production, you'd use auth.uid() + tenant_id mapping.

-- Allow all operations for authenticated users (simplified for MVP)
-- In production, replace with proper tenant-based policies
CREATE POLICY "Allow all for anon" ON komunitas FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON warga FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON settings FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON funds FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON transaksi FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON loans FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON payments FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON withdrawals FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON transfer_reports FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON arisan FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON arisan_participants FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON arisan_history FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON kata_warga FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON nomor_penting FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON broadcasts FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON polling FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON family_groups FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON gallery_albums FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON community_archives FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON admin_notifs FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON platform_donations FOR ALL USING (true);
CREATE POLICY "Allow all for anon" ON super_settings FOR ALL USING (true);

-- ============================================================
-- REALTIME SUBSCRIPTIONS
-- ============================================================
-- Enable realtime for tables that need live updates
ALTER PUBLICATION supabase_realtime ADD TABLE transaksi;
ALTER PUBLICATION supabase_realtime ADD TABLE loans;
ALTER PUBLICATION supabase_realtime ADD TABLE payments;
ALTER PUBLICATION supabase_realtime ADD TABLE withdrawals;
ALTER PUBLICATION supabase_realtime ADD TABLE transfer_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE arisan;
ALTER PUBLICATION supabase_realtime ADD TABLE arisan_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE kata_warga;
ALTER PUBLICATION supabase_realtime ADD TABLE broadcasts;
ALTER PUBLICATION supabase_realtime ADD TABLE polling;
ALTER PUBLICATION supabase_realtime ADD TABLE warga;
ALTER PUBLICATION supabase_realtime ADD TABLE gallery_albums;
ALTER PUBLICATION supabase_realtime ADD TABLE community_archives;

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers
CREATE TRIGGER update_komunitas_updated_at BEFORE UPDATE ON komunitas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_warga_updated_at BEFORE UPDATE ON warga FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_funds_updated_at BEFORE UPDATE ON funds FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_loans_updated_at BEFORE UPDATE ON loans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_withdrawals_updated_at BEFORE UPDATE ON withdrawals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_arisan_updated_at BEFORE UPDATE ON arisan FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_polling_updated_at BEFORE UPDATE ON polling FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_family_groups_updated_at BEFORE UPDATE ON family_groups FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_gallery_albums_updated_at BEFORE UPDATE ON gallery_albums FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_community_archives_updated_at BEFORE UPDATE ON community_archives FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_super_settings_updated_at BEFORE UPDATE ON super_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SEED DATA (Optional - for testing)
-- ============================================================

-- Insert default komunitas
-- INSERT INTO komunitas (id, nama, admin_nama) VALUES ('default', 'Komunitas Default', 'Admin');

-- ============================================================
-- NOTES:
-- 1. Jalankan SQL ini di Supabase Dashboard > SQL Editor
-- 2. Setelah itu, update .env.local dengan URL & API Key
-- 3. Semua tabel sudah terhubung dengan RLS (Row Level Security)
-- 4. Realtime sudah aktif untuk tabel-tabel utama
-- 5. Multi-tenant: setiap komunitas punya tenant_id sendiri
-- ============================================================
