import sanitizeHtml from "sanitize-html";

export type SafeHtmlProfile = "editorial" | "government-form";

export type SafeHtmlResult = {
  html: string;
  modified: boolean;
};

const SAFE_INPUT_TYPES = new Set([
  "text",
  "email",
  "tel",
  "number",
  "date",
  "checkbox",
  "radio",
]);

const COMMON_ALLOWED_TAGS = [
  ...sanitizeHtml.defaults.allowedTags,
  "img",
  "sup",
  "sub",
  "mark",
  "del",
  "ins",
  "fieldset",
  "legend",
  "label",
  "input",
  "textarea",
  "select",
  "option",
];

const COMMON_ALLOWED_ATTRIBUTES = {
  "*": [
    "class",
    "id",
    "title",
    "lang",
    "dir",
    "aria-label",
    "aria-hidden",
    "aria-describedby",
    "data-constitution-inline-link",
    "data-gazette-inline-link",
    "data-legislation-inline-link",
  ],
  a: ["href", "target", "rel"],
  img: ["src", "alt", "width", "height", "loading"],
  label: ["for"],
  input: [
    "type",
    "name",
    "value",
    "checked",
    "disabled",
    "required",
    "readonly",
    "placeholder",
    "autocomplete",
    "min",
    "max",
    "step",
    "inputmode",
    "maxlength",
  ],
  textarea: ["name", "rows", "cols", "disabled", "required", "readonly", "placeholder", "maxlength"],
  select: ["name", "disabled", "required", "multiple"],
  option: ["value", "selected", "disabled"],
  td: ["colspan", "rowspan", "headers"],
  th: ["colspan", "rowspan", "scope", "headers"],
  ol: ["start", "type", "reversed"],
  li: ["value"],
};

const CSS_NUMBER = String.raw`(?:\d{1,4}(?:\.\d{1,3})?|\.\d{1,3})`;
const CSS_DIMENSION = String.raw`(?:0|-?${CSS_NUMBER}(?:px|pt|pc|em|rem|%|in|cm|mm|vh|vw))`;
const CSS_NONNEGATIVE_DIMENSION = String.raw`(?:0|${CSS_NUMBER}(?:px|pt|pc|em|rem|%|in|cm|mm|vh|vw))`;
const CSS_SIZE_KEYWORDS = String.raw`(?:auto|none|min-content|max-content|fit-content)`;
const CSS_BOX_SIZE = String.raw`(?:${CSS_SIZE_KEYWORDS}|${CSS_NONNEGATIVE_DIMENSION})`;
const CSS_MARGIN_VALUE = String.raw`(?:auto|${CSS_DIMENSION})`;
const CSS_BORDER_STYLES = String.raw`(?:none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)`;
const CSS_BORDER_WIDTHS = String.raw`(?:thin|medium|thick|${CSS_NONNEGATIVE_DIMENSION})`;
const CSS_COLOR_NAMES = String.raw`(?:transparent|currentcolor|black|white|silver|gray|grey|maroon|red|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|cyan|orange|rebeccapurple|aliceblue|antiquewhite|beige|brown|coral|crimson|darkblue|darkgray|darkgreen|darkgrey|darkred|gold|goldenrod|indigo|ivory|khaki|lavender|lightblue|lightgray|lightgreen|lightgrey|linen|orchid|pink|plum|salmon|tan|tomato|turquoise|violet)`;
const CSS_RGB_COMPONENT = String.raw`(?:\d{1,3}%?)`;
const CSS_ALPHA = String.raw`(?:0|1|0?\.\d{1,3}|\d{1,3}%)`;
const CSS_HUE = String.raw`(?:\d{1,3}(?:\.\d{1,2})?(?:deg|rad|turn)?)`;
const CSS_COLOR_FUNCTION = String.raw`(?:rgb\(\s*${CSS_RGB_COMPONENT}\s*,\s*${CSS_RGB_COMPONENT}\s*,\s*${CSS_RGB_COMPONENT}\s*\)|rgba\(\s*${CSS_RGB_COMPONENT}\s*,\s*${CSS_RGB_COMPONENT}\s*,\s*${CSS_RGB_COMPONENT}\s*,\s*${CSS_ALPHA}\s*\)|hsl\(\s*${CSS_HUE}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*\)|hsla\(\s*${CSS_HUE}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*,\s*${CSS_ALPHA}\s*\))`;
const CSS_COLOR_SOURCE = String.raw`(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|${CSS_COLOR_NAMES}|${CSS_COLOR_FUNCTION})`;

function cssValue(pattern: string): RegExp {
  return new RegExp(`^(?:${pattern})$`, "i");
}

