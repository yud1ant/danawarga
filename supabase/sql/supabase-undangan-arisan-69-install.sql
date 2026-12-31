-- SQL 69: link undangan khusus arisan dan penyambung nama lama (31 Des 2026).
--
--   1. Link undangan milik satu arisan: yang menekan "Ikut Arisan" tercatat sebagai permintaan.
--      Peserta baru bertambah hanya setelah pengurus menekan Setujui.
--   2. Pendaftar yang namanya sudah diketik admin bisa disambungkan ke nama lama itu,
--      jadi tidak tercatat dua kali dan setoran/gilirannya tetap.
--
-- TIDAK mengubah saldo, transaksi, atau peserta yang sudah ada. Butuh SQL 23, 24, dan 52.
-- Aman dijalankan ulang. Pembatalan: supabase-undangan-arisan-69-rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('danawarga_rls.dw_has_role(text,text[])') IS NULL
     OR to_regprocedure('danawarga_private.reg_referrer(text,text)') IS NULL
     OR to_regprocedure('danawarga_private.reg_prove_account(text,text)') IS NULL
     OR to_regclass('danawarga_private.komunitas_nonaktif') IS NULL THEN
    RAISE EXCEPTION 'SQL 23, 24, atau 52 belum terpasang. Tidak ada yang diubah.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS danawarga_private.arisan_minat (
  arisan_id  text NOT NULL REFERENCES public.arisan(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  tenant_id  text NOT NULL,
  dibuat_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (arisan_id, account_id)
);
CREATE INDEX IF NOT EXISTS arisan_minat_tenant ON danawarga_private.arisan_minat (tenant_id);
ALTER TABLE danawarga_private.arisan_minat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON danawarga_private.arisan_minat FROM PUBLIC, anon, authenticated;

-- Putaran yang sekarang sudah dikocok, dicairkan, atau ditutup: peserta tidak bertambah lagi lewat link.
-- Yang ditandai "sudah dapat" dari buku lama belum dihitung. Sama dengan arisanSudahDikocok di aplikasi.
CREATE OR REPLACE FUNCTION danawarga_private.arisan_sudah_dikocok(a public.arisan)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(a.status, '') = 'CLOSED' OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.history) = 'array' THEN a.history ELSE '[]'::jsonb END) h
     WHERE coalesce(nullif(h ->> 'round_no', ''), '1') = coalesce(a.current_round, 1)::text
       AND (coalesce(h ->> 'source', '') IN ('', 'draw') OR coalesce(h ->> 'payout_paid', '0') !~ '^0*(\.0*)?$'))
$$;

CREATE OR REPLACE FUNCTION danawarga_private.arisan_peserta(a public.arisan, p_warga text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.participants) = 'array' THEN a.participants ELSE '[]'::jsonb END) p
     WHERE p ->> 'warga_id' = p_warga AND p ->> 'status' = 'ACCEPTED')
$$;

