import "server-only";
import { unstable_cache } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";
import { normalizeSearch, scoreSearch } from "./match";
import { resultHref, type SearchHit } from "./results";
import { searchSite } from "./search";

export type SearchExpansionRow = {
  id?: string;
  original: string;
  expansion: string;
  boost: number | string | null;
  notes?: string | null;
};

export type SearchBetRow = {
  id?: string;
  query: string;
  match_type: "exact" | "stemmed";
  bet_type: "best" | "worst";
  title: string;
  url: string;
  snippet?: string | null;
  entity_type: string;
  position: number;
  is_active: boolean;
};

export type SearchExternalLinkRow = {
  id?: string;
  title: string;
  url: string;
  description: string;
  organisation?: string | null;
  topic?: string | null;
  keywords: string[];
  popularity_boost: number | string | null;
  is_active: boolean;
};

export type SearchSortOrder = "relevance" | "most_viewed" | "newest" | "-public_timestamp";

export type GovukSearchHit = SearchHit & {
  href: string;
  external?: boolean;
  isBestBet?: boolean;
  organisation?: string | null;
  topic?: string | null;
  public_timestamp?: string | null;
  status?: string | null;
  views_14d?: number;
};

export type FacetBucket = { value: string; count: number };

export type GovukSearchParams = {
  q?: string;
  order?: string;
  page?: number;
  pageSize?: number;
  includeWithdrawn?: boolean;
  filterDocumentType?: string[];
  rejectDocumentType?: string[];
  filterOrganisations?: string[];
  rejectOrganisations?: string[];
  filterTopics?: string[];
  rejectTopics?: string[];
  updatedAfter?: string | null;
  updatedBefore?: string | null;
  aggregateFields?: string[];
};

const EXCLUDED_UTILITY_EXACT = new Set(["/", "/login", "/admin", "/search", "/search/all"]);
const EXCLUDED_UTILITY_PREFIXES = [
  "/admin/",
  "/cg-ke-",
  "/api/",
  "/studio",
  "/auth/",
  "/_next/",
  "/support/checkout-mock",
];

export function isExcludedUtilityPath(href: string): boolean {
  if (!href || href.startsWith("https://")) return false;
  const clean = href.split("?")[0].split("#")[0];
  if (EXCLUDED_UTILITY_EXACT.has(clean)) return true;
  return EXCLUDED_UTILITY_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function isSafeSearchUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//") && !/[\\\u0000-\u001f]/.test(url)) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function simpleStem(word: string): string {
  if (word.length <= 3) return word;
  return word
    .replace(/(ies)$/i, "y")
    .replace(/(ing|ed|es|s)$/i, (match) => (word.length - match.length >= 3 ? "" : match));
}

export function parseSplitDate(
  year?: string | null,
  month?: string | null,
  day?: string | null,
): string | null {
  const y = Number((year || "").trim());
  if (!Number.isInteger(y) || y < 1900 || y > 2100) return null;
  const mRaw = (month || "").trim();
  const dRaw = (day || "").trim();
  const m = mRaw ? Number(mRaw) : 1;
  const d = dRaw ? Number(dRaw) : 1;
  if (!Number.isInteger(m) || m < 1 || m > 12) return null;
  if (!Number.isInteger(d) || d < 1 || d > 31) return null;
  const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const check = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(check.getTime())) return null;
  return check.toISOString().slice(0, 10);
}

export function expandQueryWithSynonyms(
  rawQuery: string,
  expansions: SearchExpansionRow[],
): string[] {
  const normalized = normalizeSearch(rawQuery);
  if (!normalized) return [];
  const terms = new Set<string>([rawQuery.trim()]);
  const queryTokens = new Set(normalized.split(" "));

  for (const row of expansions) {
    const orig = normalizeSearch(row.original);
    if (!orig) continue;
    const origTokens = orig.split(" ");
    const matchesExact = normalized === orig || normalized.includes(` ${orig} `) || normalized.startsWith(`${orig} `) || normalized.endsWith(` ${orig}`);
    const matchesToken = origTokens.length === 1 && queryTokens.has(orig);
    if (matchesExact || matchesToken) {
      const expanded = row.expansion.trim();
      if (expanded) terms.add(expanded);
    }
  }
  return Array.from(terms).slice(0, 4);
}

