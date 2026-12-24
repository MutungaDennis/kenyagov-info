BEGIN;

CREATE TABLE IF NOT EXISTS public.government_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_name text NOT NULL CHECK (char_length(btrim(department_name)) BETWEEN 1 AND 160),
  department_slug text NOT NULL CHECK (department_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 300),
  summary text CHECK (summary IS NULL OR char_length(summary) <= 3000),
  form_code text CHECK (form_code IS NULL OR char_length(form_code) <= 80),
  content_html text NOT NULL CHECK (char_length(btrim(content_html)) BETWEEN 1 AND 2000000),
  source_pdf_url text CHECK (source_pdf_url IS NULL OR source_pdf_url ~* '^https://[^[:space:]]+$'),
  source_url text CHECK (source_url IS NULL OR source_url ~* '^https://[^[:space:]]+$'),
  official_links jsonb NOT NULL DEFAULT '[]'::jsonb CONSTRAINT government_forms_official_links_array_check CHECK (jsonb_typeof(official_links) = 'array'),
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT government_forms_department_slug_slug_key UNIQUE (department_slug, slug)
);

CREATE INDEX IF NOT EXISTS government_forms_published_department_order_idx
  ON public.government_forms (is_published, department_slug, sort_order, title);

CREATE INDEX IF NOT EXISTS government_forms_updated_at_idx
  ON public.government_forms (updated_at DESC);

ALTER TABLE public.government_forms ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.government_forms FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.government_forms TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.government_forms TO service_role;

DROP POLICY IF EXISTS government_forms_public_read_published ON public.government_forms;
CREATE POLICY government_forms_public_read_published
  ON public.government_forms
  FOR SELECT
  TO anon, authenticated
  USING (is_published IS TRUE);

CREATE OR REPLACE FUNCTION public.set_government_forms_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_government_forms_updated_at() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_government_forms_updated_at() TO service_role;

DROP TRIGGER IF EXISTS government_forms_set_updated_at ON public.government_forms;
CREATE TRIGGER government_forms_set_updated_at
  BEFORE UPDATE ON public.government_forms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_government_forms_updated_at();

COMMIT;
