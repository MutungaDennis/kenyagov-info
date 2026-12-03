import Link from "next/link";

export type HistoricalGazetteDocumentRecord = {
  id: string;
  document_code: string;
  title: string;
  source_page_start: number | null;
  source_page_end: number | null;
  transcription_status: string;
};

function formatStatus(status: string): string {
  if (status === "ocr_review_required") {
    return "OCR transcription — review required";
  }

  return status
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

export default function HistoricalGazetteDocument({
  document,
}: {
  document: HistoricalGazetteDocumentRecord;
}) {
  const headingId = `historical-document-${document.id}`;
  const hasSourcePage = document.source_page_start !== null;
  const pageRange = hasSourcePage
    ? document.source_page_end &&
      document.source_page_end !== document.source_page_start
      ? `Pages ${document.source_page_start}–${document.source_page_end}`
      : `Page ${document.source_page_start}`
    : null;

  return (
    <section
      className="gazette-historical-document govuk-!-margin-top-8 govuk-!-margin-bottom-8"
      aria-labelledby={headingId}
    >
      <h2 className="govuk-heading-m" id={headingId}>
        <Link
          href={`/kenya-gazette/historical/${encodeURIComponent(document.document_code)}`}
          className="govuk-link"
        >
          {document.title}
        </Link>
      </h2>

      <p className="govuk-hint">
        {[formatStatus(document.transcription_status), pageRange]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <p className="govuk-body">
        <Link
          href={`/kenya-gazette/historical/${encodeURIComponent(document.document_code)}`}
          className="govuk-link"
        >
          Open standalone transcription
        </Link>
      </p>
    </section>
  );
}
