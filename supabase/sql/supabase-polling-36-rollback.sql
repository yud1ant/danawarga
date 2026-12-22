-- Rollback SQL 36: kembalikan polling ke cara lama.
-- Suara di polling_votes dikembalikan ke daftar pemilih di polling.opsi,
-- lalu fungsi, trigger, tabel, dan kolom baru dihapus.
BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TRIGGER IF EXISTS ab_polling_legacy_votes ON public.polling;
DROP TRIGGER IF EXISTS zz_polling_delete_votes ON public.polling;

UPDATE public.polling p
   SET opsi = (SELECT jsonb_agg(CASE WHEN jsonb_typeof(e) = 'object'
                                     THEN e || jsonb_build_object('votes', coalesce((
                                            SELECT jsonb_agg(v.warga_id ORDER BY v.created_at)
                                              FROM public.polling_votes v
                                             WHERE v.poll_id = p.id AND v.opsi_id = e->>'id'), '[]'::jsonb))
                                     ELSE e END)
                 FROM jsonb_array_elements(p.opsi) e)
 WHERE jsonb_typeof(p.opsi) = 'array'
   AND EXISTS (SELECT 1 FROM public.polling_votes v WHERE v.poll_id = p.id);

DROP FUNCTION IF EXISTS public.dw_polling_vote(text, text, text, text);
DROP FUNCTION IF EXISTS public.dw_polling_results(text, text);
DROP FUNCTION IF EXISTS danawarga_private.polling_capture_legacy_votes();
DROP FUNCTION IF EXISTS danawarga_private.polling_delete_votes();
DROP FUNCTION IF EXISTS danawarga_private.polling_open(public.polling);
DROP FUNCTION IF EXISTS danawarga_private.polling_voter_ok(text, text);
DROP TABLE IF EXISTS public.polling_votes;
ALTER TABLE public.polling  DROP COLUMN IF EXISTS berakhir_pada;
ALTER TABLE public.settings DROP COLUMN IF EXISTS polling_hanya_admin;

NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM pg_proc WHERE proname IN ('dw_polling_vote', 'dw_polling_results')) AS fungsi_tersisa_harus_0,
  (SELECT count(*) FROM information_schema.tables WHERE table_name = 'polling_votes') AS tabel_tersisa_harus_0,
  (SELECT sum(saldo) FROM public.funds) AS total_saldo_semua_dana;
