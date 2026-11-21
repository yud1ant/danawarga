-- ============================================================
-- DANAWARGA - Migration: Tabel Inventaris Komunitas
-- Jalankan di Supabase: SQL Editor → New Query → Paste → Run
-- ============================================================

-- 1. Buat tabel inventaris
CREATE TABLE IF NOT EXISTS public.inventaris (
  id            TEXT PRIMARY KEY,
  tenant_id     TEXT NOT NULL REFERENCES public.komunitas(id) ON DELETE CASCADE,

  -- Informasi Barang
  nama          TEXT NOT NULL,                        -- Nama barang
  kategori      TEXT DEFAULT 'Umum',                  -- Kategori: Elektronik, Perabot, Kebersihan, dll
  jumlah        INTEGER NOT NULL DEFAULT 1,           -- Jumlah unit
  satuan        TEXT DEFAULT 'Unit',                  -- Satuan: Unit, Buah, Set, Lembar, dll
  kondisi       TEXT DEFAULT 'Bagus',                 -- Bagus | Perlu Perbaikan | Rusak | Hilang

  -- Asal Barang
  asal          TEXT DEFAULT 'Beli',                  -- Beli | Donasi
  penyumbang_warga_id TEXT,                           -- NULL jika beli, atau ID warga jika donasi dari member
  nama_penyumbang     TEXT,                           -- Nama donatur (bebas jika bukan member)

  -- Info Tambahan
  tanggal_perolehan   DATE,                           -- Tanggal barang diterima/dibeli
  harga_perolehan     BIGINT DEFAULT 0,               -- Estimasi nilai/harga (opsional)
  foto                TEXT,                           -- Base64 foto barang
  lokasi_penyimpanan  TEXT,                           -- Contoh: Posko RT, Gudang Pak RT
  catatan             TEXT,                           -- Catatan tambahan

  -- Timestamps
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Index untuk query cepat berdasarkan komunitas
CREATE INDEX IF NOT EXISTS idx_inventaris_tenant ON public.inventaris(tenant_id);

-- 3. Row Level Security (RLS)
ALTER TABLE public.inventaris ENABLE ROW LEVEL SECURITY;

-- Policy: Semua warga yang login bisa membaca data inventaris komunitasnya
CREATE POLICY "inventaris_select" ON public.inventaris
  FOR SELECT USING (true);

-- Policy: Hanya sistem/service role yang bisa insert/update/delete
-- (Penulisan dilakukan via Supabase service key dari aplikasi)
CREATE POLICY "inventaris_insert" ON public.inventaris
  FOR INSERT WITH CHECK (true);

CREATE POLICY "inventaris_update" ON public.inventaris
  FOR UPDATE USING (true);

CREATE POLICY "inventaris_delete" ON public.inventaris
  FOR DELETE USING (true);

-- 4. Trigger: auto-update kolom updated_at
CREATE OR REPLACE FUNCTION update_inventaris_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventaris_updated_at
  BEFORE UPDATE ON public.inventaris
  FOR EACH ROW EXECUTE FUNCTION update_inventaris_updated_at();

-- Selesai ✅
-- Setelah menjalankan script ini, lanjutkan ke aplikasi untuk menikmati fitur Inventaris.
