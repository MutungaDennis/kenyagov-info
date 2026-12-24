import {
  slugifyGovernmentForm,
  type GovernmentFormOfficialLink,
} from "@/lib/government-forms";

export type GovernmentFormSaveState = {
  department_name: string;
  department_slug: string;
  slug: string;
  title: string;
  summary: string;
  form_code: string;
  content_html: string;
  official_links: GovernmentFormOfficialLink[];
  is_published: boolean;
  sort_order: string;
};

export type GovernmentFormSavePayload = {
  department_name: string;
  department_slug: string;
  slug: string;
  title: string;
  summary: string | null;
  form_code: string | null;
  content_html: string;
  source_pdf_url: null;
  source_url: null;
  official_links: GovernmentFormOfficialLink[];
  is_published: boolean;
  sort_order: number;
};

export function buildGovernmentFormSavePayload(
  form: GovernmentFormSaveState,
): GovernmentFormSavePayload {
  return {
    department_name: form.department_name,
    department_slug:
      form.department_slug ||
      slugifyGovernmentForm(form.department_name),
    slug:
      form.slug ||
      slugifyGovernmentForm(form.title),
    title: form.title,
    summary: form.summary || null,
    form_code: form.form_code || null,
    content_html: form.content_html,
    source_pdf_url: null,
    source_url: null,
    official_links: form.official_links.filter(
      (link) => link.label.trim() || link.url.trim(),
    ),
    is_published: form.is_published,
    sort_order: Number(form.sort_order),
  };
}
