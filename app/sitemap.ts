import { taskGuides } from '@/lib/guides/task-guides';
import { sections as hgwSections } from './how-government-works/_shared';
import { sections as hpmSections } from './how-public-money-works/_shared';
import { MetadataRoute } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import { supabaseFetch } from '@/lib/supabase/fetch';
import {
  hasRealSupabasePublicEnv,
  resolveSupabasePublicEnv,
} from '@/lib/supabase/env';
import { sanityClient } from '@/lib/sanity/client';
import { getAllTopicSlugs } from '@/lib/topics';
import { getAllNationalEventSlugs } from '@/lib/data/national-events';
import { getAllAskProfileSlugs } from '@/lib/data/ask-shows';
/** Rebuild periodically â€” crawlers must not force heavy Worker work each hit. */
export const revalidate = 3600;

const BASE_URL = 'https://www.citizenguide.ke';

const WORLD_ATHLETICS_PATHS = [
  '',
  '/about',
  '/athlete-eligibility',
  '/athlete-qualification',
  '/championship-dates',
  '/championships-explained',
  '/combined-events',
  '/competition-rounds',
  '/competition-training-venues',
  '/countries-athletes',
  '/dates-venues',
  '/entries-start-lists',
  '/events-competition-format',
  '/field-events',
  '/host-cities',
  '/kasarani-stadium',
  '/kenya-team',
  '/kenya-world-athletics',
  '/medals-records-results',
  '/nairobi-selection',
  '/national-team-selection',
  '/official-announcements',
  '/organizers',
  '/participating-countries',
  '/road-events',
  '/road-events-ceremonies',
  '/track-events',
  '/why-nairobi-2029-matters',
] as const;

interface SitemapEntry {
  url: string;
  lastModified?: Date | string;
  changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: number;
}

type SlugRow = { slug: string; updated_at?: string | null };

/** Paginate Supabase so we stay under default max-rows and Worker time limits. */
async function fetchAllSlugs(
  table: string,
  options: {
    /** Extra PostgREST filters applied after select (eq/neq). */
    // Supabase's table name is dynamic here, so the generated builder cannot be narrowed further.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    apply?: (q: any) => any;
    pageSize?: number;
    maxRows?: number;
  } = {},
): Promise<SlugRow[]> {
  const pageSize = options.pageSize ?? 500;
  const maxRows = options.maxRows ?? 5000;
  const rows: SlugRow[] = [];

  try {
    const supabase = createPublicClient();
    for (let from = 0; from < maxRows; from += pageSize) {
      const to = from + pageSize - 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = supabase.from(table).select('slug, updated_at').range(from, to);
      if (options.apply) {
        q = options.apply(q);
      }
      const { data, error } = await q;
      if (error) {
        console.error(`[sitemap] ${table} page ${from}-${to}:`, error.message);
        break;
      }
      if (!data?.length) break;
      for (const row of data as { slug?: string; updated_at?: string | null }[]) {
        if (row.slug) rows.push({ slug: row.slug, updated_at: row.updated_at });
      }
      if (data.length < pageSize) break;
    }
  } catch (e) {
    console.error(`[sitemap] ${table} failed:`, e);
  }

  return rows;
}

/**
 * Fallback when Supabase client fails on the Worker: direct PostgREST.
 * Uses runtime env (Cloudflare Worker vars), not build-time placeholders alone.
 */
