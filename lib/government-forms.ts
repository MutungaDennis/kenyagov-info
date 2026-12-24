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
  is_fillable: boolean;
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
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, official_links, is_fillable, updated_at";

export const GOVERNMENT_FORM_ADMIN_SELECT =
  "id, department_name, department_slug, slug, title, summary, form_code, content_html, source_pdf_url, source_url, official_links, is_fillable, is_published, sort_order, created_at, updated_at";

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

function renderAnswerLines(count: number): string {
  const lines = Array.from({ length: count }, () => '<span class="answer-line"></span>').join("");
  return `<span class="answer-lines" aria-hidden="true">${lines}</span>`;
}

function wrapGovernmentFormTables(html: string): string {
  const tableTags = /<\/?table\b[^>]*>/gi;
  let cursor = 0;
  let openTables = 0;
  let output = "";

  for (const match of html.matchAll(tableTags)) {
    const start = match.index ?? cursor;
    const tag = match[0];
    output += html.slice(cursor, start);

    if (/^<\//.test(tag)) {
      output += tag;
      if (openTables > 0) {
        output += "</div>";
        openTables -= 1;
      }
    } else {
      output += '<div class="government-form-table-scroll">';
      output += tag;
      openTables += 1;
    }

    cursor = start + tag.length;
  }

  output += html.slice(cursor);
  return output;
}

export function renderGovernmentFormContent(sanitizedHtml: string, isFillable: boolean): string {
  const safeDocument = sanitizedHtml
    .replace(/<form\b[^>]*>/gi, "")
    .replace(/<\/form\s*>/gi, "")
    .replace(/<button\b[^>]*>[\s\S]*?<\/button\s*>/gi, "");

  const renderedDocument = isFillable
    ? safeDocument
    : safeDocument
        .replace(/<textarea\b([^>]*)>[\s\S]*?<\/textarea\s*>/gi, (_match, attributes: string) => {
          const rowMatch = attributes.match(/\brows\s*=\s*["']?(\d+)/i);
          const rows = rowMatch ? Number(rowMatch[1]) : 3;
          return renderAnswerLines(Math.max(1, Math.min(10, rows)));
        })
        .replace(/<select\b[^>]*>[\s\S]*?<\/select\s*>/gi, () => renderAnswerLines(1))
        .replace(/<input\b([^>]*)\/?\s*>/gi, (_match, attributes: string) => {
          const typeMatch = attributes.match(/\btype\s*=\s*["']?([^\s"'>]+)/i);
          const type = typeMatch?.[1]?.toLowerCase();
          const classMatch = attributes.match(/\bclass\s*=\s*["']([^"']*)["']/i);
          const isInline = classMatch?.[1].split(/\s+/).includes("answer-inline");
          if (type === "checkbox" || type === "radio") {
            return '<span class="answer-checkbox" aria-hidden="true"></span>';
          }
          return `<span class="${isInline ? "answer-line answer-line--inline" : "answer-line"}" aria-hidden="true"></span>`;
        })
        .replace(/<label\b[^>]*>/gi, '<span class="govuk-label">')
        .replace(/<\/label\s*>/gi, "</span>");

  return wrapGovernmentFormTables(renderedDocument);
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

// Older records were auto-filled with this generic label for the PDF link.
// It is hidden when a source page link exists so only one legacy link remains.
const LEGACY_OFFICIAL_PDF_LABEL = "download official pdf";

function dropLegacyOfficialPdfLinks(
  links: GovernmentFormOfficialLink[],
): GovernmentFormOfficialLink[] {
  const withoutLegacyPdf = links.filter(
    (link) => link.label.trim().toLowerCase() !== LEGACY_OFFICIAL_PDF_LABEL,
  );
  return withoutLegacyPdf.length > 0 ? withoutLegacyPdf : links;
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

  if (storedLinks.length) return dropLegacyOfficialPdfLinks(storedLinks);

  const legacyLinks = [
    form.source_pdf_url
      ? { label: "Download official PDF", url: safeGovernmentFormUrl(form.source_pdf_url) }
      : null,
    form.source_url
      ? { label: "Official source page", url: safeGovernmentFormUrl(form.source_url) }
      : null,
  ].filter((link): link is GovernmentFormOfficialLink => Boolean(link?.url));

  return dropLegacyOfficialPdfLinks(legacyLinks);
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
    ((message.includes("official_links") || message.includes("is_fillable")) && /column|schema cache|not found/i.test(message))
  );
}

export const GOVERNMENT_FORMS_SETUP_MESSAGE =
  "The government forms table or latest government-forms migration is missing. Run the supplied SQL migration in Supabase, then reload this page.";
