import sanitizeHtml from "sanitize-html";

/** Shared browser/server allowlist for imported editorial HTML, including previews. */
const SAFE_INPUT_TYPES = new Set([
  "text",
  "email",
  "tel",
  "number",
  "date",
  "checkbox",
  "radio",
]);

export function safeHtml(value: string | null | undefined): string {
  return sanitizeHtml(value || "", {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "sup", "sub", "mark", "del", "ins", "fieldset", "legend", "label", "input", "textarea", "select", "option"],
    allowedAttributes: {
      "*": ["class", "id", "title", "lang", "dir", "aria-label", "aria-hidden",
        "aria-describedby", "data-constitution-inline-link", "data-gazette-inline-link", "data-legislation-inline-link"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      label: ["for"],
      input: ["type", "name", "value", "checked", "disabled", "required", "readonly", "placeholder", "autocomplete", "min", "max", "step", "inputmode", "maxlength"],
      textarea: ["name", "rows", "cols", "disabled", "required", "readonly", "placeholder", "maxlength"],
      select: ["name", "disabled", "required", "multiple"],
      option: ["value", "selected", "disabled"],
      td: ["colspan", "rowspan", "headers"],
      th: ["colspan", "rowspan", "scope", "headers"],
      ol: ["start", "type", "reversed"],
      li: ["value"],
    },
    allowedSchemes: ["https", "http", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https", "http"] },
    allowProtocolRelative: false,
    transformTags: {
      input: (_tagName, attributes) => {
        const requestedType = attributes.type?.toLowerCase() || "text";
        return {
          tagName: "input",
          attribs: {
            ...attributes,
            type: SAFE_INPUT_TYPES.has(requestedType) ? requestedType : "text",
          },
        };
      },
      a: (_tagName, attributes) => ({
        tagName: "a",
        attribs: { ...attributes, ...(attributes.target === "_blank" ? { rel: "noopener noreferrer" } : {}) },
      }),
    },
  });
}

export function escapeHtml(value: string | null | undefined): string {
  return (value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}
