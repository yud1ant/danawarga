ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS kota_komunitas TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS ketua_komunitas TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS bendahara_komunitas TEXT DEFAULT '';

NOTIFY pgrst, 'reload schema';
