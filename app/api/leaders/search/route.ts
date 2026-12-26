import { NextRequest, NextResponse } from "next/server";
import { buildEdgeCacheHeaders, normalizeSearchQuery } from "@/lib/search/cache-key";
import { createPublicClient } from "@/lib/supabase/public";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const raw = normalizeSearchQuery(searchParams.get("q"));
  // Strip PostgREST filter delimiters so user input cannot alter `.or()` predicates.
  const q = raw.replace(/[%,_(),."'\\:;]/g, " ").replace(/\s+/g, " ").trim();
  const headers = buildEdgeCacheHeaders(["search", "leaders"]);

  if (!q || q.length < 2) {
    return NextResponse.json({ leaders: [] }, { headers });
  }

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("leaders")
      .select("id, full_name, title, current_constituency, current_party, current_organization")
      .or(`full_name.ilike.%${q}%,current_constituency.ilike.%${q}%`)
      .limit(15);

    if (error) {
      return NextResponse.json(
        { leaders: [] },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }

    const leaders = (data || []).map((l) => ({
      id: l.id,
      full_name: l.full_name,
      title: l.title,
      constituency: l.current_constituency,
      party: l.current_party,
      role: l.current_organization,
    }));

    return NextResponse.json({ leaders }, { headers });
  } catch {
    return NextResponse.json(
      { leaders: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
