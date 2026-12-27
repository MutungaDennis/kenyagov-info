BEGIN;

-- Single-row site-wide banner (beta notice, announcement or advert).
CREATE TABLE IF NOT EXISTS public.site_banner (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  tag text CHECK (tag IS NULL OR char_length(btrim(tag)) BETWEEN 1 AND 24),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 300),
  link_label text,
  link_url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT site_banner_link_pair_check CHECK (
    (link_label IS NULL AND link_url IS NULL)
    OR (
      link_label IS NOT NULL
      AND link_url IS NOT NULL
      AND char_length(btrim(link_label)) BETWEEN 1 AND 60
      AND char_length(link_url) <= 500
      AND link_url ~* '^(https?://[^[:space:]]+|/[^[:space:]]*)$'
    )
  )
);

ALTER TABLE public.site_banner ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_banner FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.site_banner TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_banner TO service_role;

-- Anonymous visitors only ever see an enabled banner.
DROP POLICY IF EXISTS site_banner_public_read ON public.site_banner;
CREATE POLICY site_banner_public_read
  ON public.site_banner
  FOR SELECT
  TO anon, authenticated
  USING (enabled IS TRUE);

-- Signed-in administrators can read the saved banner even while it is disabled.
DROP POLICY IF EXISTS site_banner_admin_read ON public.site_banner;
CREATE POLICY site_banner_admin_read
  ON public.site_banner
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Seed the single row turned off, with the previous beta notice ready to re-enable.
INSERT INTO public.site_banner (id, enabled, tag, message)
VALUES (
  1,
  false,
  'Beta',
  'This is an independent new website (not a government service) — your feedback will help us improve it.'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