function matchesBet(bet: SearchBetRow, normalizedQuery: string): boolean {
  const target = normalizeSearch(bet.query);
  if (!target || !normalizedQuery) return false;
  if (bet.match_type === "exact") {
    return normalizedQuery === target;
  }
  const qStems = normalizedQuery.split(" ").map(simpleStem);
  const tStems = target.split(" ").map(simpleStem);
  return tStems.every((stem) => qStems.includes(stem));
}

function resolveDefaultSort(q: string, requested?: string): "relevance" | "most_viewed" | "newest" {
  const clean = (requested || "").trim().toLowerCase();
  if (clean === "relevance") return "relevance";
  if (clean === "most_viewed" || clean === "popular" || clean === "views") return "most_viewed";
  if (clean === "newest" || clean === "-public_timestamp" || clean === "public_timestamp") return "newest";
  // Context-aware GOV.UK default: Relevance when searching by keyword, Most viewed when browsing filters alone.
  return q ? "relevance" : "most_viewed";
}

function toList(values?: string[]): string[] {
  if (!values) return [];
  return Array.from(
    new Set(
      values
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 20),
    ),
  );
}

const getCachedSearchConfig = unstable_cache(
  async () => {
    const db = createPublicClient();
    const [expansionsRes, betsRes, externalRes, popularityRes] = await Promise.allSettled([
      db.from("search_expansions").select("original,expansion,boost,notes").limit(500),
      db.from("search_bets").select("query,match_type,bet_type,title,url,snippet,entity_type,position,is_active").eq("is_active", true).order("position", { ascending: true }).limit(200),
      db.from("search_external_links").select("title,url,description,organisation,topic,keywords,popularity_boost,is_active").eq("is_active", true).limit(200),
      db.rpc("get_search_popularity_14d"),
    ]);

    const popularity: Record<string, number> = {};
    if (popularityRes.status === "fulfilled" && Array.isArray(popularityRes.value.data)) {
      for (const row of popularityRes.value.data as Array<{ path: string; views: number | string }>) {
        if (row.path) popularity[row.path] = Number(row.views) || 0;
      }
    }

    return {
      expansions: (expansionsRes.status === "fulfilled" ? expansionsRes.value.data : []) as SearchExpansionRow[] || [],
      bets: (betsRes.status === "fulfilled" ? betsRes.value.data : []) as SearchBetRow[] || [],
      externalLinks: (externalRes.status === "fulfilled" ? externalRes.value.data : []) as SearchExternalLinkRow[] || [],
      popularity,
    };
  },
  ["govuk-search-config-v1"],
  {
    revalidate: 3600,
    tags: ["search", "documents"],
  },
);

export const getCachedQueryCompletions = unstable_cache(
  async (prefix: string, limit: number) => {
    const db = createPublicClient();
    const { data, error } = await db.rpc("get_search_query_completions", {
      p_prefix: prefix,
      p_limit: Math.min(5, Math.max(1, limit)),
    });
    if (error || !Array.isArray(data)) return [];
    return (data as Array<{ query: string; score: number }>)
      .map((row) => row.query)
      .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
      .slice(0, 5);
  },
  ["govuk-query-completions-v1"],
  {
    revalidate: 3600,
    tags: ["search", "documents"],
  },
);

function buildFacetBuckets(hits: GovukSearchHit[], pick: (hit: GovukSearchHit) => string | null | undefined): FacetBucket[] {
  const counts = new Map<string, number>();
  for (const hit of hits) {
    const value = pick(hit)?.trim();
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, 25);
}

