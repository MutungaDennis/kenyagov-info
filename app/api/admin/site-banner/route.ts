import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireAdminApi } from "@/lib/admin-api";
import { SITE_BANNER_CACHE_TAG } from "@/lib/site-banner";
import {
  isMissingSiteBannerTableError,
  loadSiteBannersForAdmin,
  SITE_BANNER_MISSING_TABLE_ERROR,
} from "@/lib/site-banner-admin";
import {
  isSiteBannerId,
  parseSiteBannerInput,
} from "@/lib/site-banner-schema";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

type WriteError = { code?: string; message: string };

function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

function errorResponse(error: string, status: number) {
  return jsonResponse({ error }, status);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function invalidBannerResponse() {
  return errorResponse(
    "Check the banner name and text. Add a name and banner text, add both a link label and a valid site path or https address (or leave both empty), and keep within the character limits. A banner cannot be switched on without text.",
    400,
  );
}

function writeFailure(error: WriteError) {
  console.error("Could not save the site banner:", error.message);

  if (isMissingSiteBannerTableError(error.code)) {
    return errorResponse(SITE_BANNER_MISSING_TABLE_ERROR, 503);
  }

  if (error.code === "23505") {
    return errorResponse(
      "Another banner was switched on at the same time. Reload the page and try again.",
      409,
    );
  }

  return errorResponse("The site banner could not be saved.", 500);
}

function missingBannerResponse() {
  return errorResponse(
    "That banner no longer exists. Reload the page and try again.",
    404,
  );
}

function refreshBannerCache() {
  revalidateTag(SITE_BANNER_CACHE_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}

async function bannersResponse(supabase: SupabaseClient, status = 200) {
  const result = await loadSiteBannersForAdmin(supabase);
  if (result.error) {
    return errorResponse(result.error, result.missingTable ? 503 : 500);
  }
  return jsonResponse({ banners: result.banners }, status);
}

async function disableOtherBanners(
  supabase: SupabaseClient,
  userId: string,
  keepId: string,
  timestamp: string,
) {
  const { error } = await supabase
    .from("site_banners")
    .update({ enabled: false, updated_at: timestamp, updated_by: userId })
    .eq("enabled", true)
    .neq("id", keepId);
  return error;
}

export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (!admin.ok) return admin.response;

  if (!isSameOrigin(request)) {
    return errorResponse("This update must come from the admin site.", 403);
  }

  const parsed = parseSiteBannerInput(await readJson(request));
  if (!parsed.success) return invalidBannerResponse();

  const timestamp = new Date().toISOString();

  try {
    if (parsed.data.enabled) {
      const { error: offError } = await admin.supabase
        .from("site_banners")
        .update({
          enabled: false,
          updated_at: timestamp,
          updated_by: admin.user.id,
        })
        .eq("enabled", true);
      if (offError) return writeFailure(offError);
    }

    const { error } = await admin.supabase.from("site_banners").insert({
      name: parsed.data.name,
      enabled: parsed.data.enabled,
      tag: parsed.data.tag || null,
      message: parsed.data.message,
      link_label: parsed.data.linkLabel || null,
      link_url: parsed.data.linkUrl || null,
      created_by: admin.user.id,
      updated_by: admin.user.id,
      updated_at: timestamp,
    });

    if (error) return writeFailure(error);

    refreshBannerCache();
    return await bannersResponse(admin.supabase, 201);
  } catch (error) {
    console.error("Could not create the site banner:", error);
    return errorResponse("The site banner could not be saved.", 500);
  }
}

export async function PUT(request: Request) {
  const admin = await requireAdminApi();
  if (!admin.ok) return admin.response;

  if (!isSameOrigin(request)) {
    return errorResponse("This update must come from the admin site.", 403);
  }

  const body = await readJson(request);
  if (!isRecord(body) || !isSiteBannerId(body.id)) {
    return errorResponse("Choose a valid banner to update.", 400);
  }

  const parsed = parseSiteBannerInput(body);
  if (!parsed.success) return invalidBannerResponse();

  const id = body.id;
  const timestamp = new Date().toISOString();

  try {
    const { data: existing, error: existingError } = await admin.supabase
      .from("site_banners")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (existingError) return writeFailure(existingError);
    if (!existing) return missingBannerResponse();

    if (parsed.data.enabled) {
      const offError = await disableOtherBanners(
        admin.supabase,
        admin.user.id,
        id,
        timestamp,
      );
      if (offError) return writeFailure(offError);
    }

    const { data, error } = await admin.supabase
      .from("site_banners")
      .update({
        name: parsed.data.name,
        enabled: parsed.data.enabled,
        tag: parsed.data.tag || null,
        message: parsed.data.message,
        link_label: parsed.data.linkLabel || null,
        link_url: parsed.data.linkUrl || null,
        updated_at: timestamp,
        updated_by: admin.user.id,
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return writeFailure(error);
    if (!data) return missingBannerResponse();

    refreshBannerCache();
    return await bannersResponse(admin.supabase);
  } catch (error) {
    console.error("Could not update the site banner:", error);
    return errorResponse("The site banner could not be saved.", 500);
  }
}

export async function PATCH(request: Request) {
  const admin = await requireAdminApi();
  if (!admin.ok) return admin.response;

  if (!isSameOrigin(request)) {
    return errorResponse("This update must come from the admin site.", 403);
  }

  const body = await readJson(request);
  if (
    !isRecord(body) ||
    !isSiteBannerId(body.id) ||
    typeof body.enabled !== "boolean"
  ) {
    return errorResponse("Choose a valid banner to switch on or off.", 400);
  }

  const id = body.id;
  const enable = body.enabled;
  const timestamp = new Date().toISOString();

  try {
    if (enable) {
      const { data: existing, error: existingError } = await admin.supabase
        .from("site_banners")
        .select("id, message")
        .eq("id", id)
        .maybeSingle();

      if (existingError) return writeFailure(existingError);
      if (!existing) return missingBannerResponse();

      if (
        typeof existing.message !== "string" ||
        existing.message.trim().length === 0
      ) {
        return errorResponse(
          "Add banner text before switching this banner on.",
          400,
        );
      }

      const offError = await disableOtherBanners(
        admin.supabase,
        admin.user.id,
        id,
        timestamp,
      );
      if (offError) return writeFailure(offError);
    }

    const { data, error } = await admin.supabase
      .from("site_banners")
      .update({
        enabled: enable,
        updated_at: timestamp,
        updated_by: admin.user.id,
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return writeFailure(error);
    if (!data) return missingBannerResponse();

    refreshBannerCache();
    return await bannersResponse(admin.supabase);
  } catch (error) {
    console.error("Could not switch the site banner:", error);
    return errorResponse("The site banner could not be saved.", 500);
  }
}

export async function DELETE(request: Request) {
  const admin = await requireAdminApi();
  if (!admin.ok) return admin.response;

  if (!isSameOrigin(request)) {
    return errorResponse("This update must come from the admin site.", 403);
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!isSiteBannerId(id)) {
    return errorResponse("Choose a valid banner to delete.", 400);
  }

  try {
    const { data, error } = await admin.supabase
      .from("site_banners")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return writeFailure(error);
    if (!data) return missingBannerResponse();

    refreshBannerCache();
    return await bannersResponse(admin.supabase);
  } catch (error) {
    console.error("Could not delete the site banner:", error);
    return errorResponse("The site banner could not be deleted.", 500);
  }
}
