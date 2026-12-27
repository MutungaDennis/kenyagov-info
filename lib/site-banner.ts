import { unstable_cache } from "next/cache";

import {
  DEFAULT_SITE_BANNER,
  parseSiteBannerRow,
  type SiteBannerConfig,
} from "@/lib/site-banner-schema";
import { createPublicClient } from "@/lib/supabase/public";

export const SITE_BANNER_CACHE_TAG = "site-banner";

async function loadSiteBanner(): Promise<SiteBannerConfig> {
  try {
    const { data, error } = await createPublicClient()
      .from("site_banner")
      .select("enabled, tag, message, link_label, link_url")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      // Before the SQL migration runs the table may not exist: keep the banner hidden.
      console.error("Could not load the site banner:", error.message);
      return { ...DEFAULT_SITE_BANNER, enabled: false };
    }

    if (!data) return { ...DEFAULT_SITE_BANNER, enabled: false };

    return parseSiteBannerRow(data);
  } catch (error) {
    console.error("Could not load the site banner:", error);
    return { ...DEFAULT_SITE_BANNER, enabled: false };
  }
}

export const getSiteBanner = unstable_cache(loadSiteBanner, ["site-banner-v1"], {
  revalidate: 300,
  tags: [SITE_BANNER_CACHE_TAG],
});
