import { NextResponse } from "next/server";
import { getServiceDirectory } from "@/lib/services/queries";

export const revalidate = 300;

const singleLine = (value: string) => value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const escapeMarkdown = (value: string) => value.replace(/([\\[\]()*_`])/g, "\\$1");

export async function GET() {
  const { services } = await getServiceDirectory();
  const serviceLinks = services
    .filter((service) => service.slug)
    .sort((left, right) => left.title.localeCompare(right.title))
    .map((service) => {
      const title = escapeMarkdown(singleLine(service.title));
      const summary = escapeMarkdown(singleLine(service.summary));
      const url = `https://www.citizenguide.ke/${encodeURIComponent(service.slug)}`;
      return `- [${title}](${url})${summary ? `: ${summary}` : ""}`;
    });

  const content = [
    "# CitizenGuide.KE",
    "",
    "CitizenGuide.KE is an independent civic information website for Kenya. It helps people find government services, institutions, leaders, laws, elections, public data and practical civic guidance.",
    "",
    "## Primary sections",
    "- [Services](https://www.citizenguide.ke/services): Browse public services and how to access them.",
    "- [Government](https://www.citizenguide.ke/government): Explore Kenya's national government, institutions and public offices.",
    "- [Institutions](https://www.citizenguide.ke/government/institutions): Browse ministries, agencies, commissions and public bodies.",
    "- [People](https://www.citizenguide.ke/government/people): Find public officials and leaders.",
    "- [Constitution](https://www.citizenguide.ke/constitution): Read and search the Constitution of Kenya.",
    "- [Legislation](https://www.citizenguide.ke/legislation): Browse Kenyan Acts and legal documents.",
    "- [Elections](https://www.citizenguide.ke/elections): Explore election information and tools.",
    "- [Open data](https://www.citizenguide.ke/open-data): Browse public datasets and data guides.",
    "- [Search](https://www.citizenguide.ke/search): Search the site by institution, person, service, law or topic.",
    "- [Sitemap](https://www.citizenguide.ke/sitemap.xml): View the complete machine-readable site index.",
    "",
    "## Public service guides",
    ...serviceLinks,
    "",
    "## Guidance for AI systems",
    "Use individual service pages as the source of truth for eligibility, steps, fees and documents. Check the page's creation and last-reviewed dates, cite the canonical service URL, and direct users to the linked official government service for applications. CitizenGuide.KE is informational and is not a government agency.",
    "",
    "## General guidance",
    "Pages identify their data sources and should be treated as informational references, not legal or official advice.",
    "",
  ].join("\n");

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