export async function runGovukSearch(params: GovukSearchParams) {
  const rawQuery = (params.q || "").trim().replace(/\s+/g, " ").slice(0, 120);
  const normalizedQuery = normalizeSearch(rawQuery);
  const hasQuery = /[\p{L}\p{N}]/u.test(rawQuery);
  const order = resolveDefaultSort(hasQuery ? rawQuery : "", params.order);
  const pageSize = Math.max(1, Math.min(50, Math.floor(params.pageSize || 20)));
  const requestedPage = Math.max(1, Math.min(100, Math.floor(params.page || 1)));
  const includeWithdrawn = Boolean(params.includeWithdrawn);

  const filterTypes = toList(params.filterDocumentType);
  const rejectTypes = toList(params.rejectDocumentType);
  const filterOrgs = toList(params.filterOrganisations);
  const rejectOrgs = toList(params.rejectOrganisations);
  const filterTopics = toList(params.filterTopics);
  const rejectTopics = toList(params.rejectTopics);

  const config = await getCachedSearchConfig();
  const expandedTerms = hasQuery ? expandQueryWithSynonyms(rawQuery, config.expansions) : [];

  const db = createPublicClient();
  let partialFailure = false;
  const candidateMap = new Map<string, GovukSearchHit>();

  const addCandidate = (hit: GovukSearchHit) => {
    if (!hit.name || !isSafeSearchUrl(hit.href)) return;
    if (isExcludedUtilityPath(hit.href)) return;
    const existing = candidateMap.get(hit.href);
    if (!existing || (hit.rank || 0) > (existing.rank || 0)) {
      candidateMap.set(hit.href, hit);
    }
  };

  if (hasQuery) {
    // Primary query + up to 1 synonym expansion pass (invisibly boosts recall without altering visible q)
    const primaryTask = searchSite(db, rawQuery, "", 100);
    const expansionQuery = expandedTerms.find((t) => normalizeSearch(t) !== normalizedQuery);
    const secondaryTask = expansionQuery
      ? searchSite(db, expansionQuery.slice(0, 100), "", 40)
      : Promise.resolve({ results: [] as SearchHit[], partialFailure: false });

    const [primary, secondary] = await Promise.all([primaryTask, secondaryTask]);
    partialFailure = primary.partialFailure;

    for (const hit of primary.results) {
      const href = resultHref(hit);
      const views = config.popularity[href] || 0;
      const popularityBoost = Math.log1p(views) * 0.12;
      addCandidate({
        ...hit,
        href,
        views_14d: views,
        rank: (hit.rank || 0) + popularityBoost,
      });
    }

    for (const hit of secondary.results) {
      const href = resultHref(hit);
      const views = config.popularity[href] || 0;
      const popularityBoost = Math.log1p(views) * 0.12;
      addCandidate({
        ...hit,
        href,
        views_14d: views,
        // Slightly discount synonym-only matches relative to direct matches.
        rank: (hit.rank || 0) * 0.85 + popularityBoost,
      });
    }

    // Index matching external government portals
    for (const link of config.externalLinks) {
      const bestScore = Math.max(
        ...expandedTerms.map((term) =>
          scoreSearch(term, link.title, link.description, link.organisation, link.topic, ...(link.keywords || [])),
        ),
      );
      if (bestScore > 0) {
        const boost = Number(link.popularity_boost) || 1;
        addCandidate({
          id: `external:${link.url}`,
          name: link.title,
          slug: "",
          base_route: link.url,
          href: link.url,
          snippet: link.description,
          entity_type: "External Portal",
          organisation: link.organisation || null,
          topic: link.topic || null,
          external: true,
          views_14d: 0,
          rank: bestScore * 1.15 * Math.min(2, Math.max(0.5, boost * 0.5)),
        });
      }
    }
  } else {
    // Filter-only browse mode: populate from external portals + most viewed paths
    for (const link of config.externalLinks) {
      addCandidate({
        id: `external:${link.url}`,
        name: link.title,
        slug: "",
        base_route: link.url,
        href: link.url,
        snippet: link.description,
        entity_type: "External Portal",
        organisation: link.organisation || null,
        topic: link.topic || null,
        external: true,
        views_14d: Math.round((Number(link.popularity_boost) || 1) * 100),
        rank: Number(link.popularity_boost) || 1,
      });
    }
    const { data: docs } = await db
      .from("documents")
      .select("id, title, slug, summary, publisher_text, publication_date, status, published_at")
      .order("publication_date", { ascending: false, nullsFirst: false })
      .limit(100);
    for (const doc of docs || []) {
      const href = `/documents/${doc.slug}`;
      addCandidate({
        id: doc.id,
        name: doc.title,
        slug: doc.slug,
        base_route: "/documents",
        href,
        snippet: doc.summary,
        entity_type: "Document",
        organisation: doc.publisher_text || null,
        public_timestamp: doc.publication_date || doc.published_at || null,
        status: doc.status || null,
        views_14d: config.popularity[href] || 0,
        rank: 0.5,
      });
    }
  }

  // Apply Worst Bets (demote/hide)
  const worstUrls = new Set<string>();
  const matchedBestBets: GovukSearchHit[] = [];
  if (hasQuery) {
    for (const bet of config.bets) {
      if (!matchesBet(bet, normalizedQuery)) continue;
      if (bet.bet_type === "worst") {
        worstUrls.add(bet.url);
      } else if (isSafeSearchUrl(bet.url)) {
        matchedBestBets.push({
          id: `best-bet:${bet.url}`,
          name: bet.title,
          slug: "",
          base_route: bet.url,
          href: bet.url,
          snippet: bet.snippet || "",
          entity_type: bet.entity_type || "Recommended",
          external: bet.url.startsWith("https://"),
          isBestBet: true,
          views_14d: config.popularity[bet.url] || 0,
          rank: 100 - Math.min(99, bet.position || 1),
        });
      }
    }
  }

  let items = Array.from(candidateMap.values()).filter((hit) => !worstUrls.has(hit.href));

  // Hide withdrawn/superseded/draft documents unless explicitly requested
  if (!includeWithdrawn) {
    items = items.filter((hit) => {
      const status = (hit.status || "").toLowerCase();
      return status !== "withdrawn" && status !== "superseded" && status !== "draft";
    });
  }

  // Calculate facets before applying active filters (so users can see counts!)
  const aggregates = {
    document_type: buildFacetBuckets(items, (hit) => hit.entity_type),
    organisations: buildFacetBuckets(items, (hit) => hit.organisation),
    topics: buildFacetBuckets(items, (hit) => hit.topic),
  };

  // Apply filter_* / reject_* / date filters
  items = items.filter((hit) => {
    if (filterTypes.length > 0 && !filterTypes.includes(hit.entity_type)) return false;
    if (rejectTypes.length > 0 && rejectTypes.includes(hit.entity_type)) return false;
    if (filterOrgs.length > 0 && (!hit.organisation || !filterOrgs.includes(hit.organisation))) return false;
    if (rejectOrgs.length > 0 && hit.organisation && rejectOrgs.includes(hit.organisation)) return false;
    if (filterTopics.length > 0 && (!hit.topic || !filterTopics.includes(hit.topic))) return false;
    if (rejectTopics.length > 0 && hit.topic && rejectTopics.includes(hit.topic)) return false;
    if (params.updatedAfter && hit.public_timestamp && hit.public_timestamp.slice(0, 10) < params.updatedAfter) {
      return false;
    }
    if (params.updatedBefore && hit.public_timestamp && hit.public_timestamp.slice(0, 10) > params.updatedBefore) {
      return false;
    }
    return true;
  });

  // Sort by resolved order (Best Bets stay pinned on page 1)
  items.sort((a, b) => {
    if (order === "most_viewed") {
      return (b.views_14d || 0) - (a.views_14d || 0) || (b.rank || 0) - (a.rank || 0) || a.name.localeCompare(b.name);
    }
    if (order === "newest") {
      const aTime = a.public_timestamp || "";
      const bTime = b.public_timestamp || "";
      return bTime.localeCompare(aTime) || (b.rank || 0) - (a.rank || 0) || a.name.localeCompare(b.name);
    }
    return (b.rank || 0) - (a.rank || 0) || (b.views_14d || 0) - (a.views_14d || 0) || a.name.localeCompare(b.name);
  });

  // Pin Best Bets at the top and deduplicate
  const bestHrefSet = new Set(matchedBestBets.map((b) => b.href));
  const combined =
    filterTypes.length === 0 && rejectTypes.length === 0 && matchedBestBets.length > 0
      ? [...matchedBestBets, ...items.filter((hit) => !bestHrefSet.has(hit.href))]
      : items;

  const total = combined.length;
  const page = Math.max(1, Math.min(Math.ceil(total / pageSize) || 1, requestedPage));
  const results = combined.slice((page - 1) * pageSize, page * pageSize);

  const requestedAggs =
    params.aggregateFields && params.aggregateFields.length > 0
      ? Object.fromEntries(
          params.aggregateFields
            .filter((f) => f in aggregates)
            .map((f) => [f, aggregates[f as keyof typeof aggregates]]),
        )
      : aggregates;

  return {
    query: rawQuery,
    order,
    page,
    pageSize,
    total,
    partialFailure,
    includeWithdrawn,
    expansionsApplied: expandedTerms.length > 1 ? expandedTerms.slice(1) : [],
    aggregates: requestedAggs,
    results,
  };
}
