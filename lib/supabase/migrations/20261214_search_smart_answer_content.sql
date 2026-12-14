CREATE OR REPLACE FUNCTION public.search_migrated_content(q text, lim integer DEFAULT 60)
RETURNS TABLE(id text, name text, slug text, base_route text, snippet text, entity_type text, rank real)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
WITH query AS (
  SELECT websearch_to_tsquery('simple', left(q, 120)) AS term
), documents AS (
  SELECT
    s.id,
    s.title AS name,
    s.slug,
    '/'::text AS base_route,
    coalesce(s.content->>'summary', '') AS snippet,
    'Service'::text AS entity_type,
    to_tsvector(
      'simple',
      concat_ws(
        ' ',
        s.title,
        coalesce(s.content->>'summary', ''),
        coalesce(s.content->'body', '[]'::jsonb)::text,
        coalesce(s.smart_answer_flow, '{}'::jsonb)::text
      )
    ) AS document
  FROM public.government_services AS s
  WHERE s.is_published

  UNION ALL

  SELECT
    h.id::text,
    h.title,
    'sitting/' || h.slug,
    '/government/legislature/hansard',
    h.summary_text,
    'Hansard',
    to_tsvector('simple', h.title || ' ' || array_to_string(h.topics, ' ') || ' ' || h.summary_text)
  FROM public.hansard_sittings AS h
  WHERE h.status = 'published'

  UNION ALL

  SELECT
    c.id::text,
    h.title || ' — ' || c.speaker_name,
    'sitting/' || h.slug || '#contribution-' || c.contribution_key,
    '/government/legislature/hansard',
    left(c.body_text, 240),
    'Hansard contribution',
    to_tsvector('simple', c.body_text)
  FROM public.hansard_contributions AS c
  JOIN public.hansard_sittings AS h ON h.id = c.sitting_id
  WHERE h.status = 'published'
)
SELECT
  d.id,
  d.name,
  d.slug,
  d.base_route,
  left(d.snippet, 240),
  d.entity_type,
  ts_rank_cd(d.document, query.term)
FROM documents AS d
CROSS JOIN query
WHERE d.document @@ query.term
ORDER BY ts_rank_cd(d.document, query.term) DESC, d.id
LIMIT least(greatest(lim, 1), 100);
$function$;

REVOKE ALL ON FUNCTION public.search_migrated_content(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_migrated_content(text, integer) TO anon, authenticated, service_role;
