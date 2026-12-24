export type GovernmentFormOfficialLink = {
  label: string;
  url: string;
};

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
  official_links: GovernmentFormOfficialLink[] | null;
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
  | "official_links"
  | "is_published"
  | "sort_order"
  | "updated_at"
>;

export const GOVERNMENT_FORM_MAX_HTML_LENGTH = 2_000_000;
export const GOVERNMENT_FORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const GOVERNMENT_FORM_PUBLIC_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, official_links, updated_at";

export const GOVERNMENT_FORM_ADMIN_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, official_links, is_published, sort_order, created_at, updated_at";

export const GOVERNMENT_FORM_LIST_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, source_pdf_url, source_url, official_links, is_published, sort_order, updated_at";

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

export function getGovernmentFormOfficialLinks(
  form: Pick<GovernmentForm, "official_links" | "source_pdf_url" | "source_url">,
): GovernmentFormOfficialLink[] {
  const storedLinks = Array.isArray(form.official_links)
    ? form.official_links.flatMap((link) => {
        if (!link || typeof link.label !== "string" || typeof link.url !== "string") return [];
        const label = link.label.trim().slice(0, 120);
        const url = safeGovernmentFormUrl(link.url);
        return label && url ? [{ label, url }] : [];
      }).slice(0, 10)
    : [];

  if (storedLinks.length) return storedLinks;

  return [
    form.source_pdf_url
      ? { label: "Download official PDF", url: safeGovernmentFormUrl(form.source_pdf_url) }
      : null,
    form.source_url
      ? { label: "Official source page", url: safeGovernmentFormUrl(form.source_url) }
      : null,
  ].filter((link): link is GovernmentFormOfficialLink => Boolean(link?.url));
}

export function isGovernmentFormsTableMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; message?: unknown; details?: unknown };
  const code = typeof record.code === "string" ? record.code : "";
  const message = [record.message, record.details]
    .filter((part): part is string => typeof part === "string")
    .join(" ");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (message.includes("government_forms") && /does not exist|schema cache|not found/i.test(message)) ||
    (message.includes("official_links") && /column|schema cache|not found/i.test(message))
  );
}

export const GOVERNMENT_FORMS_SETUP_MESSAGE =
  "The government forms table or official-links update is missing. Run the supplied government-forms SQL in Supabase, then reload this page.";
