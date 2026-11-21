-- ============================================================
-- FIX KRITIS: funds harus unik per tenant, bukan global by id
-- Jalankan di Supabase Dashboard > SQL Editor.
--
-- Masalah lama:
--   funds.id adalah PRIMARY KEY global, sehingga id default seperti
--   SP, LL, DONASI, JASA_ADMIN, DANA_IURAN1 saling menimpa antar komunitas.
--
-- Setelah migration:
--   funds unik dengan pasangan (tenant_id, id).
--   Frontend tetap memakai id pendek: SP, LL, DONASI, JASA_ADMIN, dst.
-- ============================================================

BEGIN;

-- 1) Backup snapshot sebelum struktur diubah.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'funds_backup_before_multitenant_20260522'
  ) THEN
    CREATE TABLE public.funds_backup_before_multitenant_20260522 AS
    SELECT * FROM public.funds;
  END IF;
END $$;

-- 2) Pastikan tenant default ada jika masih ada row lama tanpa tenant.
INSERT INTO public.komunitas (id, nama)
VALUES ('default', 'Komunitas Default')
ON CONFLICT (id) DO NOTHING;

UPDATE public.funds
SET tenant_id = 'default'
WHERE tenant_id IS NULL OR tenant_id = '';

-- 2b) Rapikan duplikat yang sudah ada untuk pasangan (tenant_id, id).
-- Jika ada duplikat, pertahankan satu row terbaik:
--   1. saldo non-zero lebih diprioritaskan,
--   2. updated_at/created_at terbaru,
--   3. ctid terakhir sebagai tie-breaker.
-- Semua row asli tetap aman di table backup pada langkah 1.
-- Foreign key lama ke funds(id) dilepas dulu agar table bisa direbuild.
DO $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT conrelid::regclass AS table_name, conname
    FROM pg_constraint
    WHERE contype = 'f'
      AND confrelid = 'public.funds'::regclass
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', item.table_name, item.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'funds_duplicates_before_multitenant_20260522'
  ) THEN
    CREATE TABLE public.funds_duplicates_before_multitenant_20260522 AS
    SELECT f.*
    FROM public.funds f
    JOIN (
      SELECT tenant_id, id
      FROM public.funds
      GROUP BY tenant_id, id
      HAVING COUNT(*) > 1
    ) d ON d.tenant_id = f.tenant_id AND d.id = f.id;
  END IF;
END $$;

DROP TABLE IF EXISTS pg_temp.funds_deduped_multitenant;

CREATE TEMP TABLE funds_deduped_multitenant AS
SELECT DISTINCT ON (tenant_id, id) f.*
FROM public.funds f
ORDER BY
  tenant_id,
  id,
  CASE WHEN COALESCE(saldo, 0) <> 0 THEN 0 ELSE 1 END,
  updated_at DESC NULLS LAST,
  created_at DESC NULLS LAST,
  ctid DESC;

TRUNCATE TABLE public.funds;

INSERT INTO public.funds
SELECT *
FROM funds_deduped_multitenant;

-- 3) Lepas semua foreign key lama yang mengarah ke funds(id).
DO $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT conrelid::regclass AS table_name, conname
    FROM pg_constraint
    WHERE contype = 'f'
      AND confrelid = 'public.funds'::regclass
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', item.table_name, item.conname);
  END LOOP;
END $$;

-- 4) Ubah primary/unique key funds dari id global ke (tenant_id, id).
-- Jika funds_pkey masih ada, id seperti SP/LL/DANA_IURAN1 tetap dianggap global
-- dan backfill tenant lain akan gagal.
ALTER TABLE public.funds
DROP CONSTRAINT IF EXISTS funds_pkey;

ALTER TABLE public.funds
ALTER COLUMN tenant_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.funds'::regclass
      AND conname = 'funds_tenant_id_id_key'
  ) THEN
    ALTER TABLE public.funds
    ADD CONSTRAINT funds_tenant_id_id_key UNIQUE (tenant_id, id);
  END IF;
