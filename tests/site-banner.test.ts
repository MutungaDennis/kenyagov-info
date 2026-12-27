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
import { PUT } from "@/app/api/admin/site-banner/route";
import {
  parseSiteBannerConfig,
  parseSiteBannerRow,
} from "@/lib/site-banner-schema";

const USER_ID = "9b90f8ad-4a87-4d1e-8a65-2bd7e2c0f2a1";
const ENDPOINT = "https://www.citizenguide.ke/api/admin/site-banner";

const query = {
  upsert: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
};
const from = vi.fn();

function saveRequest(body: unknown, origin = "https://www.citizenguide.ke") {
  return new NextRequest(ENDPOINT, {
    method: "PUT",
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  query.upsert.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.single.mockImplementation(async () => {
    const payload = query.upsert.mock.calls.at(-1)?.[0] ?? {};
    return { data: payload, error: null };
  });
  from.mockReturnValue(query);
  gate.mockResolvedValue({
    ok: true,
    user: { id: USER_ID },
    supabase: { from },
  });
});

describe("site banner validation", () => {
  it("normalizes banner text and trims the tag", () => {
    const result = parseSiteBannerConfig({
      enabled: true,
      tag: " Beta ",
      message: "  This is an independent site.\n  Your feedback helps.  ",
      linkLabel: " Give feedback ",
      linkUrl: " /feedback ",
    });

    expect(result).toEqual({
      success: true,
      data: {
        enabled: true,
        tag: "Beta",
        message: "This is an independent site. Your feedback helps.",
        linkLabel: "Give feedback",
        linkUrl: "/feedback",
      },
    });
  });

  it("requires text, paired link fields and a safe link address", () => {
    const base = {
      enabled: true,
      tag: "Beta",
      message: "A notice",
      linkLabel: "",
      linkUrl: "",
    };

    expect(parseSiteBannerConfig({ ...base, message: "   " }).success).toBe(false);
    expect(parseSiteBannerConfig({ ...base, linkLabel: "Read more" }).success).toBe(false);
    expect(
      parseSiteBannerConfig({ ...base, linkLabel: "Bad", linkUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
    expect(
      parseSiteBannerConfig({ ...base, linkLabel: "Bad", linkUrl: "//evil.example" }).success,
    ).toBe(false);
  });

  it("maps saved rows, dropping invalid links and disabled defaults", () => {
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

    const invalid = parseSiteBannerRow({
      enabled: true,
      tag: "Beta",
      message: "Notice",
      link_label: "Bad",
      link_url: "javascript:alert(1)",
    });
    expect(invalid.enabled).toBe(true);
    expect(invalid.linkLabel).toBe("");
    expect(invalid.linkUrl).toBe("");

    expect(parseSiteBannerRow(null).enabled).toBe(false);
  });
});

describe("site banner admin API", () => {
  it("saves the banner and refreshes the cached site layout", async () => {
    const response = await PUT(
      saveRequest({
        enabled: true,
        tag: "Beta",
        message: "This is an independent new website.",
        linkLabel: "Feedback",
        linkUrl: "/feedback",
      }),
    );

    expect(response.status).toBe(200);
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 1,
        enabled: true,
        tag: "Beta",
        message: "This is an independent new website.",
        link_label: "Feedback",
        link_url: "/feedback",
        updated_by: USER_ID,
      }),
      { onConflict: "id" },
    );
    expect(revalidateTagMock).toHaveBeenCalledWith("site-banner", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
    expect(await response.json()).toMatchObject({
      config: { enabled: true, tag: "Beta", linkUrl: "/feedback" },
    });
  });

  it("turns the banner off and stores empty optional fields as null", async () => {
    const response = await PUT(
      saveRequest({
        enabled: false,
        tag: "",
        message: "Keep this text for later.",
        linkLabel: "",
        linkUrl: "",
      }),
    );

    expect(response.status).toBe(200);
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false, tag: null, link_label: null, link_url: null }),
      { onConflict: "id" },
    );
  });

  it("rejects unauthenticated, cross-origin and invalid requests before writing", async () => {
    gate.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await PUT(saveRequest({}))).status).toBe(401);

    const crossOrigin = await PUT(
      saveRequest(
        { enabled: true, tag: "", message: "Hi", linkLabel: "", linkUrl: "" },
        "https://evil.example",
      ),
    );
    expect(crossOrigin.status).toBe(403);

    const invalid = await PUT(
      saveRequest({ enabled: true, tag: "", message: "Hi", linkLabel: "Link", linkUrl: "" }),
    );
    expect(invalid.status).toBe(400);
    expect(query.upsert).not.toHaveBeenCalled();
  });

  it("explains when the site_banner table is missing", async () => {
    query.single.mockResolvedValueOnce({
      data: null,
      error: { code: "42P01", message: "relation site_banner does not exist" },
    });

    const response = await PUT(
      saveRequest({ enabled: true, tag: "", message: "Hi", linkLabel: "", linkUrl: "" }),
    );

    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("SQL migration");
  });
});
