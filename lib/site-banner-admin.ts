import type { SupabaseClient } from "@supabase/supabase-js";

import {
  parseSiteBannerAdminRow,
  type SiteBanner,
} from "@/lib/site-banner-schema";
import { createServiceClient } from "@/lib/supabase/service";

export const SITE_BANNER_SELECT =
  "id, name, enabled, tag, message, link_label, link_url, updated_at";

export const SITE_BANNER_MISSING_TABLE_ERROR =
  "The site banners table has not been created yet. Run the 20261227_site_banners_multi.sql SQL migration in Supabase, then reload this page.";

export function isMissingSiteBannerTableError(code: string | undefined): boolean {
  return code === "42P01" || code === "PGRST205";
}

export type SiteBannerListResult = {
  banners: SiteBanner[];
  error: string | null;
  missingTable: boolean;
};

export async function loadSiteBannersForAdmin(
  supabase: SupabaseClient,
): Promise<SiteBannerListResult> {
  const { data, error } = await supabase
    .from("site_banners")
    .select(SITE_BANNER_SELECT)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load the site banners:", error.message);
    const missingTable = isMissingSiteBannerTableError(error.code);
    return {
      banners: [],
      error: missingTable
        ? SITE_BANNER_MISSING_TABLE_ERROR
        : "The site banners could not be loaded. Try again.",
      missingTable,
    };
  }

  const banners = (data ?? [])
    .map(parseSiteBannerAdminRow)
    .filter((banner): banner is SiteBanner => banner !== null);

  return { banners, error: null, missingTable: false };
}

export async function getSiteBannersForAdmin(): Promise<{
  banners: SiteBanner[];
  error: string | null;
}> {
  try {
    const result = await loadSiteBannersForAdmin(createServiceClient());
    return { banners: result.banners, error: result.error };
  } catch (error) {
    console.error("Could not load the site banners:", error);
    return {
      banners: [],
      error: "The site banners could not be loaded. Try again.",
    };
  }
}
