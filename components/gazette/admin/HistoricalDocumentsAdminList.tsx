"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { adminPath } from "@/lib/admin-path";

type Issue = {
  year: number;
  volume: string | null;
  issue_number: number | null;
  date: string;
};

type HistoricalDocumentRow = {
  id: string;
  document_code: string;
  title: string;
  transcription_status: string;
  source_page_start: number | null;
  source_page_end: number | null;
  gazette_issues: Issue | Issue[] | null;
};

type HistoricalDocumentList = {
  data: HistoricalDocumentRow[];
  total: number;
  limit: number;
  offset: number;
  error?: string;
};

async function fetchDocuments(url: string): Promise<HistoricalDocumentList> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
  });
  const result = (await response.json()) as HistoricalDocumentList;
  if (!response.ok) {
    throw new Error(result.error || "Could not load historical Gazette documents.");
  }
  return result;
}

function issueOf(row: HistoricalDocumentRow): Issue | null {
  return Array.isArray(row.gazette_issues)
    ? row.gazette_issues[0] || null
    : row.gazette_issues;
}

function statusLabel(status: string): string {
  if (status === "ocr_review_required") return "OCR review required";
  return status.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

export default function HistoricalDocumentsAdminList() {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [offset, setOffset] = useState(0);
  const [debouncedQuery] = useDebounce(query.trim(), 250);
  const params = new URLSearchParams({ limit: "25", offset: String(offset) });
  if (debouncedQuery) params.set("q", debouncedQuery);
  if (year.trim()) params.set("year", year.trim());
  const key = `/api/admin/gazette/historical-documents?${params.toString()}`;
  const { data, error, isLoading, isValidating } = useSWR(key, fetchDocuments, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const limit = data?.limit ?? 25;
  const total = data?.total ?? 0;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOffset(0);
  };

  return (
    <section aria-labelledby="historical-gazette-heading" className="govuk-!-margin-top-7">
      <h2 id="historical-gazette-heading" className="govuk-heading-l">
        Historical Gazette documents
      </h2>
      <p className="govuk-body">
        Older full-issue transcriptions are stored separately from individually numbered Gazette notices. Find them here to review OCR text and correct the formatted HTML.
      </p>

      <form onSubmit={applyFilters} className="govuk-!-margin-bottom-4">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="historical-gazette-search">
                Search title or document code
              </label>
              <input
                className="govuk-input"
                id="historical-gazette-search"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOffset(0);
                }}
                placeholder="For example: 1899 or EAUG-1899"
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="historical-gazette-year">
                Gazette year
              </label>
              <input
                className="govuk-input govuk-input--width-5"
                id="historical-gazette-year"
                inputMode="numeric"
                value={year}
                onChange={(event) => {
                  setYear(event.target.value);
                  setOffset(0);
                }}
                placeholder="1899"
              />
            </div>
          </div>
        </div>
        <button type="submit" className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0">
          Search historical documents
        </button>
      </form>

      {error && (
        <div className="govuk-error-summary" role="alert">
          <h3 className="govuk-error-summary__title">Historical documents could not be loaded</h3>
          <p className="govuk-body">{error.message}</p>
        </div>
      )}

      {isLoading && <p className="govuk-body" role="status">Loading historical documents…</p>}
      {data && (
        <>
          <p className="govuk-body" aria-live="polite">
            {total.toLocaleString("en-KE")} historical document{total === 1 ? "" : "s"}
            {isValidating ? " · Updating results…" : ""}
          </p>
          {data.data.length > 0 ? (
            <div className="govuk-table-responsive">
              <table className="govuk-table">
                <caption className="govuk-table__caption govuk-table__caption--m">Historical issue transcriptions</caption>
                <thead className="govuk-table__head">
                  <tr className="govuk-table__row">
                    <th className="govuk-table__header" scope="col">Document</th>
                    <th className="govuk-table__header" scope="col">Issue</th>
                    <th className="govuk-table__header" scope="col">Transcription status</th>
                    <th className="govuk-table__header" scope="col"><span className="govuk-visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="govuk-table__body">
                  {data.data.map((document) => {
                    const issue = issueOf(document);
                    return (
                      <tr className="govuk-table__row" key={document.id}>
                        <th className="govuk-table__header" scope="row">
                          {document.title}
                          <div className="govuk-hint govuk-!-margin-bottom-0">{document.document_code}</div>
                        </th>
                        <td className="govuk-table__cell">
                          {issue ? (
                            <>
                              <strong>{issue.year}{issue.issue_number ? ` · Issue ${issue.issue_number}` : ""}</strong>
                              <div className="govuk-hint govuk-!-margin-bottom-0">
                                {issue.volume ? `Vol. ${issue.volume} · ` : ""}
                                {new Date(`${issue.date}T00:00:00`).toLocaleDateString("en-KE", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                                {document.source_page_start !== null && (
                                  <><br />Pages {document.source_page_start}{document.source_page_end && document.source_page_end !== document.source_page_start ? `–${document.source_page_end}` : ""}</>
                                )}
                              </div>
                            </>
                          ) : "—"}
                        </td>
                        <td className="govuk-table__cell">
                          <strong className={`govuk-tag ${document.transcription_status === "ocr_review_required" ? "govuk-tag--yellow" : "govuk-tag--green"}`}>
                            {statusLabel(document.transcription_status)}
                          </strong>
                        </td>
                        <td className="govuk-table__cell">
                          <Link className="govuk-link" href={adminPath(`gazette/historical/${encodeURIComponent(document.id)}`)}>
                            Edit transcription
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="govuk-body">No historical documents match these filters.</p>
          )}
          {total > limit && (
            <nav className="govuk-button-group" aria-label="Historical document pages">
              <button type="button" className="govuk-button govuk-button--secondary" disabled={offset === 0 || isValidating} onClick={() => setOffset((value) => Math.max(0, value - limit))}>
                Previous
              </button>
              <span className="govuk-body govuk-!-margin-top-2">Page {currentPage} of {totalPages}</span>
              <button type="button" className="govuk-button govuk-button--secondary" disabled={offset + limit >= total || isValidating} onClick={() => setOffset((value) => value + limit)}>
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
