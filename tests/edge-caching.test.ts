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

vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({}),
}));

import {
  buildCanonicalSearchUrl,
  buildEdgeCacheHeaders,
  normalizeQueryParams,
  normalizeSearchQuery,
} from "@/lib/search/cache-key";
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

describe("edge-cached search & autocomplete routes", () => {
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
      ],
      partialFailure: false,
    });
  });

  afterEach(() => {
    searchSiteMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("GET /api/search normalizes query and returns edge caching headers without Set-Cookie", async () => {
    const res = await searchGet(
      new Request("https://www.citizenguide.ke/api/search?type=Service&q=%20Passport%20"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(res.headers.get("cloudflare-cdn-cache-control")).toContain("stale-if-error=86400");
    const data = await res.json();
    expect(data.query).toBe("passport");
    expect(data.results[0].href).toBe("/services/apply-for-a-passport");
    expect(searchSiteMock).toHaveBeenCalledWith(expect.anything(), "passport", "Service", 100);
  });

  it("GET /api/search/autocomplete limits to 8 and skips 1-character queries", async () => {
    const shortRes = await autocompleteGet(
      new Request("https://www.citizenguide.ke/api/search/autocomplete?q=p"),
    );
    expect(shortRes.status).toBe(200);
    expect((await shortRes.json()).results).toEqual([]);
    expect(searchSiteMock).not.toHaveBeenCalled();

    const res = await autocompleteGet(
      new Request("https://www.citizenguide.ke/api/search/autocomplete?q=%20PASSPORT%20"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(searchSiteMock).toHaveBeenCalledWith(expect.anything(), "passport", "", 8);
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
    expect(body.cloudflarePurge.purged).toBeGreaterThan(0);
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
