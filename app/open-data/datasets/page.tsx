import Link from "next/link";
import PageIntro from "@/components/site/PageIntro";
import {
  DATASET_THEMES,
  searchDatasets,
  type DatasetTheme,
} from "@/lib/open-data/catalogue";
import { getHubCounts } from "@/lib/open-data/aggregates";
import { getPublishedOpenDatasets } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dataset catalogue — Open data",
  description: "Find and download published open datasets from CitizenGuide.KE.",
};

type PageProps = {
  searchParams: Promise<{ theme?: string; q?: string }>;
};

const RECORD_COUNT_KEYS: Record<string, string> = {
  counties: "counties",
  wards: "wards",
  constituencies: "constituencies",
  institutions: "institutions",
  leaders: "leaders",
  "polling-stations": "polling",
  "political-parties": "parties",
  coalitions: "coalitions",
  mcas: "mcas",
  "hansard-sittings": "hansard",
};

export default async function OpenDataDatasetsPage({ searchParams }: PageProps) {
  const { theme: themeRaw = "all", q = "" } = await searchParams;
  const theme = (DATASET_THEMES.some((item) => item.id === themeRaw) ? themeRaw : "all") as DatasetTheme | "all";
  const [publishedDatasets, counts] = await Promise.all([
    getPublishedOpenDatasets(),
    getHubCounts(),
  ]);
  const publishedSlugs = new Set(publishedDatasets.map((dataset) => dataset.slug));
  let datasets = q.trim()
    ? searchDatasets(q).filter((dataset) => publishedSlugs.has(dataset.slug))
    : publishedDatasets;
  if (theme !== "all") datasets = datasets.filter((dataset) => dataset.theme === theme);

  return (
    <>
      <PageIntro
        breadcrumbs={[{ text: "Home", href: "/" }, { text: "Open data", href: "/open-data" }, { text: "Datasets" }]}
        title="Dataset catalogue"
        lead="Search published datasets, then download a file or read its sources and coverage."
      />

      <form method="GET" className="govuk-!-margin-bottom-6">
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="q">Search datasets</label>
          <div className="govuk-hint" id="q-hint">Search by title, description, theme or publisher.</div>
          <input className="govuk-input govuk-!-width-two-thirds" id="q" name="q" type="search" defaultValue={q} aria-describedby="q-hint" />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="theme">Theme</label>
          <select className="govuk-select" id="theme" name="theme" defaultValue={theme}>
            {DATASET_THEMES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </div>
        <button type="submit" className="govuk-button govuk-button--secondary">Search</button>
        {(q || theme !== "all") && <Link href="/open-data/datasets" className="govuk-link govuk-!-margin-left-3">Clear search</Link>}
      </form>

      <p className="govuk-body-s">{datasets.length} dataset{datasets.length === 1 ? "" : "s"} found.</p>
      {datasets.length === 0 ? (
        <p className="govuk-body">No datasets match. Try another search or clear the filters.</p>
      ) : (
        <ul className="govuk-list app-open-data-catalogue">
          {datasets.map((dataset) => {
            const countKey = RECORD_COUNT_KEYS[dataset.slug];
            const recordCount = countKey ? counts[countKey] : undefined;
            return (
              <li key={dataset.slug} className="app-open-data-catalogue__item">
                <h2 className="govuk-heading-s govuk-!-margin-bottom-1">
                  <Link href={`/open-data/${dataset.slug}`} className="govuk-link">{dataset.title}</Link>
                </h2>
                <p className="govuk-body govuk-!-margin-bottom-2">{dataset.shortDescription}</p>
                <p className="govuk-body-s govuk-!-margin-bottom-2">
                  {dataset.exportEndpoint ? `Available to download as ${dataset.formats.map((format) => format.toUpperCase()).join(", ")}.` : "Summary information only; a bulk download is not available."}
                  {recordCount != null && recordCount > 0 ? ` ${recordCount.toLocaleString("en-KE")} records.` : ""}
                </p>
                {dataset.exportEndpoint ? (
                  <div className="govuk-button-group">
                    <a href={`${dataset.exportEndpoint}?format=csv`} className="govuk-button govuk-!-margin-bottom-0">Download CSV</a>
                    <Link href={`/open-data/${dataset.slug}`} className="govuk-link">About this dataset</Link>
                  </div>
                ) : (
                  <Link href={`/open-data/${dataset.slug}`} className="govuk-link">Read dataset summary</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="govuk-body govuk-!-margin-top-6"><Link href="/open-data" className="govuk-link">Back to open data</Link></p>
    </>
  );
}
