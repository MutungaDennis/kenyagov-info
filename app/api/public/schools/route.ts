import { NextResponse } from "next/server";

import {
  getCachedPublicSchoolCount,
  getCachedPublicSchoolCounties,
  getCachedPublicSchoolSearch,
} from "@/lib/schools/public-api-cache";

const DIRECTORATES = new Set([
  "directorate-primary-education",
  "directorate-secondary-education",
]);
const LEVELS = new Set([
  "comprehensive",
  "primary",
  "junior",
  "senior_secondary",
  "ecde",
]);
const CATEGORIES = new Set(["national", "extra_county", "county", "sub_county"]);
const PAGE_SIZE = 20;

const publicCacheHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600, stale-if-error=86400",
  "Cloudflare-CDN-Cache-Control": "public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400",
  Vary: "Accept-Encoding",
};

function badRequest(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function publicResponse(payload: unknown) {
  return NextResponse.json(payload, { headers: publicCacheHeaders });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: publicCacheHeaders });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mode = params.get("mode") ?? "search";
  const rawDirectorate = params.get("directorate")?.trim() ?? "";
  if (rawDirectorate && !DIRECTORATES.has(rawDirectorate)) {
    return badRequest("Invalid directorate filter");
  }
  const directorate = rawDirectorate || null;

  try {
    if (mode === "count") {
      return publicResponse(await getCachedPublicSchoolCount(directorate));
    }

    if (mode === "counties") {
      return publicResponse({ counties: await getCachedPublicSchoolCounties() });
    }

    if (mode !== "search") return badRequest("Mode must be search, count, or counties");

    const q = params.get("q")?.trim() ?? "";
    if (q.length > 120) return badRequest("Search text must be 120 characters or fewer");

    const rawCounty = params.get("county")?.trim() ?? "";
    const county = rawCounty ? Number(rawCounty) : null;
    if (rawCounty && (!Number.isInteger(county) || county! < 1 || county! > 99)) {
      return badRequest("Invalid county code");
    }

    const rawLevel = params.get("level")?.trim() ?? "";
    if (rawLevel && !LEVELS.has(rawLevel)) return badRequest("Invalid education level");

    const rawCategory = params.get("category")?.trim() ?? "";
    if (rawCategory && !CATEGORIES.has(rawCategory)) return badRequest("Invalid school category");

    const rawPage = params.get("page") ?? "1";
    const page = Number(rawPage);
    if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1 || page > 100_000) {
      return badRequest("Page must be a positive integer");
    }

    const result = await getCachedPublicSchoolSearch(
      q,
      directorate,
      county,
      rawLevel || null,
      rawCategory || null,
      page,
      PAGE_SIZE,
    );
    return publicResponse(result);
  } catch {
    return NextResponse.json(
      { error: "Public school data is temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
