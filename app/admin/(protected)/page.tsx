import Link from "next/link";
import { adminPath } from "@/lib/admin-path";

const TASKS = [
  { segment: "services", title: "Public services", body: "Manage service pages, topics and related links.", group: "Government directory" },
  { segment: "documents", title: "Documents", body: "Manage publications, files, versions and relationships.", group: "Law & Constitution" },
  { segment: "gazette", title: "Kenya Gazette", body: "Manage Gazette issues, notices and their linked institutions.", group: "Law & Constitution" },
  {
    segment: "schools",
    title: "Schools",
    body: "Manage public and private school records, ownership, education level and contact details.",
    group: "Government directory",
  },
  {
    segment: "institutions",
    title: "Institutions",
    body: "Manage ministries, departments, agencies and public bodies in Supabase.",
    group: "Government directory",
  },
  {
    segment: "officials",
    title: "National officials",
    body: "Add and update national government leaders (appear on /government/people).",
    group: "Government directory",
  },
  {
    segment: "parliamentary-committees",
    title: "Parliamentary committees",
    body: "Create, categorize and retire National Assembly and Senate committees. Assign members and secretariat staff from each House institution.",
    group: "Parliament & Hansard",
  },
  {
    segment: "mcas",
    title: "County MCAs",
    body: "Manage Members of County Assembly, terms (start/end dates), publish status, and profiles.",
    group: "Government directory",
    accent: true,
  },
  {
    segment: "hansard",
    title: "Hansard",
    body: "Browse sittings, enter contributions manually, or paste Hansard text for Gemini extraction — all on one page.",
    group: "Parliament & Hansard",
  },
  {
    segment: "constitution",
    title: "Constitution 2010",
    body: "Paste official chapter text into Sanity (from Chapter 10), browse uploaded articles, and control Plain English visibility.",
    group: "Law & Constitution",
  },
  {
    segment: "legislation",
    title: "Acts & county laws",
    body: "Paste National Assembly, Senate, or County Assembly Acts — fill unique identity fields, then let Gemini structure the body.",
    group: "Law & Constitution",
  },
  {
    segment: "polling-stations/upload",
    title: "Polling stations upload",
    body: "Upload IEBC polling station data into Supabase.",
    group: "Elections data",
  },
  {
    segment: "contact",
    title: "Contact messages",
    body: "Read and manage messages from the public contact form.",
    group: "Citizen responses",
  },
  {
    segment: "feedback",
    title: "General feedback",
    body: "Read feedback submitted by citizens on the public site.",
    group: "Citizen responses",
  },
  {
    segment: "bug-reports",
    title: "Bug reports",
    body: "Review technical problem reports from citizens.",
    group: "Citizen responses",
  },
  {
    segment: "analytics",
    title: "Analytics",
    body: "View traffic and usage metrics for the public site.",
    group: "System",
  },
  {
    segment: "open-data-corrections",
    title: "Open-data corrections",
    body: "Search county, ward and polling-station records and correct the data users download.",
    group: "Open data",
  },
  {
    segment: "open-data-publication",
    title: "Open-data publishing",
    body: "Choose which datasets appear on the public open-data pages and in their download links.",
    group: "Open data",
  },
  {
    segment: "open-data-downloads",
    title: "Open-data downloads",
    body: "See which datasets were downloaded, in what format, and when exports were generated.",
    group: "Open data",
  },
  {
    segment: "site-status",
    title: "Site status",
    body: "Check maintenance mode and operational status settings.",
    group: "System",
  },
] as const;

const GROUPS = [
  "Government directory",
  "Parliament & Hansard",
  "Law & Constitution",
  "Elections data",
  "Citizen responses",
  "Open data",
  "System",
] as const;

export default function AdminDashboard() {
  return (
    <div>
      <h1 className="govuk-heading-xl">Admin dashboard</h1>
      <p className="govuk-body-l">
        Manage data stored in Supabase and Sanity. Changes appear on the public
        CitizenGuide.KE site.
      </p>

      <div className="govuk-inset-text">
        Use the side menu to move between admin tasks. On smaller screens, open{" "}
        <strong>Menu</strong> at the top of the page.
      </div>

      {GROUPS.map((group) => {
        const items = TASKS.filter((t) => t.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="govuk-!-margin-bottom-8">
            <h2 className="govuk-heading-l">{group}</h2>
            <div className="admin-task-grid">
              {items.map((task) => (
                <div
                  key={task.segment}
                  className={
                    "accent" in task && task.accent
                      ? "admin-task-card admin-task-card--accent"
                      : "admin-task-card"
                  }
                >
                  <h3 className="govuk-heading-m">
                    <Link href={adminPath(task.segment)} className="govuk-link">
                      {task.title}
                    </Link>
                  </h3>
                  <p className="govuk-body-s">{task.body}</p>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <div className="govuk-inset-text govuk-!-margin-top-2">
        <strong>Note:</strong> Hansard content is stored in Sanity CMS.
        Institutions, officials, feedback and polling data use Supabase.
      </div>
    </div>
  );
}
