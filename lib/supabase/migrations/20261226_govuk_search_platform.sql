-- GOV.UK-style Search Platform Schema, Kenyan Synonyms, External Portals,
-- Autocomplete Denylist, Best/Worst Bets, Popularity 14d RPC, and Completions RPC.

-- 1. Autocomplete Denylist (admin-managed; hidden from anon table reads)
CREATE TABLE IF NOT EXISTS public.search_autocomplete_denylist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term text NOT NULL,
  match_mode text NOT NULL DEFAULT 'contains' CHECK (match_mode IN ('exact', 'prefix', 'contains')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS search_autocomplete_denylist_term_mode_idx
  ON public.search_autocomplete_denylist (lower(btrim(term)), match_mode);

ALTER TABLE public.search_autocomplete_denylist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_all ON public.search_autocomplete_denylist;
CREATE POLICY admin_all ON public.search_autocomplete_denylist
  FOR ALL TO authenticated
  USING ((SELECT private.cg_is_admin()))
  WITH CHECK ((SELECT private.cg_is_admin()));

REVOKE ALL ON TABLE public.search_autocomplete_denylist FROM anon;

-- 2. Best Bets & Worst Bets (manual editorial overrides)
CREATE TABLE IF NOT EXISTS public.search_bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query text NOT NULL,
  match_type text NOT NULL DEFAULT 'exact' CHECK (match_type IN ('exact', 'stemmed')),
  bet_type text NOT NULL CHECK (bet_type IN ('best', 'worst')),
  title text NOT NULL,
  url text NOT NULL CHECK (url LIKE '/%' OR url LIKE 'https://%'),
  snippet text,
  entity_type text NOT NULL DEFAULT 'Recommended',
  position integer NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 100),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS search_bets_unique_idx
  ON public.search_bets (lower(btrim(query)), bet_type, url);

ALTER TABLE public.search_bets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_read ON public.search_bets;
CREATE POLICY public_read ON public.search_bets
  FOR SELECT TO anon, authenticated
  USING (is_active IS TRUE);

DROP POLICY IF EXISTS admin_all ON public.search_bets;
CREATE POLICY admin_all ON public.search_bets
  FOR ALL TO authenticated
  USING ((SELECT private.cg_is_admin()))
  WITH CHECK ((SELECT private.cg_is_admin()));

-- 3. External Government Portals Index
CREATE TABLE IF NOT EXISTS public.search_external_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  url text NOT NULL UNIQUE CHECK (url LIKE 'https://%'),
  description text NOT NULL DEFAULT '',
  organisation text,
  topic text,
  keywords text[] NOT NULL DEFAULT '{}',
  popularity_boost numeric NOT NULL DEFAULT 1.0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.search_external_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_read ON public.search_external_links;
CREATE POLICY public_read ON public.search_external_links
  FOR SELECT TO anon, authenticated
  USING (is_active IS TRUE);

DROP POLICY IF EXISTS admin_all ON public.search_external_links;
CREATE POLICY admin_all ON public.search_external_links
  FOR ALL TO authenticated
  USING ((SELECT private.cg_is_admin()))
  WITH CHECK ((SELECT private.cg_is_admin()));

-- Ensure updated_at triggers exist
DROP TRIGGER IF EXISTS trg_search_bets_updated_at ON public.search_bets;
CREATE TRIGGER trg_search_bets_updated_at
  BEFORE UPDATE ON public.search_bets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_search_external_links_updated_at ON public.search_external_links;
CREATE TRIGGER trg_search_external_links_updated_at
  BEFORE UPDATE ON public.search_external_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Aggregate 14-day page views (no PII, safe for cached ranking)
