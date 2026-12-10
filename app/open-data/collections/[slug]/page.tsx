import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PageIntro from "@/components/site/PageIntro";
import { getAllCollectionSlugs, getCollection } from "@/lib/open-data/collections";
import { getPublishedOpenDatasets } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return getAllCollectionSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) return { title: "Collection not found" };
  return { title: `${collection.title} — Open data`, description: collection.shortDescription };
}

export default async function OpenDataCollectionPage({ params }: PageProps) {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) notFound();

  const publishedDatasets = await getPublishedOpenDatasets();
  const publishedBySlug = new Map(publishedDatasets.map((dataset) => [dataset.slug, dataset]));
  const datasets = collection.datasetSlugs.flatMap((datasetSlug) => {
    const dataset = publishedBySlug.get(datasetSlug);
    return dataset ? [dataset] : [];
  });
  if (datasets.length === 0) notFound();

  return (
    <>
      <PageIntro
        breadcrumbs={[{ text: "Home", href: "/" }, { text: "Open data", href: "/open-data" }, { text: collection.title }]}
        caption="Open data collection"
        title={collection.title}
        lead={collection.shortDescription}
      />
      <h2 className="govuk-heading-m">Datasets in this collection</h2>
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
      <p className="govuk-body govuk-!-margin-top-6"><Link href="/open-data" className="govuk-link">Back to open data</Link></p>
    </>
  );
}
