import { beforeEach, describe, expect, it, vi } from "vitest";

const gate = vi.hoisted(() => vi.fn());
const revalidateTagMock = vi.hoisted(() => vi.fn());
const revalidatePathMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/admin-api", () => ({ requireAdminApi: gate }));
vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
  revalidatePath: revalidatePathMock,
  unstable_cache: (fn: unknown) => fn,
}));

import { NextRequest, NextResponse } from "next/server";
import {
  DELETE,
  PATCH,
  POST,
  PUT,
} from "@/app/api/admin/site-banner/route";
import {
  parseSiteBannerAdminRow,
  parseSiteBannerInput,
  parseSiteBannerRow,
} from "@/lib/site-banner-schema";

const USER_ID = "9b90f8ad-4a87-4d1e-8a65-2bd7e2c0f2a1";
const ORIGIN = "https://www.citizenguide.ke";
const ENDPOINT = `${ORIGIN}/api/admin/site-banner`;

const BANNER_ONE = "11111111-1111-4111-8111-111111111111";
const BANNER_TWO = "22222222-2222-4222-8222-222222222222";

type BannerRow = {
  id: string;
  name: string;
  enabled: boolean;
  tag: string | null;
  message: string;
  link_label: string | null;
  link_url: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

type QueryError = { code?: string; message: string };
type QueryResult = { data: unknown; error: QueryError | null };

let forcedError: QueryError | null = null;

function makeRow(overrides: Partial<BannerRow> = {}): BannerRow {
  return {
    id: BANNER_ONE,
    name: "Beta notice",
    enabled: false,
    tag: "Beta",
    message: "This is an independent new website.",
    link_label: "Give feedback",
    link_url: "/feedback",
    created_at: "2026-12-27T08:00:00.000Z",
    updated_at: "2026-12-27T08:00:00.000Z",
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

function uniqueViolation(): QueryResult {
  return {
    data: null,
    error: { code: "23505", message: "duplicate key value violates unique constraint" },
  };
}

class FakeBannerTable {
  rows: BannerRow[];
  private nextId = 3;

  constructor(initial: BannerRow[]) {
    this.rows = initial.map((row) => ({ ...row }));
  }

  client() {
    return { from: (table: string) => new FakeQuery(this, table) };
  }

  nextBannerId() {
    const suffix = String(this.nextId++).padStart(12, "0");
    return `33333333-3333-4333-8333-${suffix}`;
  }
}

class FakeQuery implements PromiseLike<QueryResult> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private payload: Record<string, unknown> | null = null;
  private filters: Array<(row: BannerRow) => boolean> = [];
  private orderBy: { column: keyof BannerRow; ascending: boolean } | null = null;
  private maxRows: number | null = null;
  private single = false;
  private returning = false;

  constructor(
    private readonly table: FakeBannerTable,
    private readonly tableName: string,
  ) {}

  select() {
    if (this.op === "update" || this.op === "delete") this.returning = true;
    return this;
  }

  insert(payload: Record<string, unknown>) {
    this.op = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: Record<string, unknown>) {
    this.op = "update";
    this.payload = payload;
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(column: keyof BannerRow, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  neq(column: keyof BannerRow, value: unknown) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderBy = {
      column: column as keyof BannerRow,
      ascending: options?.ascending !== false,
    };
    return this;
  }

  limit(count: number) {
    this.maxRows = count;
    return this;
  }

  maybeSingle() {
    this.single = true;
    return this;
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }

  private matches(row: BannerRow) {
    return this.filters.every((filter) => filter(row));
  }

  private manyOrSingle(rows: BannerRow[]) {
    if (!this.returning) return null;
    return this.single
      ? rows[0]
        ? { ...rows[0] }
        : null
      : rows.map((row) => ({ ...row }));
  }

  private execute(): QueryResult {
    if (this.tableName !== "site_banners") {
      return {
        data: null,
        error: { code: "42P01", message: `relation ${this.tableName} does not exist` },
      };
    }

    if (forcedError) {
      const error = forcedError;
      forcedError = null;
      return { data: null, error };
    }

    if (this.op === "select") {
      let rows = this.table.rows.filter((row) => this.matches(row));
      if (this.orderBy) {
        const { column, ascending } = this.orderBy;
        rows = [...rows].sort((a, b) => {
          const left = String(a[column] ?? "");
          const right = String(b[column] ?? "");
          return ascending
            ? left.localeCompare(right)
            : right.localeCompare(left);
        });
      }
      if (this.maxRows !== null) rows = rows.slice(0, this.maxRows);
      return {
        data: this.single ? (rows[0] ?? null) : rows.map((row) => ({ ...row })),
        error: null,
      };
    }

    if (this.op === "insert") {
      const now = new Date().toISOString();
      const payload = this.payload ?? {};
      const row: BannerRow = {
        id: this.table.nextBannerId(),
        name: String(payload.name ?? ""),
        enabled: payload.enabled === true,
        tag: (payload.tag as string | null | undefined) ?? null,
        message: String(payload.message ?? ""),
        link_label: (payload.link_label as string | null | undefined) ?? null,
        link_url: (payload.link_url as string | null | undefined) ?? null,
        created_at: now,
        updated_at: String(payload.updated_at ?? now),
        created_by: (payload.created_by as string | null | undefined) ?? null,
        updated_by: (payload.updated_by as string | null | undefined) ?? null,
      };
      if (row.enabled && this.table.rows.some((existing) => existing.enabled)) {
        return uniqueViolation();
      }
      this.table.rows.push(row);
      return { data: this.manyOrSingle([row]), error: null };
    }

    const matched = this.table.rows.filter((row) => this.matches(row));

    if (this.op === "update") {
      const payload = this.payload ?? {};
      if (
        payload.enabled === true &&
        this.table.rows.some(
          (row) => row.enabled && !matched.includes(row),
        )
      ) {
        return uniqueViolation();
      }
      for (const row of matched) Object.assign(row, payload);
      return { data: this.manyOrSingle(matched), error: null };
    }

    this.table.rows = this.table.rows.filter((row) => !matched.includes(row));
    return { data: this.manyOrSingle(matched), error: null };
  }
}

let banners: FakeBannerTable;

function adminRequest(
  method: string,
  body?: unknown,
  options: { origin?: string; url?: string } = {},
) {
  const headers: Record<string, string> = {
    origin: options.origin ?? ORIGIN,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  return new NextRequest(options.url ?? ENDPOINT, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function bannerPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Service update",
    enabled: true,
    tag: "Update",
    message: "New opening hours start today.",
    linkLabel: "",
    linkUrl: "",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  forcedError = null;
  banners = new FakeBannerTable([
    makeRow({ id: BANNER_ONE, name: "Beta notice", enabled: true }),
    makeRow({
      id: BANNER_TWO,
      name: "Service update",
      enabled: false,
      tag: "Update",
      message: "New opening hours start today.",
      link_label: null,
      link_url: null,
    }),
  ]);
  gate.mockResolvedValue({
    ok: true,
    user: { id: USER_ID },
    supabase: banners.client(),
  });
});

describe("site banner validation", () => {
  it("normalizes banner input and trims fields", () => {
    const result = parseSiteBannerInput({
      name: "  Beta   notice ",
      enabled: true,
      tag: " Beta ",
      message: "  This is an independent site.\n  Your feedback helps.  ",
      linkLabel: " Give feedback ",
      linkUrl: " /feedback ",
    });

    expect(result).toEqual({
      success: true,
      data: {
        name: "Beta notice",
        enabled: true,
        tag: "Beta",
        message: "This is an independent site. Your feedback helps.",
        linkLabel: "Give feedback",
        linkUrl: "/feedback",
      },
    });
  });

  it("requires a name, text, paired links and a safe link address", () => {
    const base = bannerPayload();

    expect(parseSiteBannerInput({ ...base, name: "   " }).success).toBe(false);
    expect(parseSiteBannerInput({ ...base, message: "   " }).success).toBe(false);
    expect(
      parseSiteBannerInput({ ...base, enabled: false, message: "" }).success,
    ).toBe(false);
    expect(parseSiteBannerInput({ ...base, linkLabel: "Read more" }).success).toBe(
      false,
    );
    expect(
      parseSiteBannerInput({
        ...base,
        linkLabel: "Bad",
        linkUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
    expect(
      parseSiteBannerInput({ ...base, linkLabel: "Bad", linkUrl: "//evil.example" }).success,
    ).toBe(false);
  });

  it("maps public and admin rows, dropping invalid links", () => {
    expect(
      parseSiteBannerRow({
        enabled: true,
        tag: "Advert",
        message: "Public notice",
        link_label: "Read more",
        link_url: "https://example.org/notice",
      }),
    ).toEqual({
      enabled: true,
      tag: "Advert",
      message: "Public notice",
      linkLabel: "Read more",
      linkUrl: "https://example.org/notice",
    });

    const invalidLink = parseSiteBannerRow({
      enabled: true,
      tag: "Beta",
      message: "Notice",
      link_label: "Bad",
      link_url: "javascript:alert(1)",
    });
    expect(invalidLink.enabled).toBe(true);
    expect(invalidLink.linkLabel).toBe("");
    expect(invalidLink.linkUrl).toBe("");

    expect(parseSiteBannerRow(null).enabled).toBe(false);
    expect(parseSiteBannerRow({ enabled: true, message: "  " }).enabled).toBe(false);

    expect(
      parseSiteBannerAdminRow(makeRow({ enabled: true, name: "  Beta notice  " })),
    ).toMatchObject({ id: BANNER_ONE, name: "Beta notice", enabled: true });
    expect(parseSiteBannerAdminRow(makeRow({ id: "not-a-uuid" }))).toBeNull();
    expect(
      parseSiteBannerAdminRow(makeRow({ enabled: true, message: " " })),
    ).toBeNull();
  });
});

describe("site banner admin API", () => {
  it("creates a hidden banner without disturbing the one showing", async () => {
    const response = await POST(
      adminRequest("POST", bannerPayload({ name: "Advert", enabled: false })),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.banners).toHaveLength(3);
    expect(
      body.banners.find((banner: { name: string }) => banner.name === "Advert"),
    ).toMatchObject({
      name: "Advert",
      enabled: false,
      message: "New opening hours start today.",
    });
    expect(
      banners.rows.find((row) => row.id === BANNER_ONE)?.enabled,
    ).toBe(true);
    expect(revalidateTagMock).toHaveBeenCalledWith("site-banner", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
  });

  it("creates a banner that is switched on and turns the previous one off", async () => {
    const response = await POST(
      adminRequest(
        "POST",
        bannerPayload({ name: "Advert", message: "Public notice" }),
      ),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    const enabled = body.banners.filter(
      (banner: { enabled: boolean }) => banner.enabled,
    );
    expect(enabled).toHaveLength(1);
    expect(enabled[0].name).toBe("Advert");
    expect(
      banners.rows.find((row) => row.id === BANNER_ONE)?.enabled,
    ).toBe(false);
  });

  it("updates a banner and enforces a single showing banner", async () => {
    const response = await PUT(
      adminRequest("PUT", {
        id: BANNER_TWO,
        ...bannerPayload({ name: "Service update", enabled: true }),
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(
      body.banners.filter((banner: { enabled: boolean }) => banner.enabled),
    ).toEqual([
      expect.objectContaining({ id: BANNER_TWO, name: "Service update" }),
    ]);
    expect(
      banners.rows.find((row) => row.id === BANNER_ONE)?.enabled,
    ).toBe(false);
    expect(banners.rows.find((row) => row.id === BANNER_TWO)?.updated_by).toBe(
      USER_ID,
    );
  });

  it("switches banners on and off and leaves no banner showing when switched off", async () => {
    const switchedOn = await PATCH(
      adminRequest("PATCH", { id: BANNER_TWO, enabled: true }),
    );
    expect(switchedOn.status).toBe(200);
    let body = await switchedOn.json();
    expect(
      body.banners.filter((banner: { enabled: boolean }) => banner.enabled).map(
        (banner: { id: string }) => banner.id,
      ),
    ).toEqual([BANNER_TWO]);

    const switchedOff = await PATCH(
      adminRequest("PATCH", { id: BANNER_TWO, enabled: false }),
    );
    expect(switchedOff.status).toBe(200);
    body = await switchedOff.json();
    expect(
      body.banners.filter((banner: { enabled: boolean }) => banner.enabled),
    ).toEqual([]);
  });

  it("refuses to switch on a banner that has no text", async () => {
    banners = new FakeBannerTable([
      makeRow({ id: BANNER_ONE, enabled: false, message: "   " }),
    ]);
    gate.mockResolvedValue({
      ok: true,
      user: { id: USER_ID },
      supabase: banners.client(),
    });

    const response = await PATCH(
      adminRequest("PATCH", { id: BANNER_ONE, enabled: true }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Add banner text");
    expect(banners.rows[0].enabled).toBe(false);
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it("deletes a banner and reports when nothing is left showing", async () => {
    const response = await DELETE(
      adminRequest("DELETE", undefined, {
        url: `${ENDPOINT}?id=${BANNER_ONE}`,
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.banners.map((banner: { id: string }) => banner.id)).toEqual([
      BANNER_TWO,
    ]);
    expect(banners.rows.some((row) => row.enabled)).toBe(false);
  });

  it("rejects unauthenticated, cross-origin and invalid requests before writing", async () => {
    gate.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await POST(adminRequest("POST", bannerPayload()))).status).toBe(401);

    const crossOrigin = await POST(
      adminRequest("POST", bannerPayload(), { origin: "https://evil.example" }),
    );
    expect(crossOrigin.status).toBe(403);

    const missingText = await PUT(
      adminRequest("PUT", {
        id: BANNER_TWO,
        ...bannerPayload({ enabled: true, message: "   " }),
      }),
    );
    expect(missingText.status).toBe(400);
    expect(banners.rows.find((row) => row.id === BANNER_TWO)?.message).toBe(
      "New opening hours start today.",
    );
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it("explains when the site_banners table is missing", async () => {
    forcedError = {
      code: "42P01",
      message: "relation site_banners does not exist",
    };

    const response = await POST(adminRequest("POST", bannerPayload()));

    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("SQL migration");
  });

  it("returns a conflict when a racing update enables a second banner", async () => {
    forcedError = {
      code: "23505",
      message: "duplicate key value violates unique constraint",
    };

    const response = await PATCH(
      adminRequest("PATCH", { id: BANNER_TWO, enabled: true }),
    );

    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Reload the page");
  });
});
