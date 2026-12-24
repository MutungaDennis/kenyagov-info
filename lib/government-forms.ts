export type GovernmentForm = {
  id: string;
  department_name: string;
  department_slug: string;
  slug: string;
  title: string;
  summary: string | null;
  form_code: string | null;
  content_html: string;
  source_pdf_url: string | null;
  source_url: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type GovernmentFormListItem = Pick<
  GovernmentForm,
  | "id"
  | "department_name"
  | "department_slug"
  | "slug"
  | "title"
  | "summary"
  | "form_code"
  | "source_pdf_url"
  | "source_url"
  | "is_published"
  | "sort_order"
  | "updated_at"
>;

export const GOVERNMENT_FORM_MAX_HTML_LENGTH = 2_000_000;
export const GOVERNMENT_FORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const GOVERNMENT_FORM_PUBLIC_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, updated_at";

export const GOVERNMENT_FORM_ADMIN_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, is_published, sort_order, created_at, updated_at";

export const GOVERNMENT_FORM_LIST_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, source_pdf_url, source_url, is_published, sort_order, updated_at";

export function slugifyGovernmentForm(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isGovernmentFormSlug(value: string): boolean {
  return GOVERNMENT_FORM_SLUG_PATTERN.test(value);
}

export function governmentFormPath(form: Pick<GovernmentForm, "department_slug" | "slug">): string {
  return `/forms/${encodeURIComponent(form.department_slug)}/${encodeURIComponent(form.slug)}`;
}

export function safeGovernmentFormUrl(value: string | null | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isGovernmentFormsTableMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === "string" ? record.code : "";
  const message = typeof record.message === "string" ? record.message : "";
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (message.includes("government_forms") && /does not exist|schema cache|not found/i.test(message))
  );
}

export const GOVERNMENT_FORMS_SETUP_MESSAGE =
  "The government forms table is not installed yet. Run the supplied SQL setup script in Supabase, then reload this page.";
