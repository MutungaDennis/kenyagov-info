import Link from "next/link";
import type { Metadata } from "next";

import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import SearchAutocomplete from "@/components/govuk/SearchAutocomplete";
import { safeHtml } from "@/lib/safe-html";
import { parseSplitDate, runGovukSearch, type FacetBucket } from "@/lib/search/govuk-engine";

type RawSearchParams = Record<string, string | string[] | undefined>;

/** Edge + R2 incremental cache — invalidated on document and search-config changes. */
export const revalidate = 3600;

function readFirst(params: RawSearchParams, key: string): string {
  const value = params[key];
  if (Array.isArray(value)) return (value[0] || "").trim();
  return (value || "").trim();
}

function readList(params: RawSearchParams, keys: string[]): string[] {
  const out: string[] = [];
  for (const key of keys) {
    const raw = params[key];
    const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const item of items) {
      for (const part of item.split(",")) {
        const clean = part.trim();
        if (clean) out.push(clean);
      }
    }
  }
  return Array.from(new Set(out));
}

function highlight(text: string | null | undefined, term: string): string {
  const escaped = (text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  if (!escaped || !term) return escaped;
  const safeTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return escaped.replace(
    new RegExp(`(${safeTerm})`, "gi"),
    '<mark class="app-search-highlight">$1</mark>',
  );
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const term = readFirst(params, "q");
  if (term) {
    return {
      title: `Search results for “${term}”`,
      description: `Search CitizenGuide.KE for “${term}” — government institutions, leaders, counties, laws, services, external portals and publications.`,
      robots: { index: false, follow: true },
    };
  }
  return {
    title: "Search",
    description:
      "Search CitizenGuide.KE for government institutions, leaders, counties, the Constitution, elections, services, forms, and official portals.",
    alternates: { canonical: "/search" },
  };
}

export default async function SearchResultsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;
  const q = readFirst(raw, "q").slice(0, 120);
  const filterTypes = readList(raw, ["filter_document_type", "type"]);
  const rejectTypes = readList(raw, ["reject_document_type"]);
  const filterOrgs = readList(raw, ["filter_organisations", "organisation"]);
  const rejectOrgs = readList(raw, ["reject_organisations"]);
  const filterTopics = readList(raw, ["filter_topics", "topic"]);
  const rejectTopics = readList(raw, ["reject_topics"]);

  const afterDay = readFirst(raw, "updated_after_day");
  const afterMonth = readFirst(raw, "updated_after_month");
  const afterYear = readFirst(raw, "updated_after_year");
  const beforeDay = readFirst(raw, "updated_before_day");
  const beforeMonth = readFirst(raw, "updated_before_month");
  const beforeYear = readFirst(raw, "updated_before_year");

  const updatedAfter =
    readFirst(raw, "updated_after") || parseSplitDate(afterYear, afterMonth, afterDay);
  const updatedBefore =
    readFirst(raw, "updated_before") || parseSplitDate(beforeYear, beforeMonth, beforeDay);
  const includeWithdrawn =
    readFirst(raw, "include_withdrawn") === "true" ||
    readFirst(raw, "include_withdrawn") === "1";
  const requestedOrder = readFirst(raw, "order");
  const page = Math.max(1, Math.floor(Number(readFirst(raw, "page")) || 1));

  const search = await runGovukSearch({
    q,
    order: requestedOrder || undefined,
    page,
    pageSize: 20,
    includeWithdrawn,
    filterDocumentType: filterTypes,
    rejectDocumentType: rejectTypes,
    filterOrganisations: filterOrgs,
    rejectOrganisations: rejectOrgs,
    filterTopics: filterTopics,
    rejectTopics: rejectTopics,
    updatedAfter,
    updatedBefore,
  });

  const buildUrl = (overrides: Record<string, string | string[] | null>) => {
    const next = new URLSearchParams();
    const state: Record<string, string | string[] | undefined> = {
      q: q || undefined,
      order: requestedOrder || undefined,
      filter_document_type: filterTypes,
      reject_document_type: rejectTypes,
      filter_organisations: filterOrgs,
      reject_organisations: rejectOrgs,
      filter_topics: filterTopics,
      reject_topics: rejectTopics,
      updated_after_day: afterDay || undefined,
      updated_after_month: afterMonth || undefined,
      updated_after_year: afterYear || undefined,
      updated_before_day: beforeDay || undefined,
      updated_before_month: beforeMonth || undefined,
      updated_before_year: beforeYear || undefined,
      include_withdrawn: includeWithdrawn ? "true" : undefined,
    };

    for (const [key, val] of Object.entries(overrides)) {
      if (val === null) delete state[key];
      else state[key] = val;
    }

    for (const key of Object.keys(state).sort()) {
      const value = state[key];
      if (!value) continue;
      if (Array.isArray(value)) {
        if (value.length > 0) next.set(key, value.join(","));
      } else {
        next.set(key, value);
      }
    }
    const qs = next.toString();
    return qs ? `/search?${qs}` : "/search";
  };

  const toggleFacet = (key: string, current: string[], value: string) =>
    current.includes(value)
      ? buildUrl({ [key]: current.filter((v) => v !== value), page: null })
      : buildUrl({ [key]: [...current, value], page: null });

  const totalPages = Math.max(1, Math.ceil(search.total / search.pageSize));
  const hasFilters =
    filterTypes.length > 0 ||
    rejectTypes.length > 0 ||
    filterOrgs.length > 0 ||
    rejectOrgs.length > 0 ||
    filterTopics.length > 0 ||
    rejectTopics.length > 0 ||
    Boolean(updatedAfter) ||
    Boolean(updatedBefore) ||
    includeWithdrawn;

  const docTypeBuckets = (search.aggregates.document_type || []) as FacetBucket[];
  const orgBuckets = (search.aggregates.organisations || []) as FacetBucket[];
  const topicBuckets = (search.aggregates.topics || []) as FacetBucket[];

  return (
    <>
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Search", href: "/search" },
          ...(q ? [{ text: `Results for “${q}”` }] : []),
        ]}
      />

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-full">
          <h1 className="govuk-heading-l govuk-!-margin-bottom-4">
            {q ? "Search results" : "Search"}
          </h1>

          <div className="govuk-form-group govuk-!-margin-bottom-6">
            <label className="govuk-label govuk-label--m" htmlFor="site-search-input">
              Search CitizenGuide.KE
            </label>
            <div id="search-hint" className="govuk-hint">
              For example: passport, eCitizen, KRA iTax, NTSA, IEBC, Constitution Article 47, or Nairobi County
            </div>
            <div className="govuk-!-max-width-two-thirds">
              <SearchAutocomplete
                key={q + filterTypes.join(",")}
                filterType={filterTypes[0] || ""}
                initialQuery={q}
                placeholder="Search services, portals, laws, institutions…"
                inputId="site-search-input"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="govuk-grid-row">
        {/* Faceted Filtering Sidebar */}
        <aside
          className="govuk-grid-column-one-third print-hide govuk-!-margin-bottom-6"
          aria-label="Filter search results"
        >
          <form method="get" action="/search" className="govuk-!-margin-bottom-6">
            {q && <input type="hidden" name="q" value={q} />}
            {filterTypes.length > 0 && (
              <input type="hidden" name="filter_document_type" value={filterTypes.join(",")} />
            )}
            {rejectTypes.length > 0 && (
              <input type="hidden" name="reject_document_type" value={rejectTypes.join(",")} />
            )}
            {filterOrgs.length > 0 && (
              <input type="hidden" name="filter_organisations" value={filterOrgs.join(",")} />
            )}
            {filterTopics.length > 0 && (
              <input type="hidden" name="filter_topics" value={filterTopics.join(",")} />
            )}

            <div className="govuk-form-group">
              <label className="govuk-label govuk-!-font-weight-bold" htmlFor="search-order">
                Sort by
              </label>
              <select
                className="govuk-select govuk-!-width-full"
                id="search-order"
                name="order"
                defaultValue={search.order}
              >
                <option value="relevance">Relevance</option>
                <option value="most_viewed">Most viewed (14 days)</option>
                <option value="-public_timestamp">Newest</option>
              </select>
            </div>

            <fieldset className="govuk-fieldset govuk-!-margin-bottom-4">
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
                Updated after
              </legend>
              <div className="govuk-date-input">
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="after-day">
                      Day
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-2"
                      id="after-day"
                      name="updated_after_day"
                      inputMode="numeric"
                      defaultValue={afterDay}
                    />
                  </div>
                </div>
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="after-month">
                      Month
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-2"
                      id="after-month"
                      name="updated_after_month"
                      inputMode="numeric"
                      defaultValue={afterMonth}
                    />
                  </div>
                </div>
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="after-year">
                      Year
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-4"
                      id="after-year"
                      name="updated_after_year"
                      inputMode="numeric"
                      defaultValue={afterYear}
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset className="govuk-fieldset govuk-!-margin-bottom-4">
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
                Updated before
              </legend>
              <div className="govuk-date-input">
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="before-day">
                      Day
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-2"
                      id="before-day"
                      name="updated_before_day"
                      inputMode="numeric"
                      defaultValue={beforeDay}
                    />
                  </div>
                </div>
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="before-month">
                      Month
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-2"
                      id="before-month"
                      name="updated_before_month"
                      inputMode="numeric"
                      defaultValue={beforeMonth}
                    />
                  </div>
                </div>
                <div className="govuk-date-input__item">
                  <div className="govuk-form-group">
                    <label className="govuk-label govuk-date-input__label" htmlFor="before-year">
                      Year
                    </label>
                    <input
                      className="govuk-input govuk-date-input__input govuk-input--width-4"
                      id="before-year"
                      name="updated_before_year"
                      inputMode="numeric"
                      defaultValue={beforeYear}
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <div className="govuk-checkboxes govuk-checkboxes--small govuk-!-margin-bottom-4">
              <div className="govuk-checkboxes__item">
                <input
                  className="govuk-checkboxes__input"
                  id="include-withdrawn"
                  name="include_withdrawn"
                  type="checkbox"
                  value="true"
                  defaultChecked={includeWithdrawn}
                />
                <label className="govuk-label govuk-checkboxes__label" htmlFor="include-withdrawn">
                  Include withdrawn or superseded documents
                </label>
              </div>
            </div>

            <button type="submit" className="govuk-button govuk-button--secondary govuk-!-margin-right-2">
              Apply filters
            </button>
            {hasFilters && (
              <Link href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"} className="govuk-link">
                Clear filters
              </Link>
            )}
          </form>

          {docTypeBuckets.length > 0 && (
            <details className="govuk-details govuk-!-margin-bottom-3" open>
              <summary className="govuk-details__summary">
                <span className="govuk-details__summary-text">Content type</span>
              </summary>
              <div className="govuk-details__text">
                <ul className="govuk-list govuk-list--spaced govuk-!-font-size-16">
                  {docTypeBuckets.map((bucket) => {
                    const active = filterTypes.includes(bucket.value);
                    return (
                      <li key={bucket.value}>
                        <Link
                          href={toggleFacet("filter_document_type", filterTypes, bucket.value)}
                          className={`govuk-link ${active ? "govuk-!-font-weight-bold" : ""}`}
                        >
                          {active ? "✓ " : ""}
                          {bucket.value} ({bucket.count})
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          )}

          {orgBuckets.length > 0 && (
            <details className="govuk-details govuk-!-margin-bottom-3" open={filterOrgs.length > 0}>
              <summary className="govuk-details__summary">
                <span className="govuk-details__summary-text">Organisation</span>
              </summary>
              <div className="govuk-details__text">
                <ul className="govuk-list govuk-list--spaced govuk-!-font-size-16">
                  {orgBuckets.map((bucket) => {
                    const active = filterOrgs.includes(bucket.value);
                    return (
                      <li key={bucket.value}>
                        <Link
                          href={toggleFacet("filter_organisations", filterOrgs, bucket.value)}
                          className={`govuk-link ${active ? "govuk-!-font-weight-bold" : ""}`}
                        >
                          {active ? "✓ " : ""}
                          {bucket.value} ({bucket.count})
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          )}

          {topicBuckets.length > 0 && (
            <details className="govuk-details govuk-!-margin-bottom-3" open={filterTopics.length > 0}>
              <summary className="govuk-details__summary">
                <span className="govuk-details__summary-text">Topic</span>
              </summary>
              <div className="govuk-details__text">
                <ul className="govuk-list govuk-list--spaced govuk-!-font-size-16">
                  {topicBuckets.map((bucket) => {
                    const active = filterTopics.includes(bucket.value);
                    return (
                      <li key={bucket.value}>
                        <Link
                          href={toggleFacet("filter_topics", filterTopics, bucket.value)}
                          className={`govuk-link ${active ? "govuk-!-font-weight-bold" : ""}`}
                        >
                          {active ? "✓ " : ""}
                          {bucket.value} ({bucket.count})
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          )}
        </aside>

        {/* Results Column */}
        <div className="govuk-grid-column-two-thirds">
          <div className="govuk-!-margin-bottom-4" aria-live="polite">
            <h2 className="govuk-heading-m govuk-!-margin-bottom-1">
              {search.total} result{search.total !== 1 ? "s" : ""}
              {q ? (
                <>
                  {" "}
                  for <strong>“{q}”</strong>
                </>
              ) : (
                " (sorted by " + (search.order === "most_viewed" ? "most viewed" : search.order === "newest" ? "newest" : "relevance") + ")"
              )}
            </h2>
            {!q && (
              <p className="govuk-body-s govuk-!-margin-bottom-0">
                Showing popular official portals and published documents. Type a keyword above to search the whole site.
              </p>
            )}
          </div>

          {search.partialFailure && search.results.length > 0 && (
            <div className="govuk-inset-text govuk-!-margin-bottom-4">
              Some search sources were slow or unavailable. Showing the best matches we could load.
            </div>
          )}

          {search.results.length > 0 ? (
            <>
              <ul className="govuk-list govuk-!-margin-top-0">
                {search.results.map((item, idx) => (
                  <li
                    key={`${item.href}-${idx}`}
                    className={`govuk-!-padding-top-3 govuk-!-padding-bottom-3 app-search-result ${item.isBestBet ? "app-search-result--best-bet" : ""}`}
                  >
                    <div className="govuk-!-margin-bottom-1">
                      {item.isBestBet && (
                        <strong className="govuk-tag govuk-tag--green govuk-!-margin-right-2">
                          Recommended
                        </strong>
                      )}
                      <span className="govuk-caption-m govuk-!-font-size-14 govuk-!-font-weight-bold" style={{ display: "inline" }}>
                        {item.entity_type}
                        {item.organisation ? ` · ${item.organisation}` : ""}
                        {item.status && ["withdrawn", "superseded"].includes(item.status.toLowerCase()) ? (
                          <> · <strong className="govuk-tag govuk-tag--grey">{item.status}</strong></>
                        ) : null}
                      </span>
                    </div>

                    <h3 className="govuk-heading-m govuk-!-margin-0">
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="govuk-link govuk-!-font-weight-bold"
                        >
                          <span
                            dangerouslySetInnerHTML={{
                              __html: safeHtml(highlight(item.name, q)),
                            }}
                          />
                          <span className="govuk-visually-hidden"> (opens official external site in a new tab)</span>
                        </a>
                      ) : (
                        <Link href={item.href} className="govuk-link govuk-!-font-weight-bold">
                          <span
                            dangerouslySetInnerHTML={{
                              __html: safeHtml(highlight(item.name, q)),
                            }}
                          />
                        </Link>
                      )}
                    </h3>

                    {item.snippet && (
                      <p
                        className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-0"
                        dangerouslySetInnerHTML={{
                          __html: safeHtml(highlight(item.snippet, q)),
                        }}
                      />
                    )}
                    {item.external && (
                      <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-0" style={{ color: "#505a5f" }}>
                        External portal: {new URL(item.href).hostname}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {totalPages > 1 && (
                <nav aria-label="Search result pages" className="govuk-!-margin-top-5">
                  <p className="govuk-body">
                    Page {search.page} of {totalPages}
                  </p>
                  {search.page > 1 && (
                    <Link
                      className="govuk-button govuk-button--secondary govuk-!-margin-right-3"
                      href={buildUrl({ page: String(search.page - 1) })}
                    >
                      Previous results
                    </Link>
                  )}
                  {search.page < totalPages && (
                    <Link
                      className="govuk-button govuk-button--secondary"
                      href={buildUrl({ page: String(search.page + 1) })}
                    >
                      Next results
                    </Link>
                  )}
                </nav>
              )}
            </>
          ) : (
            <div className="govuk-body govuk-!-margin-top-4">
              <p>No matches found.</p>
              <p className="govuk-body-s">
                Try a shorter term or different spelling. Search supports acronyms, synonyms, and typo matching across Kenyan government services, portals, and records.
              </p>
              <p className="govuk-body-s">
                Popular starting points:{" "}
                <Link href="/services" className="govuk-link">Services</Link>,{" "}
                <Link href="/documents" className="govuk-link">Documents</Link>,{" "}
                <Link href="/elections" className="govuk-link">Elections</Link>,{" "}
                <Link href="/constitution" className="govuk-link">Constitution</Link>.
              </p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .app-search-highlight {
          background-color: #ffdd00;
          color: #0b0c0c;
          padding: 0 2px;
          font-weight: 700;
        }
        .app-search-result {
          border-bottom: 1px solid #b1b4b6;
        }
        .app-search-result--best-bet {
          border-left: 4px solid #00703c;
          padding-left: 12px;
          background: #f3f2f1;
          margin-bottom: 8px;
        }
        .app-search-result:last-child {
          border-bottom: 0;
        }
      `}</style>
    </>
  );
}