async function fetchSlugsViaRest(
  table: string,
  queryExtra = '',
  maxRows = 2000,
): Promise<{ slug: string; updated_at?: string | null }[]> {
  const env = resolveSupabasePublicEnv(false);
  if (!hasRealSupabasePublicEnv(env)) {
    console.error('[sitemap] Supabase env missing at runtime â€” dynamic URLs skipped');
    return [];
  }

  const rows: { slug: string; updated_at?: string | null }[] = [];
  const pageSize = 500;

  try {
    for (let from = 0; from < maxRows; from += pageSize) {
      const to = from + pageSize - 1;
      const qs = new URLSearchParams();
      qs.set('select', 'slug,updated_at');
      const url = `${env.url}/rest/v1/${table}?${qs.toString()}${queryExtra ? `&${queryExtra}` : ''}`;
      const res = await supabaseFetch(url, {
        headers: {
          apikey: env.key,
          Authorization: `Bearer ${env.key}`,
          Range: `${from}-${to}`,
          Prefer: 'count=exact',
        },
        // Cache at the edge for the route revalidate window
        next: { revalidate: 3600 },
      });
      if (!res.ok) {
        console.error(`[sitemap] REST ${table} ${res.status}:`, await res.text().catch(() => ''));
        break;
      }
      const data = (await res.json()) as { slug?: string; updated_at?: string | null }[];
      if (!Array.isArray(data) || data.length === 0) break;
      for (const row of data) {
        if (row.slug) rows.push({ slug: row.slug, updated_at: row.updated_at });
      }
      if (data.length < pageSize) break;
    }
  } catch (e) {
    console.error(`[sitemap] REST ${table} failed:`, e);
  }

  return rows;
}

async function getGazetteUrls(): Promise<SitemapEntry[]> {
  const urls: SitemapEntry[] = [];
  const pageSize = 500;

  try {
    // Gazette notice URLs are canonical records and should be discoverable
    // without requiring crawlers to traverse every issue page first.
    const supabase = createPublicClient();

    for (let offset = 0; ; offset += pageSize) {
      const { data: notices, error } = await supabase
        .from('gazette_notices')
        .select('id, issue_id, notice_number')
        .not('issue_id', 'is', null)
        .not('notice_number', 'is', null)
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;
      if (!notices?.length) break;

      const issueIds = Array.from(new Set(notices.map((notice: { issue_id: string }) => notice.issue_id)));
      const { data: issues, error: issueError } = await supabase
        .from('gazette_issues')
        .select('id, year, issue_number')
        .in('id', issueIds);

      if (issueError) throw issueError;
      const issueById = new Map<string, { year: number; issue_number: number | null }>(
        (issues ?? []).map((issue: { id: string; year: number; issue_number: number | null }) => [
          issue.id,
          { year: issue.year, issue_number: issue.issue_number },
        ]),
      );

      for (const notice of notices as { issue_id: string; notice_number: number }[]) {
        const issue = issueById.get(notice.issue_id);
        if (!issue?.issue_number) continue;
        urls.push({
          url: `${BASE_URL}/kenya-gazette/${issue.year}/${issue.issue_number}/notice/${notice.notice_number}`,
          changeFrequency: 'yearly',
          priority: 0.6,
        });
      }

      if (notices.length < pageSize) break;
    }

    for (let offset = 0; ; offset += pageSize) {
      const { data: documents, error } = await supabase
        .from('gazette_historical_documents')
        .select('document_code, updated_at')
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;
      if (!documents?.length) break;

      for (const document of documents as { document_code: string; updated_at?: string | null }[]) {
        urls.push({
          url: `${BASE_URL}/kenya-gazette/historical/${encodeURIComponent(document.document_code)}`,
          lastModified: document.updated_at ? new Date(document.updated_at) : undefined,
          changeFrequency: 'yearly',
          priority: 0.65,
        });
      }

      if (documents.length < pageSize) break;
    }
  } catch (error) {
    console.error('[sitemap] Gazette notice URLs unavailable:', error);
  }

  return urls;
}

async function getGovernmentFormUrls(): Promise<SitemapEntry[]> {
  const urls: SitemapEntry[] = [];
  const pageSize = 500;

  try {
    const supabase = createPublicClient();
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from('government_forms')
        .select('department_slug, slug, updated_at')
        .eq('is_published', true)
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;
      if (!data?.length) break;

      for (const form of data as { department_slug: string; slug: string; updated_at?: string | null }[]) {
        urls.push({
          url: `${BASE_URL}/forms/${encodeURIComponent(form.department_slug)}/${encodeURIComponent(form.slug)}`,
          lastModified: form.updated_at ? new Date(form.updated_at) : undefined,
          changeFrequency: 'monthly',
          priority: 0.65,
        });
      }

      if (data.length < pageSize) break;
    }
  } catch (error) {
    console.error('[sitemap] Government form URLs unavailable:', error);
  }

  return urls;
}

