import {
  DEFAULT_SITE_BANNER,
  parseSiteBannerRow,
  type SiteBannerConfig,
} from "@/lib/site-banner-schema";
import { createServiceClient } from "@/lib/supabase/service";

const MISSING_TABLE_ERROR =
  "The site banner table has not been created yet. Run the site_banner SQL migration in Supabase, then reload this page.";

function isMissingTableError(code: string | undefined): boolean {
  return code === "42P01" || code === "PGRST205";
}

export async function getSiteBannerForAdmin(): Promise<{
  config: SiteBannerConfig;
  error: string | null;
}> {
  try {
    const { data, error } = await createServiceClient()
      .from("site_banner")
      .select("enabled, tag, message, link_label, link_url")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.error("Could not load the site banner:", error.message);
      return {
        config: { ...DEFAULT_SITE_BANNER },
        error: isMissingTableError(error.code)
          ? MISSING_TABLE_ERROR
          : "The site banner settings could not be loaded. Try again.",
      };
    }

    if (!data) return { config: { ...DEFAULT_SITE_BANNER }, error: null };

    return { config: parseSiteBannerRow(data), error: null };
  } catch (error) {
    console.error("Could not load the site banner:", error);
    return {
      config: { ...DEFAULT_SITE_BANNER },
      error: "The site banner settings could not be loaded. Try again.",
    };
  }
}
