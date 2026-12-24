
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import {
  GOVERNMENT_FORMS_SETUP_MESSAGE,
  GOVERNMENT_FORM_ADMIN_SELECT,
  GOVERNMENT_FORM_LIST_SELECT,
  isGovernmentFormSlug,
  isGovernmentFormsTableMissing,
} from "@/lib/government-forms";
import { parseGovernmentFormInput } from "@/lib/government-forms-validation";

export const dynamic = "force-dynamic";

function jsonError(error: string, status: number) {
  return NextResponse.json(
    { error },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function databaseError(
  error: { code?: string; message?: string },
  operation: string,
) {
  if (isGovernmentFormsTableMissing(error)) {
    return jsonError(GOVERNMENT_FORMS_SETUP_MESSAGE, 503);
  }

  if (error.code === "23505") {
    return jsonError(
      "A form with this slug already exists in that department.",
      409,
    );
  }

  console.error(`Could not ${operation} government form:`, error);

  return jsonError(`Could not ${operation} government form.`, 500);
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);

  const search = (searchParams.get("q") || "")
    .trim()
    .slice(0, 120)
    .replace(/[%,\_(),."'\\:;]/g, " ")
    .trim();

  const status = (searchParams.get("status") || "").trim();
  const department = (searchParams.get("department") || "").trim();

  const requestedLimit = Number(searchParams.get("limit") || 25);
  const requestedOffset = Number(searchParams.get("offset") || 0);

  if (
    !Number.isSafeInteger(requestedLimit) ||
    requestedLimit < 1 ||
    !Number.isSafeInteger(requestedOffset) ||
    requestedOffset < 0
  ) {
    return jsonError("Pagination values are invalid.", 400);
  }

  if (status && status !== "published" && status !== "draft") {
    return jsonError("Status must be published or draft.", 400);
  }

  if (department && !isGovernmentFormSlug(department)) {
    return jsonError("Department filter is invalid.", 400);
  }

  const limit = Math.min(100, requestedLimit);
  const offset = Math.min(1_000_000, requestedOffset);

  let query = auth.supabase
    .from("government_forms")
    .select(GOVERNMENT_FORM_LIST_SELECT, { count: "exact" })
    .order("department_name", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true })
    .range(offset, offset + limit - 1);

  if (search) {
    query = query.or(
      `title.ilike.%${search}%,form_code.ilike.%${search}%`,
    );
  }

  if (status === "published") {
    query = query.eq("is_published", true);
  }

  if (status === "draft") {
    query = query.eq("is_published", false);
  }

  if (department) {
    query = query.eq("department_slug", department);
  }

  const { data, error, count } = await query;

  if (error) return databaseError(error, "load");

  return NextResponse.json(
    {
      data: data || [],
      total: count || 0,
      limit,
      offset,
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const parsed = parseGovernmentFormInput(body, "create");

  if (!parsed.ok) {
    return jsonError(parsed.error, 400);
  }

  const insertData = {
    ...parsed.value,
    is_fillable: false,
  };

  const { data, error } = await auth.supabase
    .from("government_forms")
    .insert(insertData)
    .select(GOVERNMENT_FORM_ADMIN_SELECT)
    .single();

  if (error) return databaseError(error, "save");

  return NextResponse.json(
    {
      data: {
        ...data,
        preview_html: data.content_html,
        sanitization_changed: parsed.contentHtmlModified,
      },
    },
    {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
