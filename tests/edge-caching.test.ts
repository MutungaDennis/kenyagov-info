import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

const searchSiteMock = vi.fn();
vi.mock("@/lib/search/search", () => ({
  searchSite: (...args: unknown[]) => searchSiteMock(...args),
}));

const rpcMock = vi.fn();
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (table: string) => {
      const rows =
        table === "search_expansions"
          ? [{ original: "good conduct", expansion: "police clearance certificate DCI", boost: 3 }]
          : table === "search_bets"
            ? [
                {
                  query: "passport",
                  match_type: "stemmed",
                  bet_type: "best",
                  title: "eCitizen Passports",
                  url: "https://accounts.ecitizen.go.ke/",
                  snippet: "Apply online",
                  entity_type: "External Portal",
                  position: 1,
                  is_active: true,
                },
                {
                  query: "passport",
                  match_type: "exact",
                  bet_type: "worst",
                  title: "Bad page",
                  url: "/services/bad-page",
                  entity_type: "Service",
                  position: 1,
                  is_active: true,
                },
              ]
            : table === "search_external_links"
              ? [
                  {
                    title: "KRA iTax Portal",
                    url: "https://itax.kra.go.ke/",
                    description: "File taxes online",
                    organisation: "Kenya Revenue Authority",
                    topic: "Tax and Money",
                    keywords: ["kra", "itax", "pin"],
                    popularity_boost: 2,
                    is_active: true,
                  },
                ]
              : [];
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => Promise.resolve({ data: rows, error: null }),
      };
      return chain;
    },
  }),
}));

import {
  buildCanonicalSearchUrl,
  buildEdgeCacheHeaders,
  normalizeQueryParams,
  normalizeSearchQuery,
} from "@/lib/search/cache-key";
import {
  expandQueryWithSynonyms,
  isExcludedUtilityPath,
  parseSplitDate,
} from "@/lib/search/govuk-engine";
import { buildDocumentPurgeUrls, purgeCloudflareUrls } from "@/lib/cloudflare-purge";
import { GET as searchGet } from "@/app/api/search/route";
import { GET as autocompleteGet } from "@/app/api/search/autocomplete/route";
import { POST as revalidateDocumentsPost } from "@/app/api/revalidate/documents/route";

describe("cache-key normalization & edge headers", () => {
  it("normalizes query casing, whitespace, empties, and sorts keys alphabetically", () => {
    expect(normalizeSearchQuery("  Passport   Renewal  ")).toBe("passport renewal");
    const params = normalizeQueryParams(
      new URLSearchParams("type=Document&empty=&q=%20%20Passport%20%20Renewal%20&page=2"),
    );
    expect(params.toString()).toBe("page=2&q=passport+renewal&type=Document");
    expect(
      buildCanonicalSearchUrl("/api/search/autocomplete", {
        type: "Document",
        q: "  IEBC  ",
        unused: "",
      }),
    ).toBe("/api/search/autocomplete?q=iebc&type=Document");
  });

  it("produces GOV.UK/Fastly-style edge cache headers with stale-while-revalidate and stale-if-error", () => {
    const headers = buildEdgeCacheHeaders(["search", "documents", "Document / Passport"]);
    expect(headers["Cache-Control"]).toContain("public");
    expect(headers["Cache-Control"]).toContain("s-maxage=3600");
    expect(headers["Cache-Control"]).toContain("stale-while-revalidate=86400");
    expect(headers["Cache-Control"]).toContain("stale-if-error=86400");
    expect(headers["Cloudflare-CDN-Cache-Control"]).toContain("max-age=3600");
    expect(headers["Cloudflare-CDN-Cache-Control"]).toContain("stale-if-error=86400");
    expect(headers["Cache-Tag"]).toBe("search,documents,document-passport");
  });

  it("builds apex and www purge URLs for changed and previous slugs", () => {
    const urls = buildDocumentPurgeUrls({
      slug: "new-slug",
      previousSlug: "old-slug",
    });
    expect(urls).toContain("https://www.citizenguide.ke/documents/new-slug");
    expect(urls).toContain("https://www.citizenguide.ke/documents/old-slug");
    expect(urls).toContain("https://citizenguide.ke/documents/new-slug");
    expect(urls).toContain("https://www.citizenguide.ke/api/search");
    expect(urls).toContain("https://www.citizenguide.ke/api/search/autocomplete");
  });
});

describe("GOV.UK search helpers", () => {
  it("excludes utility/admin paths from search results", () => {
    expect(isExcludedUtilityPath("/")).toBe(true);
    expect(isExcludedUtilityPath("/admin/documents")).toBe(true);
    expect(isExcludedUtilityPath("/cg-ke-a5wkqciyjpg940u3")).toBe(true);
    expect(isExcludedUtilityPath("/api/search")).toBe(true);
    expect(isExcludedUtilityPath("/studio")).toBe(true);
    expect(isExcludedUtilityPath("/services/apply-for-passport")).toBe(false);
    expect(isExcludedUtilityPath("https://accounts.ecitizen.go.ke/")).toBe(false);
  });

  it("parses split Day/Month/Year inputs safely", () => {
    expect(parseSplitDate("2026", "5", "9")).toBe("2026-05-09");
    expect(parseSplitDate("2026", "", "")).toBe("2026-01-01");
    expect(parseSplitDate("abc", "1", "1")).toBeNull();
    expect(parseSplitDate("2026", "13", "1")).toBeNull();
  });

  it("expands citizen phrasing invisibly using synonym dictionary", () => {
    const expanded = expandQueryWithSynonyms("good conduct", [
      { original: "good conduct", expansion: "police clearance certificate DCI", boost: 3 },
    ]);
    expect(expanded).toContain("good conduct");
    expect(expanded).toContain("police clearance certificate DCI");
  });
});

