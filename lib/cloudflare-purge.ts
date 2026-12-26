import "server-only";

import { SITE_URL } from "@/lib/seo";

const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";
const MAX_URLS_PER_PURGE_REQUEST = 30;

export type CloudflarePurgeResult = {
  attempted: boolean;
  purged: number;
  skippedReason?: string;
  errors?: string[];
};

function getSiteOrigins(): string[] {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || SITE_URL).trim().replace(/\/+$/, "");
  const origins = new Set<string>([configured]);
  try {
    const url = new URL(configured);
    if (url.hostname === "www.citizenguide.ke") {
      origins.add(`${url.protocol}//citizenguide.ke`);
    } else if (url.hostname === "citizenguide.ke") {
      origins.add(`${url.protocol}//www.citizenguide.ke`);
    }
  } catch {
    /* keep configured origin */
  }
  return Array.from(origins);
}

export function buildDocumentPurgeUrls(options: {
  slug?: string | null;
  previousSlug?: string | null;
  extraPaths?: string[];
} = {}): string[] {
  const paths = new Set<string>([
    "/documents",
    "/search",
    "/api/search",
    "/api/search/autocomplete",
    "/sitemap.xml",
    ...(options.extraPaths || []),
  ]);

  for (const rawSlug of [options.slug, options.previousSlug]) {
    const slug = rawSlug?.trim();
    if (slug) {
      paths.add(`/documents/${encodeURIComponent(slug)}`);
    }
  }

  const urls: string[] = [];
  for (const origin of getSiteOrigins()) {
    for (const p of paths) {
      const cleanPath = p.startsWith("/") ? p : `/${p}`;
      urls.push(`${origin}${cleanPath}`);
    }
  }
  return urls;
}

/**
 * Purges explicit URLs via the Cloudflare Purge Cache API (`files` works on all
 * Cloudflare plans, including Free Website).
 */
export async function purgeCloudflareUrls(
  urls: string[],
): Promise<CloudflarePurgeResult> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!zoneId || !apiToken) {
    return {
      attempted: false,
      purged: 0,
      skippedReason: "CLOUDFLARE_ZONE_ID or CLOUDFLARE_API_TOKEN is not configured",
    };
  }

  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  if (uniqueUrls.length === 0) {
    return { attempted: false, purged: 0, skippedReason: "No URLs to purge" };
  }

  let purged = 0;
  const errors: string[] = [];

  for (let i = 0; i < uniqueUrls.length; i += MAX_URLS_PER_PURGE_REQUEST) {
    const batch = uniqueUrls.slice(i, i + MAX_URLS_PER_PURGE_REQUEST);
    try {
      const res = await fetch(
        `${CLOUDFLARE_API_BASE}/zones/${encodeURIComponent(zoneId)}/purge_cache`,
        {
          method: "POST",
          signal: AbortSignal.timeout(10_000),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({ files: batch }),
        },
      );

      if (!res.ok) {
        errors.push(`Cloudflare purge returned HTTP ${res.status}`);
        console.error("[cloudflare-purge] HTTP error:", res.status);
        continue;
      }

      const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
      if (data?.success) {
        purged += batch.length;
      } else {
        errors.push("Cloudflare purge reported failure");
        console.error("[cloudflare-purge] API reported success=false");
      }
    } catch (error) {
      errors.push("Cloudflare purge request failed");
      console.error(
        "[cloudflare-purge] Request failed:",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  return {
    attempted: true,
    purged,
    ...(errors.length > 0 ? { errors } : {}),
  };
}

export async function purgeDocumentCache(options: {
  slug?: string | null;
  previousSlug?: string | null;
  extraPaths?: string[];
} = {}): Promise<CloudflarePurgeResult> {
  const urls = buildDocumentPurgeUrls(options);
  return purgeCloudflareUrls(urls);
}
