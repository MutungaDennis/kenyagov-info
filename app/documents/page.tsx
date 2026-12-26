import DocumentsFinder from "@/components/documents/DocumentsFinder";

import {
  getDocumentFilters,
  searchPublicDocuments,
  type DocumentFinderRow,
  type DocumentSearchParams,
} from "@/lib/documents/queries";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Government documents and publications",
  description: "Search official Kenyan government documents, reports, policies and publications in one place.",
  path: "/documents",
});


// Edge + R2 incremental cache (invalidated immediately on document changes).
export const revalidate = 3600;

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<DocumentSearchParams>;
}) {
  const params = await searchParams;

  const [
    {
      rows,
      total,
      page,
      pageSize,
    },
    filters,
  ] = await Promise.all([
    searchPublicDocuments(params),
    getDocumentFilters(),
  ]);

  const documents: DocumentFinderRow[] =
    rows.map((document) => ({
      ...document,
      href: `/documents/${document.slug}`,
    }));

  return (
    <DocumentsFinder
      params={params}
      rows={documents}
      total={total}
      page={page}
      pageSize={pageSize}
      categories={filters.categories}
      types={filters.types}
      topics={filters.topics}
    />
  );
}