BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.guide_glossary_terms
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS category text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'guide_glossary_terms_language_check'
      AND conrelid = 'public.guide_glossary_terms'::regclass
  ) THEN
    ALTER TABLE public.guide_glossary_terms
      ADD CONSTRAINT guide_glossary_terms_language_check
      CHECK (length(btrim(language)) BETWEEN 2 AND 35);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'guide_glossary_terms_category_check'
      AND conrelid = 'public.guide_glossary_terms'::regclass
  ) THEN
    ALTER TABLE public.guide_glossary_terms
      ADD CONSTRAINT guide_glossary_terms_category_check
      CHECK (category IS NULL OR length(btrim(category)) BETWEEN 1 AND 120);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS guide_glossary_terms_language_category_term_idx
  ON public.guide_glossary_terms (language, category, lower(term));

COMMENT ON COLUMN public.guide_glossary_terms.language IS
  'Language of the glossary term, preferably a BCP 47 language tag such as en or sw.';
COMMENT ON COLUMN public.guide_glossary_terms.category IS
  'Optional editorial category used to browse related glossary terms.';

NOTIFY pgrst, 'reload schema';
COMMIT;
