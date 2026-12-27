/**
 * Editable record definitions for open-data corrections.
 *
 * Only the datasets without a dedicated admin editor live here. The field
 * allowlist mirrors the columns exposed by the public exports in
 * lib/open-data/export.ts, so a correction here changes exactly what users
 * download.
 */

export type CorrectionField = {
  name: string;
  label: string;
  type: "text" | "integer" | "decimal";
  format?: "code" | "plain";
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  hint?: string;
};

export type CorrectionDataset = {
  slug: string;
  table: string;
  title: string;
  description: string;
  note?: string;
  publicPath: string;
  idColumn: string;
  searchColumns: string[];
  searchHint: string;
  primaryField: string;
  orderColumns: { column: string; ascending?: boolean }[];
  fields: CorrectionField[];
  revalidatePaths: string[];
};

export type CorrectionDatasetMeta = Pick<
  CorrectionDataset,
  "slug" | "title" | "description" | "note" | "publicPath" | "searchHint" | "primaryField" | "fields"
>;

export type CorrectionPatch = Record<string, string | number | null>;

export type CorrectionInputResult =
  | { ok: true; patch: CorrectionPatch }
  | { ok: false; errors: Record<string, string> };

export const ACTIVE_RECORD_COLUMN = "is_active";

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

export const CORRECTION_DATASETS: CorrectionDataset[] = [
  {
    slug: "counties",
    table: "counties",
    title: "Counties",
    description: "Correct the 47 county records used by the Counties download and county directory pages.",
    note: "These corrections update the counties source table. County institution profile pages are managed under Institutions.",
    publicPath: "/open-data/counties",
    idColumn: "id",
    searchColumns: ["name", "region", "headquarters"],
    searchHint: "Search by county name, region or headquarters.",
    primaryField: "name",
    orderColumns: [{ column: "code", ascending: true }],
    revalidatePaths: [
      "/government/counties",
      "/government/counties/all",
      "/government/counties/county-assemblies",
    ],
    fields: [
      {
        name: "code",
        label: "County code",
        type: "text",
        format: "code",
        required: true,
        maxLength: 10,
        hint: "Official county code, for example 001 or 047.",
      },
      { name: "name", label: "County name", type: "text", required: true, maxLength: 120 },
      {
        name: "region",
        label: "Region",
        type: "text",
        maxLength: 120,
        hint: "Broader region label, for example Coast or Rift Valley.",
      },
      { name: "headquarters", label: "Headquarters", type: "text", maxLength: 120 },
      {
        name: "population",
        label: "Population",
        type: "integer",
        min: 0,
        max: 100_000_000,
        hint: "Leave blank if the figure is not recorded.",
      },
      {
        name: "area_km2",
        label: "Area (km²)",
        type: "decimal",
        min: 0,
        max: 1_000_000,
        hint: "Area in square kilometres. Leave blank if not recorded.",
      },
    ],
  },
  {
    slug: "wards",
    table: "wards",
    title: "Wards",
    description: "Correct ward records used by the Wards download, ward directory and registered-voter pages.",
    note: "Keep county and constituency names matched exactly to the county and constituency records so download filters continue to resolve.",
    publicPath: "/open-data/wards",
    idColumn: "id",
    searchColumns: ["name", "county_name", "constituency_name"],
    searchHint: "Search by ward name, county name or constituency name.",
    primaryField: "name",
    orderColumns: [
      { column: "county_name", ascending: true },
      { column: "constituency_name", ascending: true },
      { column: "name", ascending: true },
    ],
    revalidatePaths: [
      "/government/counties/wards",
      "/elections/registered-voters",
    ],
    fields: [
      { name: "ward_code", label: "Ward code", type: "text", format: "code", required: true, maxLength: 20 },
      { name: "name", label: "Ward name", type: "text", required: true, maxLength: 150 },
      {
        name: "constituency_name",
        label: "Constituency name",
        type: "text",
        required: true,
        maxLength: 150,
        hint: "Must match the constituency record name exactly.",
      },
      {
        name: "county_name",
        label: "County name",
        type: "text",
        required: true,
        maxLength: 150,
        hint: "Must match the county record name exactly.",
      },
      {
        name: "registered_voters_2022",
        label: "Registered voters (2022)",
        type: "integer",
        min: 0,
        max: 10_000_000,
        hint: "Leave blank where unrecorded.",
      },
    ],
  },
  {
    slug: "polling-stations",
    table: "polling_stations_2022",
    title: "Polling stations (IEBC 2022)",
    description: "Correct 2022 polling station records used by the Polling stations download and explorer.",
    note: "Polling stations is a large dataset. Search by station or registration centre name before editing.",
    publicPath: "/open-data/polling-stations",
    idColumn: "id",
    searchColumns: ["name", "reg_centre_name"],
    searchHint: "Search by polling station name or registration centre name.",
    primaryField: "name",
    orderColumns: [{ column: "id", ascending: true }],
    revalidatePaths: [
      "/elections/polling-stations",
      "/elections/registered-voters",
    ],
    fields: [
      {
        name: "polling_station_code",
        label: "Polling station code",
        type: "text",
        format: "code",
        required: true,
        maxLength: 30,
      },
      { name: "name", label: "Polling station name", type: "text", required: true, maxLength: 200 },
      {
        name: "reg_centre_code",
        label: "Registration centre code",
        type: "text",
        format: "code",
        required: true,
        maxLength: 30,
      },
      { name: "reg_centre_name", label: "Registration centre name", type: "text", maxLength: 200 },
      {
        name: "registered_voters_2022",
        label: "Registered voters (2022)",
        type: "integer",
        min: 0,
        max: 100_000,
        hint: "Leave blank where unrecorded.",
      },
      {
        name: "county_code",
        label: "County code",
        type: "text",
        format: "code",
        required: true,
        maxLength: 10,
        hint: "County code used to link the station to its county.",
      },
      {
        name: "constituency_code",
        label: "Constituency code",
        type: "text",
        format: "code",
        required: true,
        maxLength: 10,
      },
      { name: "ward_code", label: "Ward code", type: "text", format: "code", required: true, maxLength: 20 },
    ],
  },
];

