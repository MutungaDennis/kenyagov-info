import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PageIntro from "@/components/site/PageIntro";
import GazetteSearchForm from "@/components/gazette/GazetteSearchForm";

export const revalidate = 3600;

const PAGE_SIZE = 10;
const FIRST_ARCHIVE_YEAR = 1899;

export const metadata: Metadata = {
  title: "Kenya Gazette notices",
  description:
    "Search Kenya Gazette notices and browse official publications, newest first.",
  alternates: {
    canonical: "/kenya-gazette",
  },
};

type SearchParams = Promise<{
  page?: string;
  year?: string;
  month?: string;
}>;

function parseInteger(value: string | undefined) {
  if (!value || !/^[0-9]+$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

function formatPublicationDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export default async function KenyaGazettePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const currentYear = new Date().getFullYear();
  const requestedYear = parseInteger(params.year);
  const selectedYear =
    requestedYear && requestedYear >= FIRST_ARCHIVE_YEAR && requestedYear <= currentYear
      ? requestedYear
      : undefined;
  const requestedMonth = parseInteger(params.month);
  const selectedMonth =
    selectedYear && requestedMonth && requestedMonth >= 1 && requestedMonth <= 12
      ? requestedMonth
      : undefined;
  const requestedPage = Math.max(parseInteger(params.page) ?? 1, 1);
  const supabase = await createClient();

  const { data: yearRows } = await supabase
    .from("gazette_issues")
    .select("year")
    .order("year", { ascending: false });
  const years = Array.from(new Set((yearRows ?? []).map((row) => row.year)));

  let noticeCountQuery = supabase
    .from("gazette_notices")
    .select("id, issue:gazette_issues!gazette_notices_issue_id_fkey!inner(year, date)", {
      count: "exact",
      head: true,
    })
    .not("notice_number", "is", null);

  if (selectedYear) noticeCountQuery = noticeCountQuery.eq("issue.year", selectedYear);
  if (selectedMonth && selectedYear) {
    const monthStart = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1))
      .toISOString()
      .slice(0, 10);
    const nextMonthStart = new Date(Date.UTC(selectedYear, selectedMonth, 1))
      .toISOString()
      .slice(0, 10);
    noticeCountQuery = noticeCountQuery
      .gte("issue.date", monthStart)
      .lt("issue.date", nextMonthStart);
  }

  let issueQuery = supabase
    .from("gazette_issues")
    .select(`
      id,
      year,
      volume,
      issue_number,
      date,
      is_special_issue,
      notice_count:gazette_notices(count)
    `)
    .order("date", { ascending: false })
    .order("issue_number", { ascending: false })
    .order("id", { ascending: false })
    .range(0, 9999);

  if (selectedYear) issueQuery = issueQuery.eq("year", selectedYear);
  if (selectedMonth && selectedYear) {
    const monthStart = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1))
      .toISOString()
      .slice(0, 10);
    const nextMonthStart = new Date(Date.UTC(selectedYear, selectedMonth, 1))
      .toISOString()
      .slice(0, 10);
    issueQuery = issueQuery.gte("date", monthStart).lt("date", nextMonthStart);
  }

  const [
    { count, error },
    { data: issueRows, error: issueListError },
    { data: unnumberedRows },
  ] = await Promise.all([
    noticeCountQuery,
    issueQuery,
    supabase
      .from("gazette_notices")
      .select("issue_id")
      .is("notice_number", null)
      .not("issue_id", "is", null),
  ]);

  let listingError = error || issueListError;
  const totalNotices = count ?? 0;
  const totalPages = Math.max(Math.ceil(totalNotices / PAGE_SIZE), 1);
  const currentPage = Math.min(requestedPage, totalPages);
  if (requestedPage !== currentPage) redirect(pageHref(currentPage));
  const firstResult = totalNotices === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(currentPage * PAGE_SIZE, totalNotices);
  const unnumberedByIssue = new Map<string, number>();
  for (const row of unnumberedRows ?? []) {
    if (row.issue_id) unnumberedByIssue.set(row.issue_id, (unnumberedByIssue.get(row.issue_id) ?? 0) + 1);
  }

  let skippedNotices = (currentPage - 1) * PAGE_SIZE;
  let remainingNotices = PAGE_SIZE;
  const notices: Array<{
    id: string;
    notice_number: number;
    title: string | null;
    notice_type: string | null;
    issue: { year: number; volume: string | null; issue_number: number | null; date: string; is_special_issue: boolean };
  }> = [];

  for (const issue of issueRows ?? []) {
    const issueNoticeCount = Math.max(
      0,
      (issue.notice_count?.[0]?.count ?? 0) - (unnumberedByIssue.get(issue.id) ?? 0),
    );
    if (skippedNotices >= issueNoticeCount) {
      skippedNotices -= issueNoticeCount;
      continue;
    }
    if (remainingNotices <= 0) break;

    const from = skippedNotices;
    const to = Math.min(from + remainingNotices, issueNoticeCount) - 1;
    const { data: issueNotices, error: issueNoticesError } = await supabase
      .from("gazette_notices")
      .select("id, notice_number, title, notice_type")
      .eq("issue_id", issue.id)
      .not("notice_number", "is", null)
      .order("notice_number", { ascending: false })
      .range(from, to);

    if (issueNoticesError) {
      listingError = issueNoticesError;
      break;
    }

    for (const notice of issueNotices ?? []) {
      notices.push({
        ...notice,
        issue: {
          year: issue.year,
          volume: issue.volume,
          issue_number: issue.issue_number,
          date: issue.date,
          is_special_issue: issue.is_special_issue,
        },
      });
    }
    remainingNotices -= Math.max(0, issueNoticeCount - from);
    skippedNotices = 0;
  }

  function pageHref(page: number) {
    const queryParams = new URLSearchParams();
    if (selectedYear) queryParams.set("year", String(selectedYear));
    if (selectedMonth) queryParams.set("month", String(selectedMonth));
    queryParams.set("page", String(page));
    return `/kenya-gazette?${queryParams.toString()}#notices`;
  }

  return (
    <>
      <PageIntro
        breadcrumbs={[
          { text: "Home", href: "/" },
          { text: "Law and documents", href: "/documents" },
          { text: "Kenya Gazette" },
        ]}
        caption="Official public journal"
        title="Kenya Gazette notices"
        lead="Search official notices or browse publications by date."
      />

      <div className="govuk-width-container gazette-home">
        <div className="gazette-browse-layout">
          <aside className="gazette-browse-sidebar" aria-label="Gazette search and filters">
            <section className="gazette-home-search" aria-label="Search Gazette notices">
              <GazetteSearchForm
                inputId="gazette-home-search"
                heading="Search notices"
                hint="Search by notice number, name, organisation, law or keyword."
                compact
              />
            </section>

            <section className="gazette-archive-filters" aria-labelledby="gazette-filter-heading">
              <h2 id="gazette-filter-heading" className="govuk-heading-m">Filter notices</h2>
              <form action="/kenya-gazette" method="get">
                <div className="govuk-form-group">
                  <label className="govuk-label" htmlFor="gazette-filter-year">Publication year</label>
                  <select className="govuk-select govuk-!-width-full" id="gazette-filter-year" name="year" defaultValue={selectedYear ?? ""}>
                    <option value="">All years</option>
                    {years.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </div>
                <div className="govuk-form-group">
                  <label className="govuk-label" htmlFor="gazette-filter-month">Month</label>
                  <select className="govuk-select govuk-!-width-full" id="gazette-filter-month" name="month" defaultValue={selectedMonth ?? ""} disabled={!selectedYear}>
                    <option value="">All months</option>
                    {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                      <option key={month} value={month}>
                        {new Intl.DateTimeFormat("en-KE", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, 1)))}
                      </option>
                    ))}
                  </select>
                  {!selectedYear && <p className="govuk-hint">Choose a year before filtering by month.</p>}
                </div>
                <div className="gazette-archive-filter-actions">
                  <button type="submit" className="govuk-button govuk-!-margin-bottom-0">Apply filters</button>
                  {(selectedYear || selectedMonth) && <Link href="/kenya-gazette" className="govuk-link">Clear filters</Link>}
                </div>
              </form>
              <p className="govuk-body-s govuk-!-margin-top-4 govuk-!-margin-bottom-0">
                Looking for an official issue? <Link href="/kenya-gazette/archive" className="govuk-link">Browse the issue archive</Link>.
              </p>
            </section>
          </aside>

          <section id="notices" className="gazette-browse-results" aria-labelledby="latest-notices-heading">
            <div className="gazette-home-results-heading">
              <div>
                <span className="govuk-caption-m">Browse the record</span>
                <h2 id="latest-notices-heading" className="govuk-heading-l govuk-!-margin-bottom-1">
                  {selectedMonth && selectedYear
                    ? `${new Intl.DateTimeFormat("en-KE", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, selectedMonth - 1, 1)))} ${selectedYear}`
                    : selectedYear ? `Gazette notices from ${selectedYear}` : "All notices"}
                </h2>
              </div>
            </div>

            {listingError ? (
              <p className="govuk-body" role="alert">The Gazette notices could not be loaded. Please try again shortly.</p>
            ) : (
              <>
                <p className="govuk-body gazette-archive-result-count" aria-live="polite">
                  {totalNotices === 0 ? "No notices found" : `${firstResult}–${lastResult} of ${totalNotices.toLocaleString("en-KE")} notices`}
                </p>

                {notices.length ? (
                  <ol className="gazette-home-notices">
                    {notices.map((notice) => {
                      const issue = Array.isArray(notice.issue) ? notice.issue[0] : notice.issue;
                      if (!issue) return null;
                      return (
                        <li key={notice.id}>
                          <article className="gazette-home-notice">
                            <div className="gazette-home-notice-main">
                              <span className="gazette-home-notice-date">{formatPublicationDate(issue.date)}</span>
                              <Link
                                href={`/kenya-gazette/${issue.year}/${issue.issue_number}/notice/${notice.notice_number}`}
                                className="gazette-home-notice-title"
                              >
                                Gazette Notice No. {notice.notice_number}: {notice.title || "Untitled notice"}
                              </Link>
                              <span className="gazette-home-notice-meta">
                                {notice.notice_type || "Gazette notice"} · Vol. {issue.volume || "—"}, No. {issue.issue_number}
                              </span>
                            </div>
                            <Link
                              href={`/kenya-gazette/${issue.year}/${issue.issue_number}/notice/${notice.notice_number}`}
                              className="gazette-home-notice-action"
                              aria-label={`Read Gazette Notice No. ${notice.notice_number}: ${notice.title || "Untitled notice"}`}
                            >
                              Read notice <span aria-hidden="true">→</span>
                            </Link>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="govuk-body">No notices match these filters. Try another date or clear the filters.</p>
                )}

                {totalPages > 1 && (
                  <nav className="govuk-pagination" aria-label="Gazette notice pages">
                    {currentPage > 1 && <div className="govuk-pagination__prev"><Link className="govuk-link govuk-pagination__link" href={pageHref(currentPage - 1)} rel="prev"><span className="govuk-pagination__link-title govuk-pagination__link-title--decorated">Previous notices</span></Link></div>}
                    <p className="govuk-body govuk-!-margin-bottom-0 gazette-pagination-summary">Page {currentPage} of {totalPages}</p>
                    {currentPage < totalPages && <div className="govuk-pagination__next"><Link className="govuk-link govuk-pagination__link" href={pageHref(currentPage + 1)} rel="next"><span className="govuk-pagination__link-title govuk-pagination__link-title--decorated">Next notices</span></Link></div>}
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
