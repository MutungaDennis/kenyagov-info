import Link from "next/link";
import PageIntro from "@/components/site/PageIntro";
import { getPublishedOpenDatasets } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Open data",
  description: "Download public datasets about Kenya in open, reusable formats.",
};

export default async function OpenDataPage() {
  const datasets = await getPublishedOpenDatasets();

  return (
    <>
      <PageIntro
        breadcrumbs={[{ text: "Home", href: "/" }, { text: "Open data" }]}
        title="Open data"
        lead="Download public datasets about Kenya. Files are free to use and do not require an account."
      />

      <section aria-labelledby="downloads-heading">
        <h2 id="downloads-heading" className="govuk-heading-m">Download a dataset</h2>
        {datasets.length === 0 ? (
          <p className="govuk-body">There are no published datasets available right now.</p>
        ) : (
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
                    <a href={`${dataset.exportEndpoint}?format=json`} className="govuk-link">JSON</a>
                    <a href={`${dataset.exportEndpoint}?format=xml`} className="govuk-link">XML</a>
                    <Link href={`/open-data/${dataset.slug}`} className="govuk-link">About this dataset</Link>
                  </div>
                ) : (
                  <p className="govuk-body-s govuk-!-margin-bottom-0">
                    Summary only — <Link href={`/open-data/${dataset.slug}`} className="govuk-link">view dataset details</Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="govuk-body govuk-!-margin-top-6">
        <Link href="/open-data/datasets" className="govuk-link">Browse the dataset catalogue</Link>
        {" · "}
        <Link href="/open-data/standards" className="govuk-link">Sources, formats and reuse</Link>
      </p>
      <p className="govuk-body-s">
        CitizenGuide.KE independently compiles public information. Check the source and coverage before reusing a dataset; official publishers remain the source of truth.
      </p>
    </>
  );
}
