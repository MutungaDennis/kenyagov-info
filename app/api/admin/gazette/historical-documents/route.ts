import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";

export const dynamic = "force-dynamic";
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const rawYear = (params.get("year") || "").trim();
  if (rawYear && !/^\d{4}$/.test(rawYear)) {
    return NextResponse.json({ error: "Enter a four-digit Gazette year." }, { status: 400 });
  }

  const rawQuery = (params.get("q") || "").trim().slice(0, 120);
  const safeQuery = rawQuery.replace(/[%,_()]/g, " ").replace(/\s+/g, " ").trim();
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(params.get("limit")) || 25));
  const offset = Math.min(100_000, Math.max(0, Number(params.get("offset")) || 0));

  let issueIds: string[] | null = null;
  if (rawYear) {
    const { data, error } = await auth.supabase
      .from("gazette_issues")
      .select("id")
      .eq("year", Number(rawYear))
      .limit(1000);
    if (error) {
      console.error("Could not look up historical Gazette issue year:", error);
      return NextResponse.json({ error: "Could not search Gazette issues." }, { status: 500 });
    }
    issueIds = (data || []).map((issue) => issue.id);
    if (issueIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, limit, offset }, { headers: { "Cache-Control": "no-store" } });
    }
  }

  let query = auth.supabase
    .from("gazette_historical_documents")
    .select(
      "id, issue_id, document_code, title, transcription_status, source_page_start, source_page_end, updated_at, gazette_issues!inner(id, year, volume, issue_number, date)",
      { count: "exact" },
    )
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (issueIds) query = query.in("issue_id", issueIds);
  if (safeQuery) {
    query = query.or(`title.ilike.%${safeQuery}%,document_code.ilike.%${safeQuery}%`);
  }

  const { data, error, count } = await query;
  if (error) {
    console.error("Could not list historical Gazette documents:", error);
    return NextResponse.json({ error: "Could not load historical Gazette documents." }, { status: 500 });
  }

  return NextResponse.json(
    { data: data || [], total: count || 0, limit, offset },
    { headers: { "Cache-Control": "no-store" } },
  );
}
