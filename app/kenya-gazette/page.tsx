import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PageIntro from "@/components/site/PageIntro";
import GazetteSearchForm from "@/components/gazette/GazetteSearchForm";

type GazetteIssueSummary = {
  id: string;
  year: number;
  issue_number: number | null;
  date: string;
};

type GazetteNoticePreview = {
  id: string;
  issue_id: string | null;
  notice_number: number | null;
  title: string | null;
  notice_type: string | null;
};

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Kenya Gazette notices",
  description:
    "Search Kenya Gazette notices and browse the latest official publications, newest first.",
  alternates: {
    canonical: "/kenya-gazette",
  },
};

function formatPublicationDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export default async function KenyaGazettePage() {
  const supabase = await createClient();
  const { data: issues, error } = await supabase
    .from("gazette_issues")
    .select("id, year, issue_number, date")
    .order("date", { ascending: false })
    .order("issue_number", { ascending: false })
    .order("id", { ascending: false })
    .limit(8);

  const issueSummaries = (issues ?? []) as GazetteIssueSummary[];
  const issueById = new Map(issueSummaries.map((issue) => [issue.id, issue]));
  const issueIds = issueSummaries.map((issue) => issue.id);
  const { data: noticeRows } = issueIds.length
    ? await supabase
        .from("gazette_notices")
        .select("id, issue_id, notice_number, title, notice_type")
        .in("issue_id", issueIds)
        .not("notice_number", "is", null)
        .order("notice_number", { ascending: false })
        .limit(80)
    : { data: [] };

  const notices = ((noticeRows ?? []) as GazetteNoticePreview[])
    .map((notice) => ({
      ...notice,
      issue: notice.issue_id ? issueById.get(notice.issue_id) : undefined,
    }))
    .filter(
      (notice): notice is GazetteNoticePreview & { issue: GazetteIssueSummary } =>
        Boolean(notice.issue),
    )
    .sort((first, second) => {
      const dateOrder = second.issue.date.localeCompare(first.issue.date);
      if (dateOrder) return dateOrder;
      const issueOrder =
        (second.issue.issue_number ?? 0) - (first.issue.issue_number ?? 0);
      return issueOrder || (second.notice_number ?? 0) - (first.notice_number ?? 0);
    })
    .slice(0, 12);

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
        lead="Search official notices or browse the latest publications."
      />

      <div className="govuk-width-container gazette-home">
        <section className="gazette-home-search" aria-label="Search Gazette notices">
          <GazetteSearchForm
            inputId="gazette-home-search"
            heading="Search notices"
            hint="Search by notice number, name, organisation, law or keyword."
          />
        </section>

        <section id="notices" aria-labelledby="latest-notices-heading">
          <div className="gazette-home-results-heading">
            <div>
              <span className="govuk-caption-m">Recently published</span>
              <h2 id="latest-notices-heading" className="govuk-heading-l">
                Latest Gazette notices
              </h2>
            </div>
            <Link href="/kenya-gazette/archive" className="govuk-link">
              Browse by date and issue
            </Link>
          </div>

          {error ? (
            <p className="govuk-body" role="status">
              The latest notices could not be loaded. Please try again shortly.
            </p>
          ) : notices.length > 0 ? (
            <ol className="gazette-home-notices">
              {notices.map((notice) => (
                <li key={notice.id}>
                  <Link
                    href={`/kenya-gazette/${notice.issue.year}/${notice.issue.issue_number}/notice/${notice.notice_number}`}
                    className="gazette-home-notice"
                  >
                    <span className="gazette-home-notice-date">
                      Published {formatPublicationDate(notice.issue.date)}
                    </span>
                    <span className="gazette-home-notice-title">
                      Gazette Notice No. {notice.notice_number}: {notice.title || "Untitled notice"}
                    </span>
                    <span className="gazette-home-notice-meta">
                      {notice.notice_type || `Gazette issue ${notice.issue.issue_number}`}
                    </span>
                    <span className="gazette-home-notice-action" aria-hidden="true">
                      Read notice <span>→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="govuk-body">No notices are available in the latest issues yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
