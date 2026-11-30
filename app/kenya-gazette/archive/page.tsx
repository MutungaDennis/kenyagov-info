import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GazetteSearchForm from "@/components/gazette/GazetteSearchForm";

export const revalidate = 3600;

const FIRST_ARCHIVE_YEAR = 1899;
const PAGE_SIZE = 30;
const MONTHS = Array.from({ length: 12 }, (_, index) => ({
  value: index + 1,
  label: new Intl.DateTimeFormat("en-KE", { month: "long" }).format(
    new Date(Date.UTC(2024, index, 1)),
  ),
}));

export const metadata: Metadata = {
  title: "Kenya Gazette archive",
  description:
    "Browse Kenya Gazette issues from 1899 to the present, filter by publication year and month, and search Gazette notices.",
  alternates: {
    canonical: "/kenya-gazette/archive",
  },
};

type SearchParams = Promise<{
  year?: string;
  month?: string;
  page?: string;
}>;

function parseInteger(value: string | undefined) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function formatIssueDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export default async function GazetteArchivePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const currentYear = new Date().getFullYear();
  const requestedYear = parseInteger(params.year);
  const selectedYear =
    requestedYear &&
    requestedYear >= FIRST_ARCHIVE_YEAR &&
    requestedYear <= currentYear
      ? requestedYear
      : undefined;
  const requestedMonth = parseInteger(params.month);
  const selectedMonth =
    selectedYear && requestedMonth && requestedMonth >= 1 && requestedMonth <= 12
      ? requestedMonth
      : undefined;
  const requestedPage = Math.max(parseInteger(params.page) ?? 1, 1);
  const supabase = await createClient();

  let query = supabase
    .from("gazette_issues")
    .select(
      `
        id,
        year,
        volume,
        issue_number,
        date,
        pdf_url,
        official_source_url,
        is_special_issue,
        notice_count:gazette_notices(count)
      `,
      { count: "exact" },
    )
    .order("date", { ascending: false })
    .order("issue_number", { ascending: false })
    .order("id", { ascending: false });

  if (selectedYear) {
    query = query.eq("year", selectedYear);
  }

  if (selectedYear && selectedMonth) {
    const monthStart = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1))
      .toISOString()
      .slice(0, 10);
    const nextMonthStart = new Date(Date.UTC(selectedYear, selectedMonth, 1))
      .toISOString()
      .slice(0, 10);
    query = query.gte("date", monthStart).lt("date", nextMonthStart);
  }

  const { data: initialIssues, count, error } = await query.range(
    (requestedPage - 1) * PAGE_SIZE,
    requestedPage * PAGE_SIZE - 1,
  );

  const totalIssues = count ?? 0;
  const totalPages = Math.max(Math.ceil(totalIssues / PAGE_SIZE), 1);
  const currentPage = Math.min(requestedPage, totalPages);
  let issues = initialIssues ?? [];

  if (!error && requestedPage !== currentPage) {
    let correctedQuery = supabase
      .from("gazette_issues")
      .select(
        `
          id,
          year,
          volume,
          issue_number,
          date,
          pdf_url,
          official_source_url,
          is_special_issue,
          notice_count:gazette_notices(count)
        `,
      )
      .order("date", { ascending: false })
      .order("issue_number", { ascending: false })
      .order("id", { ascending: false });

    if (selectedYear) correctedQuery = correctedQuery.eq("year", selectedYear);
    if (selectedYear && selectedMonth) {
      const monthStart = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1))
        .toISOString()
        .slice(0, 10);
      const nextMonthStart = new Date(Date.UTC(selectedYear, selectedMonth, 1))
        .toISOString()
        .slice(0, 10);
      correctedQuery = correctedQuery
        .gte("date", monthStart)
        .lt("date", nextMonthStart);
    }

    const { data: correctedIssues } = await correctedQuery.range(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE - 1,
    );
    issues = correctedIssues ?? [];
  }

  function pageHref(page: number) {
    const queryParams = new URLSearchParams();
    if (selectedYear) queryParams.set("year", String(selectedYear));
    if (selectedMonth) queryParams.set("month", String(selectedMonth));
    queryParams.set("page", String(page));
    return `/kenya-gazette/archive?${queryParams.toString()}`;
  }

  const firstResult = totalIssues === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(currentPage * PAGE_SIZE, totalIssues);

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Kenya Gazette", href: "/kenya-gazette" },
          { text: "Full archive" },
        ]}
      />

      <main className="govuk-main-wrapper" id="main-content">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">Official public journal</span>
            <h1 className="govuk-heading-xl">Kenya Gazette archive</h1>
            <p className="govuk-body">
              Browse Gazette issues published from 1899 to the present. Search
              notice text or narrow the issue list by year and month.
            </p>
            <p className="govuk-body">
              The archive is being expanded and some historic years do not yet
              have issues listed. Where available, each issue links to its
              official source and PDF.
            </p>

            <GazetteSearchForm
              inputId="gazette-archive-search"
              year={selectedYear}
              heading={
                selectedYear
                  ? `Search Gazette notices from ${selectedYear}`
                  : "Search all Gazette notices"
              }
            />

            <section
              className="gazette-archive-filters govuk-!-margin-bottom-6"
              aria-labelledby="archive-filters-heading"
            >
              <h2 id="archive-filters-heading" className="govuk-heading-m">
                Browse issues
              </h2>
              <form action="/kenya-gazette/archive" method="get">
                <div className="gazette-archive-filter-fields">
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor="filter-year">
                      Publication year
                    </label>
                    <select
                      className="govuk-select govuk-!-width-full"
                      id="filter-year"
                      name="year"
                      defaultValue={selectedYear ? String(selectedYear) : ""}
                    >
                      <option value="">All years</option>
                      {Array.from(
                        { length: currentYear - FIRST_ARCHIVE_YEAR + 1 },
                        (_, index) => currentYear - index,
                      ).map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor="filter-month">
                      Month
                    </label>
                    <select
                      className="govuk-select govuk-!-width-full"
                      id="filter-month"
                      name="month"
                      defaultValue={selectedMonth ? String(selectedMonth) : ""}
                      disabled={!selectedYear}
                      aria-describedby="filter-month-hint"
                    >
                      <option value="">All months</option>
                      {MONTHS.map((month) => (
                        <option key={month.value} value={month.value}>
                          {month.label}
                        </option>
                      ))}
                    </select>
                    <div id="filter-month-hint" className="govuk-hint">
                      Choose a year before filtering by month.
                    </div>
                  </div>
                </div>
                <div className="gazette-archive-filter-actions">
                  <button type="submit" className="govuk-button govuk-!-margin-bottom-0">
                    Apply filters
                  </button>
                  {(selectedYear || selectedMonth) && (
                    <Link
                      href="/kenya-gazette/archive"
                      className="govuk-link govuk-!-margin-left-4"
                    >
                      Clear filters
                    </Link>
                  )}
                </div>
              </form>
            </section>

            {error ? (
              <div className="govuk-error-summary" role="alert">
                <h2 className="govuk-error-summary__title">
                  The Gazette archive could not be loaded
                </h2>
                <div className="govuk-error-summary__body">
                  Try again later.
                </div>
              </div>
            ) : (
              <section aria-labelledby="archive-results-heading">
                <h2 id="archive-results-heading" className="govuk-heading-m">
                  {selectedMonth
                    ? `${MONTHS[selectedMonth - 1].label} ${selectedYear} issues`
                    : selectedYear
                      ? `${selectedYear} issues`
                      : "Gazette issues"}
                </h2>
                <p className="govuk-body gazette-archive-result-count" aria-live="polite">
                  {totalIssues === 0
                    ? "No issues found"
                    : `Showing ${firstResult} to ${lastResult} of ${totalIssues} issues`}
                </p>

                {issues.length > 0 ? (
                  <ol className="govuk-list gazette-archive-list">
                    {issues.map((issue) => (
                      <li key={issue.id} className="gazette-archive-item">
                        <div className="gazette-archive-item-main">
                          <Link
                            href={`/kenya-gazette/${issue.year}/${issue.issue_number}`}
                            className="govuk-link govuk-!-font-weight-bold gazette-archive-date"
                          >
                            {formatIssueDate(issue.date)}
                          </Link>
                          <p className="govuk-body-s govuk-!-margin-bottom-0">
                            Vol. {issue.volume ?? "—"}, No. {issue.issue_number}
                            {issue.is_special_issue ? " · Special issue" : ""}
                          </p>
                        </div>
                        <div className="gazette-archive-item-meta">
                          <span className="govuk-body-s">
                            {issue.notice_count?.[0]?.count ?? 0} parsed notices
                          </span>
                          <div className="gazette-archive-links">
                            <Link
                              href={`/kenya-gazette/${issue.year}/${issue.issue_number}`}
                              className="govuk-link"
                            >
                              View notices
                            </Link>
                            {issue.official_source_url && (
                              <a
                                href={issue.official_source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="govuk-link"
                              >
                                Official source on Kenya Law
                                <span className="govuk-visually-hidden"> (opens in a new tab)</span>
                              </a>
                            )}
                            {issue.pdf_url && (
                              <a
                                href={issue.pdf_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="govuk-link"
                              >
                                Official PDF
                                <span className="govuk-visually-hidden"> (opens in a new tab)</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="govuk-inset-text">
                    No Gazette issues are currently listed for this selection.
                    Try another year or clear the filters.
                  </div>
                )}

                {totalPages > 1 && (
                  <nav className="govuk-pagination" aria-label="Archive results pages">
                    {currentPage > 1 && (
                      <div className="govuk-pagination__prev">
                        <Link
                          className="govuk-link govuk-pagination__link"
                          href={pageHref(currentPage - 1)}
                          rel="prev"
                        >
                          <span className="govuk-pagination__link-title govuk-pagination__link-title--decorated">
                            Previous
                          </span>
                        </Link>
                      </div>
                    )}
                    <p className="govuk-body govuk-!-margin-bottom-0 gazette-pagination-summary">
                      Page {currentPage} of {totalPages}
                    </p>
                    {currentPage < totalPages && (
                      <div className="govuk-pagination__next">
                        <Link
                          className="govuk-link govuk-pagination__link"
                          href={pageHref(currentPage + 1)}
                          rel="next"
                        >
                          <span className="govuk-pagination__link-title govuk-pagination__link-title--decorated">
                            Next
                          </span>
                        </Link>
                      </div>
                    )}
                  </nav>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
