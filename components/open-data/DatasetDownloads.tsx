import Link from "next/link";

type Props = {
  exportEndpoint?: string;
  title: string;
};

export default function DatasetDownloads({ exportEndpoint, title }: Props) {
  if (!exportEndpoint) {
    return (
      <p className="govuk-inset-text">
        A bulk download is not available for <strong>{title}</strong> yet. The summary on this page describes the information currently held.
      </p>
    );
  }

  return (
    <section aria-labelledby="dataset-download-heading" className="govuk-!-margin-bottom-6">
      <h2 id="dataset-download-heading" className="govuk-heading-m">Download this dataset</h2>
      <p className="govuk-body">Choose a free, machine-readable format. No account is needed.</p>
      <div className="govuk-button-group">
        <a href={`${exportEndpoint}?format=csv`} className="govuk-button">Download CSV</a>
        <a href={`${exportEndpoint}?format=json`} className="govuk-link">JSON</a>
        <a href={`${exportEndpoint}?format=xml`} className="govuk-link">XML</a>
      </div>
      <p className="govuk-body-s">Large files may take a moment to prepare.</p>
      <Link href="/open-data/standards" className="govuk-link">About formats and reuse</Link>
    </section>
  );
}
