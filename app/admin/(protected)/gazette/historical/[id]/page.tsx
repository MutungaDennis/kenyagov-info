import HistoricalDocumentEditor from "@/components/gazette/admin/HistoricalDocumentEditor";

export default async function HistoricalGazetteDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HistoricalDocumentEditor id={id} />;
}
