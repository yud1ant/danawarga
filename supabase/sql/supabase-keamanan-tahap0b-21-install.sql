-- SQL 21: Keamanan Fase B, Tahap 0 bagian 0b + 0c + 0d (19 Des 2026)
-- Analisa: ANALISIS-FASE-B-KEAMANAN-RLS-2026-12-18.md (bagian 6, Tahap 0)
--
-- 0b. Tutup akses anon/authenticated ke 6 tabel yang TIDAK dipakai aplikasi:
--     notification_broadcasts, notification_broadcast_targets (hanya dipakai Edge Function
--     send-push dengan service role, yang tidak terkena RLS), arisan_history,
--     arisan_participants, platform_donations, super_settings.
--     Caranya: policy "Allow all for anon" dihapus. RLS tetap ON tanpa policy = tertutup.
--
-- 0c. Cabut hak DELETE (dan TRUNCATE) dari anon/authenticated pada accounts, memberships,
--     komunitas, settings, funds, warga. Aplikasi (versi sekarang maupun riwayat git) tidak
--     pernah menghapus baris di tabel-tabel ini; warga dinonaktifkan, bukan dihapus.
--
-- 0d. Kunci kolom identitas:
--     - memberships: id, account_id, tenant_id tidak berubah (diabaikan diam-diam, nilai lama
--       dipertahankan, sama seperti gaya pengaman SQL 11/19).
--     - accounts: id tidak boleh berubah (DITOLAK dengan pesan, supaya tidak muncul akun
--       yatim; aplikasi selalu mengecek username lebih dulu, jadi jalur sah tidak kena).
--     - warga: tenant_id tidak berubah (diabaikan diam-diam).
--     warga.account_id sengaja TIDAK dikunci: ada jalur perbaikan akun yang sah. Perubahannya
--     tetap tercatat di audit_log (SQL 20).
--
-- Tidak menyentuh transaksi, dompet, atau saldo. Aman dijalankan ulang.
-- Pembatalan: supabase-keamanan-tahap0b-21-rollback.sql
-- Pengecekan:   supabase-keamanan-tahap0b-21-check.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── 0b. Tabel yang tidak dipakai aplikasi ───────────────────────
DROP POLICY IF EXISTS "Allow all for anon" ON public.notification_broadcasts;
DROP POLICY IF EXISTS "Allow all for anon" ON public.notification_broadcast_targets;
DROP POLICY IF EXISTS "Allow all for anon" ON public.arisan_history;
DROP POLICY IF EXISTS "Allow all for anon" ON public.arisan_participants;
DROP POLICY IF EXISTS "Allow all for anon" ON public.platform_donations;
DROP POLICY IF EXISTS "Allow all for anon" ON public.super_settings;

ALTER TABLE public.notification_broadcasts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_broadcast_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arisan_history                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arisan_participants            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_donations             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_settings                 ENABLE ROW LEVEL SECURITY;

-- ── 0c. Cabut DELETE / TRUNCATE ─────────────────────────────────
REVOKE DELETE, TRUNCATE ON TABLE
  public.accounts, public.memberships, public.komunitas,
  public.settings, public.funds, public.warga
FROM anon, authenticated;

-- ── 0d. Kunci kolom identitas ───────────────────────────────────
CREATE OR REPLACE FUNCTION danawarga_private.lock_membership_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.id         := OLD.id;
  NEW.account_id := OLD.account_id;
  NEW.tenant_id  := OLD.tenant_id;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.lock_account_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Identitas akun tidak boleh diganti. Username ini sudah dipakai akun lain.'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.lock_warga_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.tenant_id := OLD.tenant_id;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.lock_membership_identity() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.lock_account_identity()    FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.lock_warga_tenant()        FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS aa_lock_membership_identity ON public.memberships;
CREATE TRIGGER aa_lock_membership_identity
  BEFORE UPDATE OF id, account_id, tenant_id ON public.memberships
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_membership_identity();

DROP TRIGGER IF EXISTS aa_lock_account_identity ON public.accounts;
CREATE TRIGGER aa_lock_account_identity
  BEFORE UPDATE OF id ON public.accounts
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_account_identity();

DROP TRIGGER IF EXISTS aa_lock_warga_tenant ON public.warga;
CREATE TRIGGER aa_lock_warga_tenant
  BEFORE UPDATE OF tenant_id ON public.warga
  FOR EACH ROW EXECUTE FUNCTION danawarga_private.lock_warga_tenant();

COMMIT;
