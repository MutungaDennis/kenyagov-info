"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { adminPath } from "@/lib/admin-path";
import GazetteAnnotationsEditor from "@/components/gazette/admin/GazetteAnnotationsEditor";

// Import the frontend gazette CSS so the admin preview matches exactly
import "@/app/kenya-gazette/gazette.css";

type Issue = {
  year: number;
  volume: string | null;
  issue_number: number | null;
  date: string;
  official_source_url: string | null;
  is_special_issue: boolean;
};

type HistoricalDocument = {
  id: string;
  document_code: string;
  title: string;
  content_html: string;
  preview_html: string;
  source_page_start: number | null;
  source_page_end: number | null;
  transcription_status: string;
  transcription_notes: string | null;
  updated_at: string;
  gazette_issues: Issue | Issue[] | null;
};

type DetailResponse = { data: HistoricalDocument; error?: string };
type FormState = {
  title: string;
  content_html: string;
  source_page_start: string;
  source_page_end: string;
  transcription_status: string;
  transcription_notes: string;
};

async function fetchDocument(url: string): Promise<DetailResponse> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  const result = (await response.json()) as DetailResponse;
  if (!response.ok) throw new Error(result.error || "Could not load the transcription.");
  return result;
}

function issueOf(document: HistoricalDocument): Issue | null {
  return Array.isArray(document.gazette_issues)
    ? document.gazette_issues[0] || null
    : document.gazette_issues;
}

function formFromDocument(document: HistoricalDocument): FormState {
  return {
    title: document.title,
    content_html: document.content_html,
    source_page_start: document.source_page_start?.toString() || "",
    source_page_end: document.source_page_end?.toString() || "",
    transcription_status: document.transcription_status,
    transcription_notes: document.transcription_notes || "",
  };
}

function pageNumber(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : Number.NaN;
}

