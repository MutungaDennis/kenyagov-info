import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  GOVERNMENT_FORM_LIST_SELECT,
  isGovernmentFormSlug,
  isGovernmentFormsTableMissing,
  type GovernmentFormListItem,
} from "@/lib/government-forms";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovernmentFormList from "@/components/forms/GovernmentFormList";
import { isPublicSupabaseConfigured } from "@/lib/supabase/public";

const PAGE_SIZE = 48;

export const metadata: Metadata = {
  title: "Government forms and applications",
  description:
    "Find accessible HTML versions of Kenyan government forms, organized by department, with links to official source documents.",
  alternates: { canonical: "/forms" },
};

type SearchParams = Promise<{
  q?: string | string[];
  department?: string | string[];
  page?: string | string[];
}>;

type DepartmentOption = { department_name: string; department_slug: string };

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

function cleanSearchTerm(value: string): string {
  return value.trim().slice(0, 120).replace(/[%,_(),."'\\:;]/g, " ").trim();
}

function pageHref(query: string, department: string, page: number): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (department) params.set("department", department);
  params.set("page", String(page));
  return `/forms?${params.toString()}`;
}

function getPage(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 10_000) : 1;
}

export default async function GovernmentFormsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = cleanSearchTerm(firstValue(params.q));
  const requestedDepartment = firstValue(params.department).trim();
  const department = isGovernmentFormSlug(requestedDepartment) ? requestedDepartment : "";
  const page = getPage(firstValue(params.page));
  const offset = (page - 1) * PAGE_SIZE;
  const databaseConfigured = isPublicSupabaseConfigured();
  let forms: GovernmentFormListItem[] = [];
  let departments: DepartmentOption[] = [];
  let total = 0;
  let tableMissing = !databaseConfigured;
  let formsUnavailable = false;

  if (databaseConfigured) {
    const supabase = await createClient();
    let formsQuery = supabase
      .from("government_forms")
      .select(GOVERNMENT_FORM_LIST_SELECT, { count: "exact" })
      .eq("is_published", true)
      .order("department_name", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (query) formsQuery = formsQuery.or(`title.ilike.%${query}%,form_code.ilike.%${query}%`);
    if (department) formsQuery = formsQuery.eq("department_slug", department);

    const [formsResult, departmentsResult] = await Promise.all([
      formsQuery,
      supabase
        .from("government_forms")
        .select("department_name, department_slug")
        .eq("is_published", true)
        .order("department_name", { ascending: true })
        .limit(1000),
    ]);

    tableMissing =
      isGovernmentFormsTableMissing(formsResult.error) ||
      isGovernmentFormsTableMissing(departmentsResult.error);
    formsUnavailable = Boolean(formsResult.error && !tableMissing);
    if (formsResult.error && !tableMissing) {
      console.error("Could not load published government forms:", formsResult.error);
    }
    if (departmentsResult.error && !tableMissing) {
      console.error("Could not load government form departments:", departmentsResult.error);
    }

    forms = (formsResult.data || []) as GovernmentFormListItem[];
    total = formsResult.count || 0;
    departments = Array.from(
      new Map(
        ((departmentsResult.data || []) as DepartmentOption[]).map((item) => [
          item.department_slug,
          item,
        ]),
      ).values(),
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Government forms" },
        ]}
      />
      <main className="govuk-main-wrapper" id="main-content">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">Applications and documents</span>
            <h1 className="govuk-heading-xl">Government forms</h1>
            <p className="govuk-body-l">
              Find forms by department. Each listing provides a readable HTML version and, where available, a link to the original PDF or official source.
            </p>
          </div>
        </div>

        <div className="govuk-inset-text">
          CitizenGuide.KE is an independent civic information website, not a Government of Kenya service. Check the issuing department&apos;s official instructions before completing or submitting a form.
        </div>

        <form action="/forms" method="get" role="search" className="govuk-!-margin-bottom-6">
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-one-half">
              <div className="govuk-form-group">
                <label className="govuk-label govuk-label--s" htmlFor="forms-search">Search by title or form number</label>
                <input className="govuk-input" id="forms-search" name="q" type="search" maxLength={120} defaultValue={query} />
              </div>
            </div>
            <div className="govuk-grid-column-one-quarter">
              <div className="govuk-form-group">
                <label className="govuk-label govuk-label--s" htmlFor="forms-department">Department</label>
                <select className="govuk-select" id="forms-department" name="department" defaultValue={department}>
                  <option value="">All departments</option>
                  {departments.map((item) => (
                    <option key={item.department_slug} value={item.department_slug}>{item.department_name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="govuk-grid-column-one-quarter">
              <input type="hidden" name="page" value="1" />
              <button className="govuk-button govuk-!-margin-top-6" type="submit">Search forms</button>
            </div>
          </div>
          {(query || department) && <p className="govuk-body-s"><Link href="/forms" className="govuk-link">Clear filters</Link></p>}
        </form>

        <section aria-labelledby="forms-results-heading">
          <h2 id="forms-results-heading" className="govuk-heading-m">Available forms</h2>
          <p className="govuk-body" aria-live="polite">
            {total.toLocaleString("en-KE")} form{total === 1 ? "" : "s"} found
          </p>
          {forms.length ? (
            <GovernmentFormList forms={forms} showDepartment />
          ) : (
            <p className="govuk-body">
              {tableMissing
                ? "Forms will appear here when the forms directory is set up."
                : formsUnavailable
                  ? "Forms could not be loaded right now. Please try again later."
                  : "No published forms match your search. Try another department or search term."}
            </p>
          )}
          {totalPages > 1 && (
            <nav className="govuk-button-group" aria-label="Government forms pages">
              {page > 1 && <Link className="govuk-button govuk-button--secondary" href={pageHref(query, department, page - 1)}>Previous page</Link>}
              <span className="govuk-body govuk-!-margin-top-2">Page {page} of {totalPages}</span>
              {page < totalPages && <Link className="govuk-button govuk-button--secondary" href={pageHref(query, department, page + 1)}>Next page</Link>}
            </nav>
          )}
        </section>

      </main>
    </div>
  );
}