const CSS_FONT_FAMILY_ITEM = String.raw`(?:"[a-z0-9 _-]{1,64}"|'[a-z0-9 _-]{1,64}'|[a-z][a-z0-9 _-]{0,64})`;
const CSS_FONT_FAMILY = cssValue(`${CSS_FONT_FAMILY_ITEM}(?:\\s*,\\s*${CSS_FONT_FAMILY_ITEM})*`);
const CSS_MARGIN_SHORTHAND = cssValue(`${CSS_MARGIN_VALUE}(?:\\s+${CSS_MARGIN_VALUE}){0,3}`);
const CSS_PADDING_SHORTHAND = cssValue(`${CSS_NONNEGATIVE_DIMENSION}(?:\\s+${CSS_NONNEGATIVE_DIMENSION}){0,3}`);
const CSS_BORDER_TOKEN = String.raw`(?:${CSS_BORDER_WIDTHS}|${CSS_BORDER_STYLES}|${CSS_COLOR_SOURCE})`;
const CSS_BORDER = cssValue(`(?:none|${CSS_BORDER_TOKEN}(?:\\s+${CSS_BORDER_TOKEN}){0,2})`);
const CSS_BORDER_WIDTH = cssValue(`${CSS_BORDER_WIDTHS}(?:\\s+${CSS_BORDER_WIDTHS}){0,3}`);
const CSS_BORDER_STYLE = cssValue(`${CSS_BORDER_STYLES}(?:\\s+${CSS_BORDER_STYLES}){0,3}`);
const CSS_BORDER_COLOR = cssValue(`${CSS_COLOR_SOURCE}(?:\\s+${CSS_COLOR_SOURCE}){0,3}`);

const GOVERNMENT_FORM_ALLOWED_STYLES: Record<string, Record<string, RegExp[]>> = {
  "*": {
    "text-align": [/^(?:left|center|right|justify)$/i],
    "font-family": [CSS_FONT_FAMILY],
    "font-size": [
      cssValue(`(?:xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger|${CSS_NONNEGATIVE_DIMENSION})`),
    ],
    "font-weight": [/^(?:normal|bold|bolder|lighter|100|200|300|400|500|600|700|800|900)$/i],
    "font-style": [/^(?:normal|italic|oblique)$/i],
    "line-height": [cssValue(`(?:normal|${CSS_NUMBER}|${CSS_NONNEGATIVE_DIMENSION})`)],
    "text-decoration": [
      /^(?:none|(?:underline|overline|line-through)(?:\s+(?:underline|overline|line-through)){0,2})(?:\s+(?:solid|double|dotted|dashed|wavy))?$/i,
    ],
    color: [cssValue(CSS_COLOR_SOURCE)],
    width: [cssValue(`(?:${CSS_BOX_SIZE})`)],
    "max-width": [cssValue(`(?:${CSS_BOX_SIZE})`)],
    "min-width": [cssValue(`(?:auto|min-content|max-content|fit-content|${CSS_NONNEGATIVE_DIMENSION})`)],
    height: [cssValue(`(?:auto|${CSS_NONNEGATIVE_DIMENSION})`)],
    "min-height": [cssValue(`(?:auto|${CSS_NONNEGATIVE_DIMENSION})`)],
    margin: [CSS_MARGIN_SHORTHAND],
    "margin-top": [cssValue(CSS_DIMENSION)],
    "margin-bottom": [cssValue(CSS_DIMENSION)],
    "margin-left": [cssValue(CSS_MARGIN_VALUE)],
    "margin-right": [cssValue(CSS_MARGIN_VALUE)],
    padding: [CSS_PADDING_SHORTHAND],
    "padding-top": [cssValue(CSS_NONNEGATIVE_DIMENSION)],
    "padding-bottom": [cssValue(CSS_NONNEGATIVE_DIMENSION)],
    "padding-left": [cssValue(CSS_NONNEGATIVE_DIMENSION)],
    "padding-right": [cssValue(CSS_NONNEGATIVE_DIMENSION)],
    border: [CSS_BORDER],
    "border-width": [CSS_BORDER_WIDTH],
    "border-style": [CSS_BORDER_STYLE],
    "border-color": [CSS_BORDER_COLOR],
    "border-collapse": [/^(?:collapse|separate)$/i],
    "border-spacing": [
      cssValue(`${CSS_NONNEGATIVE_DIMENSION}(?:\\s+${CSS_NONNEGATIVE_DIMENSION})?`),
    ],
    "border-top": [CSS_BORDER],
    "border-right": [CSS_BORDER],
    "border-bottom": [CSS_BORDER],
    "border-left": [CSS_BORDER],
    "border-top-width": [CSS_BORDER_WIDTH],
    "border-right-width": [CSS_BORDER_WIDTH],
    "border-bottom-width": [CSS_BORDER_WIDTH],
    "border-left-width": [CSS_BORDER_WIDTH],
    "border-top-style": [CSS_BORDER_STYLE],
    "border-right-style": [CSS_BORDER_STYLE],
    "border-bottom-style": [CSS_BORDER_STYLE],
    "border-left-style": [CSS_BORDER_STYLE],
    "border-top-color": [CSS_BORDER_COLOR],
    "border-right-color": [CSS_BORDER_COLOR],
    "border-bottom-color": [CSS_BORDER_COLOR],
    "border-left-color": [CSS_BORDER_COLOR],
    "vertical-align": [
      cssValue(`(?:baseline|sub|super|top|text-top|middle|bottom|text-bottom|${CSS_DIMENSION})`),
    ],
    "text-indent": [cssValue(CSS_DIMENSION)],
    "white-space": [/^(?:normal|nowrap|pre|pre-wrap|pre-line|break-spaces)$/i],
    display: [
      /^(?:inline|block|inline-block|table|table-row|table-cell|table-caption|table-column|table-column-group|table-header-group|table-row-group|table-footer-group|list-item)$/i,
    ],
    "box-sizing": [/^(?:content-box|border-box)$/i],
    "table-layout": [/^(?:auto|fixed)$/i],
    "--gov-form-cell-padding": [cssValue(CSS_NONNEGATIVE_DIMENSION)],
  },
};

