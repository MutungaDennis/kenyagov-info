import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type Props = { recordType: "notice" | "historical"; recordId: string };

function isInternalPath(url: string) {
  return url.startsWith("/") && !url.startsWith("//") && !url.includes("\\");
}

export default async function GazetteAnnotations({ recordType, recordId }: Props) {
  const supabase = await createClient();
  const parentColumn = recordType === "notice" ? "notice_id" : "historical_document_id";
  const { data } = await supabase.from("gazette_content_annotations_public")
    .select("id, selected_text, note_text, note_is_public, link_url, link_label, link_is_public")
    .eq(parentColumn, recordId)
    .or("note_is_public.eq.true,link_is_public.eq.true")
    .order("created_at");
  const rows = data || [];
  if (!rows.length) return null;

  return <aside className="govuk-inset-text gazette-annotations" aria-labelledby={`gazette-annotations-${recordId}`}>
    <h2 className="govuk-heading-m" id={`gazette-annotations-${recordId}`}>Notes and related links</h2>
    <ul className="govuk-list">
      {rows.map((row) => <li className="govuk-!-margin-bottom-5" key={row.id}>
        <blockquote className="govuk-body"><p className="govuk-body">“{row.link_is_public && row.link_url ? (isInternalPath(row.link_url) ? <Link className="govuk-link" href={row.link_url}>{row.selected_text}</Link> : <a className="govuk-link" href={row.link_url} target="_blank" rel="noopener noreferrer">{row.selected_text}<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>) : row.selected_text}”</p></blockquote>
        {row.note_is_public && row.note_text && <p className="govuk-body">{row.note_text}</p>}
        {row.link_is_public && row.link_url && row.link_label && row.link_label !== row.selected_text && <p className="govuk-body">Related resource: {isInternalPath(row.link_url) ? <Link className="govuk-link" href={row.link_url}>{row.link_label}</Link> : <a className="govuk-link" href={row.link_url} target="_blank" rel="noopener noreferrer">{row.link_label}<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}</p>}
      </li>)}
    </ul>
  </aside>;
}
