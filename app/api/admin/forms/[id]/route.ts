
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import {
  GOVERNMENT_FORMS_SETUP_MESSAGE,
  GOVERNMENT_FORM_ADMIN_SELECT,
  isGovernmentFormsTableMissing,
} from "@/lib/government-forms";
import { parseGovernmentFormInput } from "@/lib/government-forms-validation";
import { sanitizeHtmlWithReport } from "@/lib/safe-html";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  return jsonError(
    `Could not ${operation} government form.`,
    500,
  );
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  if (!UUID_PATTERN.test(id)) {
    return jsonError("Government form not found.", 404);
  }

  const { data, error } = await auth.supabase
    .from("government_forms")
    .select(GOVERNMENT_FORM_ADMIN_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) return databaseError(error, "load");

  if (!data) {
    return jsonError("Government form not found.", 404);
  }

  const preview = sanitizeHtmlWithReport(data.content_html, "government-form");

  return NextResponse.json(
    {
      data: {
        ...data,
        preview_html: preview.html,
        sanitization_changed: preview.modified,
      },
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  if (!UUID_PATTERN.test(id)) {
    return jsonError("Government form not found.", 404);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const parsed = parseGovernmentFormInput(body, "update");

  if (!parsed.ok) {
    return jsonError(parsed.error, 400);
  }

  const updateData = {
    ...parsed.value,
    is_fillable: false,
  };

  const { data, error } = await auth.supabase
    .from("government_forms")
    .update(updateData)
    .eq("id", id)
    .select(GOVERNMENT_FORM_ADMIN_SELECT)
    .maybeSingle();

  if (error) return databaseError(error, "save");

  if (!data) {
    return jsonError("Government form not found.", 404);
  }

  const preview = sanitizeHtmlWithReport(data.content_html, "government-form");

  return NextResponse.json(
    {
      data: {
        ...data,
        preview_html: preview.html,
        sanitization_changed: parsed.contentHtmlModified || preview.modified,
      },
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  if (!UUID_PATTERN.test(id)) {
    return jsonError("Government form not found.", 404);
  }

  const { data, error } = await auth.supabase
    .from("government_forms")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return databaseError(error, "delete");

  if (!data) {
    return jsonError("Government form not found.", 404);
  }

  return NextResponse.json(
    { success: true },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
