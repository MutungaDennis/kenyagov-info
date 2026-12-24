import { beforeEach, describe, expect, it, vi } from "vitest";

const gate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin-api", () => ({ requireAdminApi: gate }));

import { NextRequest } from "next/server";
import { POST as createForm } from "@/app/api/admin/forms/route";
import { PATCH as updateForm } from "@/app/api/admin/forms/[id]/route";
import { buildGovernmentFormSavePayload } from "@/lib/government-forms-save-payload";

const id = "1a04579d-9fe5-4b91-a92a-bc5d05e01702";
const context = { params: Promise.resolve({ id }) };

// Stored output of the sanitizer: inline CSS is preserved in normalized form.
const STYLED_HTML =
  '<h2 style="text-align:center;font-family:\'Times New Roman\', serif">FORM 25</h2><p style="text-align:justify">Entry permit application</p>';

const editorState = {
  department_name: "Immigration",
  department_slug: "",
  slug: "",
  title: "Form 25: Entry Permit",
  summary: "Apply for an entry permit.",
  form_code: "Form 25",
  content_html: STYLED_HTML,
  official_links: [
    {
      label: "Official PDF",
      url: "https://immigration.go.ke/forms/form-25.pdf",
    },
  ],
  is_published: true,
  sort_order: "3",
};

const query = {
  insert: vi.fn(),
  update: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
  maybeSingle: vi.fn(),
};
const from = vi.fn();

function request(method: "POST" | "PATCH", body: unknown) {
  return new NextRequest("https://www.citizenguide.ke/api/admin/forms", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const method of [query.insert, query.update, query.select, query.eq]) {
    method.mockReturnValue(query);
  }
  // Echo the written row back, as Supabase does with .select().single().
  query.single.mockImplementation(async () => {
    const inserted = query.insert.mock.calls.at(-1)?.[0] ?? {};
    return { data: { id, ...inserted }, error: null };
  });
  query.maybeSingle.mockImplementation(async () => {
    const updated = query.update.mock.calls.at(-1)?.[0] ?? {};
    return { data: { id, ...updated }, error: null };
  });
  from.mockReturnValue(query);
  gate.mockResolvedValue({ ok: true, supabase: { from } });
});

describe("government form save payload", () => {
  it("only contains writable fields accepted by the API", () => {
    const payload = buildGovernmentFormSavePayload(editorState);

    expect(Object.keys(payload).sort()).toEqual(
      [
        "content_html",
        "department_name",
        "department_slug",
        "form_code",
        "is_published",
        "official_links",
        "slug",
        "sort_order",
        "source_pdf_url",
        "source_url",
        "summary",
        "title",
      ].sort(),
    );
    expect(payload).not.toHaveProperty("is_fillable");
    expect(payload).not.toHaveProperty("sanitization_changed");
    expect(payload.department_slug).toBe("immigration");
    expect(payload.slug).toBe("form-25-entry-permit");
    expect(payload.sort_order).toBe(3);
  });
});

describe("government form create route", () => {
  it("creates a form from the editor payload and keeps inline styling", async () => {
    const response = await createForm(
      request("POST", buildGovernmentFormSavePayload(editorState)),
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(query.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Form 25: Entry Permit",
        is_fillable: false,
        sort_order: 3,
      }),
    );
    expect(query.insert.mock.calls[0][0]).not.toHaveProperty("sanitization_changed");
    expect(result.data.sanitization_changed).toBe(false);
    expect(result.data.preview_html).toContain("text-align:center");
    expect(result.data.preview_html).toContain("Times New Roman");
    expect(result.data.preview_html).toContain("text-align:justify");
    expect(result.data.content_html).toBe(STYLED_HTML);
  });

  it("still rejects is_fillable and sanitization_changed in request bodies", async () => {
    for (const extra of [{ is_fillable: false }, { sanitization_changed: false }]) {
      const response = await createForm(
        request("POST", {
          ...buildGovernmentFormSavePayload(editorState),
          ...extra,
        }),
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Request contains unsupported fields.",
      });
      expect(query.insert).not.toHaveBeenCalled();
    }
  });
});

describe("government form update route", () => {
  it("updates a form from the editor payload and keeps inline styling", async () => {
    const response = await updateForm(
      request("PATCH", buildGovernmentFormSavePayload(editorState)),
      context,
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(query.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Form 25: Entry Permit",
        is_fillable: false,
        content_html: STYLED_HTML,
      }),
    );
    expect(query.eq).toHaveBeenCalledWith("id", id);
    expect(result.data.sanitization_changed).toBe(false);
    expect(result.data.preview_html).toContain("text-align:center");
    expect(result.data.preview_html).toContain("text-align:justify");
  });

  it("reports sanitization_changed as response metadata when HTML is cleaned", async () => {
    const response = await updateForm(
      request("PATCH", {
        content_html: '<p style="color: #111;">Hello</p><script>alert(1)</script>',
      }),
      context,
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data.sanitization_changed).toBe(true);
    expect(result.data.preview_html).not.toContain("<script");
    expect(query.update.mock.calls[0][0]).not.toHaveProperty("sanitization_changed");
  });

  it("rejects unsupported fields on update without touching the database", async () => {
    const response = await updateForm(
      request("PATCH", {
        ...buildGovernmentFormSavePayload(editorState),
        is_fillable: false,
      }),
      context,
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Request contains unsupported fields.",
    });
    expect(query.update).not.toHaveBeenCalled();
  });
});
