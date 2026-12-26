import { NextResponse } from "next/server";

import { buildEdgeCacheHeaders, normalizeSearchQuery } from "@/lib/search/cache-key";
import { getCachedQueryCompletions } from "@/lib/search/govuk-engine";

const MAX_COMPLETIONS = 5;
const MIN_CHARS = 3;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = normalizeSearchQuery(params.get("q"));
  const cacheTags = ["search", "documents"];

  if (q.length < MIN_CHARS || !/[\p{L}\p{N}]/u.test(q)) {
    return NextResponse.json(
      { query: q, suggestions: [] as string[] },
      { headers: buildEdgeCacheHeaders(cacheTags) },
    );
  }

  try {
    const suggestions = await getCachedQueryCompletions(q, MAX_COMPLETIONS);
    return NextResponse.json(
      { query: q, suggestions },
      { headers: buildEdgeCacheHeaders(cacheTags) },
    );
  } catch (error) {
    console.error(
      "[api/search/autocomplete] failed:",
      error instanceof Error ? error.message : String(error),
    );
    return NextResponse.json(
      { error: "Search suggestions are temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
