-- SQL 29 cek: hanya membaca. Harapan setelah pasang: 1 baris, ada_kolom = true,
-- wajib_kartu = false (sampai bos menyalakannya).
SELECT EXISTS (
         SELECT 1 FROM pg_attribute a
         WHERE a.attrelid = 'public.app_min_version'::regclass AND a.attname = 'wajib_kartu' AND NOT a.attisdropped
       ) AS ada_kolom,
       v.min_build,
       to_jsonb(v) -> 'wajib_kartu' AS wajib_kartu
FROM public.app_min_version v
WHERE v.id = 1;
