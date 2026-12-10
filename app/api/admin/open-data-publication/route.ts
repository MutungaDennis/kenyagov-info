import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import { getDataset } from "@/lib/open-data/catalogue";
import { setDatasetPublicationStatus } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const datasetSlug = typeof body?.datasetSlug === "string" ? body.datasetSlug.trim() : "";

    if (!datasetSlug || typeof body?.isPublished !== "boolean") {
      return NextResponse.json(
        { success: false, error: "Choose a dataset and a publication status." },
        { status: 400 },
      );
    }

    const dataset = getDataset(datasetSlug);
    if (!dataset) {
      return NextResponse.json(
        { success: false, error: "Dataset not found." },
        { status: 404 },
      );
    }

    await setDatasetPublicationStatus(datasetSlug, body.isPublished);
    revalidatePath("/open-data");
    revalidatePath("/open-data/datasets");
    revalidatePath(`/open-data/${datasetSlug}`);
    revalidatePath("/api/data/datasets");

    return NextResponse.json({ success: true, datasetSlug, isPublished: body.isPublished });
  } catch (error) {
    console.error("[open-data publication] Update failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not update the dataset status. Please try again." },
      { status: 500 },
    );
  }
}
