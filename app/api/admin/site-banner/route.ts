import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin-api";
import { SITE_BANNER_CACHE_TAG } from "@/lib/site-banner";
import {
  parseSiteBannerConfig,
  parseSiteBannerRow,
} from "@/lib/site-banner-schema";

function errorResponse(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function isMissingTableError(code: string | undefined): boolean {
  return code === "42P01" || code === "PGRST205";
}

export async function PUT(request: Request) {
  const admin = await requireAdminApi();
  if (!admin.ok) return admin.response;

  if (!isSameOrigin(request)) {
    return errorResponse("This update must come from the admin site.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("The update could not be read.", 400);
  }

  const parsed = parseSiteBannerConfig(body);
  if (!parsed.success) {
    return errorResponse(
      "Check the banner text, label and link. Add both a link label and a valid site path or https address, or leave both empty.",
      400,
    );
  }

  try {
    const { data, error } = await admin.supabase
      .from("site_banner")
      .upsert(
        {
          id: 1,
          enabled: parsed.data.enabled,
          tag: parsed.data.tag || null,
          message: parsed.data.message,
          link_label: parsed.data.linkLabel || null,
          link_url: parsed.data.linkUrl || null,
          updated_at: new Date().toISOString(),
          updated_by: admin.user.id,
        },
        { onConflict: "id" },
      )
      .select("enabled, tag, message, link_label, link_url")
      .single();

    if (error) {
      console.error("Could not save the site banner:", error.message);
      if (isMissingTableError(error.code)) {
        return errorResponse(
          "The site banner table has not been created yet. Run the site_banner SQL migration in Supabase, then try again.",
          503,
        );
      }
      return errorResponse("The site banner could not be saved.", 500);
    }

    revalidateTag(SITE_BANNER_CACHE_TAG, { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json(
      { config: parseSiteBannerRow(data) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not save the site banner:", error);
    return errorResponse("The site banner could not be saved.", 500);
  }
}
