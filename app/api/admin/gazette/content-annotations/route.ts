import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const errorResponse = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

function parentFor(type: string, id: string) {
  if (!UUID.test(id)) return null;
  if (type === "notice") return { notice_id: id, historical_document_id: null };
  if (type === "historical") return { notice_id: null, historical_document_id: id };
  return null;
}

function cleanLink(value: unknown): string | null | false {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 2048) return false;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? url : false;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parent = parentFor(request.nextUrl.searchParams.get("type") || "", request.nextUrl.searchParams.get("id") || "");
  if (!parent) return errorResponse("Choose a valid Gazette record.");
  const parentColumn = parent.notice_id ? "notice_id" : "historical_document_id";
  const emptyParentColumn = parent.notice_id ? "historical_document_id" : "notice_id";
  const { data, error } = await auth.supabase.from("gazette_content_annotations")
    .select("id, selected_text, note_text, note_is_public, link_url, link_label, link_is_public, created_at, updated_at")
    .eq(parentColumn, parent[parentColumn] as string)
    .is(emptyParentColumn, null)
    .order("created_at");
  if (error) return errorResponse("Could not load annotations and links.", 500);
  return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON request."); }
  const parent = parentFor(String(body.type || ""), String(body.record_id || ""));
  const selectedText = typeof body.selected_text === "string" ? body.selected_text.trim() : "";
  const noteText = typeof body.note_text === "string" ? body.note_text.trim() : "";
  const linkUrl = cleanLink(body.link_url);
  const linkLabel = typeof body.link_label === "string" ? body.link_label.trim().slice(0, 200) : "";
  if (!parent) return errorResponse("Choose a valid Gazette record.");
  if (!selectedText || selectedText.length > 2000) return errorResponse("Add a quoted passage of 1 to 2,000 characters.");
  if (noteText.length > 10000) return errorResponse("Notes must be no longer than 10,000 characters.");
  if (linkUrl === false) return errorResponse("Use a secure https:// link or an internal path beginning with one slash.");
  if (!noteText && !linkUrl) return errorResponse("Add a note or a link.");
  const { data, error } = await auth.supabase.from("gazette_content_annotations").insert({
    ...parent,
    selected_text: selectedText,
    note_text: noteText || null,
    note_is_public: Boolean(body.note_is_public) && Boolean(noteText),
    link_url: linkUrl,
    link_label: linkUrl ? linkLabel || selectedText.slice(0, 200) : null,
    link_is_public: Boolean(linkUrl),
  }).select("id, selected_text, note_text, note_is_public, link_url, link_label, link_is_public, created_at, updated_at").single();
  if (error || !data) return errorResponse("Could not save this annotation or link.", 500);
  return NextResponse.json({ data }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!UUID.test(id)) return errorResponse("Choose a valid annotation.");
  const { error } = await auth.supabase.from("gazette_content_annotations").delete().eq("id", id);
  if (error) return errorResponse("Could not remove this annotation or link.", 500);
  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
