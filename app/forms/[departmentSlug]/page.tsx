import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isPublicSupabaseConfigured } from "@/lib/supabase/public";
import {
  GOVERNMENT_FORM_LIST_SELECT,
  isGovernmentFormSlug,
  isGovernmentFormsTableMissing,
  type GovernmentFormListItem,
} from "@/lib/government-forms";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovernmentFormList from "@/components/forms/GovernmentFormList";

async function loadDepartment(departmentSlug: string) {
  if (!isPublicSupabaseConfigured()) {
    return { forms: [] as GovernmentFormListItem[], tableMissing: true, error: false };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("government_forms")
    .select(GOVERNMENT_FORM_LIST_SELECT)
    .eq("department_slug", departmentSlug)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });

  if (error && !isGovernmentFormsTableMissing(error)) {
    console.error("Could not load forms for department:", error);
  }
  return {
    forms: (data || []) as GovernmentFormListItem[],
    tableMissing: isGovernmentFormsTableMissing(error),
    error: Boolean(error && !isGovernmentFormsTableMissing(error)),
  };
}

function departmentLabel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type PageProps = { params: Promise<{ departmentSlug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { departmentSlug } = await params;
  if (!isGovernmentFormSlug(departmentSlug)) return { title: "Government forms" };
  const { forms } = await loadDepartment(departmentSlug);
  const name = forms[0]?.department_name || departmentLabel(departmentSlug);
  return {
    title: `${name} forms and applications`,
    description: `Browse accessible government forms and application documents from ${name}.`,
    alternates: { canonical: `/forms/${encodeURIComponent(departmentSlug)}` },
  };
}

export default async function GovernmentFormsDepartmentPage({ params }: PageProps) {
  const { departmentSlug } = await params;
  if (!isGovernmentFormSlug(departmentSlug)) notFound();
  const { forms, tableMissing, error } = await loadDepartment(departmentSlug);
  if (!forms.length && !tableMissing && !error) notFound();

  const name = forms[0]?.department_name || departmentLabel(departmentSlug);

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Government forms", href: "/forms" },
          { text: name },
        ]}
      />
      <main className="govuk-main-wrapper" id="main-content">
        <span className="govuk-caption-xl">Government forms</span>
        <h1 className="govuk-heading-xl">{name} forms</h1>
        <p className="govuk-body-l">Browse forms and application documents published for this department.</p>
        {error && <p className="govuk-body" role="status">Forms could not be loaded right now. Please try again later.</p>}
        {forms.length ? (
          <GovernmentFormList forms={forms} />
        ) : (
          <p className="govuk-body">
            {tableMissing ? "Forms for this department will appear here when the directory is set up." : "There are no published forms for this department yet."}
          </p>
        )}
      </main>
    </div>
  );
}
