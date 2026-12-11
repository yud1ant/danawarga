-- SQL 19: Pengaman dari HP yang mengirim data lama (11 Des 2026)
-- Analisa: ANALISIS-PENGAMAN-DATA-LAMA-2026-12-11.md
--
-- Berlaku untuk SEMUA versi aplikasi, termasuk HP yang belum update.
-- Perubahan terlarang diabaikan diam-diam (nilai lama dipertahankan), sama seperti
-- pengaman SQL 11, supaya kiriman massal dari HP lama tidak gagal total.
-- Tidak menyentuh transaksi, dompet, atau saldo. Tidak mengubah data yang sudah ada.
--
-- Koreksi resmi lewat SQL tetap bisa, di dalam transaksi:
--   SET LOCAL danawarga.koreksi_status = 'on';

BEGIN;
SET LOCAL lock_timeout = '5s';

-- Kolom yang dibaca pengaman. Di database live semuanya sudah ada (tidak berubah apa-apa).
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS sisa numeric;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS admin_fee_lunas boolean DEFAULT false;
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS proporsi jsonb;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS status text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS jumlah numeric;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS warga_id text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS jenis_simpanan text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS allocation jsonb;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS tanggal_dicairkan date;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS bukti_admin text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS talangan_plan jsonb;

CREATE OR REPLACE FUNCTION public.guard_stale_loan_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(current_setting('danawarga.koreksi_status', true), '') = 'on' THEN
    RETURN NEW;
  END IF;

  -- Pinjaman yang sudah cair.
  IF OLD.status IN ('AKTIF', 'TERLAMBAT', 'LUNAS') THEN
    -- Sisa hanya boleh turun (pembayaran), tidak pernah naik.
    IF NEW.sisa IS NULL OR (OLD.sisa IS NOT NULL AND NEW.sisa > OLD.sisa) THEN
      NEW.sisa := OLD.sisa;
    END IF;
    -- Lunas tidak bisa kembali berjalan.
    IF OLD.status = 'LUNAS' AND NEW.status IS DISTINCT FROM 'LUNAS' THEN
      NEW.status := OLD.status;
    END IF;
    -- Biaya admin yang sudah lunas tidak bisa kembali belum lunas.
    IF OLD.admin_fee_lunas IS TRUE AND NEW.admin_fee_lunas IS DISTINCT FROM TRUE THEN
      NEW.admin_fee_lunas := TRUE;
    END IF;
    -- Pokok dan sumber dana pinjaman yang sudah cair tetap.
    NEW.jumlah := OLD.jumlah;
    NEW.proporsi := OLD.proporsi;
  END IF;

  -- Pengajuan yang ditolak bersifat final (ajukan ulang = baris baru).
  IF OLD.status = 'DITOLAK' THEN
    NEW.status := OLD.status;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_stale_loan_update ON public.loans;
CREATE TRIGGER guard_stale_loan_update BEFORE UPDATE ON public.loans
FOR EACH ROW EXECUTE FUNCTION public.guard_stale_loan_update();

CREATE OR REPLACE FUNCTION public.guard_stale_withdrawal_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(current_setting('danawarga.koreksi_status', true), '') = 'on' THEN
    RETURN NEW;
  END IF;

  -- Penarikan yang sudah dicairkan bersifat final: mencegah pencairan dua kali.
  IF OLD.status = 'APPROVED' THEN
    NEW.status := OLD.status;
    NEW.jumlah := OLD.jumlah;
    NEW.allocation := OLD.allocation;
    NEW.warga_id := OLD.warga_id;
    NEW.jenis_simpanan := OLD.jenis_simpanan;
    NEW.tanggal_dicairkan := OLD.tanggal_dicairkan;
    NEW.bukti_admin := OLD.bukti_admin;
    NEW.talangan_plan := OLD.talangan_plan;
  END IF;

  -- Penarikan yang ditolak bersifat final.
  IF OLD.status = 'DITOLAK' THEN
    NEW.status := OLD.status;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_stale_withdrawal_update ON public.withdrawals;
CREATE TRIGGER guard_stale_withdrawal_update BEFORE UPDATE ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.guard_stale_withdrawal_update();

-- Versi minimal aplikasi (mode update wajib). Satu baris global; dibaca aplikasi
-- versi baru. Kosong/0 = tidak memaksa. Diatur bos lewat SQL:
--   UPDATE public.app_min_version SET min_build = '<BUILD_ID>' WHERE id = 1;
CREATE TABLE IF NOT EXISTS public.app_min_version (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  min_build text NOT NULL DEFAULT '',
  pesan text NOT NULL DEFAULT 'Ada pembaruan penting. Perbarui aplikasi dulu sebelum lanjut.',
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.app_min_version (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.app_min_version ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_min_version_read ON public.app_min_version;
CREATE POLICY app_min_version_read ON public.app_min_version FOR SELECT TO anon, authenticated USING (true);
REVOKE INSERT, UPDATE, DELETE ON public.app_min_version FROM anon, authenticated;
GRANT SELECT ON public.app_min_version TO anon, authenticated;

COMMIT;
