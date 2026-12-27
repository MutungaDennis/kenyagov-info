import OpenDataCorrectionsManager from "@/components/admin/OpenDataCorrectionsManager";
import { getCorrectionDatasetMetas } from "@/lib/open-data/corrections-config";
import { getDatasetPublicationStatuses } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

export default async function OpenDataCorrectionsPage() {
  const datasets = getCorrectionDatasetMetas();

  let publishedSlugs: string[] | null = null;
  try {
    const statuses = await getDatasetPublicationStatuses();
    publishedSlugs = statuses
      .filter((dataset) => dataset.isPublished)
      .map((dataset) => dataset.datasetSlug);
  } catch (error) {
    console.error("[open-data corrections] Could not load publication statuses:", error);
  }

  return (
    <main>
      <h1 className="govuk-heading-xl">Open-data corrections</h1>
      <p className="govuk-body-l">
        Find a record in a downloadable dataset and correct it. Saved corrections appear in public
        pages and dataset downloads.
      </p>
      <div className="govuk-inset-text">
        Publishing controls whether a dataset is visible; corrections change the underlying records.
        Use this page for county, ward and polling-station data fixes.
      </div>
      <OpenDataCorrectionsManager datasets={datasets} publishedSlugs={publishedSlugs} />
    </main>
  );
}