async function getSupabaseUrls(): Promise<SitemapEntry[]> {
  const urls: SitemapEntry[] = [];
  const envOk = hasRealSupabasePublicEnv(resolveSupabasePublicEnv(false));

  // 1. LEADERS -> /government/people/[slug] (match public RLS: active OR historical non-Active)
  let leaders = envOk
    ? await fetchAllSlugs('leaders', {
        apply: (q) => q.or('is_active.eq.true,status.neq.Active'),
        maxRows: 2000,
      })
    : [];
  if (leaders.length === 0) {
    leaders = await fetchSlugsViaRest('leaders', 'or=(is_active.eq.true,status.neq.Active)', 2000);
  }
  for (const leader of leaders) {
    urls.push({
      url: `${BASE_URL}/government/people/${leader.slug}`,
      lastModified: leader.updated_at ? new Date(leader.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  // 2. MCAs (published) â†’ same people path
  let mcas = envOk
    ? await fetchAllSlugs('mcas', {
        apply: (q) => q.neq('status', 'Unpublished'),
        maxRows: 3000,
      })
    : [];
  if (mcas.length === 0) {
    mcas = await fetchSlugsViaRest('mcas', 'status=neq.Unpublished', 3000);
  }
  const peopleSlugs = new Set(urls.map((u) => u.url));
  for (const mca of mcas) {
    const url = `${BASE_URL}/government/people/${mca.slug}`;
    if (peopleSlugs.has(url)) continue;
    urls.push({
      url,
      lastModified: mca.updated_at ? new Date(mca.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.55,
    });
  }

  // 3. INSTITUTIONS
  let institutions = envOk
    ? await fetchAllSlugs('institutions', {
        apply: (q) => q.eq('is_active', true).eq('record_kind', 'institution'),
        maxRows: 2000,
      })
    : [];
  if (institutions.length === 0) {
    institutions = await fetchSlugsViaRest(
      'institutions',
      'is_active=eq.true&record_kind=eq.institution',
      2000,
    );
  }
  for (const inst of institutions) {
    urls.push({
      url: `${BASE_URL}/government/institutions/${inst.slug}`,
      lastModified: inst.updated_at ? new Date(inst.updated_at) : undefined,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  let temporaryBodies = envOk
    ? await fetchAllSlugs('institutions', {
        apply: (q) => q.eq('is_active', true).eq('record_kind', 'temporary_body'),
        maxRows: 2000,
      })
    : [];
  if (temporaryBodies.length === 0) {
    temporaryBodies = await fetchSlugsViaRest(
      'institutions',
      'is_active=eq.true&record_kind=eq.temporary_body',
      2000,
    );
  }
  for (const body of temporaryBodies) {
    urls.push({
      url: `${BASE_URL}/government/temporary-bodies/${body.slug}`,
      lastModified: body.updated_at ? new Date(body.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.55,
    });
  }

  let fundsLevies = envOk
    ? await fetchAllSlugs('institutions', {
        apply: (q) => q.eq('is_active', true).eq('record_kind', 'fund_levy'),
        maxRows: 2000,
      })
    : [];
  if (fundsLevies.length === 0) {
    fundsLevies = await fetchSlugsViaRest(
      'institutions',
      'is_active=eq.true&record_kind=eq.fund_levy',
      2000,
    );
  }
  for (const fund of fundsLevies) {
    urls.push({
      url: `${BASE_URL}/government/funds-levies/${encodeURIComponent(fund.slug)}`,
      lastModified: fund.updated_at ? new Date(fund.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.65,
    });
  }

  // Published documents -> /documents/[slug] (match RLS: published_at IS NOT NULL AND status <> 'Draft')
  let documents = envOk
    ? await fetchAllSlugs('documents', {
        apply: (q) => q.not('published_at', 'is', null).neq('status', 'Draft'),
        maxRows: 5000,
      })
    : [];
  if (documents.length === 0) {
    documents = await fetchSlugsViaRest(
      'documents',
      'published_at=not.is.null&status=neq.Draft',
      5000,
    );
  }
  for (const doc of documents) {
    urls.push({
      url: `${BASE_URL}/documents/${encodeURIComponent(doc.slug)}`,
      lastModified: doc.updated_at ? new Date(doc.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  // Published presidential speeches & communiqués -> /government/presidency/speeches/[slug]
  let speeches = envOk
    ? await fetchAllSlugs('presidential_speeches', {
        apply: (q) => q.eq('is_published', true),
        maxRows: 5000,
      })
    : [];
  if (speeches.length === 0) {
    speeches = await fetchSlugsViaRest('presidential_speeches', 'is_published=eq.true', 5000);
  }
  for (const speech of speeches) {
    urls.push({
      url: `${BASE_URL}/government/presidency/speeches/${encodeURIComponent(speech.slug)}`,
      lastModified: speech.updated_at ? new Date(speech.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.65,
    });
  }

  // Published cabinet briefs -> /government/cabinet/briefs/[slug]
  let cabinetBriefs = envOk
    ? await fetchAllSlugs('cabinet_briefs', {
        apply: (q) => q.eq('is_published', true),
        maxRows: 2000,
      })
    : [];
  if (cabinetBriefs.length === 0) {
    cabinetBriefs = await fetchSlugsViaRest('cabinet_briefs', 'is_published=eq.true', 2000);
  }
  for (const brief of cabinetBriefs) {
    urls.push({
      url: `${BASE_URL}/government/cabinet/briefs/${encodeURIComponent(brief.slug)}`,
      lastModified: brief.updated_at ? new Date(brief.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.65,
    });
  }

  // Registered political parties from Supabase -> /elections/political-parties/[slug]
  const politicalParties: Array<{ slug: string; updated_at?: string | null; status?: string | null }> = [];
  if (envOk) {
    try {
      const supabase = createPublicClient();
      const { data, error } = await supabase
        .from('political_parties')
        .select('slug, updated_at, status')
        .not('slug', 'is', null)
        .limit(1000);
      if (!error && data) {
        for (const row of data as Array<{ slug?: string | null; updated_at?: string | null; status?: string | null }>) {
          if (row.slug) {
            politicalParties.push({
              slug: row.slug,
              updated_at: row.updated_at,
              status: row.status,
            });
          }
        }
      }
    } catch (e) {
      console.error('[sitemap] political_parties failed:', e);
    }
  }
  for (const party of politicalParties) {
    urls.push({
      url: `${BASE_URL}/elections/political-parties/${encodeURIComponent(party.slug)}`,
      lastModified: party.updated_at ? new Date(party.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: (party.status || '').toLowerCase() === 'active' ? 0.65 : 0.45,
    });
  }

  let committees = envOk
    ? await fetchAllSlugs('parliamentary_committees', {
        apply: (q) => q.eq('is_published', true),
        maxRows: 2000,
      })
    : [];
  if (committees.length === 0) {
    committees = await fetchSlugsViaRest('parliamentary_committees', 'is_published=eq.true', 2000);
  }
  for (const committee of committees) {
    urls.push({
      url: `${BASE_URL}/government/legislature/committees/${committee.slug}`,
      lastModified: committee.updated_at ? new Date(committee.updated_at) : undefined,
      changeFrequency: 'weekly',
      priority: 0.6,
    });
  }

  // 4. COUNTIES â€” profiles are institution pages (/government/institutions/[slug])
  // Index pages only here; individual county URLs are covered by institutions above.
  // Keep a note in the HTML sitemap; avoid duplicate /government/counties/[slug] URLs.

  // 5. WARDS (cap â€” large table)
  let wards = envOk
    ? await fetchAllSlugs('wards', { maxRows: 2000, pageSize: 500 })
    : [];
  if (wards.length === 0) {
    wards = await fetchSlugsViaRest('wards', '', 2000);
  }
  for (const w of wards) {
    urls.push({
      url: `${BASE_URL}/government/counties/wards/${w.slug}/about`,
      lastModified: w.updated_at ? new Date(w.updated_at) : undefined,
      changeFrequency: 'monthly',
      priority: 0.5,
    });
  }

  try {
    const services = await fetchAllSlugs('government_services', {
      apply: (q) => q.eq('is_published', true),
      maxRows: 10000,
      pageSize: 500,
    });
    for (const service of services) urls.push({ url: `${BASE_URL}/${service.slug}`, lastModified: service.updated_at ? new Date(service.updated_at) : undefined, changeFrequency: 'weekly', priority: 0.7 });

    const smartAnswerServices = await fetchAllSlugs('government_services', {
      apply: (q) => q.eq('is_published', true).eq('template_type', 'smart_answer'),
      maxRows: 10000,
      pageSize: 500,
    });
    for (const service of smartAnswerServices) urls.push({
      url: `${BASE_URL}/${service.slug}/smart-answer`,
      lastModified: service.updated_at ? new Date(service.updated_at) : undefined,
      changeFrequency: 'weekly',
      priority: 0.65,
    });

    for (let offset = 0; ; offset += 500) {
      const { data, error } = await createPublicClient()
        .from('hansard_sittings')
        .select('slug,updated_at')
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .order('id')
        .range(offset, offset + 499);
      if (error) throw error;
      for (const row of data || []) {
        if (row.slug) {
          urls.push({
            url: `${BASE_URL}/government/legislature/hansard/sitting/${encodeURIComponent(row.slug)}`,
            lastModified: row.updated_at ? new Date(row.updated_at) : undefined,
            changeFrequency: 'monthly',
            priority: 0.6,
          });
        }
      }
      if (!data || data.length < 500) break;
    }
  } catch (error) { console.error('Content sitemap unavailable', error); }

  // Index pages (canonical destinations only â€” no redirect sources)
  urls.push(
    { url: `${BASE_URL}/government`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/government/people`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/institutions`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/counties`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/counties/governors`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/counties/county-assemblies`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/counties/wards/mcas`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/government/legislature`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/legislature/committees`, changeFrequency: 'weekly', priority: 0.8 },
  );

  console.info(
    `[sitemap] supabase urls: leaders=${leaders.length} mcas=${mcas.length} institutions=${institutions.length} funds=${fundsLevies.length} docs=${documents.length} speeches=${speeches.length} briefs=${cabinetBriefs.length} parties=${politicalParties.length} wards=${wards.length} total_dynamic=${urls.length}`,
  );

  return urls;
}

async function getSanityUrls(): Promise<SitemapEntry[]> {
  const urls: SitemapEntry[] = [];

  try {
    const guides = await sanityClient.fetch(
      `*[_type == "guide" && defined(slug.current)]{ "slug": slug.current, _updatedAt }`,
    );
    guides?.forEach((g: { slug?: string; _updatedAt?: string }) => {
      if (!g.slug) return;
      urls.push({
        url: `${BASE_URL}/guides/${g.slug}`,
        lastModified: g._updatedAt ? new Date(g._updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    });
  } catch (e) {
    console.error('[sitemap] guides:', e);
  }

  try {
    const articles = await sanityClient.fetch(
      `*[_type == "constitutionArticle" && defined(chapter) && defined(articleNumber)]{ 
        chapter, 
        articleNumber, 
        _updatedAt
      }`,
    );

    if (articles && articles.length > 0) {
      const uniqueChapters = new Map<number, { _updatedAt?: string }>();

      articles.forEach((a: { chapter: number; _updatedAt?: string }) => {
        if (!uniqueChapters.has(a.chapter)) {
          uniqueChapters.set(a.chapter, a);
        }
      });

      uniqueChapters.forEach((chapterData, chapterNum) => {
        urls.push({
          url: `${BASE_URL}/constitution/chapter/${chapterNum}`,
          lastModified: chapterData._updatedAt ? new Date(chapterData._updatedAt) : undefined,
          changeFrequency: 'monthly',
          priority: 0.7,
        });
      });

      articles.forEach(
        (a: { chapter: number; articleNumber: number; _updatedAt?: string }) => {
          urls.push({
            url: `${BASE_URL}/constitution/article/${a.articleNumber}`,
            lastModified: a._updatedAt ? new Date(a._updatedAt) : undefined,
            changeFrequency: 'monthly',
            priority: 0.8,
          });
        },
      );
    }
  } catch (e) {
    console.error('[sitemap] constitution:', e);
  }

  try {
    const acts = await sanityClient.fetch(
      `*[_type == "actOfParliament" && defined(slug.current)]{ "slug": slug.current, _updatedAt }`,
    );
    acts?.forEach((a: { slug?: string; _updatedAt?: string }) => {
      if (!a.slug) return;
      urls.push({
        url: `${BASE_URL}/legislation/acts/${a.slug}`,
        lastModified: a._updatedAt ? new Date(a._updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    });
  } catch (e) {
    console.error('[sitemap] acts:', e);
  }

  try {
    const trips = await sanityClient.fetch(
      `*[_type == "presidentialTrip" && defined(slug.current)]{ "slug": slug.current, _updatedAt }`,
    );
    trips?.forEach((t: { slug?: string; _updatedAt?: string }) => {
      if (!t.slug) return;
      urls.push({
        url: `${BASE_URL}/government/presidential-visits/${t.slug}`,
        lastModified: t._updatedAt ? new Date(t._updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
      });
    });
  } catch (e) {
    console.error('[sitemap] trips:', e);
  }

  try {
    const parties = await sanityClient.fetch(
      `*[_type == "politicalParty" && defined(slug.current)]{ "slug": slug.current, _updatedAt }`,
    );
    parties?.forEach((p: { slug?: string; _updatedAt?: string }) => {
      if (!p.slug) return;
      urls.push({
        url: `${BASE_URL}/elections/political-parties/${p.slug}`,
        lastModified: p._updatedAt ? new Date(p._updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
      });
    });
  } catch (e) {
    console.error('[sitemap] parties:', e);
  }

  return urls;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only final canonical destinations â€” never redirect sources (those inflate GSC "Page with redirect")
  const staticUrls: SitemapEntry[] = [
    { url: BASE_URL, changeFrequency: 'daily', priority: 1.0 },

    { url: `${BASE_URL}/government`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/government/cabinet`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/cabinet/briefs`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/government/commissions`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/diplomatic-missions`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/government/presidency`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/presidency/speeches`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/government/deputy-presidency`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/prime-cabinet-secretary`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/people`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/institutions`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/funds-levies`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/judiciary`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/legislature`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/legislature/hansard`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/legislature/hansard/national-assembly`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/government/legislature/hansard/senate`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/government/legislature/hansard/county-assemblies`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/legislature/hansard/members`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/counties`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/government/counties/wards`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/government/presidential-visits`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/government/cabinet-decisions`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/executive-orders`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/publications`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/speeches`, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${BASE_URL}/government/consultations`, changeFrequency: 'weekly', priority: 0.65 },

    { url: `${BASE_URL}/elections`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/elections/general-elections`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/elections/general-elections/timeline`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/elections/general-elections/operation-plan`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/elections/by-elections`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/elections/referendums`, changeFrequency: 'yearly', priority: 0.7 },
    { url: `${BASE_URL}/elections/voter-registration`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/elections/political-parties`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/elections/coalitions`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/elections/polling-stations`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/elections/registered-voters`, changeFrequency: 'monthly', priority: 0.65 },
    { url: `${BASE_URL}/elections/iebc-offices`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/elections/about`, changeFrequency: 'yearly', priority: 0.6 },

    { url: `${BASE_URL}/constitution`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/constitution/article/7`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/constitution/article/209`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/constitution/article/225`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/constitution/article/245`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/constitution/article/248`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/constitution/article/250`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/legislation`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/legislation/acts`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/legislation/counties`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/legislation/subsidiary`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/legislation/treaties`, changeFrequency: 'monthly', priority: 0.7 },

    { url: `${BASE_URL}/documents`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/documents/vision-2030`, changeFrequency: 'monthly', priority: 0.7 },

    { url: `${BASE_URL}/search`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/open-data`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/open-data/datasets`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/open-data/standards`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/open-data/counties`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/open-data/wards`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/open-data/institutions`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/open-data/polling-stations`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/open-data/political-parties`, changeFrequency: 'monthly', priority: 0.65 },
    { url: `${BASE_URL}/open-data/epra-fuel-prices`, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${BASE_URL}/open-data/themes/elections`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/open-data/themes/geography`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/open-data/collections/energy-prices`, changeFrequency: 'weekly', priority: 0.65 },

    { url: `${BASE_URL}/guides`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/society-and-culture`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/national-events`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/national-events/ask-shows`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/national-events/devolution-conference`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/national-events/devolution-sensitisation-week`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/national-events/kenya-music-festival`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/national-events/kenya-national-drama-and-film-festival`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/national-events/official-national-days`, changeFrequency: 'yearly', priority: 0.65 },
    { url: `${BASE_URL}/national-events/civic-and-public-participation-events`, changeFrequency: 'monthly', priority: 0.65 },
    { url: `${BASE_URL}/society-and-culture/holidays`, changeFrequency: 'yearly', priority: 0.65 },

    { url: `${BASE_URL}/national-symbols`, changeFrequency: 'yearly', priority: 0.7 },
    { url: `${BASE_URL}/religion-and-faith`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/services`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/services/a-z`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/services/popular`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/topics`, changeFrequency: 'weekly', priority: 0.9 },

    { url: `${BASE_URL}/how-government-works`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/county-vs-national`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/how-public-money-works`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/constitution-and-laws`, changeFrequency: 'monthly' as const, priority: 0.8 },
    ...taskGuides.map((g) => ({ url: `${BASE_URL}/guides/${g.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    ...hgwSections.map((s) => ({ url: `${BASE_URL}/how-government-works/${s.slug}`, changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...hpmSections.map((s) => ({ url: `${BASE_URL}/how-public-money-works/${s.slug}`, changeFrequency: 'monthly' as const, priority: 0.6 })),
    { url: `${BASE_URL}/ecitizen`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/huduma-centres`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/huduma-centres/locations`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/find-your-representatives`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/contact-government`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/complain-about-government`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/access-to-information`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/scams`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/emergency-safety`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/kenya-gazette`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/kenya-gazette/archive`, changeFrequency: 'monthly', priority: 0.65 },
    { url: `${BASE_URL}/kenya-gazette/issues`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/kenya-gazette/search`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/forms`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/guides/having-a-baby`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/guides/registering-a-death`, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${BASE_URL}/guides/starting-a-business`, changeFrequency: 'monthly', priority: 0.75 },

    { url: `${BASE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/help`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/contact`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/disclaimer`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/copyright`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${BASE_URL}/editorial-policy`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/content-style-guide`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/corrections`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE_URL}/accessibility`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/cookies`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/feedback`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE_URL}/support`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE_URL}/sitemap`, changeFrequency: 'monthly', priority: 0.4 },
  ];

  staticUrls.push(
    ...WORLD_ATHLETICS_PATHS.map((path) => ({
      url: `${BASE_URL}/world-athletics-championships-2029${path}`,
      changeFrequency: 'monthly' as const,
      priority: path === '' ? 0.8 : 0.65,
    })),
  );

  const topicSlugs = await getAllTopicSlugs();
  const topicUrls: SitemapEntry[] = topicSlugs.map((slug) => ({
    url: `${BASE_URL}/topics/${slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.75,
  }));

  const nationalEventSlugs = await getAllNationalEventSlugs();
  const nationalEventUrls: SitemapEntry[] = nationalEventSlugs.map((slug) => ({
    url: `${BASE_URL}/national-events/${slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.65,
  }));

  const askProfileSlugs = await getAllAskProfileSlugs();
  const askProfileUrls: SitemapEntry[] = askProfileSlugs.map((slug) => ({
    url: `${BASE_URL}/national-events/ask-shows/${slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  const [supabaseUrls, sanityUrls, gazetteUrls, governmentFormUrls] = await Promise.all([
    getSupabaseUrls(),
    getSanityUrls(),
    getGazetteUrls(),
    getGovernmentFormUrls(),
  ]);

  const allUrls = [
    ...staticUrls,
    ...topicUrls,
    ...nationalEventUrls,
    ...askProfileUrls,
    ...supabaseUrls,
    ...sanityUrls,
    ...gazetteUrls,
    ...governmentFormUrls,
  ];

  const unique = Array.from(
    new Map(
      allUrls.map((entry) => {
        const url = new URL(entry.url);
        url.hash = '';
        url.search = '';
        if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');
        return [url.toString(), { ...entry, url: url.toString() }];
      }),
    ).values(),
  );

  return unique.map((entry) => ({
    url: entry.url,
    lastModified: entry.lastModified,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}

