"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import useSWR from "swr";
import { adminPath } from "@/lib/admin-path";
import type { CorrectionDatasetMeta, CorrectionField } from "@/lib/open-data/corrections-config";

const PAGE_SIZE = 20;

type Row = { id: string | number; [key: string]: unknown };
type ListResponse =
  | { success: true; dataset: string; rows: Row[]; total: number; page: number; pageSize: number }
  | { success: false; error: string };
type SaveResponse =
  | { success: true; record: Row }
  | { success: false; error: string; fields?: Record<string, string> };
type EditState = { id: string; values: Record<string, string>; label: string };

type Props = {
  datasets: CorrectionDatasetMeta[];
  publishedSlugs: string[] | null;
};

async function fetchRecords(url: string): Promise<ListResponse> {
  const response = await fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  const result = (await response.json().catch(() => null)) as
    | { success?: boolean; error?: string }
    | null;
  if (!result) throw new Error("Could not reach the server. Please try again.");
  if (!response.ok || result.success !== true) {
    throw new Error(result.error || "Could not load records.");
  }
  return result as ListResponse;
}

function fieldInputValue(value: unknown): string {
  return value == null ? "" : String(value);
}

function formatCell(value: unknown, field: CorrectionField): string {
  if (value == null || value === "") return "—";
  if (typeof value === "number" && field.type !== "text") {
    return value.toLocaleString("en-KE");
  }
  return String(value);
}

