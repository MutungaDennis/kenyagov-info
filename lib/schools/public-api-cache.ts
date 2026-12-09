import { unstable_cache } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";

const CACHE_TAG = "public-schools";

export const getCachedPublicSchoolCount = unstable_cache(
  async (directorate: string | null) => {
    const supabase = createPublicClient();
    let query = supabase
      .from("education_schools")
      .select("id", { count: "exact", head: true })
      .eq("ownership", "public")
      .eq("is_published", true);

    if (directorate === "directorate-primary-education") {
      query = query.in("main_tier", ["primary", "junior"]);
    } else if (directorate === "directorate-secondary-education") {
      query = query.eq("main_tier", "senior_secondary");
    }

    const { count, error } = await query;
    if (error) throw new Error("Could not count public schools");
    return { total: count ?? 0 };
  },
  ["public-schools-count-v1"],
  { revalidate: 300, tags: [CACHE_TAG] },
);

export const getCachedPublicSchoolCounties = unstable_cache(
  async () => {
    const { data, error } = await createPublicClient()
      .from("education_counties")
      .select("code,name")
      .order("name");

    if (error) throw new Error("Could not load school counties");
    return data ?? [];
  },
  ["public-schools-counties-v1"],
  { revalidate: 86_400, tags: [CACHE_TAG] },
);

export const getCachedPublicSchoolSearch = unstable_cache(
  async (
    q: string,
    directorate: string | null,
    county: number | null,
    level: string | null,
    category: string | null,
    page: number,
    pageSize: number,
  ) => {
    const { data, error } = await createPublicClient().rpc("search_public_schools", {
      q,
      directorate,
      county_filter: county,
      level_filter: level,
      category_filter: category,
      page_number: page,
      page_size: pageSize,
    });

    if (error) throw new Error("Could not search public schools");
    return data as { total: number; schools: unknown[] };
  },
  ["public-schools-search-v1"],
  { revalidate: 300, tags: [CACHE_TAG] },
);