const GOVERNMENT_FORM_LAYOUT_TAGS = [
  "div",
  "section",
  "header",
  "footer",
  "figure",
  "figcaption",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "span",
  "table",
  "caption",
  "colgroup",
  "col",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
] as const;

const FORM_PRESENTATION_ATTRIBUTES = {
  div: ["align", "width", "height"],
  section: ["align", "width", "height"],
  header: ["align", "width", "height"],
  footer: ["align", "width", "height"],
  figure: ["align", "width", "height"],
  figcaption: ["align"],
  h1: ["align"],
  h2: ["align"],
  h3: ["align"],
  h4: ["align"],
  h5: ["align"],
  h6: ["align"],
  p: ["align", "width", "height"],
  span: ["align"],
  table: ["align", "width", "height", "border", "cellpadding", "cellspacing"],
  caption: ["align"],
  colgroup: ["span", "width", "align", "valign"],
  col: ["span", "width", "align", "valign"],
  thead: ["align", "valign"],
  tbody: ["align", "valign"],
  tfoot: ["align", "valign"],
  tr: ["align", "valign", "height"],
  th: ["colspan", "rowspan", "headers", "scope", "align", "valign", "width", "height"],
  td: ["colspan", "rowspan", "headers", "align", "valign", "width", "height"],
};

const SAFE_ALIGNMENT_VALUES = new Set(["left", "center", "right", "justify"]);
const SAFE_VERTICAL_ALIGNMENT_VALUES = new Set(["top", "middle", "bottom", "baseline"]);
const SAFE_LEGACY_DIMENSION = /^(?:\d{1,4}(?:\.\d{1,2})?(?:%|px|pt|pc|em|rem|in|cm|mm|vh|vw)?)$/i;
const SAFE_LEGACY_INTEGER = /^(?:0|[1-9]\d{0,3})$/;
const SAFE_TABLE_SPAN = /^[1-9]\d{0,2}$/;

function legacyDimension(value: string): string | null {
  const normalized = value.trim();
  if (!SAFE_LEGACY_DIMENSION.test(normalized)) return null;
  return /^\d+(?:\.\d+)?$/.test(normalized) ? `${normalized}px` : normalized;
}

function boundedIntegerAttribute(value: string, maximum: number): number | null {
  const normalized = value.trim();
  if (!SAFE_LEGACY_INTEGER.test(normalized)) return null;
  const parsed = Number(normalized);
  return parsed <= maximum ? parsed : null;
}

function addGeneratedStyles(attributes: sanitizeHtml.Attributes, styles: string[]): void {
  if (!styles.length) return;

  const originalStyle = attributes.style?.trim();
  const existingProperties = new Set<string>();

  for (const declaration of (originalStyle || "").split(";")) {
    const separator = declaration.indexOf(":");
    if (separator <= 0) continue;

    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    const allowedValues = GOVERNMENT_FORM_ALLOWED_STYLES["*"][property];

    if (
      /^(?:--[a-z][a-z0-9_-]*|[a-z][a-z0-9-]*)$/.test(property) &&
      allowedValues?.some((pattern) => pattern.test(value))
    ) {
      existingProperties.add(property);
    }
  }
  const generatedStyles = styles.filter((declaration) => {
    const separator = declaration.indexOf(":");
    const property = declaration.slice(0, separator).trim().toLowerCase();

    if (existingProperties.has(property)) return false;
    existingProperties.add(property);
    return true;
  });

  attributes.style = [generatedStyles.join("; "), originalStyle]
    .filter(Boolean)
    .join("; ");
}

