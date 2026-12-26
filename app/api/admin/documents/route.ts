import { NextResponse } from "next/server";
import { requireAdminApi, slugify } from "@/lib/admin-api";
import { refreshDocuments } from "@/lib/content/revalidate";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const title = String(body.title || "").trim();
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const slug = String(body.slug || slugify(title));
  const payload = {
    title,
    short_title: body.short_title || null,
    slug,
    document_type_id: body.document_type_id || null,
    publication_date: body.publication_date || null,
    publisher_text: body.publisher_text || null,
    summary: body.summary || null,
    description: body.description || null,
    status: body.status || "Current",
    official_source_url: body.official_source_url || null,
  };

  const { data, error } = await auth.supabase
    .from("documents")
    .insert(payload)
    .select("id, slug")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await refreshDocuments({ slug: data.slug || slug });
  return NextResponse.json({ id: data.id });
}
