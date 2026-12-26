import { NextResponse } from "next/server";

import {
  buildEdgeCacheHeaders,
  normalizeQueryParams,
} from "@/lib/search/cache-key";
import { searchSiteCached } from "@/lib/search/cached-search";
import { resultHref } from "@/lib/search/results";

const ALLOWED_PARAMS = ["q", "type"] as const;
const AUTOCOMPLETE_LIMIT = 8;

export async function GET(request: Request) {
  const normalized = normalizeQueryParams(
    new URL(request.url).searchParams,
    ALLOWED_PARAMS,
  );

  const q = normalized.get("q") || "";
  const type = (normalized.get("type") || "").slice(0, 80);
  const cacheTags = ["search", "documents"];

  if (q.length < 2 || !/[\p{L}\p{N}]/u.test(q)) {
    return NextResponse.json(
      { query: q, results: [] },
      { headers: buildEdgeCacheHeaders(cacheTags) },
    );
  }

  try {
    const { results, partialFailure } = await searchSiteCached(q, type, AUTOCOMPLETE_LIMIT);

    return NextResponse.json(
      {
        query: q,
        type: type || null,
        results: results.map((item) => ({
          ...item,
          href: resultHref(item),
        })),
      },
      {
        headers: partialFailure
          ? { "Cache-Control": "public, max-age=15, s-maxage=30, stale-if-error=300" }
          : buildEdgeCacheHeaders(cacheTags),
      },
    );
  } catch (error) {
    console.error("[api/search/autocomplete] failed:", error instanceof Error ? error.message : String(error));
    return NextResponse.json(
      { error: "Search suggestions are temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
