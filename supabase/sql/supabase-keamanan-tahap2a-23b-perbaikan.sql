-- SQL 23b: perbaikan kamera Fase B Tahap 2A (19 Des 2026)
-- Masalah: penyimpanan aplikasi memakai upsert (INSERT ... ON CONFLICT DO UPDATE). Trigger BEFORE
-- INSERT tetap jalan untuk baris yang sudah ada, sehingga kamera mencatat "tolak" untuk bagian
-- INSERT-nya, padahal RLS sungguhan hanya memeriksa UPDATE untuk baris seperti itu.
-- Perbaikan: INSERT yang bentrok dengan baris yang sudah ada (indeks unik mana pun) dicatat
-- 'lewati: upsert_baris_sudah_ada'. Hanya mengganti fungsi kamera; tidak menyentuh data.
-- Catatan lama yang keliru dibersihkan.
-- Aman dijalankan ulang. Isi yang sama sudah digabung ke file install SQL 23.

BEGIN;
SET LOCAL lock_timeout = '5s';

-- INSERT yang bentrok dengan baris yang sudah ada (upsert yang akan menjadi UPDATE, atau
-- "insert jika belum ada" yang akan dilewati). RLS sungguhan TIDAK memeriksa aturan INSERT
-- untuk baris seperti ini, jadi kamera juga tidak menilainya sebagai INSERT.
CREATE OR REPLACE FUNCTION danawarga_private.fase_b_insert_conflicts(p_rel regclass, p_row jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_cond   text;
  v_exists boolean;
BEGIN
  FOR v_cond IN
    SELECT string_agg(format('%I = ($1 ->> %L)::%s', a.attname, a.attname,
                             format_type(a.atttypid, a.atttypmod)), ' AND ')
      FROM pg_index i
      JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(attnum, ord) ON true
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
     WHERE i.indrelid = p_rel AND i.indisunique AND i.indpred IS NULL AND i.indexprs IS NULL
     GROUP BY i.indexrelid
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %s)', p_rel, v_cond) INTO v_exists USING p_row;
    IF v_exists THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END $$;

CREATE OR REPLACE FUNCTION danawarga_private.fase_b_shadow()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_old     jsonb;
  v_new     jsonb;
  v_claims  jsonb;
  v_headers jsonb;
  v_role    text;
  v_acc     text;
  v_peran   text;
  v_hasil   text;
  v_putusan text;
  v_alasan  text;
  v_jalur   text;
BEGIN
  BEGIN
    v_old := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
    v_new := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
    v_claims  := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    v_role    := v_claims ->> 'role';
    v_acc     := danawarga_rls.dw_account_id();
    v_jalur   := coalesce(nullif(current_setting('request.path', true), ''), '');
    v_jalur   := CASE WHEN v_jalur LIKE '/rpc/%' THEN left(v_jalur, 80) ELSE 'rest' END;

    IF v_claims IS NULL THEN
      v_peran := 'sistem'; v_putusan := 'lewati'; v_alasan := '-';
    ELSIF TG_OP = 'INSERT' AND danawarga_private.fase_b_insert_conflicts(TG_RELID, v_new) THEN
      -- Bagian "tambah" dari upsert yang barisnya sudah ada: dinilai di UPDATE-nya (bila ada).
      v_peran := CASE WHEN v_acc IS NOT NULL THEN 'kartu' WHEN v_role = 'service_role' THEN 'service_role' ELSE 'anon' END;
      v_putusan := 'lewati'; v_alasan := 'upsert_baris_sudah_ada';
    ELSIF v_role = 'service_role' THEN
      v_peran := 'service_role'; v_putusan := 'lewati'; v_alasan := '-';
    ELSIF v_acc IS NULL THEN
      v_peran := CASE WHEN v_role = 'authenticated' THEN 'kartu_tanpa_akun' ELSE 'anon' END;
      v_putusan := CASE WHEN TG_OP = 'UPDATE'
                         AND cardinality(danawarga_private.fase_b_changed_cols(v_old, v_new)) = 0
                        THEN 'noop' ELSE 'anon' END;
      v_alasan := '-';
    ELSE
      v_peran := 'kartu';
      v_hasil := danawarga_private.fase_b_judge(TG_TABLE_NAME, TG_OP, v_old, v_new);
      v_putusan := split_part(v_hasil, ':', 1);
      v_alasan  := coalesce(nullif(substr(v_hasil, length(v_putusan) + 2), ''), '-');
    END IF;

    INSERT INTO danawarga_private.fase_b_shadow_stats AS s
      (hari, tabel, operasi, peran, putusan, alasan, jalur, jumlah, terakhir)
    VALUES (current_date, TG_TABLE_NAME, TG_OP, v_peran, v_putusan, v_alasan, v_jalur, 1, now())
    ON CONFLICT (hari, tabel, operasi, peran, putusan, alasan, jalur)
    DO UPDATE SET jumlah = s.jumlah + 1, terakhir = now();

    IF v_peran = 'kartu' AND v_putusan = 'tolak'
       AND (SELECT count(*) FROM danawarga_private.fase_b_shadow_detail
             WHERE dicatat_pada > now() - interval '1 day') < 5000 THEN
      v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
      INSERT INTO danawarga_private.fase_b_shadow_detail
        (tabel, operasi, tenant_id, row_id, account_id, alasan, kolom_berubah, jalur, build)
      VALUES (
        TG_TABLE_NAME, TG_OP,
        coalesce(v_new, v_old) ->> 'tenant_id',
        coalesce(v_new, v_old) ->> 'id',
        v_acc, v_alasan,
        CASE WHEN TG_OP = 'UPDATE' THEN danawarga_private.fase_b_changed_cols(v_old, v_new) END,
        v_jalur,
        left(coalesce(v_headers ->> 'x-dw-build', v_headers ->> 'x-client-info'), 60)
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Kamera tidak boleh pernah menggagalkan simpanan.
    BEGIN
      INSERT INTO danawarga_private.fase_b_shadow_stats AS s
        (hari, tabel, operasi, peran, putusan, alasan, jalur, jumlah, terakhir)
      VALUES (current_date, TG_TABLE_NAME, TG_OP, coalesce(v_peran, '?'), 'error', left(SQLSTATE || ' ' || SQLERRM, 120), coalesce(v_jalur, '?'), 1, now())
      ON CONFLICT (hari, tabel, operasi, peran, putusan, alasan, jalur)
      DO UPDATE SET jumlah = s.jumlah + 1, terakhir = now();
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'fase_b_shadow % % dilewati: %', TG_TABLE_NAME, TG_OP, SQLERRM;
    END;
  END;
  -- Trigger BEFORE: baris selalu diteruskan apa adanya (tidak pernah diubah atau dibatalkan).
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION danawarga_private.fase_b_shadow() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION danawarga_private.fase_b_insert_conflicts(regclass, jsonb) FROM public, anon, authenticated;

-- Bersihkan catatan INSERT keliru sebelum perbaikan (hanya catatan kamera).
DELETE FROM danawarga_private.fase_b_shadow_detail WHERE operasi = 'INSERT';
DELETE FROM danawarga_private.fase_b_shadow_stats  WHERE operasi = 'INSERT';

COMMIT;
