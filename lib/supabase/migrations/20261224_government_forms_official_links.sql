BEGIN;

ALTER TABLE public.government_forms
  ADD COLUMN IF NOT EXISTS official_links jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.government_forms
  ALTER COLUMN official_links SET DEFAULT '[]'::jsonb;

UPDATE public.government_forms
SET official_links = '[]'::jsonb
WHERE official_links IS NULL;

ALTER TABLE public.government_forms
  ALTER COLUMN official_links SET NOT NULL;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.government_forms'::regclass
      AND conname = 'government_forms_official_links_array_check'
  ) THEN
    ALTER TABLE public.government_forms
      ADD CONSTRAINT government_forms_official_links_array_check
      CHECK (jsonb_typeof(official_links) = 'array');
  END IF;
END;
$migration$;

UPDATE public.government_forms AS form
SET official_links = (
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('label', link.label, 'url', link.url) ORDER BY link.position),
    '[]'::jsonb
  )
  FROM (
    VALUES
      (1, 'Download official PDF', form.source_pdf_url),
      (2, 'Official source page', form.source_url)
  ) AS link(position, label, url)
  WHERE link.url IS NOT NULL
)
WHERE form.official_links = '[]'::jsonb
  AND (form.source_pdf_url IS NOT NULL OR form.source_url IS NOT NULL);

COMMIT;
