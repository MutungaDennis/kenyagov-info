import { NextResponse } from "next/server";

import {
  buildEdgeCacheHeaders,
  normalizeQueryParams,
} from "@/lib/search/cache-key";
import { searchSiteCached } from "@/lib/search/cached-search";
import { resultHref } from "@/lib/search/results";

const ALLOWED_PARAMS = ["page", "q", "type"] as const;
const PAGE_SIZE = 20;

function badRequest(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  const normalized = normalizeQueryParams(
    new URL(request.url).searchParams,
    ALLOWED_PARAMS,
  );

  const q = normalized.get("q") || "";
  const type = normalized.get("type") || "";
  const rawPage = normalized.get("page") || "1";
  const page = Number(rawPage);

  if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1 || page > 100) {
    return badRequest("Page must be a positive integer between 1 and 100.");
  }

  if (type.length > 80) {
    return badRequest("Filter type is too long.");
  }

  const cacheTags = ["search", "documents"];
  if (!/[\p{L}\p{N}]/u.test(q)) {
    return NextResponse.json(
      {
        query: q,
        type: type || null,
        page,
        pageSize: PAGE_SIZE,
        total: 0,
        partialFailure: false,
        results: [],
      },
      { headers: buildEdgeCacheHeaders(cacheTags) },
    );
  }

  try {
    const { results: allResults, partialFailure } = await searchSiteCached(q, type, 100);
    const total = allResults.length;
    const boundedPage = Math.max(1, Math.min(Math.ceil(total / PAGE_SIZE) || 1, page));
    const slice = allResults.slice((boundedPage - 1) * PAGE_SIZE, boundedPage * PAGE_SIZE);

    return NextResponse.json(
      {
        query: q,
        type: type || null,
        page: boundedPage,
        pageSize: PAGE_SIZE,
        total,
        partialFailure,
        results: slice.map((item) => ({
          ...item,
          href: resultHref(item),
        })),
      },
      {
        // Only cache healthy responses long-term; avoid caching partial outages.
        headers: partialFailure
          ? { "Cache-Control": "public, max-age=15, s-maxage=30, stale-if-error=300" }
          : buildEdgeCacheHeaders(cacheTags),
      },
    );
  } catch (error) {
    console.error("[api/search] failed:", error instanceof Error ? error.message : String(error));
    return NextResponse.json(
      { error: "Search is temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
