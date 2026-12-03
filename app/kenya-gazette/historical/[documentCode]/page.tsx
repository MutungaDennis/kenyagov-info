import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GazetteAnnotations from "@/components/gazette/GazetteAnnotations";
import { safeHtml } from "@/lib/safe-html";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

type PageProps = {
  params: Promise<{ documentCode: string }>;
};

async function getHistoricalRecord(documentCode: string) {
  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("gazette_historical_documents")
    .select(
      "id, issue_id, document_code, title, content_html, source_page_start, source_page_end, transcription_status, transcription_notes",
    )
    .eq("document_code", documentCode)
    .maybeSingle();

  if (error || !document) return null;

  const { data: issue, error: issueError } = await supabase
    .from("gazette_issues")
    .select("year, volume, issue_number, date, pdf_url, official_source_url")
    .eq("id", document.issue_id)
    .maybeSingle();

  if (issueError || !issue) return null;
  return { document, issue };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { documentCode } = await params;
  const record = await getHistoricalRecord(documentCode);
  if (!record) return { title: "Historical Gazette record not found" };

  const canonical = `/kenya-gazette/historical/${encodeURIComponent(record.document.document_code)}`;
  return {
    title: `${record.document.title} | Historical Kenya Gazette`,
    description: `Read the searchable transcription of ${record.document.title}, published in the ${record.issue.year} Kenya Gazette archive.`,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: record.document.title,
      description: `Historical Kenya Gazette transcription, published ${record.issue.date}.`,
      url: canonical,
      publishedTime: new Date(`${record.issue.date}T00:00:00Z`).toISOString(),
    },
  };
}

export default async function HistoricalGazetteNoticePage({ params }: PageProps) {
  const { documentCode } = await params;
  const record = await getHistoricalRecord(documentCode);
  if (!record) notFound();

  const { document, issue } = record;
  const canonicalUrl = `${SITE_URL}/kenya-gazette/historical/${encodeURIComponent(document.document_code)}`;
  const publishedDate = new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${issue.date}T00:00:00Z`));
  const pageRange = document.source_page_start
    ? document.source_page_end && document.source_page_end !== document.source_page_start
      ? `${document.source_page_start}–${document.source_page_end}`
      : String(document.source_page_start)
    : null;
  const pdfUrl = issue.pdf_url
    ? `${issue.pdf_url}${issue.pdf_url.includes("#") ? "&" : "#"}page=${document.source_page_start ?? 1}`
    : null;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": canonicalUrl,
    url: canonicalUrl,
    name: document.title,
    identifier: document.document_code,
    datePublished: issue.date,
    inLanguage: "en",
    isPartOf: {
      "@type": "CreativeWorkSeries",
      name: `Kenya Gazette, Volume ${issue.volume ?? "unspecified"}, Issue ${issue.issue_number ?? "unspecified"}`,
      datePublished: issue.date,
    },
    citation: `East Africa and Uganda Protectorates Gazette, Vol. ${issue.volume ?? "I"}, No. ${issue.issue_number ?? "1"}, ${publishedDate}.`,
    ...(pdfUrl ? { sameAs: pdfUrl } : {}),
  };

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Kenya Gazette", href: "/kenya-gazette" },
          { text: "1899 archive", href: "/kenya-gazette/1899" },
          { text: document.title },
        ]}
      />

      <main className="govuk-main-wrapper" id="main-content">
        <Script
          id="historical-gazette-record-schema"
          type="application/ld+json"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">Historical Gazette record</span>
            <h1 className="govuk-heading-xl">{document.title}</h1>
            <p className="govuk-body-l">Published {publishedDate}</p>

            <dl className="govuk-summary-list govuk-!-margin-bottom-6">
              <div className="govuk-summary-list__row">
                <dt className="govuk-summary-list__key">Stable record code</dt>
                <dd className="govuk-summary-list__value">{document.document_code}</dd>
              </div>
              <div className="govuk-summary-list__row">
                <dt className="govuk-summary-list__key">Gazette issue</dt>
                <dd className="govuk-summary-list__value">
                  <Link href={`/kenya-gazette/${issue.year}/${issue.issue_number}`} className="govuk-link">
                    Vol. {issue.volume ?? "—"}, No. {issue.issue_number ?? "—"}
                  </Link>
                </dd>
              </div>
              {pageRange && (
                <div className="govuk-summary-list__row">
                  <dt className="govuk-summary-list__key">Source pages</dt>
                  <dd className="govuk-summary-list__value">{pageRange}</dd>
                </div>
              )}
              <div className="govuk-summary-list__row">
                <dt className="govuk-summary-list__key">Transcription status</dt>
                <dd className="govuk-summary-list__value">
                  {document.transcription_status.replaceAll("_", " ")}
                </dd>
              </div>
              {issue.official_source_url && (
                <div className="govuk-summary-list__row">
                  <dt className="govuk-summary-list__key">Official source</dt>
                  <dd className="govuk-summary-list__value">
                    <a className="govuk-link" href={issue.official_source_url} target="_blank" rel="noopener noreferrer">
                      View this issue on Kenya Law
                      <span className="govuk-visually-hidden"> (opens in a new tab)</span>
                    </a>
                  </dd>
                </div>
              )}
            </dl>

            <div className="govuk-button-group">
              {pdfUrl && (
                <a className="govuk-button" href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  Verify in official PDF{pageRange ? ` · page ${document.source_page_start}` : ""}
                  <span className="govuk-visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
              <a className="govuk-button govuk-button--secondary" href={canonicalUrl}>
                Permalink to this record
              </a>
            </div>

            <p className="govuk-body-s">
              <strong>Citation:</strong> East Africa and Uganda Protectorates Gazette, Vol. {issue.volume ?? "I"}, No. {issue.issue_number ?? "1"}, {publishedDate}, “{document.title}”. CitizenGuide.KE, <a className="govuk-link" href={canonicalUrl}>{canonicalUrl}</a>.
            </p>

            <div className="govuk-inset-text">
              This is a searchable transcription of a historical Gazette record. The official scan remains the authoritative source. OCR corrections and editorial changes are reflected in the transcription status and notes.
              {document.transcription_notes && (
                <p className="govuk-body-s govuk-!-margin-top-2 govuk-!-margin-bottom-0">
                  Transcription notes: {document.transcription_notes}
                </p>
              )}
            </div>
          </div>
        </div>

        <hr className="govuk-section-break govuk-section-break--visible govuk-section-break--l" />
        <section aria-labelledby="transcription-heading">
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-two-thirds">
              <h2 id="transcription-heading" className="govuk-heading-l">Full transcription</h2>
            </div>
          </div>
          <div
            className="gazette-historical-document__content"
            dangerouslySetInnerHTML={{ __html: safeHtml(document.content_html) }}
          />
          <GazetteAnnotations recordType="historical" recordId={document.id} />
        </section>

        <p className="govuk-body govuk-!-margin-top-6">
          <Link href={`/kenya-gazette/${issue.year}/${issue.issue_number}`} className="govuk-back-link">
            Back to this Gazette issue
          </Link>
        </p>
      </main>
    </div>
  );
}
