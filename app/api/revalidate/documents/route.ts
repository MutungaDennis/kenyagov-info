import { NextResponse } from "next/server";

import { refreshDocuments } from "@/lib/content/revalidate";

const DOCUMENT_TABLES = new Set([
  "documents",
  "document_sections",
  "document_files",
  "document_versions",
  "document_topic_links",
  "document_categories",
  "document_types",
  "document_topics",
  "search_expansions",
  "search_bets",
  "search_external_links",
  "search_autocomplete_denylist",
]);

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function readSuppliedSecret(request: Request): string {
  const headerSecret = request.headers.get("x-revalidate-secret")?.trim();
  if (headerSecret) return headerSecret;
  const auth = request.headers.get("authorization")?.trim() || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

type WebhookPayload = {
  type?: string;
  table?: string;
  slug?: string;
  previousSlug?: string;
  record?: { slug?: string | null } | null;
  old_record?: { slug?: string | null } | null;
};

export async function POST(request: Request) {
  const expected = process.env.REVALIDATE_WEBHOOK_SECRET?.trim();
  if (!expected) {
    return NextResponse.json(
      { error: "Revalidation webhook secret is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supplied = readSuppliedSecret(request);
  if (!supplied || !constantTimeEqual(supplied, expected)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const body = (await request.json().catch(() => null)) as WebhookPayload | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (body.table && !DOCUMENT_TABLES.has(body.table)) {
    return NextResponse.json(
      { skipped: true, reason: "Table is not tracked by document cache invalidation." },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const slug =
    typeof body.slug === "string"
      ? body.slug
      : typeof body.record?.slug === "string"
        ? body.record.slug
        : null;
  const previousSlug =
    typeof body.previousSlug === "string"
      ? body.previousSlug
      : typeof body.old_record?.slug === "string"
        ? body.old_record.slug
        : null;

  const purge = await refreshDocuments({ slug, previousSlug });

  return NextResponse.json(
    {
      revalidated: true,
      table: body.table || null,
      type: body.type || null,
      slug,
      previousSlug: previousSlug && previousSlug !== slug ? previousSlug : null,
      cloudflarePurge: purge,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
