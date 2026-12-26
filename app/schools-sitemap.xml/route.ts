import { NextRequest, NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { SITE_URL } from "@/lib/seo";

/**
 * Dedicated edge-cached sitemap for public schools (~29.5k rows) so the main
 * sitemap.xml stays fast and well within Cloudflare Worker limits.
 *
 * - GET /schools-sitemap.xml          -> XML <sitemapindex> of chunked pages
 * - GET /schools-sitemap.xml?page=1   -> XML <urlset> of up to 10,000 schools
 */
export const revalidate = 86400;

const SCHOOLS_PER_SITEMAP = 10_000;
const DB_PAGE_SIZE = 1000;

const SITEMAP_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control":
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400, stale-if-error=86400",
  "Cloudflare-CDN-Cache-Control":
    "public, max-age=86400, stale-while-revalidate=86400, stale-if-error=86400",
  "Cache-Tag": "schools-sitemap,sitemap",
  Vary: "Accept-Encoding",
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET(request: NextRequest) {
  const rawPage = request.nextUrl.searchParams.get("page");
  const supabase = createPublicClient();

  if (!rawPage) {
    const { count, error } = await supabase
      .from("education_schools")
      .select("id", { count: "exact", head: true })
      .eq("ownership", "public")
      .eq("is_published", true)
      .not("slug", "is", null);

    if (error) {
      console.error("[schools-sitemap] count failed:", error.message);
      return new NextResponse(
        `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>\n`,
        { status: 503, headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" } },
      );
    }

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / SCHOOLS_PER_SITEMAP));
    const entries = Array.from({ length: totalPages }, (_, index) => {
      const pageNum = index + 1;
      const loc = escapeXml(`${SITE_URL}/schools-sitemap.xml?page=${pageNum}`);
      return `  <sitemap>\n    <loc>${loc}</loc>\n  </sitemap>`;
    });

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      "</sitemapindex>",
      "",
    ].join("\n");

    return new NextResponse(xml, { status: 200, headers: SITEMAP_HEADERS });
  }

  const page = Number(rawPage);
  if (!Number.isInteger(page) || page < 1 || page > 100) {
    return new NextResponse("Invalid sitemap page parameter", { status: 400 });
  }

  const startOffset = (page - 1) * SCHOOLS_PER_SITEMAP;
  const offsets: number[] = [];
  for (let offset = 0; offset < SCHOOLS_PER_SITEMAP; offset += DB_PAGE_SIZE) {
    offsets.push(startOffset + offset);
  }

  const results = await Promise.all(
    offsets.map((from) =>
      supabase
        .from("education_schools")
        .select("slug, updated_at")
        .eq("ownership", "public")
        .eq("is_published", true)
        .not("slug", "is", null)
        .order("id", { ascending: true })
        .range(from, from + DB_PAGE_SIZE - 1),
    ),
  );

  const seen = new Set<string>();
  const urlBlocks: string[] = [];

  for (const { data, error } of results) {
    if (error) {
      console.error(`[schools-sitemap] page=${page} query failed:`, error.message);
      continue;
    }
    if (!data?.length) continue;

    for (const row of data as Array<{ slug?: string | null; updated_at?: string | null }>) {
      if (!row.slug || seen.has(row.slug)) continue;
      seen.add(row.slug);
      const loc = escapeXml(`${SITE_URL}/government/institutions/${encodeURIComponent(row.slug)}`);
      const lastmod = toIsoDate(row.updated_at);
      urlBlocks.push(
        lastmod
          ? `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>`
          : `  <url>\n    <loc>${loc}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>`,
      );
    }
  }

  if (urlBlocks.length === 0) {
    return new NextResponse("Sitemap page not found", { status: 404 });
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlBlocks,
    "</urlset>",
    "",
  ].join("\n");

  return new NextResponse(xml, { status: 200, headers: SITEMAP_HEADERS });
}
