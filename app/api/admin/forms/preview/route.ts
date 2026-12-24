import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import { sanitizeHtmlWithReport } from "@/lib/safe-html";
import { GOVERNMENT_FORM_MAX_HTML_LENGTH } from "@/lib/government-forms";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const contentHtml = (body as Record<string, unknown>).content_html;
  if (typeof contentHtml !== "string" || contentHtml.length > GOVERNMENT_FORM_MAX_HTML_LENGTH) {
    return NextResponse.json({ error: "HTML content must be text no larger than 2 MB." }, { status: 400 });
  }

  const preview = sanitizeHtmlWithReport(contentHtml, "government-form");

  return NextResponse.json(
    {
      preview_html: preview.html,
      sanitization_changed: preview.modified,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
