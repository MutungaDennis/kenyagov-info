ALTER TABLE public.institution_leaders
  ADD COLUMN IF NOT EXISTS official_id text REFERENCES public.officials(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS institution_leaders_official_id_idx
  ON public.institution_leaders (official_id)
  WHERE official_id IS NOT NULL;