export default function OpenDataCorrectionsManager({ datasets, publishedSlugs }: Props) {
  const firstDataset = datasets[0];
  const [datasetId, setDatasetId] = useState(firstDataset?.slug ?? "");
  const dataset = useMemo(
    () => datasets.find((item) => item.slug === datasetId) ?? firstDataset,
    [datasets, datasetId, firstDataset],
  );

  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const editPanelRef = useRef<HTMLElement | null>(null);

  const swrKey = dataset
    ? `/api/admin/open-data-records?dataset=${encodeURIComponent(dataset.slug)}&q=${encodeURIComponent(query)}&page=${page}&limit=${PAGE_SIZE}`
    : null;

  const { data, error: swrError, isLoading, isValidating, mutate } = useSWR<ListResponse>(
    swrKey,
    fetchRecords,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const rows = data?.success ? data.rows : [];
  const total = data?.success ? data.total : 0;
  const listError =
    swrError instanceof Error
      ? swrError.message
      : data && data.success === false
        ? data.error
        : "";
  const editingId = editing?.id ?? null;

  useEffect(() => {
    if (editingId) {
      editPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [editingId]);

  if (!dataset) {
    return <p className="govuk-body">No correction datasets are configured yet.</p>;
  }

  const published = publishedSlugs?.includes(dataset.slug) ?? false;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 || rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = rows.length === 0 ? 0 : Math.min(page * PAGE_SIZE, total);

  function clearFeedback() {
    setMessage("");
    setSaveError("");
    setFieldErrors({});
  }

  function resetEditing() {
    setEditing(null);
    setSaveError("");
    setFieldErrors({});
  }

  function changeDataset(nextSlug: string) {
    setDatasetId(nextSlug);
    setSearchInput("");
    setQuery("");
    setPage(1);
    resetEditing();
    clearFeedback();
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetEditing();
    clearFeedback();
    setPage(1);
    setQuery(searchInput.trim());
  }

  function clearSearch() {
    resetEditing();
    clearFeedback();
    setSearchInput("");
    setQuery("");
    setPage(1);
  }

  function startEdit(row: Row) {
    clearFeedback();
    const values: Record<string, string> = {};
    for (const field of dataset.fields) {
      values[field.name] = fieldInputValue(row[field.name]);
    }
    const label = String(row[dataset.primaryField] ?? "").trim() || `record ${row.id}`;
    setEditing({ id: String(row.id), values, label });
  }

  function updateEditingValue(fieldName: string, value: string) {
    setEditing((current) =>
      current ? { ...current, values: { ...current.values, [fieldName]: value } } : current,
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;

    setSaving(true);
    setSaveError("");
    setFieldErrors({});

    try {
      const response = await fetch(
        `/api/admin/open-data-records/${encodeURIComponent(dataset.slug)}/${encodeURIComponent(editing.id)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fields: editing.values }),
        },
      );
      const result = (await response.json().catch(() => null)) as
        | SaveResponse
        | { success?: false; error?: string; fields?: Record<string, string> }
        | null;

      if (!result) {
        throw new Error("Could not reach the server. Please try again.");
      }
      if (!response.ok || result.success !== true) {
        const failure = result as { error?: string; fields?: Record<string, string> };
        setSaveError(failure.error || "Could not save the correction.");
        setFieldErrors(failure.fields ?? {});
        return;
      }

      setMessage(
        `Correction saved for ${editing.label}. Public open-data pages and downloads now use the updated record.`,
      );
      setEditing(null);
      await mutate();
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save the correction.");
    } finally {
      setSaving(false);
    }
  }

  const errorEntries = Object.entries(fieldErrors);
  const formFieldError = fieldErrors.form;

  return (
    <>
      <p className="govuk-body">
        Institution records are edited under{" "}
        <Link href={adminPath("institutions")} className="govuk-link">
          Institutions
        </Link>{" "}
        and leader records under{" "}
        <Link href={adminPath("officials")} className="govuk-link">
          National officials
        </Link>
        . Corrections below change live records in Supabase; only active records that appear in public
        downloads are listed.
      </p>

      <div className="govuk-form-group">
        <label className="govuk-label govuk-label--s" htmlFor="correction-dataset">
          Dataset
        </label>
        <select
          id="correction-dataset"
          className="govuk-select"
          value={dataset.slug}
          onChange={(event) => changeDataset(event.target.value)}
        >
          {datasets.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.title}
            </option>
          ))}
        </select>
        <div className="govuk-hint govuk-!-margin-top-2">{dataset.description}</div>
      </div>

      <div className="govuk-!-margin-bottom-5">
        {publishedSlugs !== null && (
          <p className="govuk-body-s govuk-!-margin-bottom-1">
            Status:{" "}
            <strong>{published ? "Published" : "Not published"}</strong>
            {published
              ? " on the public site."
              : " — hidden from public listings, dataset pages and downloads."}
          </p>
        )}
        <p className="govuk-body-s govuk-!-margin-bottom-0">
          <a
            href={dataset.publicPath}
            target="_blank"
            rel="noopener noreferrer"
            className="govuk-link"
          >
            View public dataset page
            <span className="govuk-visually-hidden"> (opens in new tab)</span>
          </a>
          {" · "}
          <Link href={adminPath("open-data-publication")} className="govuk-link">
            Manage publishing
          </Link>
          {" · "}
          <Link href={adminPath("open-data-downloads")} className="govuk-link">
            View download analytics
          </Link>
        </p>
        {dataset.note && <p className="govuk-body-s govuk-!-margin-top-2">{dataset.note}</p>}
      </div>

      <form onSubmit={handleSearch} className="govuk-!-margin-bottom-4" role="search">
        <div className="govuk-form-group">
          <label className="govuk-label govuk-label--s" htmlFor="correction-search">
            Search records
          </label>
          <div id="correction-search-hint" className="govuk-hint">
            {dataset.searchHint}
          </div>
          <input
            id="correction-search"
            className="govuk-input"
            type="search"
            value={searchInput}
            maxLength={120}
            autoComplete="off"
            aria-describedby="correction-search-hint"
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <div className="govuk-button-group">
          <button type="submit" className="govuk-button govuk-!-margin-bottom-0">
            Search records
          </button>
          {query && (
            <button
              type="button"
              className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
              onClick={clearSearch}
            >
              Clear search
            </button>
          )}
        </div>
      </form>

      <p className="govuk-body" role="status" aria-live="polite">
        {message}
      </p>

      {editing && (
        <section
          ref={editPanelRef}
          aria-labelledby="edit-record-heading"
          className="govuk-!-margin-bottom-6"
        >
          <h2 id="edit-record-heading" className="govuk-heading-m">
            Correcting: {editing.label}
          </h2>
          <p className="govuk-body-s">Record reference: {editing.id}</p>

          {(saveError || formFieldError) && errorEntries.length === 0 && (
            <p className="govuk-error-message" role="alert">
              <span className="govuk-visually-hidden">Error:</span> {saveError || formFieldError}
            </p>
          )}

          {errorEntries.length > 0 && (
            <div className="govuk-error-summary" role="alert" aria-labelledby="edit-error-title">
              <h2 className="govuk-error-summary__title" id="edit-error-title">
                There is a problem
              </h2>
              <div className="govuk-error-summary__body">
                {saveError && <p className="govuk-body">{saveError}</p>}
                <ul className="govuk-list govuk-error-summary__list">
                  {errorEntries.map(([name, text]) => (
                    <li key={name}>
                      {name === "form" ? (
                        text
                      ) : (
                        <a href={`#correction-field-${name}`}>{text}</a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <form onSubmit={handleSave} noValidate>
            {dataset.fields.map((field, index) => {
              const inputId = `correction-field-${field.name}`;
              const hintId = `${inputId}-hint`;
              const errorId = `${inputId}-error`;
              const errorText = fieldErrors[field.name];
              const describedBy = [field.hint ? hintId : null, errorText ? errorId : null]
                .filter(Boolean)
                .join(" ");
              const numeric = field.type !== "text";

              return (
                <div
                  key={field.name}
                  className={`govuk-form-group${errorText ? " govuk-form-group--error" : ""}`}
                >
                  <label className="govuk-label govuk-label--s" htmlFor={inputId}>
                    {field.label}
                  </label>
                  {field.hint && (
                    <div id={hintId} className="govuk-hint">
                      {field.hint}
                    </div>
                  )}
                  {errorText && (
                    <p id={errorId} className="govuk-error-message">
                      <span className="govuk-visually-hidden">Error:</span> {errorText}
                    </p>
                  )}
                  <input
                    id={inputId}
                    name={field.name}
                    className={`govuk-input${errorText ? " govuk-input--error" : ""}${
                      numeric ? " govuk-input--width-20" : ""
                    }`}
                    type={field.type === "text" ? "text" : "number"}
                    inputMode={
                      field.type === "integer"
                        ? "numeric"
                        : field.type === "decimal"
                          ? "decimal"
                          : "text"
                    }
                    step={field.type === "decimal" ? "any" : undefined}
                    min={field.min}
                    max={field.max}
                    maxLength={field.maxLength}
                    required={field.required}
                    autoFocus={index === 0}
                    aria-invalid={errorText ? true : undefined}
                    aria-describedby={describedBy || undefined}
                    value={editing.values[field.name] ?? ""}
                    onChange={(event) => updateEditingValue(field.name, event.target.value)}
                  />
                </div>
              );
            })}

            <div className="govuk-button-group">
              <button type="submit" className="govuk-button govuk-!-margin-bottom-0" disabled={saving}>
                {saving ? "Saving…" : "Save correction"}
              </button>
              <button
                type="button"
                className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                onClick={resetEditing}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {isLoading && rows.length === 0 ? (
        <p className="govuk-body">Loading records…</p>
      ) : listError ? (
        <p className="govuk-error-message" role="alert">
          <span className="govuk-visually-hidden">Error:</span> {listError}
        </p>
      ) : (
        <>
          {rows.length === 0 ? (
            <p className="govuk-inset-text">
              {query
                ? "No records match this search. Try a different name or clear the search."
                : "No active records were found for this dataset."}
            </p>
          ) : (
            <div className="govuk-table-responsive">
              <table className="govuk-table">
                <caption className="govuk-visually-hidden">
                  {dataset.title} records — {query ? `search results for ${query}` : "all active records"}
                </caption>
                <thead>
                  <tr>
                    {dataset.fields.map((field) => (
                      <th key={field.name} scope="col" className="govuk-table__header">
                        {field.label}
                      </th>
                    ))}
                    <th scope="col" className="govuk-table__header">
                      <span className="govuk-visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const rowLabel =
                      String(row[dataset.primaryField] ?? "").trim() || `record ${row.id}`;
                    return (
                      <tr key={String(row.id)}>
                        {dataset.fields.map((field) => {
                          const cell = formatCell(row[field.name], field);
                          return field.name === dataset.primaryField ? (
                            <th key={field.name} scope="row" className="govuk-table__header">
                              {cell}
                            </th>
                          ) : (
                            <td key={field.name} className="govuk-table__cell">
                              {cell}
                            </td>
                          );
                        })}
                        <td className="govuk-table__cell">
                          <button
                            type="button"
                            className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                            aria-label={`Edit ${dataset.title} record: ${rowLabel}`}
                            onClick={() => startEdit(row)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="govuk-!-margin-top-4">
            <p className="govuk-body-s" role="status" aria-live="polite">
              Showing {from.toLocaleString("en-KE")}–{to.toLocaleString("en-KE")} of{" "}
              {total.toLocaleString("en-KE")} records
              {isValidating && rows.length > 0 ? " · refreshing…" : ""}
            </p>
            <div className="govuk-button-group">
              <button
                type="button"
                className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                disabled={page <= 1 || isValidating}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous page
              </button>
              <button
                type="button"
                className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                disabled={page >= totalPages || isValidating}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next page
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
