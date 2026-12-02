"use client";

import { FormEvent, useState } from "react";
import useSWR from "swr";

type Annotation = { id: string; selected_text: string; note_text: string | null; note_is_public: boolean; link_url: string | null; link_label: string | null; link_is_public: boolean };
type Props = { recordType: "notice" | "historical"; recordId: string };

export default function GazetteAnnotationsEditor({ recordType, recordId }: Props) {
  const [selectedText, setSelectedText] = useState("");
  const [note, setNote] = useState("");
  const [notePublic, setNotePublic] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const endpoint = `/api/admin/gazette/content-annotations?type=${recordType}&id=${encodeURIComponent(recordId)}`;

  const { data: rows = [], error: loadError, mutate } = useSWR<Annotation[]>(endpoint, async (url: string) => {
    const response = await fetch(url, { credentials: "include", cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || "Could not load annotations.");
    return json.data || [];
  }, { revalidateOnFocus: false });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/gazette/content-annotations", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: recordType, record_id: recordId, selected_text: selectedText, note_text: note, note_is_public: notePublic, link_url: linkUrl, link_label: linkLabel }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not save.");
      setSelectedText(""); setNote(""); setNotePublic(false); setLinkUrl(""); setLinkLabel("");
      setMessage("Annotation and link saved."); await mutate();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save."); }
    finally { setSaving(false); }
  }

  async function remove(id: string) {
    const response = await fetch(`/api/admin/gazette/content-annotations?id=${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
    const json = await response.json();
    if (!response.ok) return setError(json.error || "Could not remove.");
    await mutate((current) => (current || []).filter((row) => row.id !== id), { revalidate: false });
  }

  return <section className="govuk-!-margin-top-8 govuk-!-margin-bottom-8" aria-labelledby="gazette-annotations-heading">
    <h2 className="govuk-heading-l" id="gazette-annotations-heading">Notes and links for readers</h2>
    <p className="govuk-body">Quote the passage you are explaining or linking. Notes stay private unless you choose to show them. If you add a link, readers can follow the quoted passage to that internal page or external source.</p>
    {(error || loadError) && <div className="govuk-error-summary" role="alert"><h3 className="govuk-error-summary__title">There is a problem</h3><p className="govuk-body">{error || loadError?.message}</p></div>}
    {message && <p className="govuk-inset-text" role="status">{message}</p>}
    <ul className="govuk-list govuk-list--bullet">{rows.map((row) => <li key={row.id}><blockquote className="govuk-inset-text">{row.selected_text}</blockquote>{row.note_text && <p className="govuk-body">{row.note_is_public ? "Public note" : "Private note"}: {row.note_text}</p>}{row.link_url && <p className="govuk-body">{row.link_is_public ? "Public link" : "Private link"}: <a className="govuk-link" href={row.link_url} target="_blank" rel="noopener noreferrer">{row.link_label || row.link_url}</a></p>}<button className="govuk-button govuk-button--secondary" type="button" onClick={() => remove(row.id)}>Remove</button></li>)}</ul>
    <form onSubmit={save}>
      <div className="govuk-form-group"><label className="govuk-label" htmlFor="annotation-quote">Passage to annotate or link</label><textarea className="govuk-textarea" id="annotation-quote" rows={3} maxLength={2000} value={selectedText} onChange={(event) => setSelectedText(event.target.value)} required /><p className="govuk-hint">Paste the wording as it appears in the Gazette. This is shown as a contextual quotation.</p></div>
      <div className="govuk-form-group"><label className="govuk-label" htmlFor="annotation-note">Note for readers</label><textarea className="govuk-textarea" id="annotation-note" rows={4} maxLength={10000} value={note} onChange={(event) => setNote(event.target.value)} /></div>
      <div className="govuk-form-group"><div className="govuk-checkboxes"><div className="govuk-checkboxes__item"><input className="govuk-checkboxes__input" id="annotation-public" type="checkbox" checked={notePublic} disabled={!note.trim()} onChange={(event) => setNotePublic(event.target.checked)} /><label className="govuk-label govuk-checkboxes__label" htmlFor="annotation-public">Show this note on the public Gazette page</label></div></div></div>
      <div className="govuk-form-group"><label className="govuk-label" htmlFor="annotation-link">Related link</label><input className="govuk-input" id="annotation-link" type="text" inputMode="url" placeholder="/internal/path or https://example.gov" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} /><p className="govuk-hint">Use an internal path or a secure https:// address.</p></div>
      {linkUrl && <div className="govuk-form-group"><label className="govuk-label" htmlFor="annotation-link-label">Link text</label><input className="govuk-input" id="annotation-link-label" value={linkLabel} onChange={(event) => setLinkLabel(event.target.value)} /></div>}
      <button className="govuk-button" type="submit" disabled={saving || (!note.trim() && !linkUrl.trim())}>{saving ? "Saving…" : "Add note or link"}</button>
    </form>
  </section>;
}
