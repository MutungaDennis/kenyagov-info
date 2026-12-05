
import { safeHtml } from "@/lib/safe-html";
import { createClient } from "@/lib/supabase/server";

type Props = {
  noticeId: string;
  html: string;
  noticeTitle: string | null;
  noticeNumber: number;
};

function escapeAttribute(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function markerRegex(id: string) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Global on purpose: one logical entity can have several fragments when
  // a Gazette name spans multiple printed lines/HTML blocks.
  return new RegExp(
    `<span\\s+[^>]*data-gazette-inline-link=["']${escaped}["'][^>]*>([\\s\\S]*?)<\\/span>`,
    "gi",
  );
}

function removeRepeatedHeadings(html: string, noticeTitle: string | null, noticeNumber: number) {
  const normalize = (value: string) =>
    value
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;|&#34;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase();
  const repeatedHeadings = new Set(
    [
      `gazette notice no. ${noticeNumber}`,
      `gazette notice no ${noticeNumber}`,
      noticeTitle,
    ]
      .filter(Boolean)
      .map((heading) => normalize(heading as string)),
  );

  return html.replace(/<h([1-6])\b[^>]*>[\s\S]*?<\/h\1>/gi, (heading) =>
    repeatedHeadings.has(normalize(heading)) ? "" : heading,
  );
}

export default async function GazetteLinkedContent({
  noticeId,
  html,
  noticeTitle,
  noticeNumber,
}: Props) {
  const supabase = await createClient();

  const { data: links } = await supabase
    .from("gazette_inline_links")
    .select(
      "id, link_type, leader_id, mca_id, institution_id, verification_status",
    )
    .eq("notice_id", noticeId)
    .eq("verification_status", "Verified");

  const rows = links || [];

  const leaderIds = Array.from(
    new Set(rows.map((row) => row.leader_id).filter(Boolean)),
  ) as string[];

  const mcaIds = Array.from(
    new Set(rows.map((row) => row.mca_id).filter(Boolean)),
  ) as string[];

  const institutionIds = Array.from(
    new Set(rows.map((row) => row.institution_id).filter(Boolean)),
  ) as string[];

  const [leaders, mcas, institutions] = await Promise.all([
    leaderIds.length
      ? supabase.from("leaders").select("id, slug").in("id", leaderIds)
      : Promise.resolve({ data: [] }),

    mcaIds.length
      ? supabase.from("mcas").select("id, slug").in("id", mcaIds)
      : Promise.resolve({ data: [] }),

    institutionIds.length
      ? supabase
          .from("institutions")
          .select("id, slug")
          .in("id", institutionIds)
      : Promise.resolve({ data: [] }),
  ]);

  type SlugRecord = { id: string; slug: string };

  const leaderMap = new Map(
    ((leaders.data || []) as SlugRecord[]).map((row) => [row.id, row.slug]),
  );

  const mcaMap = new Map(
    ((mcas.data || []) as SlugRecord[]).map((row) => [row.id, row.slug]),
  );

  const institutionMap = new Map(
    ((institutions.data || []) as SlugRecord[]).map((row) => [row.id, row.slug]),
  );

  let renderedHtml = removeRepeatedHeadings(html, noticeTitle, noticeNumber);

  for (const link of rows) {
    let href: string | null = null;

    if (link.link_type === "person") {
      const slug = link.leader_id
        ? leaderMap.get(link.leader_id)
        : link.mca_id
          ? mcaMap.get(link.mca_id)
          : null;

      if (slug) href = `/government/people/${slug}`;
    }

    if (link.link_type === "institution" && link.institution_id) {
      const slug = institutionMap.get(link.institution_id);
      if (slug) href = `/government/institutions/${slug}`;
    }

    if (!href) continue;

    const safeHref = escapeAttribute(href);

    renderedHtml = renderedHtml.replace(
      markerRegex(link.id),
      `<a class="govuk-link gazette-entity-link" href="${safeHref}">$1</a>`,
    );
  }

  const sanitizedHtml = safeHtml(renderedHtml).replace(
    /(<table\b[^>]*>[\s\S]*?<\/table>)/gi,
    '<div class="gazette-table-scroll" role="region" aria-label="Scrollable table in Gazette notice" tabindex="0">$1</div>',
  );

  return (
    <article
      id="gazette-notice-content"
      className="gazette-notice-content govuk-body-l govuk-!-font-size-19"
      style={{ lineHeight: "1.6" }}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
}
