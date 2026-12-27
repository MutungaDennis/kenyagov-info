import "server-only";

import { OPEN_DATASETS } from "@/lib/open-data/catalogue";
import { requireAdmin } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export type OpenDataDownload = {
  id: string;
  dataset: string;
  format: string;
  row_count: number;
  filters: Record<string, string | boolean>;
  created_at: string;
};

export async function recordOpenDataDownload(event: {
  dataset: string;
  format: string;
  rowCount: number;
  filters: Record<string, string | boolean>;
}) {
  try {
    const { error } = await createServiceClient()
      .from("open_data_downloads")
      .insert({
        dataset: event.dataset,
        format: event.format,
        row_count: event.rowCount,
        filters: event.filters,
      });

    if (error) throw error;
  } catch (error) {
    // Analytics must never prevent a successfully generated public export.
    console.error("[open-data] Could not record download event:", error);
  }
}

export async function getDatasetDownloadCount(dataset: string) {
  const { count, error } = await createServiceClient()
    .from("open_data_downloads")
    .select("id", { count: "exact", head: true })
    .eq("dataset", dataset);

  if (error) throw new Error("Could not load dataset download count.");
  return count ?? 0;
}

export async function getOpenDataDownloadAnalytics(datasetFilter?: string) {
  await requireAdmin();
  const supabase = createServiceClient();
  const filterSlug =
    datasetFilter && OPEN_DATASETS.some((dataset) => dataset.slug === datasetFilter)
      ? datasetFilter
      : null;
  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

  let allTimeQuery = supabase
    .from("open_data_downloads")
    .select("id", { count: "exact", head: true });
  let sevenDayQuery = supabase
    .from("open_data_downloads")
    .select("id", { count: "exact", head: true });
  let thirtyDayQuery = supabase
    .from("open_data_downloads")
    .select("id", { count: "exact", head: true });
  let recentQuery = supabase
    .from("open_data_downloads")
    .select("id, dataset, format, row_count, filters, created_at");

  if (filterSlug) {
    allTimeQuery = allTimeQuery.eq("dataset", filterSlug);
    sevenDayQuery = sevenDayQuery.eq("dataset", filterSlug);
    thirtyDayQuery = thirtyDayQuery.eq("dataset", filterSlug);
    recentQuery = recentQuery.eq("dataset", filterSlug);
  }

  const [allTime, lastSevenDays, lastThirtyDays, recent] = await Promise.all([
    allTimeQuery,
    sevenDayQuery.gte("created_at", sevenDaysAgo),
    thirtyDayQuery.gte("created_at", thirtyDaysAgo),
    recentQuery.order("created_at", { ascending: false }).limit(100),
  ]);

  const failed = [allTime, lastSevenDays, lastThirtyDays, recent].find((result) => result.error);
  if (failed?.error) throw new Error("Could not load open-data download analytics.");

  const downloadsByDataset = await Promise.all(
    OPEN_DATASETS.map(async (dataset) => ({
      dataset: dataset.slug,
      title: dataset.title,
      downloadCount: await getDatasetDownloadCount(dataset.slug),
    })),
  );

  return {
    filteredDataset: filterSlug,
    totalDownloads: allTime.count ?? 0,
    downloadsLastSevenDays: lastSevenDays.count ?? 0,
    downloadsLastThirtyDays: lastThirtyDays.count ?? 0,
    downloadsByDataset: downloadsByDataset.sort(
      (a, b) => b.downloadCount - a.downloadCount || a.title.localeCompare(b.title),
    ),
    recentDownloads: (recent.data ?? []) as OpenDataDownload[],
  };
}
