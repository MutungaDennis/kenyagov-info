import "server-only";

import { OPEN_DATASETS, type OpenDataset } from "@/lib/open-data/catalogue";
import { createServiceClient } from "@/lib/supabase/service";

export type DatasetPublication = {
  datasetSlug: string;
  title: string;
  shortDescription: string;
  exportAvailable: boolean;
  isPublished: boolean;
};

export async function getDatasetPublicationStatuses(): Promise<DatasetPublication[]> {
  const { data, error } = await createServiceClient()
    .from("open_data_publication")
    .select("dataset_slug, is_published");

  if (error) throw new Error("Could not load open-data publication settings.");

  const statusBySlug = new Map(
    (data ?? []).map((row) => [row.dataset_slug as string, row.is_published === true]),
  );

  return OPEN_DATASETS.map((dataset) => ({
    datasetSlug: dataset.slug,
    title: dataset.title,
    shortDescription: dataset.shortDescription,
    exportAvailable: Boolean(dataset.exportEndpoint),
    isPublished: statusBySlug.get(dataset.slug) === true,
  }));
}

export async function getPublishedOpenDatasets(): Promise<OpenDataset[]> {
  const statuses = await getDatasetPublicationStatuses();
  const publishedSlugs = new Set(
    statuses.filter((dataset) => dataset.isPublished).map((dataset) => dataset.datasetSlug),
  );
  return OPEN_DATASETS.filter((dataset) => publishedSlugs.has(dataset.slug));
}

export async function isOpenDatasetPublished(datasetSlug: string): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from("open_data_publication")
    .select("dataset_slug")
    .eq("dataset_slug", datasetSlug)
    .eq("is_published", true)
    .maybeSingle();

  if (error) throw new Error("Could not verify dataset publication status.");
  return Boolean(data);
}

export async function setDatasetPublicationStatus(
  datasetSlug: string,
  isPublished: boolean,
): Promise<void> {
  if (!OPEN_DATASETS.some((dataset) => dataset.slug === datasetSlug)) {
    throw new Error("Unknown dataset.");
  }

  const { error } = await createServiceClient()
    .from("open_data_publication")
    .upsert(
      {
        dataset_slug: datasetSlug,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "dataset_slug" },
    );

  if (error) throw new Error("Could not update dataset publication status.");
}
