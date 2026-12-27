import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import { getCorrectionDataset } from "@/lib/open-data/corrections-config";
import {
  CORRECTION_MAX_PAGE_SIZE,
  CORRECTION_PAGE_SIZE,
  listCorrectionRecords,
} from "@/lib/open-data/corrections";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const datasetSlug = searchParams.get("dataset")?.trim() || "";
  const dataset = getCorrectionDataset(datasetSlug);

  if (!dataset) {
    return NextResponse.json(
      { success: false, error: "Choose a dataset to review." },
      { status: 400, headers: NO_STORE },
    );
  }

  const rawQuery = searchParams.get("q") || "";
  if (rawQuery.length > 200) {
    return NextResponse.json(
      { success: false, error: "Search term is too long." },
      { status: 400, headers: NO_STORE },
    );
  }

  const requestedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const requestedPageSize = Number.parseInt(searchParams.get("limit") || "", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.trunc(requestedPage)) : 1;
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.min(CORRECTION_MAX_PAGE_SIZE, Math.max(1, Math.trunc(requestedPageSize)))
    : CORRECTION_PAGE_SIZE;

  try {
    const { rows, total } = await listCorrectionRecords(auth.supabase, datasetSlug, {
      q: rawQuery,
      page,
      pageSize,
    });

    return NextResponse.json(
      { success: true, dataset: datasetSlug, rows, total, page, pageSize },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[open-data corrections] Could not list records:", error);
    return NextResponse.json(
      { success: false, error: "Could not load dataset records. Please try again." },
      { status: 500, headers: NO_STORE },
    );
  }
}
