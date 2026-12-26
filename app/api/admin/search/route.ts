import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireAdminApi } from "@/lib/admin-api";
import { refreshDocuments } from "@/lib/content/revalidate";

export const dynamic = "force-dynamic";

const ALLOWED_RESOURCES = new Set([
  "expansions",
  "denylist",
  "bets",
  "external_links",
]);

const expansionSchema = z.object({
  original: z.string().trim().min(1).max(120),
  expansion: z.string().trim().min(1).max(300),
  boost: z.coerce.number().min(0.1).max(10).default(2),
  notes: z.string().trim().max(300).optional().default(""),
});

const denylistSchema = z.object({
  term: z.string().trim().min(1).max(120),
  match_mode: z.enum(["exact", "prefix", "contains"]).default("contains"),
  reason: z.string().trim().max(300).optional().default(""),
});

const betSchema = z.object({
  query: z.string().trim().min(1).max(120),
  match_type: z.enum(["exact", "stemmed"]).default("exact"),
  bet_type: z.enum(["best", "worst"]).default("best"),
  title: z.string().trim().min(1).max(200),
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine(
      (val) =>
        (val.startsWith("/") && !val.startsWith("//")) ||
        val.startsWith("https://"),
      "URL must start with / or https://",
    ),
  snippet: z.string().trim().max(400).optional().default(""),
  entity_type: z.string().trim().max(80).default("Recommended"),
  position: z.coerce.number().int().min(1).max(100).default(1),
  is_active: z.boolean().default(true),
});

const externalLinkSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: z
    .string()
    .trim()
    .url()
    .refine((val) => val.startsWith("https://"), "External portal URL must use https://"),
  description: z.string().trim().max(500).default(""),
  organisation: z.string().trim().max(200).optional().default(""),
  topic: z.string().trim().max(120).optional().default(""),
  keywords: z
    .union([z.array(z.string()), z.string()])
    .transform((val) =>
      (Array.isArray(val) ? val : val.split(","))
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 30),
    )
    .default([]),
  popularity_boost: z.coerce.number().min(0.1).max(10).default(1.5),
  is_active: z.boolean().default(true),
});

function tableFor(resource: string): string | null {
  if (resource === "expansions") return "search_expansions";
  if (resource === "denylist") return "search_autocomplete_denylist";
  if (resource === "bets") return "search_bets";
  if (resource === "external_links") return "search_external_links";
  return null;
}

function noStoreError(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const resource = request.nextUrl.searchParams.get("resource") || "all";
  if (resource !== "all" && !ALLOWED_RESOURCES.has(resource)) {
    return noStoreError("Invalid search resource.", 400);
  }

  try {
    const [expansions, denylist, bets, externalLinks] = await Promise.all([
      resource === "all" || resource === "expansions"
        ? auth.supabase.from("search_expansions").select("*").order("original")
        : Promise.resolve({ data: [] }),
      resource === "all" || resource === "denylist"
        ? auth.supabase.from("search_autocomplete_denylist").select("*").order("term")
        : Promise.resolve({ data: [] }),
      resource === "all" || resource === "bets"
        ? auth.supabase.from("search_bets").select("*").order("query").order("position")
        : Promise.resolve({ data: [] }),
      resource === "all" || resource === "external_links"
        ? auth.supabase.from("search_external_links").select("*").order("title")
        : Promise.resolve({ data: [] }),
    ]);

    return NextResponse.json(
      {
        expansions: expansions.data || [],
        denylist: denylist.data || [],
        bets: bets.data || [],
        external_links: externalLinks.data || [],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return noStoreError("Could not load search settings.", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    resource?: string;
    data?: unknown;
  } | null;
  const resource = String(body?.resource || "");
  const table = tableFor(resource);
  if (!table) return noStoreError("Invalid search resource.", 400);

  let payload: Record<string, unknown>;
  if (resource === "expansions") {
    const parsed = expansionSchema.safeParse(body?.data);
    if (!parsed.success) return noStoreError(parsed.error.issues[0]?.message || "Invalid synonym.", 400);
    payload = parsed.data;
  } else if (resource === "denylist") {
    const parsed = denylistSchema.safeParse(body?.data);
    if (!parsed.success) return noStoreError(parsed.error.issues[0]?.message || "Invalid denylist term.", 400);
    payload = { ...parsed.data, term: parsed.data.term.toLowerCase() };
  } else if (resource === "bets") {
    const parsed = betSchema.safeParse(body?.data);
    if (!parsed.success) return noStoreError(parsed.error.issues[0]?.message || "Invalid bet.", 400);
    payload = { ...parsed.data, query: parsed.data.query.toLowerCase() };
  } else {
    const parsed = externalLinkSchema.safeParse(body?.data);
    if (!parsed.success) return noStoreError(parsed.error.issues[0]?.message || "Invalid external link.", 400);
    payload = parsed.data;
  }

  const { data, error } = await auth.supabase
    .from(table)
    .insert([payload])
    .select("*")
    .single();

  if (error) {
    return noStoreError(error.code === "23505" ? "That entry already exists." : "Could not save entry.", 400);
  }

  await refreshDocuments();
  return NextResponse.json({ data }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const resource = request.nextUrl.searchParams.get("resource") || "";
  const id = request.nextUrl.searchParams.get("id") || "";
  const table = tableFor(resource);
  if (!table || !/^[0-9a-f-]{36}$/i.test(id)) {
    return noStoreError("Invalid resource or ID.", 400);
  }

  const { error } = await auth.supabase.from(table).delete().eq("id", id);
  if (error) return noStoreError("Could not delete entry.", 400);

  await refreshDocuments();
  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}
