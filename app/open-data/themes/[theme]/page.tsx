import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PageIntro from "@/components/site/PageIntro";
import { DATASET_THEMES, type DatasetTheme } from "@/lib/open-data/catalogue";
import { getPublishedOpenDatasets } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ theme: string }>;
};

const THEME_IDS = DATASET_THEMES.filter((item) => item.id !== "all").map((item) => item.id);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { theme } = await params;
  const metadata = DATASET_THEMES.find((item) => item.id === theme);
  if (!metadata || metadata.id === "all") return { title: "Theme not found" };
  return { title: `${metadata.label} — Open data`, description: metadata.description };
}

export default async function OpenDataThemePage({ params }: PageProps) {
  const { theme } = await params;
  if (!THEME_IDS.includes(theme as DatasetTheme)) notFound();

  const metadata = DATASET_THEMES.find((item) => item.id === theme)!;
  const publishedDatasets = await getPublishedOpenDatasets();
  const datasets = publishedDatasets.filter((dataset) => dataset.theme === theme);
  if (datasets.length === 0) notFound();

  return (
    <>
      <PageIntro
        breadcrumbs={[{ text: "Home", href: "/" }, { text: "Open data", href: "/open-data" }, { text: metadata.label }]}
        caption="Open data"
        title={metadata.label}
        lead={metadata.description}
      />
      <h2 className="govuk-heading-m">Datasets</h2>
      <ul className="govuk-list app-open-data-catalogue">
        {datasets.map((dataset) => (
          <li key={dataset.slug} className="app-open-data-catalogue__item">
            <h3 className="govuk-heading-s govuk-!-margin-bottom-1">
              <Link href={`/open-data/${dataset.slug}`} className="govuk-link">{dataset.title}</Link>
            </h3>
            <p className="govuk-body govuk-!-margin-bottom-2">{dataset.shortDescription}</p>
            {dataset.exportEndpoint ? (
              <div className="govuk-button-group">
                <a href={`${dataset.exportEndpoint}?format=csv`} className="govuk-button govuk-!-margin-bottom-0">Download CSV</a>
                <Link href={`/open-data/${dataset.slug}`} className="govuk-link">About this dataset</Link>
              </div>
            ) : (
              <Link href={`/open-data/${dataset.slug}`} className="govuk-link">Read dataset summary</Link>
            )}
          </li>
        ))}
      </ul>
      <p className="govuk-body govuk-!-margin-top-6"><Link href="/open-data/datasets" className="govuk-link">Browse all published datasets</Link></p>
    </>
  );
}