END $$;

-- 5) Backfill dompet dasar untuk semua komunitas.
INSERT INTO public.funds (tenant_id, id, nama, saldo, is_arisan, created_at, updated_at)
SELECT k.id, f.id, f.nama, 0, false, NOW(), NOW()
FROM public.komunitas k
CROSS JOIN (
  VALUES
    ('SP', 'Dana Simpan Pinjam'),
    ('LL', 'Dana Lain-Lain'),
    ('DONASI', 'Dana Donasi Warga'),
    ('JASA_ADMIN', 'Jasa Admin')
) AS f(id, nama)
ON CONFLICT (tenant_id, id) DO NOTHING;

-- 6) Backfill dompet iuran dari settings.jenis_iuran per tenant.
INSERT INTO public.funds (tenant_id, id, nama, saldo, is_arisan, created_at, updated_at)
SELECT
  s.tenant_id,
  ji.item ->> 'fund_id' AS id,
  COALESCE('Dana ' || NULLIF(ji.item ->> 'nama', ''), ji.item ->> 'fund_id') AS nama,
  0,
  false,
  NOW(),
  NOW()
FROM public.settings s
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.jenis_iuran, '[]'::jsonb)) AS ji(item)
WHERE s.tenant_id IS NOT NULL
  AND NULLIF(ji.item ->> 'fund_id', '') IS NOT NULL
ON CONFLICT (tenant_id, id) DO NOTHING;

-- 7) Backfill dompet yang pernah dipakai transaksi tapi belum ada di funds.
INSERT INTO public.funds (tenant_id, id, nama, saldo, is_arisan, created_at, updated_at)
SELECT DISTINCT
  t.tenant_id,
  t.dana AS id,
  CASE
    WHEN t.dana = 'SP' THEN 'Dana Simpan Pinjam'
    WHEN t.dana = 'LL' THEN 'Dana Lain-Lain'
    WHEN t.dana = 'DONASI' THEN 'Dana Donasi Warga'
    WHEN t.dana = 'JASA_ADMIN' THEN 'Jasa Admin'
    WHEN t.dana LIKE 'FUND-AR-%' THEN 'Dana Arisan'
    ELSE 'Dana ' || t.dana
  END AS nama,
  0,
  t.dana LIKE 'FUND-AR-%',
  NOW(),
  NOW()
FROM public.transaksi t
WHERE t.tenant_id IS NOT NULL
  AND NULLIF(t.dana, '') IS NOT NULL
ON CONFLICT (tenant_id, id) DO NOTHING;

-- 8) Pasang foreign key baru per tenant.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.transaksi'::regclass
      AND conname = 'transaksi_tenant_dana_fkey'
  ) THEN
    ALTER TABLE public.transaksi
    ADD CONSTRAINT transaksi_tenant_dana_fkey
    FOREIGN KEY (tenant_id, dana)
    REFERENCES public.funds (tenant_id, id)
    NOT VALID;
  END IF;
END $$;

COMMIT;

-- Refresh PostgREST schema cache so Supabase REST upsert can see
-- the new (tenant_id, id) conflict target immediately.
NOTIFY pgrst, 'reload schema';

-- 9) Audit setelah migration.
-- Harus 0 row: transaksi yang tidak punya pasangan fund di tenant yang sama.
SELECT t.tenant_id, t.dana, COUNT(*) AS total_transaksi_tanpa_fund
FROM public.transaksi t
LEFT JOIN public.funds f
  ON f.tenant_id = t.tenant_id
 AND f.id = t.dana
WHERE t.dana IS NOT NULL
  AND f.id IS NULL
GROUP BY t.tenant_id, t.dana
ORDER BY t.tenant_id, t.dana;

-- Cek cepat dompet default per tenant.
SELECT tenant_id, id, nama, saldo
FROM public.funds
WHERE id IN ('SP', 'LL', 'DONASI', 'JASA_ADMIN')
ORDER BY tenant_id, id;
