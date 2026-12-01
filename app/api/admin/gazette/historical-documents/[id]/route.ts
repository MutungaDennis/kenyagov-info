import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import { safeHtml } from "@/lib/safe-html";

export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };
const DOCUMENT_SELECT = "id, issue_id, document_code, title, content_html, source_page_start, source_page_end, transcription_status, transcription_notes, created_at, updated_at, gazette_issues(id, year, volume, issue_number, date, official_source_url, is_special_issue)";
const MAX_HTML_LENGTH = 2_000_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePage(value: unknown): { valid: true; value: number | null } | { valid: false } {
  if (value === null || value === "") return { valid: true, value: null };
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) return { valid: false };
  return { valid: true, value };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return jsonError("Historical document not found.", 404);

  const { data, error } = await auth.supabase
    .from("gazette_historical_documents")
    .select(DOCUMENT_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Could not load historical Gazette document:", error);
    return jsonError("Could not load historical Gazette document.", 500);
  }
  if (!data) return jsonError("Historical document not found.", 404);

  return NextResponse.json(
    { data: { ...data, preview_html: safeHtml(data.content_html) } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return jsonError("Historical document not found.", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }
  if (!isRecord(body)) return jsonError("Request body must be an object.", 400);

  const patch: Record<string, unknown> = {};

  if ("title" in body) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 500) {
      return jsonError("Title must contain 1 to 500 characters.", 400);
    }
    patch.title = body.title.trim();
  }

  if ("content_html" in body) {
    if (typeof body.content_html !== "string" || !body.content_html.trim() || body.content_html.length > MAX_HTML_LENGTH) {
      return jsonError("HTML transcription must be non-empty and no larger than 2 MB.", 400);
    }
    patch.content_html = safeHtml(body.content_html);
    if (!String(patch.content_html).trim()) return jsonError("The sanitized transcription cannot be empty.", 400);
  }

  if ("transcription_status" in body) {
    if (typeof body.transcription_status !== "string" || !body.transcription_status.trim() || body.transcription_status.trim().length > 80) {
      return jsonError("Transcription status must contain 1 to 80 characters.", 400);
    }
    patch.transcription_status = body.transcription_status.trim();
  }

  if ("transcription_notes" in body) {
    if (body.transcription_notes !== null && (typeof body.transcription_notes !== "string" || body.transcription_notes.length > 10_000)) {
      return jsonError("Transcription notes must be no longer than 10,000 characters.", 400);
    }
    patch.transcription_notes = body.transcription_notes;
  }

  for (const key of ["source_page_start", "source_page_end"] as const) {
    if (key in body) {
      const page = parsePage(body[key]);
      if (!page.valid) return jsonError("Source pages must be positive whole numbers or blank.", 400);
      patch[key] = page.value;
    }
  }

  if (!Object.keys(patch).length) return jsonError("No editable fields were provided.", 400);

  const start = patch.source_page_start;
  const end = patch.source_page_end;
  if (typeof start === "number" && typeof end === "number" && start > end) {
    return jsonError("Source page end must be the same as or after source page start.", 400);
  }
  patch.updated_at = new Date().toISOString();

  const { data, error } = await auth.supabase
    .from("gazette_historical_documents")
    .update(patch)
    .eq("id", id)
    .select(DOCUMENT_SELECT)
    .maybeSingle();

  if (error) {
    console.error("Could not save historical Gazette transcription:", error);
    return jsonError("Could not save the historical Gazette transcription.", 500);
  }
  if (!data) return jsonError("Historical document not found.", 404);

  return NextResponse.json(
    { data: { ...data, preview_html: safeHtml(data.content_html) } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
