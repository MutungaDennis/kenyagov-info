import { NextResponse } from "next/server";
import { getServiceDirectory } from "@/lib/services/queries";
import { buildEdgeCacheHeaders } from "@/lib/search/cache-key";
import { SITE_URL } from "@/lib/seo";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 3600;

const singleLine = (value: string | null | undefined) =>
  (value || "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const escapeMarkdown = (value: string) =>
  value.replace(/([\\[\]()*_`])/g, "\\$1");

function formatLink(
  title: string,
  url: string,
  summary?: string | null,
): string {
  const cleanTitle = escapeMarkdown(singleLine(title));
  const cleanSummary = escapeMarkdown(singleLine(summary).slice(0, 220));
  return `- [${cleanTitle}](${url})${cleanSummary ? `: ${cleanSummary}` : ""}`;
}

export async function GET() {
  const supabase = createPublicClient();

  const [
    serviceDir,
    formsRes,
    docsRes,
    speechesRes,
    briefsRes,
    committeesRes,
    fundsRes,
    tempBodiesRes,
    partiesRes,
    externalLinksRes,
    leadersCountRes,
    mcasCountRes,
    institutionsCountRes,
    wardsCountRes,
    schoolsCountRes,
  ] = await Promise.allSettled([
    getServiceDirectory(),
    supabase
      .from("government_forms")
      .select("title, department_name, department_slug, slug, summary")
      .eq("is_published", true)
      .order("department_name", { ascending: true })
      .order("title", { ascending: true })
      .limit(500),
    supabase
      .from("documents")
      .select("title, slug, summary, publisher_text")
      .not("published_at", "is", null)
      .neq("status", "Draft")
      .order("publication_date", { ascending: false, nullsFirst: false })
      .limit(500),
    supabase
      .from("presidential_speeches")
      .select("title, slug, summary, speech_date")
      .eq("is_published", true)
      .order("speech_date", { ascending: false, nullsFirst: false })
      .limit(300),
    supabase
      .from("cabinet_briefs")
      .select("title, slug, summary, brief_date")
      .eq("is_published", true)
      .order("brief_date", { ascending: false, nullsFirst: false })
      .limit(200),
    supabase
      .from("parliamentary_committees")
      .select("name, slug, chamber")
      .eq("is_published", true)
      .order("name", { ascending: true })
      .limit(300),
    supabase
      .from("institutions")
      .select("name, slug, fund_levy_type")
      .eq("is_active", true)
      .eq("record_kind", "fund_levy")
      .order("name", { ascending: true })
      .limit(300),
    supabase
      .from("institutions")
      .select("name, slug, temporary_body_type")
      .eq("is_active", true)
      .eq("record_kind", "temporary_body")
      .order("name", { ascending: true })
      .limit(200),
    supabase
      .from("political_parties")
      .select("name, abbreviation, slug, status")
      .not("slug", "is", null)
      .order("name", { ascending: true })
      .limit(300),
    supabase
      .from("search_external_links")
      .select("title, url, description, organisation")
      .eq("is_active", true)
      .order("popularity_boost", { ascending: false })
      .limit(50),
    supabase
      .from("leaders")
      .select("id", { count: "exact", head: true })
      .or("is_active.eq.true,status.neq.Active"),
    supabase
      .from("mcas")
      .select("id", { count: "exact", head: true })
      .neq("status", "Unpublished"),
    supabase
      .from("institutions")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("record_kind", "institution"),
    supabase.from("wards").select("id", { count: "exact", head: true }),
    supabase
      .from("education_schools")
      .select("id", { count: "exact", head: true })
      .eq("ownership", "public")
      .eq("is_published", true)
      .not("slug", "is", null),
  ]);

  const services =
    serviceDir.status === "fulfilled"
      ? serviceDir.value.services.filter((s) => s.slug).sort((a, b) => a.title.localeCompare(b.title))
      : [];
  const forms = formsRes.status === "fulfilled" ? formsRes.value.data ?? [] : [];
  const docs = docsRes.status === "fulfilled" ? docsRes.value.data ?? [] : [];
  const speeches = speechesRes.status === "fulfilled" ? speechesRes.value.data ?? [] : [];
  const briefs = briefsRes.status === "fulfilled" ? briefsRes.value.data ?? [] : [];
  const committees = committeesRes.status === "fulfilled" ? committeesRes.value.data ?? [] : [];
  const funds = fundsRes.status === "fulfilled" ? fundsRes.value.data ?? [] : [];
  const tempBodies = tempBodiesRes.status === "fulfilled" ? tempBodiesRes.value.data ?? [] : [];
  const parties = partiesRes.status === "fulfilled" ? partiesRes.value.data ?? [] : [];
  const externalLinks =
    externalLinksRes.status === "fulfilled" ? externalLinksRes.value.data ?? [] : [];

  const leadersCount = leadersCountRes.status === "fulfilled" ? leadersCountRes.value.count : null;
  const mcasCount = mcasCountRes.status === "fulfilled" ? mcasCountRes.value.count : null;
  const institutionsCount =
    institutionsCountRes.status === "fulfilled" ? institutionsCountRes.value.count : null;
  const wardsCount = wardsCountRes.status === "fulfilled" ? wardsCountRes.value.count : null;
  const schoolsCount = schoolsCountRes.status === "fulfilled" ? schoolsCountRes.value.count : null;

  const lines: string[] = [
    "# CitizenGuide.KE — Full Public Index",
    "",
    "> Complete AI-readable directory of publicly managed CitizenGuide.KE content. Restricted admin, auth, draft and webhook endpoints are excluded.",
    "",
    "## Large directory entry points",
    `- [Public officials and leaders](${SITE_URL}/government/people): ${leadersCount != null ? `${leadersCount.toLocaleString("en-KE")} published profiles` : "MPs, Senators, Governors, Cabinet Secretaries, Principal Secretaries and national officials"}.`,
    `- [Members of County Assembly (MCAs)](${SITE_URL}/government/counties/wards/mcas): ${mcasCount != null ? `${mcasCount.toLocaleString("en-KE")} published MCA profiles` : "Published ward representatives across Kenya"}.`,
    `- [Government institutions](${SITE_URL}/government/institutions): ${institutionsCount != null ? `${institutionsCount.toLocaleString("en-KE")} active institutions` : "Ministries, agencies, commissions, corporations and county governments"}.`,
    `- [Wards of Kenya](${SITE_URL}/government/counties/wards): ${wardsCount != null ? `${wardsCount.toLocaleString("en-KE")} wards` : "Ward profiles across all 47 counties"}.`,
    `- [Public schools](${SITE_URL}/schools-sitemap.xml): ${schoolsCount != null ? `${schoolsCount.toLocaleString("en-KE")} published public schools` : "Published public primary, junior and secondary schools"} (individual pages live under \`/government/institutions/[slug]\`).`,
    `- [Main XML sitemap](${SITE_URL}/sitemap.xml)`,
    `- [Compact llms.txt](${SITE_URL}/llms.txt)`,
    "",
  ];

  if (services.length > 0) {
    lines.push(
      `## Public services (${services.length})`,
      ...services.map((s) =>
        formatLink(s.title, `${SITE_URL}/${encodeURIComponent(s.slug)}`, s.summary),
      ),
      "",
    );
  }

  if (externalLinks.length > 0) {
    lines.push(
      `## Official external Kenyan portals (${externalLinks.length})`,
      ...externalLinks.map((p) =>
        formatLink(
          p.organisation ? `${p.title} (${p.organisation})` : p.title,
          p.url,
          p.description,
        ),
      ),
      "",
    );
  }

  if (forms.length > 0) {
    lines.push(
      `## Government forms (${forms.length})`,
      ...forms.map((f) =>
        formatLink(
          `${f.title} (${f.department_name})`,
          `${SITE_URL}/forms/${encodeURIComponent(f.department_slug)}/${encodeURIComponent(f.slug)}`,
          f.summary,
        ),
      ),
      "",
    );
  }

  if (docs.length > 0) {
    lines.push(
      `## Government documents (${docs.length})`,
      ...docs.map((d) =>
        formatLink(
          d.publisher_text ? `${d.title} — ${d.publisher_text}` : d.title,
          `${SITE_URL}/documents/${encodeURIComponent(d.slug)}`,
          d.summary,
        ),
      ),
      "",
    );
  }

  if (briefs.length > 0) {
    lines.push(
      `## Cabinet briefs (${briefs.length})`,
      ...briefs.map((b) =>
        formatLink(
          b.brief_date ? `${b.title} (${b.brief_date})` : b.title,
          `${SITE_URL}/government/cabinet/briefs/${encodeURIComponent(b.slug)}`,
          b.summary,
        ),
      ),
      "",
    );
  }

  if (speeches.length > 0) {
    lines.push(
      `## Presidential speeches and communiqués (${speeches.length})`,
      ...speeches.map((s) =>
        formatLink(
          s.speech_date ? `${s.title} (${s.speech_date})` : s.title,
          `${SITE_URL}/government/presidency/speeches/${encodeURIComponent(s.slug)}`,
          s.summary,
        ),
      ),
      "",
    );
  }

  if (funds.length > 0) {
    lines.push(
      `## Funds, levies and schemes (${funds.length})`,
      ...funds.map((f) =>
        formatLink(
          f.fund_levy_type ? `${f.name} (${f.fund_levy_type})` : f.name,
          `${SITE_URL}/government/funds-levies/${encodeURIComponent(f.slug)}`,
        ),
      ),
      "",
    );
  }

  if (tempBodies.length > 0) {
    lines.push(
      `## Temporary bodies (${tempBodies.length})`,
      ...tempBodies.map((t) =>
        formatLink(
          t.temporary_body_type ? `${t.name} (${t.temporary_body_type})` : t.name,
          `${SITE_URL}/government/temporary-bodies/${encodeURIComponent(t.slug)}`,
        ),
      ),
      "",
    );
  }

  if (committees.length > 0) {
    lines.push(
      `## Parliamentary committees (${committees.length})`,
      ...committees.map((c) =>
        formatLink(
          c.chamber ? `${c.name} (${c.chamber})` : c.name,
          `${SITE_URL}/government/legislature/committees/${encodeURIComponent(c.slug)}`,
        ),
      ),
      "",
    );
  }

  if (parties.length > 0) {
    lines.push(
      `## Registered political parties (${parties.length})`,
      ...parties.map((p) => {
        const label = p.abbreviation ? `${p.name} (${p.abbreviation})` : p.name;
        const note =
          p.status && p.status.toLowerCase() !== "active" ? p.status : undefined;
        return formatLink(
          label,
          `${SITE_URL}/elections/political-parties/${encodeURIComponent(p.slug)}`,
          note,
        );
      }),
      "",
    );
  }

  lines.push(
    "## Attribution and usage",
    "CitizenGuide.KE is an independent civic information guide for Kenya and is not a government agency. Always cite the canonical page URL and verify official filings against linked Government of Kenya sources.",
    "",
  );

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      ...buildEdgeCacheHeaders(["llms", "services", "documents", "search"]),
    },
  });
}
