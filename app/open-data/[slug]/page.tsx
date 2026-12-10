import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PageIntro from "@/components/site/PageIntro";
import GovUKSummaryList from "@/components/govuk/SummaryList";
import DatasetDownloads from "@/components/open-data/DatasetDownloads";
import { getDataset, getDatasetMetadata } from "@/lib/open-data/catalogue";
import { getHubCounts } from "@/lib/open-data/aggregates";
import { getDatasetDownloadCount } from "@/lib/open-data/download-analytics";
import { isOpenDatasetPublished } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const dataset = getDataset(slug);
  if (!dataset || !(await isOpenDatasetPublished(slug))) return { title: "Dataset not found" };
  return {
    title: `${dataset.title} — Open data`,
    description: dataset.shortDescription,
  };
}

export default async function OpenDataDatasetPage({ params }: PageProps) {
  const { slug } = await params;
  const dataset = getDataset(slug);
  if (!dataset || !(await isOpenDatasetPublished(slug))) notFound();

  const [recordCounts, downloadCount] = await Promise.all([
    getHubCounts(),
    dataset.exportEndpoint
      ? getDatasetDownloadCount(slug).catch((error) => {
          console.error("[open-data] Could not load public download count:", error);
          return null;
        })
      : Promise.resolve(null),
  ]);
  const metadata = getDatasetMetadata(dataset);
  const countKey = RECORD_COUNT_KEYS[dataset.slug];
  const recordCount = countKey ? recordCounts[countKey] : null;

  return (
    <>
      <PageIntro
        breadcrumbs={[{ text: "Home", href: "/" }, { text: "Open data", href: "/open-data" }, { text: dataset.title }]}
        caption="Open data"
        title={dataset.title}
        lead={dataset.shortDescription}
      />

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <DatasetDownloads exportEndpoint={dataset.exportEndpoint} title={dataset.title} />

          <h2 className="govuk-heading-m">About this data</h2>
          <p className="govuk-body">{dataset.description}</p>
          <GovUKSummaryList
            items={[
              { key: "Publisher", value: dataset.publisher },
              { key: "Coverage", value: `${dataset.geographicCoverage}; ${dataset.temporalCoverage}` },
              { key: "Updated", value: dataset.updateFrequency },
              { key: "Records held", value: recordCount == null ? "Not tracked" : recordCount.toLocaleString("en-KE") },
            ]}
          />

          <h2 className="govuk-heading-m">Source and reuse</h2>
          <p className="govuk-body">{dataset.licence}</p>
          <ul className="govuk-list govuk-list--bullet">
            {dataset.sources.map((source) => <li key={source}>{source}</li>)}
          </ul>
          {metadata.sourceUrls.length > 0 && (
            <p className="govuk-body">
              {metadata.sourceUrls.map((source, index) => (
                <span key={source.href}>
                  {index > 0 && " · "}
                  <a href={source.href} className="govuk-link" rel="noopener noreferrer" target="_blank">{source.label}</a>
                </span>
              ))}
            </p>
          )}
          {metadata.qualityNotes.length > 0 && (
            <p className="govuk-body-s">{metadata.qualityNotes.join(" ")}</p>
          )}
          <p className="govuk-body-s">
            CitizenGuide.KE is an independent compiler, not a government statistics publisher. Check official sources for formal decisions. <Link href="/disclaimer" className="govuk-link">Read the disclaimer</Link>.
          </p>
          <p className="govuk-body">
            <Link href="/open-data" className="govuk-link">Back to open data downloads</Link>
            {" · "}
            <Link href="/open-data/suggest" className="govuk-link">Suggest a dataset</Link>
          </p>

          {dataset.exportEndpoint && (
            <section aria-labelledby="download-activity-heading" className="govuk-!-margin-top-8">
              <h2 id="download-activity-heading" className="govuk-heading-s">Download activity</h2>
              <p className="govuk-body-s">
                {downloadCount == null
                  ? "Download count is temporarily unavailable."
                  : downloadCount === 0
                    ? "No successful downloads recorded yet."
                    : `Downloaded ${downloadCount.toLocaleString("en-KE")} ${downloadCount === 1 ? "time" : "times"}.`}
                {" "}This counts successful downloads, including repeat downloads; it is not a count of unique people.
              </p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
