-- SQL 42: pengaman saldo (SQL 10) untuk semua komunitas, termasuk yang baru didaftarkan.
-- Saldo sekarang menjadi titik awal; setelah ini server menghitung saldo dari tiap transaksi,
-- jadi HP dengan data lama tidak bisa menimpa saldo.
--   * Tidak mengubah saldo maupun transaksi mana pun (dibatalkan otomatis bila ada yang berubah).
--   * Komunitas yang sudah terlindungi tidak disentuh.
--   * Komunitas demo dikecualikan: fungsi reset-nya menulis saldo sendiri (SQL 40).
--   * Dompet yang sudah tampil di aplikasi tetapi belum ada di server dibuat dengan saldo 0
--     (tanpa dompet, server menolak transaksinya).
-- Aman dijalankan ulang. Pembatalan: supabase-pengaman-saldo-semua-42-rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF to_regclass('danawarga_private.balance_guard_tenants') IS NULL
     OR to_regclass('danawarga_private.fund_balances') IS NULL
     OR (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled = 'O'
          AND ((tgrelid = 'public.funds'::regclass AND tgname IN ('dw_guard_fund_balance', 'dw_track_fund_lifecycle'))
            OR (tgrelid = 'public.transaksi'::regclass AND tgname = 'dw_post_transaction_balance'))) <> 3 THEN
    RAISE EXCEPTION 'Pengaman saldo SQL 10 belum lengkap. Tidak ada yang diubah.';
  END IF;
END $$;

LOCK TABLE public.komunitas, public.transaksi, public.funds IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE dw42_target ON COMMIT DROP AS
SELECT k.id AS tenant_id FROM public.komunitas k
WHERE k.id <> 'demogriya05'
  AND NOT EXISTS (SELECT 1 FROM danawarga_private.balance_guard_tenants g WHERE g.tenant_id = k.id);

DO $$
BEGIN
  -- HP mengirim transaksi lalu saldonya. Tunggu sepi supaya tidak terpotong di tengahnya.
  IF EXISTS (SELECT 1 FROM public.transaksi t JOIN dw42_target USING (tenant_id)
             WHERE t.created_at > now() - interval '2 minutes') THEN
    RAISE EXCEPTION 'Ada transaksi baru saja masuk. Tunggu 2 menit lalu jalankan lagi. Tidak ada yang diubah.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.funds f JOIN dw42_target USING (tenant_id)
             WHERE f.saldo IS NULL OR f.saldo::text IN ('NaN', 'Infinity', '-Infinity')) THEN
    RAISE EXCEPTION 'Ada saldo kosong atau tidak valid. Tidak ada yang diubah.';
  END IF;
END $$;

-- Hanya untuk pemeriksaan di akhir; tidak pernah dipakai menulis balik.
CREATE TEMP TABLE dw42_funds ON COMMIT DROP AS
SELECT tenant_id, id, nama, saldo, balance_revision FROM public.funds;
CREATE TEMP TABLE dw42_txns ON COMMIT DROP AS
SELECT count(*) AS n, md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY id), '')) AS digest FROM public.transaksi t;
CREATE TEMP TABLE dw42_lama ON COMMIT DROP AS
SELECT b.* FROM danawarga_private.fund_balances b;

-- 1. Dompet yang belum ada (saldo 0). Daftarnya sama dengan buildFundsFromSettings di aplikasi.
INSERT INTO public.funds (tenant_id, id, nama, saldo)
SELECT DISTINCT ON (d.tenant_id, d.id) d.tenant_id, d.id, d.nama, 0
FROM (
  SELECT t.tenant_id, b.id, b.nama, b.urut
  FROM dw42_target t
  CROSS JOIN (VALUES ('SP', 'Dana Simpan Pinjam', 1), ('LL', 'Dana Lain-Lain', 2), ('DONASI', 'Dana Donasi Warga', 3)) b(id, nama, urut)
  UNION ALL
  SELECT s.tenant_id, 'JASA_ADMIN', 'Jasa Admin', 4
  FROM public.settings s JOIN dw42_target USING (tenant_id) WHERE s.admin_fee_aktif
  UNION ALL
  SELECT s.tenant_id, 'BUNGA', 'Pendapatan Bunga', 5
  FROM public.settings s JOIN dw42_target USING (tenant_id) WHERE s.bunga_aktif AND s.bunga_persen > 0
  UNION ALL
  SELECT s.tenant_id, j.isi->>'fund_id', 'Dana ' || coalesce(nullif(j.isi->>'nama', ''), 'Iuran'), 10 + j.ke
  FROM public.settings s JOIN dw42_target USING (tenant_id)
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(s.jenis_iuran) = 'array' THEN s.jenis_iuran ELSE '[]'::jsonb END) WITH ORDINALITY j(isi, ke)
  WHERE nullif(j.isi->>'fund_id', '') IS NOT NULL
  UNION ALL
  -- Tanpa baris settings, aplikasi memakai iuran bawaan (DEFAULT_JENIS_IURAN).
  SELECT t.tenant_id, 'DANA_UTAMA', 'Dana Iuran Utama', 10
  FROM dw42_target t WHERE NOT EXISTS (SELECT 1 FROM public.settings s WHERE s.tenant_id = t.tenant_id)
) d
ORDER BY d.tenant_id, d.id, d.urut
ON CONFLICT (tenant_id, id) DO NOTHING;