export default function HistoricalDocumentEditor({ id }: { id: string }) {
  const key = `/api/admin/gazette/historical-documents/${encodeURIComponent(id)}`;
  const { data, error: loadError, isLoading } = useSWR(key, fetchDocument, {
    revalidateOnFocus: false,
  });
  const [form, setForm] = useState<FormState | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewSource, setPreviewSource] = useState("");
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const initializedId = useRef<string | null>(null);

  useEffect(() => {
    const document = data?.data;
    if (!document || initializedId.current === document.id) return;
    initializedId.current = document.id;
    setForm(formFromDocument(document));
    setPreviewHtml(document.preview_html);
    setPreviewSource(document.content_html);
  }, [data]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => current ? { ...current, [key]: value } : current);
  };

  const preview = async () => {
    if (!form) return;
    setPreviewing(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/admin/gazette/historical-documents/preview", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content_html: form.content_html }),
      });
      const result = (await response.json()) as { preview_html?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not preview this HTML.");
      setPreviewHtml(result.preview_html || "");
      setPreviewSource(form.content_html);
      setMessage("Preview updated. Unsafe tags and attributes are excluded from the preview.");
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Could not preview this HTML.");
    } finally {
      setPreviewing(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    const pageStart = pageNumber(form.source_page_start);
    const pageEnd = pageNumber(form.source_page_end);
    if (Number.isNaN(pageStart) || Number.isNaN(pageEnd)) {
      setError("Source pages must be positive whole numbers or blank.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(key, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          content_html: form.content_html,
          source_page_start: pageStart,
          source_page_end: pageEnd,
          transcription_status: form.transcription_status,
          transcription_notes: form.transcription_notes || null,
        }),
      });
      const result = (await response.json()) as DetailResponse;
      if (!response.ok) throw new Error(result.error || "Could not save the transcription.");
      setForm(formFromDocument(result.data));
      setPreviewHtml(result.data.preview_html);
      setPreviewSource(result.data.content_html);
      setMessage("Historical Gazette transcription saved to the database.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the transcription.");
    } finally {
      setSaving(false);
    }
  };

  const document = data?.data;
  const issue = document ? issueOf(document) : null;
  const previewIsOutdated = form !== null && previewSource !== form.content_html;

  return (
    <div className="govuk-width-container">
      <Link href={adminPath("gazette")} className="govuk-back-link">Back to Gazette admin</Link>
      <main className="govuk-main-wrapper" id="main-content">
        {isLoading && <p className="govuk-body" role="status">Loading historical transcription…</p>}
        {(loadError || error) && (
          <div className="govuk-error-summary" role="alert">
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <p className="govuk-body">{error || loadError?.message}</p>
          </div>
        )}
        {message && (
          <div className="govuk-notification-banner govuk-notification-banner--success" role="status">
            <div className="govuk-notification-banner__content">
              <p className="govuk-body">{message}</p>
            </div>
          </div>
        )}

        {document && form && (
          <>
            <span className="govuk-caption-xl">Historical Gazette · {document.document_code}</span>
            <h1 className="govuk-heading-xl">Edit transcription</h1>
            <p className="govuk-body-l">Correct OCR text while preserving the issue&apos;s HTML formatting.</p>
            {issue && (
              <div className="govuk-inset-text">
                <strong>{issue.year}{issue.issue_number ? ` · Issue ${issue.issue_number}` : ""}</strong>
                {issue.volume ? ` · Volume ${issue.volume}` : ""}
                {issue.is_special_issue ? " · Special issue" : ""}
                <br />{new Date(`${issue.date}T00:00:00`).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}
                {issue.official_source_url && (
                  <>
                    <br /><a className="govuk-link" href={issue.official_source_url} target="_blank" rel="noopener noreferrer">Open official source</a>
                  </>
                )}
              </div>
            )}

            <form onSubmit={save}>
              <div className="govuk-form-group">
                <label className="govuk-label govuk-label--m" htmlFor="historical-title">Document title</label>
                <input id="historical-title" className="govuk-input" value={form.title} onChange={(event) => update("title", event.target.value)} required maxLength={500} />
              </div>

              <div className="govuk-grid-row">
                <div className="govuk-grid-column-one-quarter">
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor="historical-page-start">Source page start</label>
                    <input id="historical-page-start" className="govuk-input govuk-input--width-5" type="number" min="1" step="1" value={form.source_page_start} onChange={(event) => update("source_page_start", event.target.value)} />
                  </div>
                </div>
                <div className="govuk-grid-column-one-quarter">
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor="historical-page-end">Source page end</label>
                    <input id="historical-page-end" className="govuk-input govuk-input--width-5" type="number" min="1" step="1" value={form.source_page_end} onChange={(event) => update("source_page_end", event.target.value)} />
                  </div>
                </div>
                <div className="govuk-grid-column-one-half">
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor="historical-status">Transcription status</label>
                    <input id="historical-status" className="govuk-input" value={form.transcription_status} onChange={(event) => update("transcription_status", event.target.value)} required maxLength={80} />
                    <div className="govuk-hint">For example: ocr_review_required or reviewed.</div>
                  </div>
                </div>
              </div>

              <div className="govuk-form-group">
                <label className="govuk-label" htmlFor="historical-notes">Transcription notes</label>
                <textarea id="historical-notes" className="govuk-textarea" rows={4} maxLength={10000} value={form.transcription_notes} onChange={(event) => update("transcription_notes", event.target.value)} />
              </div>

              <div className="govuk-form-group">
                <label className="govuk-label govuk-label--m" htmlFor="historical-html">HTML transcription source</label>
                <div className="govuk-hint" id="historical-html-hint">
                  Edit the text between the HTML tags to correct OCR. Existing section, heading and preformatted-text markup is kept. On save, the site&apos;s HTML allowlist removes unsafe tags and attributes.
                </div>
                <textarea
                  id="historical-html"
                  className="govuk-textarea"
                  rows={28}
                  spellCheck={false}
                  aria-describedby="historical-html-hint historical-html-size"
                  value={form.content_html}
                  onChange={(event) => update("content_html", event.target.value)}
                />
                <p id="historical-html-size" className="govuk-hint" aria-live="polite">
                  {form.content_html.length.toLocaleString("en-KE")} characters
                </p>
              </div>

              <div className="govuk-button-group">
                <button className="govuk-button govuk-button--secondary" type="button" onClick={preview} disabled={previewing || saving}>
                  {previewing ? "Preparing preview…" : "Preview edited HTML"}
                </button>
                <button className="govuk-button" type="submit" disabled={saving || previewing}>
                  {saving ? "Saving…" : "Save transcription"}
                </button>
              </div>
            </form>

            <GazetteAnnotationsEditor recordType="historical" recordId={document.id} contentHtml={form.content_html} />

            <details className="govuk-details govuk-!-margin-top-6" open>
              <summary className="govuk-details__summary">
                <span className="govuk-details__summary-text">
                  {previewIsOutdated ? "Preview is out of date — show last safe preview" : "Show safe formatted preview"}
                </span>
              </summary>
              <div className="govuk-details__text">
                <p className="govuk-hint">This preview is sanitized on the server and styled to match the public frontend. Click “Preview edited HTML” after changing the source to refresh it.</p>
                {previewHtml ? (
                  <div className="gazette-html-preview" role="region" aria-label="Sanitized transcription preview">
                    {/* Apply the frontend wrapper class to force identical fonts, margins, and table scrolling */}
                    <div 
                      className="gazette-historical-document__content" 
                      dangerouslySetInnerHTML={{ __html: previewHtml }} 
                    />
                  </div>
                ) : (
                  <p className="govuk-body">There is no previewable HTML.</p>
                )}
              </div>
            </details>
          </>
        )}
      </main>
      <style jsx>{`
        .gazette-html-preview { 
          max-height: 60rem; 
          overflow: auto; 
          padding: 2rem; 
          border: 1px solid #b1b4b6; 
          background: #fff; 
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
        }
        
        /* Ensure the inner content wrapper behaves exactly like the frontend */
        .gazette-html-preview :global(.gazette-historical-document__content) {
          max-width: 100%; /* Let the preview box handle the outer bounds */
          margin-inline: auto;
        }
        
        .gazette-html-preview :global(pre) { 
          white-space: pre-wrap; 
          overflow-wrap: anywhere; 
        }
        
        /* Ensure tables inside the preview trigger horizontal scrolling if they are too wide */
        .gazette-html-preview :global(table) {
          display: block;
          max-width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </div>
  );
}