export function getCorrectionDataset(slug: string): CorrectionDataset | undefined {
  return CORRECTION_DATASETS.find((dataset) => dataset.slug === slug);
}

export function getCorrectionDatasetMetas(): CorrectionDatasetMeta[] {
  return CORRECTION_DATASETS.map((dataset) => ({
    slug: dataset.slug,
    title: dataset.title,
    description: dataset.description,
    note: dataset.note,
    publicPath: dataset.publicPath,
    searchHint: dataset.searchHint,
    primaryField: dataset.primaryField,
    fields: dataset.fields,
  }));
}

/** Keeps the search term safe for use inside a PostgREST `or` filter. */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function isValidRecordId(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value);
}

function cleanText(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

function parseFieldValue(
  field: CorrectionField,
  raw: unknown,
): { value?: string | number | null; error?: string } {
  if (field.type === "text") {
    if (raw != null && typeof raw !== "string") {
      return { error: `${field.label} must be text.` };
    }

    const value = cleanText(typeof raw === "string" ? raw : "");

    if (!value) {
      return field.required
        ? { error: `Enter ${field.label.toLowerCase()}.` }
        : { value: "" };
    }

    if (field.maxLength && value.length > field.maxLength) {
      return { error: `${field.label} must be ${field.maxLength} characters or fewer.` };
    }

    if (field.format === "code" && !CODE_PATTERN.test(value)) {
      return {
        error: `${field.label} can only use letters, numbers, dots, hyphens, slashes and underscores, with no spaces.`,
      };
    }

    return { value };
  }

  const isEmpty = raw == null || (typeof raw === "string" && raw.trim() === "");
  if (isEmpty) {
    return field.required
      ? { error: `Enter ${field.label.toLowerCase()}.` }
      : { value: null };
  }

  if (typeof raw !== "number" && typeof raw !== "string") {
    return { error: `${field.label} must be a number.` };
  }

  const text = String(raw).trim();
  const numericPattern = field.type === "integer" ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/;

  if (!numericPattern.test(text)) {
    return {
      error:
        field.type === "integer"
          ? `${field.label} must be a whole number.`
          : `${field.label} must be a number.`,
    };
  }

  const value = Number(text);
  if (!Number.isFinite(value)) {
    return { error: `${field.label} must be a valid number.` };
  }
  if (field.type === "integer" && !Number.isSafeInteger(value)) {
    return { error: `${field.label} must be a whole number.` };
  }
  if (field.min != null && value < field.min) {
    return { error: `${field.label} must be ${field.min} or more.` };
  }
  if (field.max != null && value > field.max) {
    return { error: `${field.label} must be ${field.max.toLocaleString("en-KE")} or less.` };
  }

  return { value };
}

export function buildCorrectionPatch(
  dataset: CorrectionDataset,
  input: unknown,
): CorrectionInputResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: { form: "Send the corrected fields as an object." } };
  }

  const record = input as Record<string, unknown>;
  const allowedFields = new Map(dataset.fields.map((field) => [field.name, field]));
  const errors: Record<string, string> = {};

  for (const key of Object.keys(record)) {
    if (!allowedFields.has(key)) {
      errors[key] = "This field cannot be edited here.";
    }
  }

  const patch: CorrectionPatch = {};
  for (const field of dataset.fields) {
    if (!Object.prototype.hasOwnProperty.call(record, field.name)) continue;
    const parsed = parseFieldValue(field, record[field.name]);
    if (parsed.error) {
      errors[field.name] = parsed.error;
    } else if (parsed.value !== undefined) {
      patch[field.name] = parsed.value;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, errors: { form: "Provide at least one field to update." } };
  }

  return { ok: true, patch };
}
