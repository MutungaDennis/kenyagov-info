import "server-only";
import { unstable_cache } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";
import { normalizeSearchQuery } from "./cache-key";
import { searchSite } from "./search";

export const SEARCH_CACHE_TAG = "search";
export const DOCUMENTS_CACHE_TAG = "documents";

export const getCachedSiteSearch = unstable_cache(
  async (normalizedQuery: string, type: string, limit: number) => {
    return searchSite(createPublicClient(), normalizedQuery, type, limit);
  },
  ["public-site-search-v1"],
  {
    revalidate: 3600,
    tags: [SEARCH_CACHE_TAG, DOCUMENTS_CACHE_TAG],
  },
);

export function searchSiteCached(rawQuery: string, type = "", limit = 100) {
  const normalizedQuery = normalizeSearchQuery(rawQuery);
  const normalizedType = type.trim().slice(0, 80);
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit) || 20));
  if (!/[\p{L}\p{N}]/u.test(normalizedQuery)) {
    return Promise.resolve({ results: [], partialFailure: false });
  }
  return getCachedSiteSearch(normalizedQuery, normalizedType, boundedLimit);
}
