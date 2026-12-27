import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const gate = vi.hoisted(() => vi.fn());
const revalidate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/admin-api", () => ({ requireAdminApi: gate }));
vi.mock("next/cache", () => ({ revalidatePath: revalidate }));

import { GET } from "@/app/api/admin/open-data-records/route";
import { PATCH } from "@/app/api/admin/open-data-records/[dataset]/[id]/route";

const query = {
  select: vi.fn(),
  eq: vi.fn(),
  or: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
  update: vi.fn(),
  maybeSingle: vi.fn(),
};
const from = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  for (const method of [query.select, query.eq, query.or, query.order, query.update]) {
    method.mockReturnValue(query);
  }
  query.range.mockResolvedValue({
    data: [{ id: 1, code: "047", name: "Nairobi" }],
    error: null,
    count: 1,
  });
  query.maybeSingle.mockResolvedValue({
    data: { id: 1, code: "047", name: "Nairobi County" },
    error: null,
  });
  from.mockReturnValue(query);
  gate.mockResolvedValue({ ok: true, supabase: { from } });
});

const listRequest = (search: string) =>
  new NextRequest(`https://example.org/api/admin/open-data-records${search}`);

const patchRequest = (body: unknown) =>
  new NextRequest("https://example.org/api/admin/open-data-records/counties/1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const patchContext = (dataset = "counties", id = "1") => ({
  params: Promise.resolve({ dataset, id }),
});

describe("open-data records admin API", () => {
  it("requires administrator authorization for listing", async () => {
    gate.mockResolvedValueOnce({
      ok: false,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(listRequest("?dataset=counties"));
    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("lists only active records from an allowlisted dataset with a sanitized search", async () => {
    const response = await GET(listRequest("?dataset=counties&q=Nairobi),name.ilike"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, total: 1, page: 1 });

    expect(from).toHaveBeenCalledWith("counties");
    expect(query.eq).toHaveBeenCalledWith("is_active", true);
    expect(query.or).toHaveBeenCalledWith(
      "name.ilike.%Nairobi name ilike%,region.ilike.%Nairobi name ilike%,headquarters.ilike.%Nairobi name ilike%",
    );
    expect(query.order).toHaveBeenCalledWith("code", { ascending: true });
  });

  it("rejects datasets that are not open for inline correction", async () => {
    for (const dataset of ["leaders", "institutions", "open_data_publication", ""]) {
      const response = await GET(listRequest(`?dataset=${dataset}`));
      expect(response.status).toBe(400);
    }
    expect(from).not.toHaveBeenCalled();
  });

  it("saves a validated correction and revalidates public pages", async () => {
    const response = await PATCH(
      patchRequest({ fields: { name: "  Nairobi County ", population: "4400000" } }),
      patchContext(),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true });

    expect(from).toHaveBeenCalledWith("counties");
    expect(query.update).toHaveBeenCalledWith({
      name: "Nairobi County",
      population: 4400000,
    });
    expect(query.eq).toHaveBeenCalledWith("id", "1");
    expect(revalidate).toHaveBeenCalledWith("/open-data");
    expect(revalidate).toHaveBeenCalledWith("/open-data/counties");
    expect(revalidate).toHaveBeenCalledWith("/api/data/datasets");
    expect(revalidate).toHaveBeenCalledWith("/government/counties");
  });

  it("rejects unknown fields, invalid ids and unknown datasets before writing", async () => {
    const unknownField = await PATCH(
      patchRequest({ fields: { is_active: false } }),
      patchContext(),
    );
    expect(unknownField.status).toBe(400);
    expect(await unknownField.json()).toMatchObject({
      success: false,
      fields: { is_active: expect.any(String) },
    });

    const badId = await PATCH(patchRequest({ fields: { name: "Nairobi" } }), patchContext("counties", "1,2"));
    expect(badId.status).toBe(400);

    const unknownDataset = await PATCH(
      patchRequest({ fields: { name: "Nairobi" } }),
      patchContext("leaders"),
    );
    expect(unknownDataset.status).toBe(404);

    expect(query.update).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("returns a conflict when the corrected code is already in use", async () => {
    query.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });

    const response = await PATCH(patchRequest({ fields: { code: "047" } }), patchContext("counties", "1"));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ success: false });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("returns not found when the record disappears before saving", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: null });

    const response = await PATCH(patchRequest({ fields: { name: "Nairobi" } }), patchContext("counties", "1"));
    expect(response.status).toBe(404);
    expect(revalidate).not.toHaveBeenCalled();
  });
});
