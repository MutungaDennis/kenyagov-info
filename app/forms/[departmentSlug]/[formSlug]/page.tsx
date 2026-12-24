import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { safeHtml } from "@/lib/safe-html";
import {
  GOVERNMENT_FORM_PUBLIC_SELECT,
  isGovernmentFormSlug,
  safeGovernmentFormUrl,
  type GovernmentForm,
} from "@/lib/government-forms";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovernmentFormContent from "@/components/forms/GovernmentFormContent";
import PrintGovernmentFormButton from "@/components/forms/PrintGovernmentFormButton";
import { isPublicSupabaseConfigured } from "@/lib/supabase/public";

const getPublishedForm = cache(async (departmentSlug: string, formSlug: string) => {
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
});

type PageProps = { params: Promise<{ departmentSlug: string; formSlug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { departmentSlug, formSlug } = await params;
  if (!isGovernmentFormSlug(departmentSlug) || !isGovernmentFormSlug(formSlug)) {
    return { title: "Government form not found" };
  }
  const form = await getPublishedForm(departmentSlug, formSlug);
  if (!form) return { title: "Government form not found" };

  const canonical = `/forms/${encodeURIComponent(form.department_slug)}/${encodeURIComponent(form.slug)}`;
  return {
    title: `${form.title} | ${form.department_name} forms`,
    description: form.summary || `Accessible HTML version of ${form.title} from ${form.department_name}.`,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: form.title,
      description: form.summary || `Accessible HTML version of ${form.title}.`,
      url: canonical,
    },
  };
}

export default async function GovernmentFormPage({ params }: PageProps) {
  const { departmentSlug, formSlug } = await params;
  if (!isGovernmentFormSlug(departmentSlug) || !isGovernmentFormSlug(formSlug)) notFound();
  const form = await getPublishedForm(departmentSlug, formSlug);
  if (!form) notFound();

  const sourcePdfUrl = safeGovernmentFormUrl(form.source_pdf_url);
  const sourceUrl = safeGovernmentFormUrl(form.source_url);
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
          { text: form.department_name, href: `/forms/${encodeURIComponent(form.department_slug)}` },
          { text: form.title },
        ]}
      />
      <main className="govuk-main-wrapper" id="main-content">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-xl">{form.department_name}</span>
            <h1 className="govuk-heading-xl">{form.title}</h1>
            {form.summary && <p className="govuk-body-l">{form.summary}</p>}
            {form.form_code && <p className="govuk-body"><strong>Form number:</strong> {form.form_code}</p>}
            {updatedDate && <p className="govuk-hint">Form page last updated {updatedDate}</p>}

            <div className="govuk-inset-text">
              This is an accessible HTML transcription provided by CitizenGuide.KE, an independent civic information website. The issuing department&apos;s original form and instructions are the authoritative source.
            </div>

            <div className="govuk-button-group govuk-!-margin-bottom-6">
              <PrintGovernmentFormButton />
              {sourcePdfUrl && (
                <a className="govuk-button govuk-button--secondary" href={sourcePdfUrl} target="_blank" rel="noopener noreferrer">
                  Open original PDF<span className="govuk-visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
              {sourceUrl && (
                <a className="govuk-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
                  Official source page<span className="govuk-visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          </div>
        </div>

        <section aria-labelledby="accessible-form-heading">
          <h2 id="accessible-form-heading" className="govuk-heading-l">Accessible HTML form</h2>
          <GovernmentFormContent sanitizedHtml={safeHtml(form.content_html)} />
        </section>

        <p className="govuk-body govuk-!-margin-top-6">
          <Link href={`/forms/${encodeURIComponent(form.department_slug)}`} className="govuk-back-link">
            Back to {form.department_name} forms
          </Link>
        </p>
      </main>
    </div>
  );
}
