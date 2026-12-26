import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tables: Record<string, { data: unknown[]; count?: number }> = {
  government_forms: {
    data: [
      {
        title: "Passport Application Form",
        department_name: "Immigration",
        department_slug: "immigration",
        slug: "passport-form",
        summary: "Official passport application form",
      },
    ],
  },
  documents: {
    data: [
      {
        title: "Kenya Vision 2030",
        slug: "vision-2030",
        summary: "Long-term development blueprint",
        publisher_text: "National Treasury",
      },
    ],
  },
  presidential_speeches: {
    data: [
      {
        title: "Jamhuri Day Address",
        slug: "jamhuri-day-2025",
        summary: "National address",
        speech_date: "2025-12-12",
      },
    ],
  },
  cabinet_briefs: {
    data: [
      {
        title: "Cabinet Dispatch",
        slug: "cabinet-dispatch-1",
        summary: "Key Cabinet decisions",
        brief_date: "2025-11-01",
      },
    ],
  },
  parliamentary_committees: {
    data: [
      {
        name: "Public Accounts Committee",
        slug: "public-accounts-committee",
        chamber: "National Assembly",
      },
    ],
  },
  institutions: {
    data: [
      {
        name: "Hustler Fund",
        slug: "hustler-fund",
        fund_levy_type: "Fund",
        temporary_body_type: null,
      },
    ],
    count: 1470,
  },
  political_parties: {
    data: [
      {
        name: "Sample Party",
        abbreviation: "SP",
        slug: "sample-party",
        status: "active",
      },
    ],
  },
  search_external_links: {
    data: [
      {
        title: "eCitizen",
        url: "https://accounts.ecitizen.go.ke/",
        description: "Official Kenyan government services portal",
        organisation: "Government of Kenya",
      },
    ],
  },
  education_schools: {
    data: [
      { slug: "alliance-high-school", updated_at: "2026-01-10T00:00:00Z" },
      { slug: "kenya-high&girls", updated_at: null },
    ],
    count: 25000,
  },
  leaders: { data: [], count: 592 },
  mcas: { data: [], count: 457 },
  wards: { data: [], count: 1450 },
};

function makeChain(table: string) {
  const entry = tables[table] ?? { data: [], count: 0 };
  const result = {
    data: entry.data,
    count: entry.count ?? entry.data.length,
    error: null,
  };
  const chain: Record<string, unknown> = {};
  const methods = [
    "select",
    "eq",
    "neq",
    "not",
    "or",
    "is",
    "order",
    "limit",
    "range",
  ];
  for (const method of methods) {
    chain[method] = () => chain;
  }
  chain.then = (resolve: (value: typeof result) => unknown) =>
    Promise.resolve(result).then(resolve);
  return chain;
}

vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    from: (table: string) => makeChain(table),
  }),
}));

vi.mock("@/lib/services/queries", () => ({
  getServiceDirectory: vi.fn().mockResolvedValue({
    services: [
      {
        slug: "apply-first-kenyan-passport",
        title: "Apply for a Kenyan passport",
        summary: "How to apply for your first Kenyan passport",
      },
    ],
  }),
}));

import robots from "@/app/robots";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { GET as getLlmsFullTxt } from "@/app/llms-full.txt/route";
import { GET as getSchoolsSitemap } from "@/app/schools-sitemap.xml/route";

describe("SEO and AI discovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("configures robots.txt for search engines, AI crawlers, and private API guards", () => {
    const config = robots();
    expect(config.sitemap).toEqual([
      "https://www.citizenguide.ke/sitemap.xml",
      "https://www.citizenguide.ke/schools-sitemap.xml",
    ]);

    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const aiRule = rules.find(
      (rule) =>
        Array.isArray(rule.userAgent) &&
        rule.userAgent.includes("GPTBot") &&
        rule.userAgent.includes("ClaudeBot") &&
        rule.userAgent.includes("PerplexityBot") &&
        rule.userAgent.includes("Googlebot"),
    );

    expect(aiRule).toBeDefined();
    expect(aiRule?.allow).toBe("/");
    expect(aiRule?.disallow).toEqual(
      expect.arrayContaining([
        "/studio",
        "/api/admin",
        "/api/revalidate",
        "/api/hansard",
        "/api/upload-iebc",
      ]),
    );
  });

  it("serves edge-cached llms.txt with public sections, services, and portals", async () => {
    const res = await getLlmsTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(res.headers.get("cache-control")).toContain("stale-if-error=86400");

    const text = await res.text();
    expect(text).toContain("# CitizenGuide.KE");
    expect(text).toContain("https://www.citizenguide.ke/llms-full.txt");
    expect(text).toContain("https://www.citizenguide.ke/schools-sitemap.xml");
    expect(text).toContain("https://www.citizenguide.ke/apply-first-kenyan-passport");
    expect(text).toContain("https://accounts.ecitizen.go.ke/");
    expect(text).not.toContain("/api/admin");
    expect(text).not.toContain("/cg-ke-");
  });

  it("serves edge-cached llms-full.txt covering all public content collections", async () => {
    const res = await getLlmsFullTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");

    const text = await res.text();
    expect(text).toContain("592 published profiles");
    expect(text).toContain("25,000 published public schools");
    expect(text).toContain("https://www.citizenguide.ke/forms/immigration/passport-form");
    expect(text).toContain("https://www.citizenguide.ke/documents/vision-2030");
    expect(text).toContain("https://www.citizenguide.ke/government/cabinet/briefs/cabinet-dispatch-1");
    expect(text).toContain("https://www.citizenguide.ke/government/presidency/speeches/jamhuri-day-2025");
    expect(text).toContain("https://www.citizenguide.ke/government/funds-levies/hustler-fund");
    expect(text).toContain("https://www.citizenguide.ke/government/legislature/committees/public-accounts-committee");
    expect(text).toContain("https://www.citizenguide.ke/elections/political-parties/sample-party");
  });

  it("serves a chunked schools sitemap index and XML-escaped urlset pages", async () => {
    const indexRes = await getSchoolsSitemap(
      new NextRequest("https://www.citizenguide.ke/schools-sitemap.xml"),
    );
    expect(indexRes.status).toBe(200);
    expect(indexRes.headers.get("content-type")).toContain("application/xml");
    expect(indexRes.headers.get("cache-control")).toContain("s-maxage=86400");

    const indexXml = await indexRes.text();
    expect(indexXml).toContain("<sitemapindex");
    expect(indexXml).toContain("schools-sitemap.xml?page=1");
    expect(indexXml).toContain("schools-sitemap.xml?page=3");

    const pageRes = await getSchoolsSitemap(
      new NextRequest("https://www.citizenguide.ke/schools-sitemap.xml?page=1"),
    );
    expect(pageRes.status).toBe(200);
    const pageXml = await pageRes.text();
    expect(pageXml).toContain("<urlset");
    expect(pageXml).toContain(
      "https://www.citizenguide.ke/government/institutions/alliance-high-school",
    );
    expect(pageXml).toContain(
      "https://www.citizenguide.ke/government/institutions/kenya-high%26girls",
    );

    const badRes = await getSchoolsSitemap(
      new NextRequest("https://www.citizenguide.ke/schools-sitemap.xml?page=0"),
    );
    expect(badRes.status).toBe(400);
  });
});