function normalizeGovernmentFormAttributes(
  tagName: string,
  sourceAttributes: sanitizeHtml.Attributes,
): sanitizeHtml.Attributes {
  const attributes = { ...sourceAttributes };
  const generatedStyles: string[] = [];
  const align = attributes.align?.trim().toLowerCase();

  if (attributes.align !== undefined) {
    if (!align || !SAFE_ALIGNMENT_VALUES.has(align)) {
      delete attributes.align;
    } else if (tagName === "table") {
      if (align === "center") {
        generatedStyles.push("margin-left:auto", "margin-right:auto");
      } else if (align === "right") {
        generatedStyles.push("margin-left:auto", "margin-right:0");
      } else {
        generatedStyles.push("margin-left:0", "margin-right:auto");
      }
    } else {
      generatedStyles.push(`text-align:${align}`);
    }
  }

  const verticalAlign = attributes.valign?.trim().toLowerCase();
  if (attributes.valign !== undefined) {
    if (!verticalAlign || !SAFE_VERTICAL_ALIGNMENT_VALUES.has(verticalAlign)) {
      delete attributes.valign;
    } else {
      generatedStyles.push(`vertical-align:${verticalAlign}`);
    }
  }

  for (const dimension of ["width", "height"] as const) {
    if (attributes[dimension] === undefined) continue;
    const normalized = legacyDimension(attributes[dimension]);
    if (!normalized) {
      delete attributes[dimension];
    } else {
      generatedStyles.push(`${dimension}:${normalized}`);
    }
  }

  if (tagName === "table") {
    if (attributes.border !== undefined) {
      const border = boundedIntegerAttribute(attributes.border, 100);
      if (border === null) {
        delete attributes.border;
      } else {
        generatedStyles.push(border === 0 ? "border:none" : `border:${border}px solid currentColor`);
      }
    }

    if (attributes.cellpadding !== undefined) {
      const cellpadding = boundedIntegerAttribute(attributes.cellpadding, 1000);
      if (cellpadding === null) {
        delete attributes.cellpadding;
      } else {
        generatedStyles.push(`--gov-form-cell-padding:${cellpadding}px`);
      }
    }

    if (attributes.cellspacing !== undefined) {
      const cellspacing = legacyDimension(attributes.cellspacing);
      if (!cellspacing) {
        delete attributes.cellspacing;
      } else {
        generatedStyles.push("border-collapse:separate", `border-spacing:${cellspacing}`);
      }
    }
  }

  for (const spanAttribute of ["colspan", "rowspan", "span"] as const) {
    if (attributes[spanAttribute] === undefined) continue;
    if (!SAFE_TABLE_SPAN.test(attributes[spanAttribute])) {
      delete attributes[spanAttribute];
    }
  }

  addGeneratedStyles(attributes, generatedStyles);
  return attributes;
}

const FORM_PRESENTATION_TRANSFORMS: NonNullable<sanitizeHtml.IOptions["transformTags"]> =
  Object.fromEntries(
    GOVERNMENT_FORM_LAYOUT_TAGS.map((tagName) => [
      tagName,
      (originalTagName: string, attributes: sanitizeHtml.Attributes) => ({
        tagName: originalTagName,
        attribs: normalizeGovernmentFormAttributes(originalTagName, attributes),
      }),
    ]),
  );

const COMMON_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: COMMON_ALLOWED_TAGS,
  allowedAttributes: COMMON_ALLOWED_ATTRIBUTES,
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
      attribs: {
        ...attributes,
        ...(attributes.target === "_blank" ? { rel: "noopener noreferrer" } : {}),
      },
    }),
  },
};

const GOVERNMENT_FORM_OPTIONS: sanitizeHtml.IOptions = {
  ...COMMON_OPTIONS,
  allowedAttributes: {
    ...COMMON_ALLOWED_ATTRIBUTES,
    "*": [...COMMON_ALLOWED_ATTRIBUTES["*"], "style"],
    ...FORM_PRESENTATION_ATTRIBUTES,
  },
  allowedStyles: GOVERNMENT_FORM_ALLOWED_STYLES,
  transformTags: {
    ...COMMON_OPTIONS.transformTags,
    ...FORM_PRESENTATION_TRANSFORMS,
  },
};

export function sanitizeHtmlWithReport(
  value: string | null | undefined,
  profile: SafeHtmlProfile = "editorial",
): SafeHtmlResult {
  const original = value || "";
  const html = sanitizeHtml(
    original,
    profile === "government-form" ? GOVERNMENT_FORM_OPTIONS : COMMON_OPTIONS,
  );

  return { html, modified: html !== original };
}

export function safeHtml(
  value: string | null | undefined,
  profile: SafeHtmlProfile = "editorial",
): string {
  return sanitizeHtmlWithReport(value, profile).html;
}

export function escapeHtml(value: string | null | undefined): string {
  return (value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}
