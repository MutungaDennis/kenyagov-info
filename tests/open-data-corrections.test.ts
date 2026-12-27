import { describe, expect, it } from "vitest";
import {
  ACTIVE_RECORD_COLUMN,
  CORRECTION_DATASETS,
  buildCorrectionPatch,
  getCorrectionDataset,
  getCorrectionDatasetMetas,
  isValidRecordId,
  sanitizeSearchTerm,
} from "@/lib/open-data/corrections-config";

const counties = getCorrectionDataset("counties")!;
const wards = getCorrectionDataset("wards")!;
const stations = getCorrectionDataset("polling-stations")!;

describe("open-data correction datasets", () => {
  it("covers the downloadable datasets without a dedicated editor", () => {
    expect(CORRECTION_DATASETS.map((dataset) => dataset.slug)).toEqual([
      "counties",
      "wards",
      "polling-stations",
    ]);
    expect(CORRECTION_DATASETS.map((dataset) => dataset.table)).toEqual([
      "counties",
      "wards",
      "polling_stations_2022",
    ]);
    expect(getCorrectionDataset("leaders")).toBeUndefined();
    expect(getCorrectionDataset("unknown")).toBeUndefined();
  });

  it("keeps editable fields aligned with the public exports", () => {
    expect(counties.fields.map((field) => field.name)).toEqual([
      "code",
      "name",
      "region",
      "headquarters",
      "population",
      "area_km2",
    ]);
    expect(wards.fields.map((field) => field.name)).toEqual([
      "ward_code",
      "name",
      "constituency_name",
      "county_name",
      "registered_voters_2022",
    ]);
    expect(stations.fields.map((field) => field.name)).toEqual([
      "polling_station_code",
      "name",
      "reg_centre_code",
      "reg_centre_name",
      "registered_voters_2022",
      "county_code",
      "constituency_code",
      "ward_code",
    ]);
  });

  it("only lists records that public exports include", () => {
    expect(ACTIVE_RECORD_COLUMN).toBe("is_active");
  });

  it("keeps server-only query details out of client metadata", () => {
    for (const meta of getCorrectionDatasetMetas()) {
      expect(meta).not.toHaveProperty("table");
      expect(meta).not.toHaveProperty("revalidatePaths");
      expect(meta).not.toHaveProperty("searchColumns");
      expect(meta.fields.length).toBeGreaterThan(0);
    }
  });
});

describe("buildCorrectionPatch", () => {
  it("trims text, coerces numbers and accepts a partial update", () => {
    expect(
      buildCorrectionPatch(counties, {
        name: "  Nairobi   County ",
        population: "4400000",
        area_km2: "696.1",
        headquarters: "",
      }),
    ).toEqual({
      ok: true,
      patch: {
        name: "Nairobi County",
        population: 4400000,
        area_km2: 696.1,
        headquarters: "",
      },
    });
  });

  it("sends null for a blank optional number", () => {
    expect(
      buildCorrectionPatch(wards, {
        name: "Central Ward",
        registered_voters_2022: "  ",
      }),
    ).toEqual({
      ok: true,
      patch: { name: "Central Ward", registered_voters_2022: null },
    });
  });

  it("rejects unknown fields and empty updates", () => {
    const unknown = buildCorrectionPatch(counties, { is_active: false });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.errors.is_active).toMatch(/cannot be edited/i);

    const empty = buildCorrectionPatch(counties, {});
    expect(empty.ok).toBe(false);

    const notObject = buildCorrectionPatch(counties, ["name"]);
    expect(notObject.ok).toBe(false);
  });

  it("enforces required fields and length limits", () => {
    const missingName = buildCorrectionPatch(counties, { name: "   " });
    expect(missingName.ok).toBe(false);
    if (!missingName.ok) expect(missingName.errors.name).toBe("Enter county name.");

    const tooLong = buildCorrectionPatch(counties, { name: "a".repeat(121) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.errors.name).toMatch(/120 characters or fewer/);
  });

  it("validates codes without allowing filter-breaking characters", () => {
    expect(buildCorrectionPatch(counties, { code: "001" }).ok).toBe(true);
    for (const code of ["01 1", "001,047", "001);drop", "%001%"]) {
      const result = buildCorrectionPatch(counties, { code });
      expect(result.ok).toBe(false);
    }
  });

  it("validates integer and decimal fields against type and range", () => {
    const decimal = buildCorrectionPatch(counties, { population: "12.5" });
    expect(decimal.ok).toBe(false);
    if (!decimal.ok) expect(decimal.errors.population).toBe("Population must be a whole number.");

    const notNumber = buildCorrectionPatch(counties, { area_km2: "abc" });
    expect(notNumber.ok).toBe(false);
    if (!notNumber.ok) expect(notNumber.errors.area_km2).toBe("Area (km²) must be a number.");

    const negative = buildCorrectionPatch(counties, { population: -1 });
    expect(negative.ok).toBe(false);
    if (!negative.ok) expect(negative.errors.population).toBe("Population must be 0 or more.");

    const tooLarge = buildCorrectionPatch(counties, { population: 100_000_001 });
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) expect(tooLarge.errors.population).toBe("Population must be 100,000,000 or less.");

    expect(buildCorrectionPatch(counties, { area_km2: 696.1 }).ok).toBe(true);
  });

  it("accepts a valid polling station correction", () => {
    const result = buildCorrectionPatch(stations, {
      polling_station_code: "0012345",
      name: "Nairobi Primary School",
      reg_centre_code: "RC-01",
      reg_centre_name: "Nairobi Primary Registration Centre",
      registered_voters_2022: "1200",
      county_code: "047",
      constituency_code: "290",
      ward_code: "1401",
    });
    expect(result).toEqual({
      ok: true,
      patch: {
        polling_station_code: "0012345",
        name: "Nairobi Primary School",
        reg_centre_code: "RC-01",
        reg_centre_name: "Nairobi Primary Registration Centre",
        registered_voters_2022: 1200,
        county_code: "047",
        constituency_code: "290",
        ward_code: "1401",
      },
    });
  });
});

describe("sanitizeSearchTerm", () => {
  it("strips PostgREST filter syntax and caps length", () => {
    const sanitized = sanitizeSearchTerm("Nairobi),name.ilike.%x% (county");
    expect(sanitized).toBe("Nairobi name ilike x county");
    expect(sanitizeSearchTerm("a".repeat(200))).toHaveLength(120);
    expect(sanitizeSearchTerm("St. Mary's")).toBe("St Mary s");
  });
});

describe("isValidRecordId", () => {
  it("accepts UUIDs and numeric ids only", () => {
    expect(isValidRecordId("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidRecordId("12345")).toBe(true);
    expect(isValidRecordId("rec_ABC-1")).toBe(true);
    expect(isValidRecordId("")).toBe(false);
    expect(isValidRecordId("1,2")).toBe(false);
    expect(isValidRecordId("1 or 1=1")).toBe(false);
    expect(isValidRecordId("../admin")).toBe(false);
    expect(isValidRecordId("a".repeat(65))).toBe(false);
  });
});
