import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LinkedBiography from "@/components/site/LinkedBiography";
import { JsonLd } from "@/components/JsonLd";
import {
  DocumentContents,
  DocumentReadingText,
} from "@/components/documents/DocumentContent";
import { getPublicDocument } from "@/lib/documents/queries";
import { buildPageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";

// Edge + R2 incremental cache (invalidated immediately on document changes).
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicDocument(slug);
  const path = `/documents/${encodeURIComponent(slug)}`;

  if (!data) {
    return buildPageMetadata({
      title: "Document not found",
      description: `Official Kenyan government documents and publications on ${SITE_NAME}.`,
      path,
      noIndex: true,
    });
  }

  const { document } = data;
  const description = (
    document.summary ||
    document.description ||
    `${document.title} — official Kenyan government publication indexed on ${SITE_NAME}.`
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);

  return buildPageMetadata({
    title: document.title,
    description,
    path,
    type: "article",
    keywords: [
      document.title,
      document.document_type?.name || "Government document",
      document.publisher_text || "Government of Kenya",
      "Kenya",
      SITE_NAME,
    ].filter(Boolean) as string[],
  });
}

function displayPublicationDate(document: any) {
  if (!document.publication_date) return null;

  if (document.publication_date_precision === "year") {
    return String(new Date(`${document.publication_date}T00:00:00Z`).getUTCFullYear());
  }

  return new Date(`${document.publication_date}T00:00:00Z`).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
  );
}

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicDocument(slug);

  if (!data) notFound();

  const { document, sections, files, topicLinks } = data;
  const published = displayPublicationDate(document);
  const primaryFile = files.find((file: any) => file.is_primary) || files[0];
  const canonicalUrl = `${SITE_URL}/documents/${encodeURIComponent(document.slug || slug)}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "DigitalDocument",
    name: document.title,
    description: document.summary || document.description || undefined,
    url: canonicalUrl,
    datePublished: document.publication_date || undefined,
    dateModified: document.updated_at || undefined,
    inLanguage: "en-KE",
    publisher: document.publisher_text
      ? { "@type": "GovernmentOrganization", name: document.publisher_text }
      : { "@id": `${SITE_URL}/#organization` },
    genre: document.document_type?.name || "Government document",
    sameAs: primaryFile?.source_url ? [primaryFile.source_url] : undefined,
  };

  return (
    <div className="govuk-width-container">
      <JsonLd data={schema} />
      <main className="govuk-main-wrapper" id="main-content">
        <nav className="govuk-breadcrumbs govuk-!-margin-bottom-6" aria-label="Breadcrumb">
          <ol className="govuk-breadcrumbs__list">
            <li className="govuk-breadcrumbs__list-item">
              <Link className="govuk-breadcrumbs__link" href="/">
                Home
              </Link>
            </li>
            <li className="govuk-breadcrumbs__list-item">
              <Link className="govuk-breadcrumbs__link" href="/documents">
                Documents
              </Link>
            </li>
          </ol>
        </nav>

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">
              {document.document_type?.name || "Document"}
            </span>
            <h1 className="govuk-heading-xl">{document.title}</h1>
            {document.summary && (
              <LinkedBiography text={document.summary} className="govuk-body-l" />
            )}

            <dl className="govuk-summary-list govuk-!-margin-bottom-6">
              {published && (
                <div className="govuk-summary-list__row">
                  <dt className="govuk-summary-list__key">Published</dt>
                  <dd className="govuk-summary-list__value">{published}</dd>
                </div>
              )}
              {document.publisher_text && (
                <div className="govuk-summary-list__row">
                  <dt className="govuk-summary-list__key">Author / publisher</dt>
                  <dd className="govuk-summary-list__value">
                    {document.publisher_text}
                  </dd>
                </div>
              )}
              {topicLinks.length > 0 && (
                <div className="govuk-summary-list__row">
                  <dt className="govuk-summary-list__key">Topics</dt>
                  <dd className="govuk-summary-list__value">
                    {topicLinks
                      .map((link: any) => link.topic?.name)
                      .filter(Boolean)
                      .join(", ")}
                  </dd>
                </div>
              )}
            </dl>

            {primaryFile?.source_url && (
              <p className="govuk-body">
                <a className="govuk-button" href={primaryFile.source_url}>
                  View source document
                </a>
              </p>
            )}

            {document.description && (
              <>
                <h2 className="govuk-heading-l">Overview</h2>
                <LinkedBiography text={document.description} className="govuk-body" />
              </>
            )}

            {sections.length > 0 && (
              <>
                <h2 className="govuk-heading-l govuk-!-margin-top-8">Contents</h2>
                <DocumentContents sections={sections as any} />
                <DocumentReadingText sections={sections as any} />
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
