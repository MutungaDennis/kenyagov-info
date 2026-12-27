BEGIN;

-- Multiple site-wide banners. Only one row may be enabled (shown on the site) at a time.
CREATE TABLE IF NOT EXISTS public.site_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  enabled boolean NOT NULL DEFAULT false,
  tag text CHECK (tag IS NULL OR char_length(btrim(tag)) BETWEEN 1 AND 24),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 300),
  link_label text,
  link_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT site_banners_shown_requires_text CHECK (
    enabled IS FALSE OR char_length(btrim(message)) > 0
  ),
  CONSTRAINT site_banners_link_pair_check CHECK (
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

ALTER TABLE public.site_banners ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_banners FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.site_banners TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_banners TO service_role;

-- Anonymous visitors only ever see the single banner that is switched on.
DROP POLICY IF EXISTS site_banners_public_read ON public.site_banners;
CREATE POLICY site_banners_public_read
  ON public.site_banners
  FOR SELECT
  TO anon, authenticated
  USING (enabled IS TRUE AND char_length(btrim(message)) > 0);

-- Signed-in administrators can read every saved banner, including hidden ones.
DROP POLICY IF EXISTS site_banners_admin_read ON public.site_banners;
CREATE POLICY site_banners_admin_read
  ON public.site_banners
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS site_banners_one_showing_idx
  ON public.site_banners (enabled)
  WHERE enabled IS TRUE;

-- Carry over the previous single-row banner, then retire the old table.
DO $$
DECLARE
  legacy record;
  legacy_has_link boolean;
BEGIN
  IF to_regclass('public.site_banner') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.site_banners) THEN
    SELECT * INTO legacy FROM public.site_banner WHERE id = 1;

    IF FOUND
       AND legacy.message IS NOT NULL
       AND char_length(btrim(legacy.message)) > 0 THEN
      legacy_has_link :=
        legacy.link_label IS NOT NULL
        AND legacy.link_url IS NOT NULL
        AND char_length(btrim(legacy.link_label)) BETWEEN 1 AND 60
        AND char_length(legacy.link_url) <= 500
        AND legacy.link_url ~* '^(https?://[^[:space:]]+|/[^[:space:]]*)$'
        AND legacy.link_url NOT LIKE '//%'
        AND legacy.link_url NOT LIKE '/\%';

      INSERT INTO public.site_banners (
        name,
        enabled,
        tag,
        message,
        link_label,
        link_url,
        created_at,
        updated_at,
        updated_by
      )
      VALUES (
        'Current banner',
        COALESCE(legacy.enabled, false) AND char_length(btrim(legacy.message)) > 0,
        NULLIF(left(btrim(COALESCE(legacy.tag, '')), 24), ''),
        left(btrim(legacy.message), 300),
        CASE WHEN legacy_has_link THEN btrim(legacy.link_label) ELSE NULL END,
        CASE WHEN legacy_has_link THEN legacy.link_url ELSE NULL END,
        COALESCE(legacy.updated_at, now()),
        COALESCE(legacy.updated_at, now()),
        legacy.updated_by
      );
    END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.site_banner;

COMMIT;
