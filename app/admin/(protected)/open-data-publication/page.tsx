import Link from "next/link";
import OpenDataPublicationManager from "@/components/admin/OpenDataPublicationManager";
import { adminPath } from "@/lib/admin-path";
import { getHubCounts } from "@/lib/open-data/aggregates";
import { getDatasetPublicationStatuses } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

const RECORD_COUNT_KEYS: Record<string, string> = {
  counties: "counties",
  constituencies: "constituencies",
  wards: "wards",
  "polling-stations": "polling",
  institutions: "institutions",
  leaders: "leaders",
  "political-parties": "parties",
  coalitions: "coalitions",
  mcas: "mcas",
  "hansard-sittings": "hansard",
};

export default async function OpenDataPublicationPage() {
  const [datasets, recordCounts] = await Promise.all([
    getDatasetPublicationStatuses(),
    getHubCounts(),
  ]);

  const items = datasets.map((dataset) => {
    const countKey = RECORD_COUNT_KEYS[dataset.datasetSlug];
    return {
      ...dataset,
      recordCount: countKey ? recordCounts[countKey] ?? 0 : null,
    };
  });

  return (
    <main>
      <h1 className="govuk-heading-xl">Open-data publishing</h1>
      <p className="govuk-body-l">
        Choose which datasets appear on the public open-data pages and in their download links.
      </p>
      <p className="govuk-inset-text">
        Check the record count and available download before publishing. Unpublished datasets are hidden from public listings, dataset pages, downloads and the machine-readable catalogue.
      </p>
      <p className="govuk-body">
        Need to fix a record before publishing?{" "}
        <Link href={adminPath("open-data-corrections")} className="govuk-link">
          Use open-data corrections
        </Link>{" "}
        to edit county, ward and polling-station data.
      </p>
      <OpenDataPublicationManager initialItems={items} />
    </main>
  );
}
