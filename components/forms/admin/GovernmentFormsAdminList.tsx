"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import useSWR from "swr";
import { adminPath } from "@/lib/admin-path";
import {
  governmentFormPath,
  type GovernmentFormListItem,
} from "@/lib/government-forms";

const PAGE_SIZE = 25;

type FormListResponse = {
  data: GovernmentFormListItem[];
  total: number;
  limit: number;
  offset: number;
  error?: string;
};

async function fetchForms(url: string): Promise<FormListResponse> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  const result = (await response.json()) as FormListResponse;
  if (!response.ok) throw new Error(result.error || "Could not load government forms.");
  return result;
}

export default function GovernmentFormsAdminList() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  if (search) params.set("q", search);
  if (status) params.set("status", status);

  const { data, error, isLoading, isValidating } = useSWR(
    `/api/admin/forms?${params.toString()}`,
    fetchForms,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const total = data?.total ?? 0;
  const limit = data?.limit ?? PAGE_SIZE;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOffset(0);
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setOffset(0);
  };

  return (
    <section aria-labelledby="government-forms-admin-heading">
      <div className="govuk-button-group">
        <Link className="govuk-button" href={adminPath("forms/new")}>Add a government form</Link>
      </div>

      <h2 id="government-forms-admin-heading" className="govuk-heading-l">Manage forms</h2>
      <p className="govuk-body">Upload an accessible HTML transcription, organize it by department, and publish it when it is ready. Drafts are visible only to administrators.</p>

      <form onSubmit={applySearch} className="govuk-!-margin-bottom-5">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="admin-form-search">Search form titles or numbers</label>
              <input className="govuk-input" id="admin-form-search" type="search" maxLength={120} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
            </div>
          </div>
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="admin-form-status">Publication status</label>
              <select className="govuk-select" id="admin-form-status" value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0); }}>
                <option value="">All forms</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
        </div>
        <div className="govuk-button-group">
          <button className="govuk-button govuk-button--secondary" type="submit">Search forms</button>
          {(search || status) && <button className="govuk-button govuk-button--secondary" type="button" onClick={clearFilters}>Clear filters</button>}
        </div>
      </form>

      {error && (
        <div className="govuk-error-summary" role="alert" aria-labelledby="admin-forms-error-heading">
          <h3 id="admin-forms-error-heading" className="govuk-error-summary__title">Forms could not be loaded</h3>
          <p className="govuk-body">{error.message}</p>
        </div>
      )}
      {isLoading && <p className="govuk-body" role="status">Loading forms…</p>}
      {data && (
        <>
          <p className="govuk-body" aria-live="polite">
            {total.toLocaleString("en-KE")} form{total === 1 ? "" : "s"}{isValidating ? " · Updating results…" : ""}
          </p>
          {data.data.length ? (
            <div className="govuk-table-responsive">
              <table className="govuk-table">
                <caption className="govuk-table__caption govuk-table__caption--m">Government forms</caption>
                <thead className="govuk-table__head">
                  <tr className="govuk-table__row">
                    <th className="govuk-table__header" scope="col">Form</th>
                    <th className="govuk-table__header" scope="col">Department</th>
                    <th className="govuk-table__header" scope="col">Status</th>
                    <th className="govuk-table__header" scope="col">Updated</th>
                    <th className="govuk-table__header" scope="col"><span className="govuk-visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="govuk-table__body">
                  {data.data.map((form) => (
                    <tr className="govuk-table__row" key={form.id}>
                      <th className="govuk-table__header" scope="row">
                        {form.title}
                        {form.form_code && <div className="govuk-hint govuk-!-margin-bottom-0">{form.form_code}</div>}
                      </th>
                      <td className="govuk-table__cell">{form.department_name}</td>
                      <td className="govuk-table__cell">
                        <strong className={`govuk-tag ${form.is_published ? "govuk-tag--green" : "govuk-tag--yellow"}`}>
                          {form.is_published ? "Published" : "Draft"}
                        </strong>
                      </td>
                      <td className="govuk-table__cell">
                        {form.updated_at ? new Date(form.updated_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                      </td>
                      <td className="govuk-table__cell">
                        <Link className="govuk-link" href={adminPath(`forms/${encodeURIComponent(form.id)}`)}>Edit</Link>
                        {form.is_published && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <Link className="govuk-link" href={governmentFormPath(form)} target="_blank" rel="noopener noreferrer">
                              View<span className="govuk-visually-hidden"> {form.title} (opens in a new tab)</span>
                            </Link>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="govuk-body">No forms match those filters. Add a form or clear the filters.</p>
          )}
          {total > limit && (
            <nav className="govuk-button-group" aria-label="Government forms admin pages">
              <button className="govuk-button govuk-button--secondary" type="button" disabled={offset === 0 || isValidating} onClick={() => setOffset((value) => Math.max(0, value - limit))}>Previous</button>
              <span className="govuk-body govuk-!-margin-top-2">Page {currentPage} of {totalPages}</span>
              <button className="govuk-button govuk-button--secondary" type="button" disabled={offset + limit >= total || isValidating} onClick={() => setOffset((value) => value + limit)}>Next</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