-- 2. Aktifkan. Saldo saat ini menjadi titik awal.
INSERT INTO danawarga_private.balance_guard_tenants (tenant_id)
SELECT tenant_id FROM dw42_target ON CONFLICT DO NOTHING;
INSERT INTO danawarga_private.fund_balances (tenant_id, fund_id, balance, revision)
SELECT f.tenant_id, f.id, f.saldo, f.balance_revision FROM public.funds f JOIN dw42_target USING (tenant_id)
ON CONFLICT DO NOTHING;

-- 3. Komunitas baru langsung terlindungi sebelum dompet pertamanya dibuat.
CREATE OR REPLACE FUNCTION danawarga_private.guard_new_community()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.id <> 'demogriya05' THEN
    INSERT INTO danawarga_private.balance_guard_tenants (tenant_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.guard_new_community() FROM PUBLIC;
DROP TRIGGER IF EXISTS dw_guard_new_community ON public.komunitas;
CREATE TRIGGER dw_guard_new_community AFTER INSERT ON public.komunitas
FOR EACH ROW EXECUTE FUNCTION danawarga_private.guard_new_community();

-- 4. Pemeriksaan: satu saja berbeda, semuanya dibatalkan.
DO $$
DECLARE v_n bigint; v_digest text;
BEGIN
  IF EXISTS (SELECT 1 FROM dw42_funds b LEFT JOIN public.funds f USING (tenant_id, id)
             WHERE f.id IS NULL OR f.saldo IS DISTINCT FROM b.saldo OR f.nama IS DISTINCT FROM b.nama
                OR f.balance_revision IS DISTINCT FROM b.balance_revision) THEN
    RAISE EXCEPTION 'Dompet lama berubah. Semua dibatalkan.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.funds f LEFT JOIN dw42_funds b USING (tenant_id, id)
             WHERE b.id IS NULL AND f.saldo IS DISTINCT FROM 0) THEN
    RAISE EXCEPTION 'Dompet baru tidak bersaldo 0. Semua dibatalkan.';
  END IF;
  SELECT count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY id), '')) INTO v_n, v_digest FROM public.transaksi t;
  IF NOT EXISTS (SELECT 1 FROM dw42_txns WHERE n = v_n AND digest = v_digest) THEN
    RAISE EXCEPTION 'Transaksi berubah. Semua dibatalkan.';
  END IF;
  IF EXISTS (SELECT 1 FROM dw42_lama l LEFT JOIN danawarga_private.fund_balances b USING (tenant_id, fund_id)
             WHERE b.balance IS DISTINCT FROM l.balance OR b.revision IS DISTINCT FROM l.revision) THEN
    RAISE EXCEPTION 'Pengaman yang sudah ada berubah. Semua dibatalkan.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.funds f JOIN danawarga_private.balance_guard_tenants g USING (tenant_id)
             LEFT JOIN danawarga_private.fund_balances b ON b.tenant_id = f.tenant_id AND b.fund_id = f.id
             WHERE b.balance IS DISTINCT FROM f.saldo) THEN
    RAISE EXCEPTION 'Titik awal tidak sama dengan saldo. Semua dibatalkan.';
  END IF;
END $$;
COMMIT;

SELECT
  (SELECT count(*) FROM public.komunitas k WHERE NOT EXISTS
    (SELECT 1 FROM danawarga_private.balance_guard_tenants g WHERE g.tenant_id = k.id)) AS belum_terlindungi_harus_1_demo,
  (SELECT count(*) FROM danawarga_private.balance_guard_tenants) AS komunitas_terlindungi,
  (SELECT count(*) FROM public.funds f JOIN danawarga_private.balance_guard_tenants g USING (tenant_id)
    LEFT JOIN danawarga_private.fund_balances b ON b.tenant_id = f.tenant_id AND b.fund_id = f.id
    WHERE b.balance IS DISTINCT FROM f.saldo) AS saldo_beda_harus_0,
  (SELECT count(*) FROM pg_trigger WHERE tgname = 'dw_guard_new_community' AND tgenabled = 'O') AS otomatis_komunitas_baru_harus_1,
  (SELECT count(*) FROM public.funds) AS jumlah_dompet,
  (SELECT sum(saldo) FROM public.funds WHERE tenant_id = 'mp5qe6rt1c1k') AS saldo_rt,
  (SELECT sum(saldo) FROM public.funds) AS saldo_semua;
