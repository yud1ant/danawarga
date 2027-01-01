-- =====================================================================
-- SQL 73: kunci ubah data uang & peran (SQL 46) menyala untuk SEMUA komunitas
--
-- 1. Memperbaiki "Serahkan admin": dulu ditolak bila kunci menyala, karena peran admin lama
--    dicabut dari keanggotaan sebelum baris warganya sendiri diubah. Sekarang urutannya dibalik.
-- 2. Menyalakan kunci untuk semua komunitas, termasuk yang baru mendaftar. Sesudah ini server
--    menolak perubahan data uang dan peran dari HP yang belum konfirmasi password atau tidak berwenang.
--
-- Tidak mengubah saldo, transaksi, atau peran siapa pun. Butuh SQL 31 dan 46.
-- Aman dijalankan ulang. Pembatalan: supabase-kunci-uang-semua-73-rollback.sql
-- =====================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $cek$
BEGIN
  IF to_regprocedure('danawarga_private.adm_set(public.memberships, boolean)') IS NULL THEN
    RAISE EXCEPTION 'SQL 31 belum terpasang. Tidak ada yang diubah.';
  END IF;
  IF to_regprocedure('danawarga_private.kunci_uang_saklar(text, boolean)') IS NULL
     OR (SELECT count(*) FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
          WHERE p.proname = 'kunci_uang' AND t.tgenabled = 'O') <> 22 THEN
    RAISE EXCEPTION 'SQL 46 belum terpasang lengkap. Tidak ada yang diubah.';
  END IF;
END $cek$;

CREATE OR REPLACE FUNCTION danawarga_private.adm_set(p_mem public.memberships, p_tambah boolean)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE v_roles text[];
BEGIN
  IF p_tambah THEN
    v_roles := CASE WHEN 'admin' = ANY(p_mem.roles) THEN p_mem.roles ELSE array_append(p_mem.roles, 'admin') END;
    UPDATE public.memberships SET roles = v_roles, updated_at = now() WHERE id = p_mem.id;
    UPDATE public.warga SET roles = CASE WHEN 'admin' = ANY(coalesce(roles, '{}')) THEN roles
                                         ELSE array_append(coalesce(roles, '{}'), 'admin') END
     WHERE id = p_mem.warga_id AND tenant_id = p_mem.tenant_id;
  ELSE
    v_roles := array_remove(p_mem.roles, 'admin');
    -- Baris warga dulu, keanggotaan terakhir: kunci ubah menilai izin dari keanggotaan, jadi admin
    -- yang menyerahkan jabatannya sendiri masih berwenang sampai langkah terakhir.
    UPDATE public.warga
       SET roles = CASE WHEN cardinality(v_roles) = 0 THEN roles ELSE array_remove(coalesce(roles, '{}'), 'admin') END,
           aktif = CASE WHEN cardinality(v_roles) = 0 THEN false ELSE aktif END
     WHERE id = p_mem.warga_id AND tenant_id = p_mem.tenant_id;
    UPDATE public.memberships
       SET roles = CASE WHEN cardinality(v_roles) = 0 THEN p_mem.roles ELSE v_roles END,
           aktif = CASE WHEN cardinality(v_roles) = 0 THEN false ELSE aktif END,
           updated_at = now()
     WHERE id = p_mem.id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION danawarga_private.adm_set(public.memberships, boolean) FROM public, anon, authenticated;

SELECT danawarga_private.kunci_uang_saklar('SEMUA', true);

COMMIT;

-- Hasil yang benar: true | 0 | true
SELECT
  danawarga_private.kunci_uang_nyala('*') AS kunci_semua_harus_true,
  (SELECT count(*) FROM public.komunitas k WHERE NOT danawarga_private.kunci_uang_nyala(k.id)) AS belum_terkunci_harus_0,
  (SELECT prosrc LIKE '%Baris warga dulu, keanggotaan terakhir%' FROM pg_proc
    WHERE oid = 'danawarga_private.adm_set(public.memberships, boolean)'::regprocedure) AS serahkan_admin_harus_true;
