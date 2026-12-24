
import { sanitizeHtmlWithReport } from "@/lib/safe-html";
import {
  GOVERNMENT_FORM_MAX_HTML_LENGTH,
  isGovernmentFormSlug,
  safeGovernmentFormUrl,
  slugifyGovernmentForm,
} from "@/lib/government-forms";

const WRITABLE_FIELDS = new Set([
  "department_name",
  "department_slug",
  "slug",
  "title",
  "summary",
  "form_code",
  "content_html",
  "source_pdf_url",
  "source_url",
  "official_links",
  "is_published",
  "sort_order",
]);

type ParseResult =
  | {
      ok: true;
      value: Record<string, unknown>;
      contentHtmlModified: boolean;
    }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function requiredText(
  value: unknown,
  label: string,
  maxLength: number,
): { ok: true; value: string } | { ok: false; error: string } {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > maxLength
  ) {
    return {
      ok: false,
      error: `${label} must contain 1 to ${maxLength} characters.`,
    };
  }

  return { ok: true, value: value.trim() };
}

function optionalText(
  value: unknown,
  label: string,
  maxLength: number,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === null || value === "") {
    return { ok: true, value: null };
  }

  if (
    typeof value !== "string" ||
    value.trim().length > maxLength
  ) {
    return {
      ok: false,
      error: `${label} must be no longer than ${maxLength} characters.`,
    };
  }

  return { ok: true, value: value.trim() || null };
}

function optionalUrl(
  value: unknown,
  label: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const parsed = optionalText(value, label, 2048);

  if (!parsed.ok || parsed.value === null) {
    return parsed;
  }

  const safeUrl = safeGovernmentFormUrl(parsed.value);

  if (!safeUrl) {
    return {
      ok: false,
      error: `${label} must be a valid HTTPS URL.`,
    };
  }

  return { ok: true, value: safeUrl };
}

export function parseGovernmentFormInput(
  input: unknown,
  mode: "create" | "update",
): ParseResult {
  if (!isRecord(input)) {
    return {
      ok: false,
      error: "Request body must be an object.",
    };
  }

  const unknownFields = Object.keys(input).filter(
    (key) => !WRITABLE_FIELDS.has(key),
  );

  if (unknownFields.length) {
    return {
      ok: false,
      error: "Request contains unsupported fields.",
    };
  }

  const value: Record<string, unknown> = {};
  let contentHtmlModified = false;

  const present = (key: string) =>
    Object.prototype.hasOwnProperty.call(input, key);

  if (mode === "create" || present("department_name")) {
    const departmentName = requiredText(
      input.department_name,
      "Department name",
      160,
    );

    if (!departmentName.ok) return departmentName;

    value.department_name = departmentName.value;
  }

  if (mode === "create" || present("department_slug")) {
    const rawSlug =
      typeof input.department_slug === "string"
        ? input.department_slug.trim()
        : "";

    const fallbackName =
      typeof value.department_name === "string"
        ? value.department_name
        : "";

    const departmentSlug = slugifyGovernmentForm(
      rawSlug || fallbackName,
    );

    if (!isGovernmentFormSlug(departmentSlug)) {
      return {
        ok: false,
        error:
          "Department slug must use lowercase letters, numbers and hyphens.",
      };
    }

    value.department_slug = departmentSlug;
  }

  if (mode === "create" || present("title")) {
    const title = requiredText(input.title, "Form title", 300);

    if (!title.ok) return title;

    value.title = title.value;
  }

  if (mode === "create" || present("slug")) {
    const rawSlug =
      typeof input.slug === "string"
        ? input.slug.trim()
        : "";

    const fallbackTitle =
      typeof value.title === "string"
        ? value.title
        : "";

    const slug = slugifyGovernmentForm(
      rawSlug || fallbackTitle,
    );

    if (!isGovernmentFormSlug(slug)) {
      return {
        ok: false,
        error:
          "Form slug must use lowercase letters, numbers and hyphens.",
      };
    }

    value.slug = slug;
  }

  if (mode === "create" || present("content_html")) {
    if (
      typeof input.content_html !== "string" ||
      !input.content_html.trim() ||
      input.content_html.length > GOVERNMENT_FORM_MAX_HTML_LENGTH
    ) {
      return {
        ok: false,
        error:
          "HTML content must be non-empty and no larger than 2 MB.",
      };
    }

    const sanitized = sanitizeHtmlWithReport(
      input.content_html,
      "government-form",
    );

    if (!sanitized.html.trim()) {
      return {
        ok: false,
        error: "The sanitized HTML content cannot be empty.",
      };
    }

    value.content_html = sanitized.html;
    contentHtmlModified = sanitized.modified;
  }

  for (const [key, label, maxLength] of [
    ["summary", "Summary", 3000],
    ["form_code", "Form number", 80],
  ] as const) {
    if (present(key)) {
      const parsed = optionalText(
        input[key],
        label,
        maxLength,
      );

      if (!parsed.ok) return parsed;

      value[key] = parsed.value;
    }
  }

  for (const [key, label] of [
    ["source_pdf_url", "PDF source URL"],
    ["source_url", "Official source URL"],
  ] as const) {
    if (present(key)) {
      const parsed = optionalUrl(input[key], label);

      if (!parsed.ok) return parsed;

      value[key] = parsed.value;
    }
  }

  if (present("official_links")) {
    if (
      !Array.isArray(input.official_links) ||
      input.official_links.length > 10
    ) {
      return {
        ok: false,
        error:
          "Official links must be a list of no more than 10 links.",
      };
    }

    const officialLinks = [];

    for (const link of input.official_links) {
      if (
        !isRecord(link) ||
        Object.keys(link).some(
          (key) => key !== "label" && key !== "url",
        )
      ) {
        return {
          ok: false,
          error:
            "Each official link must contain only a label and URL.",
        };
      }

      const label = requiredText(
        link.label,
        "Official link label",
        120,
      );

      if (!label.ok) return label;

      const rawUrl = requiredText(
        link.url,
        "Official link URL",
        2048,
      );

      if (!rawUrl.ok) return rawUrl;

      const url = safeGovernmentFormUrl(rawUrl.value);

      if (!url) {
        return {
          ok: false,
          error:
            "Official link URL must be a valid HTTPS URL.",
        };
      }

      officialLinks.push({
        label: label.value,
        url,
      });
    }

    value.official_links = officialLinks;
  } else if (mode === "create") {
    value.official_links = [];
  }

  if (present("is_published")) {
    if (typeof input.is_published !== "boolean") {
      return {
        ok: false,
        error: "Publication status must be true or false.",
      };
    }

    value.is_published = input.is_published;
  } else if (mode === "create") {
    value.is_published = false;
  }

  if (present("sort_order")) {
    if (
      typeof input.sort_order !== "number" ||
      !Number.isSafeInteger(input.sort_order) ||
      input.sort_order < 0 ||
      input.sort_order > 100_000
    ) {
      return {
        ok: false,
        error:
          "Sort order must be a whole number from 0 to 100,000.",
      };
    }

    value.sort_order = input.sort_order;
  } else if (mode === "create") {
    value.sort_order = 0;
  }

  if (mode === "update" && !Object.keys(value).length) {
    return {
      ok: false,
      error: "No editable fields were provided.",
    };
  }

  return { ok: true, value, contentHtmlModified };
}
