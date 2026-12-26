-- Allow 'gemini' as a provenance value in public.hansard_sources.extraction_method
ALTER TABLE public.hansard_sources
  DROP CONSTRAINT IF EXISTS hansard_sources_extraction_method_check;

ALTER TABLE public.hansard_sources
  ADD CONSTRAINT hansard_sources_extraction_method_check
  CHECK (extraction_method IN ('manual', 'pdf-text', 'ocr', 'grok', 'gemini', 'other'));
