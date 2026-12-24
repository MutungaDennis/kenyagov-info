
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { safeHtml } from "@/lib/safe-html";
import {
  GOVERNMENT_FORM_PUBLIC_SELECT,
  getGovernmentFormOfficialLinks,
  isGovernmentFormSlug,
  type GovernmentForm,
} from "@/lib/government-forms";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovernmentFormContent from "@/components/forms/GovernmentFormContent";
import GovernmentFormOfficialLinks from "@/components/forms/GovernmentFormOfficialLinks";
import { isPublicSupabaseConfigured } from "@/lib/supabase/public";

const getPublishedForm = cache(
  async (departmentSlug: string, formSlug: string) => {
    if (!isPublicSupabaseConfigured()) return null;

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("government_forms")
      .select(GOVERNMENT_FORM_PUBLIC_SELECT)
      .eq("department_slug", departmentSlug)
      .eq("slug", formSlug)
      .eq("is_published", true)
      .maybeSingle();

    if (error) {
      console.error("Could not load published government form:", error);
      return null;
    }

    return (data as GovernmentForm | null) || null;
  },
);

type PageProps = {
  params: Promise<{
    departmentSlug: string;
    formSlug: string;
  }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { departmentSlug, formSlug } = await params;

  if (
    !isGovernmentFormSlug(departmentSlug) ||
    !isGovernmentFormSlug(formSlug)
  ) {
    return { title: "Government form not found" };
  }

  const form = await getPublishedForm(departmentSlug, formSlug);

  if (!form) return { title: "Government form not found" };

  const canonical = `/forms/${encodeURIComponent(
    form.department_slug,
  )}/${encodeURIComponent(form.slug)}`;

  return {
    title: `${form.title} | ${form.department_name} forms`,
    description:
      form.summary ||
      `Accessible HTML transcription of ${form.title} from ${form.department_name}.`,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: form.title,
      description:
        form.summary ||
        `Accessible HTML transcription of ${form.title}.`,
      url: canonical,
    },
  };
}

export default async function GovernmentFormPage({
  params,
}: PageProps) {
  const { departmentSlug, formSlug } = await params;

  if (
    !isGovernmentFormSlug(departmentSlug) ||
    !isGovernmentFormSlug(formSlug)
  ) {
    notFound();
  }

  const form = await getPublishedForm(departmentSlug, formSlug);

  if (!form) notFound();

  const officialLinks = getGovernmentFormOfficialLinks(form);

  const updatedDate = form.updated_at
    ? new Intl.DateTimeFormat("en-KE", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(form.updated_at))
    : null;

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Government forms", href: "/forms" },
          {
            text: form.department_name,
            href: `/forms/${encodeURIComponent(form.department_slug)}`,
          },
          { text: form.title },
        ]}
      />

      <main className="govuk-main-wrapper" id="main-content">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">
              {form.department_name}
            </span>

            <h1 className="govuk-heading-xl">{form.title}</h1>

            {form.summary && (
              <p className="govuk-body-l">{form.summary}</p>
            )}

            {form.form_code && (
              <p className="govuk-body">
                <strong>Form number:</strong> {form.form_code}
              </p>
            )}

            <div className="govuk-inset-text">
              <strong>Independent reference copy.</strong> This is not
              a government service and does not submit or save
              application details. Use the official PDF for the
              authoritative form and submission instructions.
            </div>

            {officialLinks.length > 0 && (
              <div className="govuk-!-margin-bottom-6">
                <h2 className="govuk-heading-s">
                  Official form PDF
                </h2>

                <GovernmentFormOfficialLinks links={officialLinks} />
              </div>
            )}
          </div>
        </div>

        <section aria-label="Static HTML transcription of the official form">
          <GovernmentFormContent
            sanitizedHtml={safeHtml(form.content_html, "government-form")}
          />
        </section>

        <p className="govuk-body-s govuk-!-margin-top-3">
          This HTML transcription is provided for reference only.
          It does not collect, submit or store information entered
          by visitors. Use the official PDF for any application
          or submission.
        </p>

        <p className="govuk-body govuk-!-margin-top-6">
          <Link
            href={`/forms/${encodeURIComponent(form.department_slug)}`}
            className="govuk-back-link"
          >
            Back to {form.department_name} forms
          </Link>
        </p>

        {updatedDate && (
          <p className="govuk-hint govuk-!-margin-top-6">
            Form page last updated {updatedDate}
          </p>
        )}
      </main>
    </div>
  );
}
