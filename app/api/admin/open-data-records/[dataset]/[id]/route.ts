import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import { getCorrectionDataset } from "@/lib/open-data/corrections-config";
import { updateCorrectionRecord } from "@/lib/open-data/corrections";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

type Ctx = { params: Promise<{ dataset: string; id: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { dataset: datasetSlug, id } = await context.params;
  const dataset = getCorrectionDataset(datasetSlug);

  if (!dataset) {
    return NextResponse.json(
      { success: false, error: "Dataset not found." },
      { status: 404, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400, headers: NO_STORE },
    );
  }

  const fields =
    body && typeof body === "object" && !Array.isArray(body) && "fields" in body
      ? (body as { fields?: unknown }).fields
      : body;

  const result = await updateCorrectionRecord(auth.supabase, datasetSlug, id, fields);

  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: result.error, fields: result.fields },
      { status: result.status, headers: NO_STORE },
    );
  }

  revalidatePath("/open-data");
  revalidatePath("/open-data/datasets");
  revalidatePath(dataset.publicPath);
  revalidatePath("/api/data/datasets");
  for (const path of dataset.revalidatePaths) {
    revalidatePath(path);
  }

  return NextResponse.json(
    { success: true, record: result.record },
    { headers: NO_STORE },
  );
}