-- Isi halaman undangan. Hanya nama arisan dan nama pengundang; nominal dan peserta tidak dikirim.
CREATE OR REPLACE FUNCTION public.dw_arisan_undangan(p_tenant text, p_ref text, p_arisan text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE r public.warga; a public.arisan; m public.memberships; v_acc text := danawarga_rls.dw_account_id();
BEGIN
  r := reg_referrer(p_tenant, p_ref);
  SELECT * INTO a FROM public.arisan x WHERE x.id = p_arisan AND x.tenant_id = r.tenant_id AND coalesce(x.status, '') <> 'DELETED';
  IF r.id IS NULL OR a.id IS NULL OR EXISTS (SELECT 1 FROM komunitas_nonaktif n WHERE n.tenant_id = r.tenant_id) THEN
    RETURN '{"ok":false,"alasan":"hilang"}';
  END IF;
  IF v_acc IS NOT NULL THEN
    SELECT * INTO m FROM public.memberships x WHERE x.tenant_id = a.tenant_id AND x.account_id = v_acc;
  END IF;
  RETURN jsonb_build_object('ok', true, 'arisan', a.nama, 'pengundang', r.nama, 'dikocok', arisan_sudah_dikocok(a),
    'saya', CASE WHEN m.warga_id IS NOT NULL AND arisan_peserta(a, m.warga_id) THEN 'peserta'
                 WHEN EXISTS (SELECT 1 FROM arisan_minat i WHERE i.arisan_id = a.id AND i.account_id = v_acc) THEN 'menunggu' ELSE '' END);
END $$;

-- "Ikut Arisan": hanya mencatat permintaan. Pemilik akun dibuktikan dengan kartu login atau password.
CREATE OR REPLACE FUNCTION public.dw_arisan_ikut(p_tenant text, p_ref text, p_arisan text, p_username text DEFAULT NULL, p_password text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE r public.warga; a public.arisan; m public.memberships; v_bukti record; v_nama text; v_baru integer;
BEGIN
  r := reg_referrer(p_tenant, p_ref);
  SELECT * INTO a FROM public.arisan x WHERE x.id = p_arisan AND x.tenant_id = r.tenant_id AND coalesce(x.status, '') <> 'DELETED';
  IF r.id IS NULL OR a.id IS NULL OR EXISTS (SELECT 1 FROM komunitas_nonaktif n WHERE n.tenant_id = r.tenant_id) THEN
    RETURN '{"ok":false,"alasan":"hilang"}';
  END IF;
  IF arisan_sudah_dikocok(a) THEN RETURN '{"ok":false,"alasan":"dikocok"}'; END IF;
  SELECT * INTO v_bukti FROM reg_prove_account(p_username, p_password);
  IF v_bukti.account_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'password', 'pesan', v_bukti.msg);
  END IF;
  SELECT * INTO m FROM public.memberships x WHERE x.tenant_id = a.tenant_id AND x.account_id = v_bukti.account_id;
  IF m.id IS NULL OR m.warga_id IS NULL OR NOT (m.status = 'pending_join' OR (m.aktif IS NOT FALSE
       AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak'))) THEN
    RETURN '{"ok":false,"alasan":"belum_anggota"}';
  END IF;
  IF arisan_peserta(a, m.warga_id) THEN RETURN '{"ok":true,"hasil":"peserta"}'; END IF;
  INSERT INTO arisan_minat (arisan_id, account_id, tenant_id) VALUES (a.id, v_bukti.account_id, a.tenant_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_baru = ROW_COUNT;
  -- Pendaftar baru sudah punya pemberitahuan "Permintaan Anggota Baru"; yang ini untuk yang sudah jadi anggota.
  IF v_baru = 1 AND m.status IS DISTINCT FROM 'pending_join' THEN
    SELECT w.nama INTO v_nama FROM public.warga w WHERE w.id = m.warga_id;
    INSERT INTO public.admin_notifs (id, judul, waktu, tenant_id)
    VALUES (reg_uid(), format('%s ingin ikut arisan %s', coalesce(v_nama, 'Anggota'), a.nama), now(), a.tenant_id);
  END IF;
  RETURN '{"ok":true,"hasil":"menunggu"}';
END $$;

-- Daftar permintaan ikut arisan, untuk admin dan bendahara.
CREATE OR REPLACE FUNCTION public.dw_arisan_minat(p_tenant text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
BEGIN
  IF NOT coalesce(danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']), false) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  RETURN jsonb_build_object('ok', true, 'minat', coalesce((
    SELECT jsonb_agg(jsonb_build_object('arisan_id', a.id, 'arisan', a.nama, 'akun', i.account_id, 'warga_id', w.id, 'nama', w.nama,
                                        'anggota', m.status IS DISTINCT FROM 'pending_join') ORDER BY i.dibuat_at)
      FROM arisan_minat i JOIN public.arisan a ON a.id = i.arisan_id AND a.tenant_id = p_tenant
      JOIN public.memberships m ON m.tenant_id = p_tenant AND m.account_id = i.account_id
      JOIN public.warga w ON w.id = m.warga_id
     WHERE i.tenant_id = p_tenant AND coalesce(m.status, 'approved') NOT IN ('pending', 'rejected', 'ditolak')
       AND (m.aktif IS NOT FALSE OR m.status = 'pending_join') AND NOT arisan_peserta(a, w.id)), '[]'::jsonb));
END $$;

-- Setujui atau tolak ikut arisan. Yang disetujui harus sudah menjadi anggota.
CREATE OR REPLACE FUNCTION public.dw_arisan_putus(p_tenant text, p_arisan text, p_akun text, p_setuju boolean)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE a public.arisan; v_warga text; v_isi jsonb; v_pos integer;
BEGIN
  IF NOT coalesce(danawarga_rls.dw_has_role(p_tenant, ARRAY['admin', 'bendahara']), false) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  SELECT * INTO a FROM public.arisan x WHERE x.id = p_arisan AND x.tenant_id = p_tenant FOR UPDATE;
  IF a.id IS NULL OR NOT EXISTS (SELECT 1 FROM arisan_minat i WHERE i.arisan_id = a.id AND i.account_id = p_akun) THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'hilang');
  END IF;
  IF p_setuju IS TRUE THEN
    SELECT m.warga_id INTO v_warga FROM public.memberships m WHERE m.tenant_id = p_tenant AND m.account_id = p_akun
       AND m.aktif IS NOT FALSE AND coalesce(m.status, 'approved') NOT IN ('pending', 'pending_join', 'rejected', 'ditolak');
    IF v_warga IS NULL THEN RETURN '{"ok":false,"alasan":"belum_anggota"}'; END IF;
    IF NOT arisan_peserta(a, v_warga) THEN
      IF arisan_sudah_dikocok(a) THEN
        DELETE FROM arisan_minat WHERE arisan_id = a.id AND account_id = p_akun;
        RETURN '{"ok":false,"alasan":"dikocok"}';
      END IF;
      v_isi := CASE WHEN jsonb_typeof(a.participants) = 'array' THEN a.participants ELSE '[]'::jsonb END;
      SELECT (n - 1)::integer INTO v_pos FROM jsonb_array_elements(v_isi) WITH ORDINALITY x(p, n) WHERE p ->> 'warga_id' = v_warga LIMIT 1;
      v_isi := CASE WHEN v_pos IS NULL
        THEN v_isi || jsonb_build_array(jsonb_build_object('warga_id', v_warga, 'status', 'ACCEPTED', 'slots', 1, 'invited_at', now()))
        ELSE jsonb_set(v_isi, ARRAY[v_pos::text, 'status'], '"ACCEPTED"') END;
      UPDATE public.arisan SET participants = v_isi, updated_at = now() WHERE id = a.id RETURNING * INTO a;
    END IF;
  END IF;
  DELETE FROM arisan_minat WHERE arisan_id = a.id AND account_id = p_akun;
  RETURN jsonb_build_object('ok', true, 'participants', a.participants, 'updated_at', a.updated_at);
END $$;

-- "Orang yang sama": pendaftar baru memakai baris nama yang sudah diketik admin.
-- Id nama lama tetap, jadi setoran, giliran, dan tagihannya tidak berubah. Sekaligus menyetujui pendaftarannya.
CREATE OR REPLACE FUNCTION public.dw_warga_sambung(p_tenant text, p_baru text, p_lama text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, danawarga_private AS $$
DECLARE b public.warga; l public.warga; m public.memberships; v_peran text[];
BEGIN
  IF NOT coalesce(danawarga_rls.dw_has_role(p_tenant, ARRAY['admin']), false) THEN RETURN '{"ok":false,"alasan":"ditolak"}'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('dw_reg_tenant:' || p_tenant));
  SELECT * INTO b FROM public.warga w WHERE w.id = p_baru AND w.tenant_id = p_tenant FOR UPDATE;
  SELECT * INTO l FROM public.warga w WHERE w.id = p_lama AND w.tenant_id = p_tenant FOR UPDATE;
  SELECT * INTO m FROM public.memberships x WHERE x.tenant_id = p_tenant AND x.warga_id = b.id AND x.status = 'pending_join' FOR UPDATE;
  -- Tertekan dua kali: sudah tersambung.
  IF m.id IS NULL AND l.id IS NOT NULL AND b.status = 'ditolak' AND b.source = 'Disambung ke ' || l.id THEN
    RETURN jsonb_build_object('ok', true, 'warga', to_jsonb(l) - 'password');
  END IF;
  IF b.id IS NULL OR b.status IS DISTINCT FROM 'pending_join' OR m.id IS NULL THEN RETURN '{"ok":false,"alasan":"bukan_pendaftar"}'; END IF;
  -- Hanya nama yang diketik admin dan belum pernah dipakai login. Akun milik orang lain tidak bisa diambil alih.
  IF l.id IS NULL OR l.id = b.id OR l.aktif IS FALSE OR coalesce(l.is_sub_account, false)
     OR coalesce(l.status, 'approved') IN ('pending', 'pending_join', 'rejected', 'ditolak')
     OR l.custom_values ->> 'tanpa_aplikasi' IS DISTINCT FROM 'true' THEN
    RETURN '{"ok":false,"alasan":"bukan_nama_lama"}';
  END IF;
  -- Pendaftar yang dulu pernah punya catatan (lalu keluar) tidak disambung: catatannya bisa tertinggal.
  IF EXISTS (SELECT 1 FROM public.transaksi t WHERE t.warga_id = b.id) OR EXISTS (SELECT 1 FROM public.loans x WHERE x.warga_id = b.id)
     OR EXISTS (SELECT 1 FROM public.payments x WHERE x.warga_id = b.id) OR EXISTS (SELECT 1 FROM public.withdrawals x WHERE x.warga_id = b.id)
     OR EXISTS (SELECT 1 FROM public.transfer_reports x WHERE x.warga_id = b.id) THEN
    RETURN '{"ok":false,"alasan":"ada_catatan"}';
  END IF;
  SELECT array_agg(DISTINCT p) INTO v_peran
    FROM public.memberships x, unnest(x.roles) p WHERE x.tenant_id = p_tenant AND x.warga_id = l.id;
  v_peran := coalesce(v_peran, l.roles, '{warga}');
  IF v_peran && ARRAY['admin', 'bendahara'] THEN RETURN '{"ok":false,"alasan":"pengurus"}'; END IF;

  -- Akun otomatis nama lama (password acak, tidak pernah dibagikan) dilepas dari komunitas ini.
  DELETE FROM public.memberships x WHERE x.tenant_id = p_tenant AND x.warga_id = l.id;
  UPDATE public.memberships SET warga_id = l.id, roles = v_peran, status = 'approved', aktif = true WHERE id = m.id;
  -- Baris pendaftaran dikosongkan, tidak dihapus, supaya HP pengurus lain ikut tahu.
  UPDATE public.warga SET hp = 'disambung-' || b.id, hp2 = '', account_id = NULL, roles = '{}', status = 'ditolak', aktif = false,
         custom_values = '{}'::jsonb, source = 'Disambung ke ' || l.id WHERE id = b.id;
  UPDATE public.warga SET account_id = b.account_id, hp = b.hp, hp2 = coalesce(nullif(b.hp2, ''), l.hp2),
         custom_values = coalesce(l.custom_values, '{}'::jsonb)
           || coalesce((SELECT jsonb_object_agg(k, v) FROM jsonb_each(CASE WHEN jsonb_typeof(b.custom_values) = 'object' THEN b.custom_values ELSE '{}'::jsonb END) x(k, v)
                         WHERE v NOT IN ('""'::jsonb, 'null'::jsonb)), '{}'::jsonb)
           || '{"tanpa_aplikasi":false}'::jsonb
   WHERE id = l.id RETURNING * INTO l;
  RETURN jsonb_build_object('ok', true, 'warga', to_jsonb(l) - 'password');
END $$;

REVOKE ALL ON FUNCTION danawarga_private.arisan_sudah_dikocok(public.arisan), danawarga_private.arisan_peserta(public.arisan, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dw_arisan_undangan(text, text, text), public.dw_arisan_ikut(text, text, text, text, text),
  public.dw_arisan_minat(text), public.dw_arisan_putus(text, text, text, boolean), public.dw_warga_sambung(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_arisan_undangan(text, text, text), public.dw_arisan_ikut(text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dw_arisan_minat(text), public.dw_arisan_putus(text, text, text, boolean), public.dw_warga_sambung(text, text, text) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Hasil yang benar: 5 | true
SELECT
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND p.proname IN ('dw_arisan_undangan', 'dw_arisan_ikut', 'dw_arisan_minat', 'dw_arisan_putus', 'dw_warga_sambung')) AS fungsi_harus_5,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'danawarga_private.arisan_minat'::regclass) AS tabel_harus_true;