CREATE OR REPLACE FUNCTION public.get_search_popularity_14d()
RETURNS TABLE(path text, views bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    pv.path,
    count(*)::bigint AS views
  FROM public.page_views pv
  WHERE pv.viewed_at >= now() - interval '14 days'
    AND pv.path IS NOT NULL
    AND pv.path LIKE '/%'
    AND pv.path NOT LIKE '/admin%'
    AND pv.path NOT LIKE '/cg-ke-%'
    AND pv.path NOT LIKE '/api/%'
  GROUP BY pv.path
  ORDER BY views DESC
  LIMIT 500;
$$;

GRANT EXECUTE ON FUNCTION public.get_search_popularity_14d() TO anon, authenticated;

-- 5. Accessible query completions RPC (denylist-filtered, max 5, query strings only)
CREATE OR REPLACE FUNCTION public.get_search_query_completions(
  p_prefix text,
  p_limit integer DEFAULT 5
)
RETURNS TABLE(query text, score numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH norm AS (
    SELECT lower(btrim(regexp_replace(coalesce(p_prefix, ''), '\s+', ' ', 'g'))) AS q
  ),
  candidates AS (
    SELECT lower(btrim(sq.query)) AS term, (count(*) * 1.5)::numeric AS weight
    FROM public.search_queries sq, norm
    WHERE length(norm.q) >= 3
      AND sq.result_count > 0
      AND length(btrim(sq.query)) BETWEEN 3 AND 80
      AND btrim(sq.query) !~ '[{<>]|https?://'
      AND lower(btrim(sq.query)) LIKE norm.q || '%'
    GROUP BY lower(btrim(sq.query))

    UNION ALL

    SELECT lower(btrim(se.original)) AS term, (coalesce(se.boost, 1.5) * 20)::numeric AS weight
    FROM public.search_expansions se, norm
    WHERE length(norm.q) >= 3
      AND length(btrim(se.original)) >= 3
      AND lower(btrim(se.original)) LIKE norm.q || '%'

    UNION ALL

    SELECT lower(btrim(se.expansion)) AS term, (coalesce(se.boost, 1.5) * 10)::numeric AS weight
    FROM public.search_expansions se, norm
    WHERE length(norm.q) >= 3
      AND length(btrim(se.expansion)) BETWEEN 3 AND 80
      AND lower(btrim(se.expansion)) LIKE norm.q || '%'

    UNION ALL

    SELECT lower(btrim(el.title)) AS term, (coalesce(el.popularity_boost, 1.0) * 25)::numeric AS weight
    FROM public.search_external_links el, norm
    WHERE el.is_active IS TRUE
      AND length(norm.q) >= 3
      AND lower(btrim(el.title)) LIKE norm.q || '%'

    UNION ALL

    SELECT lower(btrim(sb.query)) AS term, 40::numeric AS weight
    FROM public.search_bets sb, norm
    WHERE sb.is_active IS TRUE
      AND sb.bet_type = 'best'
      AND length(norm.q) >= 3
      AND lower(btrim(sb.query)) LIKE norm.q || '%'
  ),
  ranked AS (
    SELECT c.term, max(c.weight) AS score
    FROM candidates c, norm
    WHERE c.term <> ''
      AND NOT EXISTS (
        SELECT 1
        FROM public.search_autocomplete_denylist d
        WHERE (d.match_mode = 'exact' AND c.term = lower(btrim(d.term)))
           OR (d.match_mode = 'prefix' AND c.term LIKE lower(btrim(d.term)) || '%')
           OR (d.match_mode = 'contains' AND c.term LIKE '%' || lower(btrim(d.term)) || '%')
      )
    GROUP BY c.term
  )
  SELECT r.term AS query, r.score
  FROM ranked r, norm
  ORDER BY
    CASE WHEN r.term = norm.q THEN 0 ELSE 1 END,
    r.score DESC,
    length(r.term) ASC,
    r.term ASC
  LIMIT greatest(1, least(coalesce(p_limit, 5), 5));
$$;

GRANT EXECUTE ON FUNCTION public.get_search_query_completions(text, integer) TO anon, authenticated;

-- 6. Seed denylist (placeholder / injection / noisy bot terms)
INSERT INTO public.search_autocomplete_denylist (term, match_mode, reason)
VALUES
  ('{search_term_string}', 'contains', 'Searchbox template placeholder from bots'),
  ('http://', 'contains', 'Raw URL not suitable for query autocomplete'),
  ('https://', 'contains', 'Raw URL not suitable for query autocomplete'),
  ('<script', 'contains', 'XSS probe pattern'),
  ('select *', 'contains', 'SQL probe pattern'),
  ('wp-admin', 'contains', 'Scanner probe path'),
  ('phpmyadmin', 'contains', 'Scanner probe path')
ON CONFLICT DO NOTHING;

-- 7. Seed Kenyan government synonyms, citizen phrasing, acronyms & common typos
INSERT INTO public.search_expansions (original, expansion, boost, notes)
SELECT v.original, v.expansion, v.boost, v.notes
FROM (VALUES
  ('ecitizen', 'eCitizen government services portal passport ID', 3.0, 'Main online services portal'),
  ('itax', 'KRA iTax Kenya Revenue Authority tax PIN returns', 3.0, 'Tax portal'),
  ('kra pin', 'Kenya Revenue Authority tax PIN registration iTax', 3.0, 'Tax PIN lookup'),
  ('ntsa', 'National Transport and Safety Authority TIMS driving licence', 3.0, 'Transport regulator'),
  ('tims', 'NTSA Transport Integrated Management System vehicle logbook', 2.8, 'Vehicle portal'),
  ('good conduct', 'police clearance certificate DCI', 3.0, 'Common citizen phrasing'),
  ('pcc', 'police clearance certificate good conduct DCI', 2.8, 'Police clearance acronym'),
  ('dci', 'Directorate of Criminal Investigations police clearance', 2.5, 'Investigations agency'),
  ('maisha', 'national identity card ID Maisha Namba', 2.8, 'Kenya digital ID'),
  ('id card', 'national identity card Maisha Namba registration', 2.8, 'ID services'),
  ('sha', 'Social Health Authority NHIF health insurance', 3.0, 'National health fund'),
  ('nhif', 'Social Health Authority SHA health insurance', 2.8, 'Former name of SHA'),
  ('nssf', 'National Social Security Fund pension', 2.8, 'Pension fund'),
  ('helb', 'Higher Education Loans Board student loan', 2.8, 'Student financing'),
  ('tsc', 'Teachers Service Commission', 2.8, 'Teachers commission'),
  ('knec', 'Kenya National Examinations Council', 2.5, 'Exams council'),
  ('kuccps', 'Kenya Universities and Colleges Central Placement Service', 2.5, 'University placement'),
  ('brs', 'Business Registration Service company registration', 2.8, 'Business registry'),
  ('ardhisasa', 'land title deed search Ministry of Lands', 2.8, 'Land registry portal'),
  ('huduma', 'Huduma Centre government services', 2.8, 'Service centres'),
  ('eta', 'Electronic Travel Authorisation visa Kenya', 2.6, 'Travel authorisation'),
  ('evisa', 'Electronic Travel Authorisation eTA Kenya visa', 2.4, 'Legacy visa term'),
  ('passport', 'e-passport travel document immigration eCitizen', 3.0, 'Travel document'),
  ('birth cert', 'birth certificate civil registration', 2.8, 'Civil registration'),
  ('driving license', 'driving licence NTSA renewal', 2.5, 'Spelling variant'),
  ('car search', 'motor vehicle search NTSA TIMS ownership', 2.6, 'Citizen phrasing'),
  ('pasport', 'passport', 2.2, 'Common typo'),
  ('passprot', 'passport', 2.2, 'Common typo'),
  ('goverment', 'government', 2.0, 'Common typo'),
  ('constitusion', 'constitution', 2.0, 'Common typo'),
  ('presidnt', 'president', 2.0, 'Common typo'),
  ('hudma', 'huduma', 2.0, 'Common typo'),
  ('certficate', 'certificate', 2.0, 'Common typo'),
  ('licens', 'licence', 2.0, 'Common typo'),
  ('registar', 'registrar', 2.0, 'Common typo')
) AS v(original, expansion, boost, notes)
WHERE NOT EXISTS (
  SELECT 1 FROM public.search_expansions se
  WHERE lower(se.original) = lower(v.original)
);

-- 8. Seed official Kenyan external government portals
INSERT INTO public.search_external_links (title, url, description, organisation, topic, keywords, popularity_boost)
VALUES
  ('eCitizen Kenya Portal', 'https://accounts.ecitizen.go.ke/', 'Official single sign-on portal for Kenyan government online services including passports, IDs, driving licences, and civil registration.', 'eCitizen / ICT Authority', 'Services', ARRAY['ecitizen','passport','id','good conduct','police clearance','birth certificate','business registration','marriage'], 2.5),
  ('KRA iTax Portal', 'https://itax.kra.go.ke/', 'File tax returns, apply for or retrieve a KRA PIN, check tax compliance certificates, and manage obligations online.', 'Kenya Revenue Authority', 'Tax and Money', ARRAY['kra','itax','tax','pin','returns','tcc','etims','paye','vat'], 2.4),
  ('NTSA Service Portal (TIMS)', 'https://serviceportal.ntsa.go.ke/', 'Apply for or renew driving licences, perform motor vehicle searches, transfer ownership, and check logbooks.', 'National Transport and Safety Authority', 'Transport', ARRAY['ntsa','tims','driving licence','driving license','logbook','car search','vehicle','number plate','inspection'], 2.2),
  ('Ardhisasa Land Registry', 'https://ardhisasa.lands.go.ke/', 'Official online land information management system for land searches, title deeds, transfers, and stamp duty.', 'Ministry of Lands and Physical Planning', 'Land and Housing', ARRAY['ardhisasa','land','title deed','land search','parcel','stamp duty','lands'], 2.0),
  ('Social Health Authority (SHA)', 'https://sha.go.ke/', 'Register for universal health coverage, check contributions, and find accredited health facilities in Kenya.', 'Social Health Authority', 'Health', ARRAY['sha','nhif','health','hospital','insurance','medical','afya'], 2.1),
  ('NSSF Kenya', 'https://www.nssf.or.ke/', 'Check pension contributions, register as a member, download statements, and claim social security benefits.', 'National Social Security Fund', 'Tax and Money', ARRAY['nssf','pension','retirement','social security','statement'], 1.9),
  ('HELB Student Portal', 'https://www.helb.co.ke/', 'Apply for student loans and bursaries, check loan status, download compliance certificates, and repay loans.', 'Higher Education Loans Board', 'Education', ARRAY['helb','student loan','university','tvet','bursary','repayment','clearance'], 2.0),
  ('Teachers Service Commission (TSC)', 'https://www.tsc.go.ke/', 'Teacher registration, TPAD, payslips, transfers, recruitment, and TSC online services.', 'Teachers Service Commission', 'Education', ARRAY['tsc','teacher','payslip','tpad','registration','education'], 2.0),
  ('Electronic Travel Authorisation (eTA) Kenya', 'https://www.etakenya.go.ke/', 'Official portal for international visitors to apply for a Kenya Electronic Travel Authorisation (formerly eVisa).', 'Directorate of Immigration Services', 'Passports and Travel', ARRAY['eta','evisa','visa','travel','immigration','tourist','kenya entry'], 1.9),
  ('Business Registration Service (BRS)', 'https://brs.go.ke/', 'Register companies, business names, partnerships, beneficial ownership, and search the official registry.', 'Business Registration Service', 'Business', ARRAY['brs','company registration','business name','cr12','ecitizen','business'], 1.9),
  ('Judiciary e-Filing Portal', 'https://efiling.court.go.ke/', 'File court cases electronically, track case status, pay court fees, and access official court documents.', 'The Judiciary', 'Law and Courts', ARRAY['judiciary','court','efiling','case','filing','law'], 1.7),
  ('Public Procurement Information Portal (PPIP)', 'https://tenders.go.ke/', 'Browse open public tenders, awarded contracts, and supplier opportunities across Kenyan public entities.', 'Public Procurement Regulatory Authority', 'Government', ARRAY['tenders','procurement','ppip','contracts','suppliers'], 1.7),
  ('Kenya Law (Official Legislation & Case Law)', 'https://new.kenyalaw.org/', 'Official repository of the Constitution of Kenya, Acts of Parliament, subsidiary legislation, Kenya Gazette, and court judgments.', 'National Council for Law Reporting', 'Law and Courts', ARRAY['kenya law','legislation','acts','gazette','judgments','constitution','case law'], 1.9)
ON CONFLICT (url) DO NOTHING;

-- 9. Seed high-priority Best Bets for top Kenyan citizen queries
INSERT INTO public.search_bets (query, match_type, bet_type, title, url, snippet, entity_type, position, is_active)
VALUES
  ('passport', 'stemmed', 'best', 'eCitizen Kenya Portal (Passports & Immigration)', 'https://accounts.ecitizen.go.ke/', 'Apply for or renew a Kenyan e-passport online through the official eCitizen portal.', 'External Portal', 1, true),
  ('kra', 'exact', 'best', 'KRA iTax Portal', 'https://itax.kra.go.ke/', 'File tax returns, apply for a KRA PIN, or verify a Tax Compliance Certificate.', 'External Portal', 1, true),
  ('iebc', 'exact', 'best', 'Independent Electoral and Boundaries Commission (IEBC)', '/government/institutions/iebc', 'Official profile, mandate, voter registration, and election resources for IEBC.', 'Institution', 1, true),
  ('constitution', 'stemmed', 'best', 'Constitution of Kenya, 2010', '/constitution', 'Browse chapters, articles, and schedules of the Constitution of Kenya.', 'Constitution', 1, true),
  ('2027 election', 'exact', 'best', 'Elections and voting in Kenya', '/elections', 'Voter registration, IEBC polling stations, political parties, and 2027 election information.', 'Guide', 1, true),
  ('ntsa', 'exact', 'best', 'NTSA Service Portal (TIMS)', 'https://serviceportal.ntsa.go.ke/', 'Driving licence renewals, motor vehicle searches, logbooks, and transfers.', 'External Portal', 1, true)
ON CONFLICT DO NOTHING;
