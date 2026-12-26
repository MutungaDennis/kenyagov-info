import { NextResponse } from "next/server";

import { buildEdgeCacheHeaders, normalizeSearchQuery } from "@/lib/search/cache-key";
import { parseSplitDate, runGovukSearch } from "@/lib/search/govuk-engine";

const PAGE_SIZE = 20;

function readMulti(params: URLSearchParams, keys: string[]): string[] {
  const values: string[] = [];
  for (const key of keys) {
    for (const raw of params.getAll(key)) {
      for (const part of raw.split(",")) {
        const clean = part.trim();
        if (clean) values.push(clean);
      }
    }
  }
  return values;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = normalizeSearchQuery(params.get("q"));
  const rawPage = params.get("page") || "1";
  const page = Number(rawPage);

  if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1 || page > 100) {
    return NextResponse.json(
      { error: "Page must be a positive integer between 1 and 100." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const updatedAfter =
    params.get("updated_after")?.trim() ||
    parseSplitDate(
      params.get("updated_after_year"),
      params.get("updated_after_month"),
      params.get("updated_after_day"),
    );

  const updatedBefore =
    params.get("updated_before")?.trim() ||
    parseSplitDate(
      params.get("updated_before_year"),
      params.get("updated_before_month"),
      params.get("updated_before_day"),
    );

  const includeWithdrawn =
    params.get("include_withdrawn") === "true" || params.get("include_withdrawn") === "1";

  const aggregateFields = readMulti(params, ["aggregate_document_type", "aggregate_organisations", "aggregate_topics"]).length
    ? undefined
    : ["document_type", "organisations", "topics"].filter(
        (field) =>
          params.has(`aggregate_${field}`) ||
          !Array.from(params.keys()).some((k) => k.startsWith("aggregate_")),
      );

  const cacheTags = ["search", "documents"];

  try {
    const response = await runGovukSearch({
      q: params.get("q") || q,
      order: params.get("order") || undefined,
      page,
      pageSize: PAGE_SIZE,
      includeWithdrawn,
      filterDocumentType: readMulti(params, ["filter_document_type", "type"]),
      rejectDocumentType: readMulti(params, ["reject_document_type"]),
      filterOrganisations: readMulti(params, ["filter_organisations", "organisation"]),
      rejectOrganisations: readMulti(params, ["reject_organisations"]),
      filterTopics: readMulti(params, ["filter_topics", "topic"]),
      rejectTopics: readMulti(params, ["reject_topics"]),
      updatedAfter,
      updatedBefore,
      aggregateFields,
    });

    return NextResponse.json(
      {
        ...response,
        query: q,
      },
      {
        // Only cache healthy responses long-term; shield Supabase during partial failures.
        headers: response.partialFailure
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
