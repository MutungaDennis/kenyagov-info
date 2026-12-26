/**
 * Deterministic cache-key normalization and GOV.UK/Fastly-style Cloudflare edge
 * caching headers for public search, autocomplete, and document endpoints.
 */

export const EDGE_S_MAXAGE_SECONDS = 3600;
export const EDGE_STALE_WHILE_REVALIDATE_SECONDS = 86_400;
export const EDGE_STALE_IF_ERROR_SECONDS = 86_400;
export const BROWSER_MAX_AGE_SECONDS = 60;

export const EDGE_CACHE_CONTROL_VALUE =
  `public, max-age=${BROWSER_MAX_AGE_SECONDS}, s-maxage=${EDGE_S_MAXAGE_SECONDS}, stale-while-revalidate=${EDGE_STALE_WHILE_REVALIDATE_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`;

export const CLOUDFLARE_CDN_CACHE_CONTROL_VALUE =
  `public, max-age=${EDGE_S_MAXAGE_SECONDS}, stale-while-revalidate=${EDGE_STALE_WHILE_REVALIDATE_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`;

export function buildEdgeCacheHeaders(cacheTags: string[] = []): Record<string, string> {
  const headers: Record<string, string> = {
    "Cache-Control": EDGE_CACHE_CONTROL_VALUE,
    "Cloudflare-CDN-Cache-Control": CLOUDFLARE_CDN_CACHE_CONTROL_VALUE,
    Vary: "Accept-Encoding",
  };
  const sanitized = cacheTags.map(sanitizeCacheTag).filter(Boolean);
  if (sanitized.length > 0) {
    // Useful for Cloudflare Enterprise tag purges; safely ignored on Free plan.
    headers["Cache-Tag"] = Array.from(new Set(sanitized)).join(",");
  }
  return headers;
}

export function sanitizeCacheTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

export function normalizeSearchQuery(raw: string | null | undefined, maxLength = 120): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .slice(0, maxLength);
}

export function normalizeQueryParams(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
  allowedKeys?: readonly string[],
): URLSearchParams {
  const entries: Array<[string, string]> = [];
  const allow = allowedKeys ? new Set(allowedKeys) : null;

  const push = (rawKey: string, rawVal: string | undefined) => {
    const key = rawKey.trim().toLowerCase();
    if (!key || (allow && !allow.has(key))) return;
    const value =
      key === "q"
        ? normalizeSearchQuery(rawVal)
        : (rawVal ?? "").trim().replace(/\s+/g, " ");
    if (!value) return;
    entries.push([key, value]);
  };

  if (input instanceof URLSearchParams) {
    input.forEach((value, key) => push(key, value));
  } else {
    for (const [key, raw] of Object.entries(input)) {
      if (Array.isArray(raw)) {
        if (raw.length > 0) push(key, raw[0]);
      } else {
        push(key, raw);
      }
    }
  }

  // Sort alphabetically by key (and value for determinism) so parameter order never fragments cache.
  entries.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

  const normalized = new URLSearchParams();
  const seen = new Set<string>();
  for (const [key, value] of entries) {
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.set(key, value);
  }
  return normalized;
}

export function buildCanonicalSearchUrl(
  pathname: string,
  input: URLSearchParams | Record<string, string | string[] | undefined>,
  allowedKeys?: readonly string[],
): string {
  const normalized = normalizeQueryParams(input, allowedKeys);
  const qs = normalized.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