describe("GOV.UK search, autocomplete & revalidate endpoints", () => {
  beforeEach(() => {
    searchSiteMock.mockResolvedValue({
      results: [
        {
          id: "1",
          name: "Apply for a passport",
          slug: "apply-for-a-passport",
          base_route: "/services",
          entity_type: "Service",
          rank: 1,
        },
        {
          id: "2",
          name: "Unhelpful page",
          slug: "bad-page",
          base_route: "/services",
          entity_type: "Service",
          rank: 0.9,
        },
        {
          id: "3",
          name: "Home",
          slug: "",
          base_route: "/",
          entity_type: "Page",
          rank: 1,
        },
      ],
      partialFailure: false,
    });
    rpcMock.mockImplementation((name: string) => {
      if (name === "get_search_query_completions") {
        return Promise.resolve({ data: [{ query: "passport renewal", score: 100 }], error: null });
      }
      if (name === "get_search_popularity_14d") {
        return Promise.resolve({ data: [{ path: "/services/apply-for-a-passport", views: 250 }], error: null });
      }
      return Promise.resolve({ data: [], error: null });
    });
  });

  afterEach(() => {
    searchSiteMock.mockReset();
    rpcMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("GET /api/search pins Best Bets, hides Worst Bets and utility pages, and sets edge headers", async () => {
    const res = await searchGet(
      new Request("https://www.citizenguide.ke/api/search?q=%20Passport%20"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(res.headers.get("cloudflare-cdn-cache-control")).toContain("stale-if-error=86400");
    const data = await res.json();
    expect(data.query).toBe("passport");
    expect(data.order).toBe("relevance");
    expect(data.results[0].isBestBet).toBe(true);
    expect(data.results[0].href).toBe("https://accounts.ecitizen.go.ke/");
    const hrefs = data.results.map((r: { href: string }) => r.href);
    expect(hrefs).not.toContain("/services/bad-page");
    expect(hrefs).not.toContain("/");
    expect(data.aggregates.document_type.length).toBeGreaterThan(0);
  });

  it("GET /api/search switches default sort to most_viewed when browsing filters without q", async () => {
    const res = await searchGet(
      new Request("https://www.citizenguide.ke/api/search?filter_document_type=External+Portal"),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.order).toBe("most_viewed");
  });

  it("GET /api/search/autocomplete requires 3 chars and returns max 5 query completion strings", async () => {
    const shortRes = await autocompleteGet(
      new Request("https://www.citizenguide.ke/api/search/autocomplete?q=pa"),
    );
    expect(shortRes.status).toBe(200);
    expect((await shortRes.json()).suggestions).toEqual([]);
    expect(rpcMock).not.toHaveBeenCalled();

    const res = await autocompleteGet(
      new Request("https://www.citizenguide.ke/api/search/autocomplete?q=%20PAS%20"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    const data = await res.json();
    expect(data.suggestions).toEqual(["passport renewal"]);
  });

  it("POST /api/revalidate/documents fails closed and purges Cloudflare when authorized", async () => {
    const unconfigured = await revalidateDocumentsPost(
      new Request("https://www.citizenguide.ke/api/revalidate/documents", {
        method: "POST",
        body: JSON.stringify({ table: "documents", record: { slug: "test-doc" } }),
      }),
    );
    expect(unconfigured.status).toBe(503);

    vi.stubEnv("REVALIDATE_WEBHOOK_SECRET", "super-secret-token");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "zone-123");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "cf-token-123");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const unauthorized = await revalidateDocumentsPost(
      new Request("https://www.citizenguide.ke/api/revalidate/documents", {
        method: "POST",
        headers: { "x-revalidate-secret": "wrong" },
        body: JSON.stringify({ table: "documents", record: { slug: "test-doc" } }),
      }),
    );
    expect(unauthorized.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();

    const ok = await revalidateDocumentsPost(
      new Request("https://www.citizenguide.ke/api/revalidate/documents", {
        method: "POST",
        headers: { authorization: "Bearer super-secret-token" },
        body: JSON.stringify({
          type: "UPDATE",
          table: "documents",
          record: { slug: "new-doc" },
          old_record: { slug: "old-doc" },
        }),
      }),
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.revalidated).toBe(true);
    expect(body.cloudflarePurge.attempted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [cfUrl, cfInit] = fetchMock.mock.calls[0];
    expect(cfUrl).toBe("https://api.cloudflare.com/client/v4/zones/zone-123/purge_cache");
    const cfBody = JSON.parse(cfInit.body);
    expect(cfBody.files).toContain("https://www.citizenguide.ke/documents/new-doc");
    expect(cfBody.files).toContain("https://www.citizenguide.ke/documents/old-doc");
  });

  it("purgeCloudflareUrls gracefully skips when env vars are missing", async () => {
    const result = await purgeCloudflareUrls(["https://www.citizenguide.ke/documents"]);
    expect(result.attempted).toBe(false);
    expect(result.purged).toBe(0);
  });
});
