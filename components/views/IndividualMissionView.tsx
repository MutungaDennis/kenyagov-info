// components/views/IndividualMissionView.tsx (Part 1 of 3)
"use client";

import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import { generateBreadcrumbs } from "@/lib/breadcrumbs";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";
import styles from "./individual-mission-view.module.css";
import MissionContactInfo from "@/components/views/MissionContactInfo";

// Universal utility mapping ISO country handles directly to clean Kenyan presentation records
const ISO_COUNTRY_MAP: Record<string, string> = {
  LY: "Libya",
  NE: "Niger",
  EH: "Saharawi Republic / Western Sahara",
  TN: "Tunisia",
  DZ: "Algeria",
  AU: "Australia",
  KE: "Kenya",
  NZ: "New Zealand",
  FJ: "Fiji",
  KI: "Kiribati",
  NR: "Nauru",
  PG: "Papua New Guinea",
  WS: "Samoa",
  TL: "Timor-Leste",
  VU: "Vanuatu",
  BE: "Belgium",
LU: "Luxembourg",
EU: "European Union",
BB: "Barbados",
  DO: "Dominican Republic",
  HT: "Haiti",
  GY: "Guyana",
  CU: "Cuba",
  JM: "Jamaica",
    AG: "Antigua and Barbuda",
    BS: "Bahamas",
    DM: "Dominica",
    GD: "Grenada",
    KN: "Saint Kitts and Nevis",
    LC: "Saint Lucia",
    VC: "Saint Vincent and the Grenadines",
      CF: "Central African Republic",
  CG: "Congo-Brazzaville",
  GA: "Gabon",
  CD: "Democratic Republic of the Congo",
  CI: "Côte d'Ivoire",
  DJ: "Djibouti",
  EG: "Egypt",
JO: "Jordan",
ER: "Eritrea",
SO: "Somalia",
FR: "France",
PT: "Portugal",
RS: "Serbia",
MC: "Monaco",
VA: "Holy See (Vatican City)",
DE: "Germany",
BG: "Bulgaria",
CZ: "Czech Republic",
PL: "Poland",
RO: "Romania",
GH: "Ghana",
BF: "Burkina Faso",
IN: "India",
BD: "Bangladesh",
LK: "Sri Lanka",
BT: "Bhutan",
MV: "Maldives",
NP: "Nepal",
SG: "Singapore",
ID: "Indonesia",
PH: "Philippines",
IE: "Ireland"






};

function countryName(code?: string | null): string {
  if (!code) return "";
  const normalized = code.toUpperCase();
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(normalized) || ISO_COUNTRY_MAP[normalized] || normalized;
  } catch {
    return ISO_COUNTRY_MAP[normalized] || normalized;
  }
}

function safeExternalUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

type InformationCard = { title: string; category?: string; description?: string; link_label?: string; url?: string; visible?: boolean; content_points?: string[]; faqs?: Array<{ question: string; answer: string }> };
type MissionContent = { information_cards?: InformationCard[] };

type DiplomaticExtension = {
  mission_direction?: "Outbound" | "Inbound";
  host_country_iso_code?: string;
  origin_country_iso_code?: string;
};
type MissionProfile = {
  name: string;
  slug: string;
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  fax?: string | null;
  website_url?: string | null;
  physical_address?: string | null;
  postal_address?: string | null;
  map_url?: string | null;
  diplomatic_extensions?: DiplomaticExtension | null;
  mission_content?: MissionContent | null;
};

export interface IndividualMissionProps {
  mission: MissionProfile;
  segments: string[];
}
// components/views/IndividualMissionView.tsx (Part 2 of 3)
export default function IndividualMissionView({ mission, segments }: IndividualMissionProps) {
  const breadcrumbItems = generateBreadcrumbs(segments, mission.name);
  const ext = mission.diplomatic_extensions;
  const countryCode = ext?.mission_direction === "Outbound" ? ext?.host_country_iso_code : ext?.origin_country_iso_code;
  const missionCountry = countryName(countryCode);
  const missionContent = mission.mission_content || {};
  const customCards = (missionContent.information_cards || []).filter((card) => card.visible !== false && card.title?.trim() && (card.description?.trim() || card.url?.trim() || card.content_points?.some((point) => point.trim()) || card.faqs?.some((faq) => faq.question.trim() && faq.answer.trim())) && !/^#mission-contact\b/i.test(card.url || "") && !/\bcontact\b/i.test(card.category || "") && !/^contact\b/i.test(card.title || ""));
  const defaultCards: InformationCard[] = [
    { title: "Services and consular assistance", category: "Services", description: "Browse the services offered by this mission, grouped by category.", link_label: "View all services", url: `/government/institutions/${mission.slug}/services` },
    { title: "Mission leadership", category: "Leadership", description: "Meet the current diplomatic leadership and staff.", link_label: "View leadership", url: `/government/institutions/${mission.slug}/leadership` },
    { title: "Visitor and consular information", category: "Visiting", description: "Check guidance, opening times and what to prepare before contacting or visiting.", link_label: "Read visitor information", url: `/government/institutions/${mission.slug}/visiting` },
    { title: "Regional representation", category: "Representation", description: "See the countries and consulates served by this mission.", link_label: "View representation", url: `/government/institutions/${mission.slug}/representation` },
  ];
  const customCategories = new Set(customCards.map((card) => (card.category || "Mission information").trim().toLocaleLowerCase()));
  const informationCards = [...customCards, ...defaultCards.filter((card) => !customCategories.has((card.category || "Mission information").toLocaleLowerCase()))];
  const descriptionIsFax = typeof mission.description === "string" && /^\s*(?:fax|telefax)\b/i.test(mission.description);
  const cardHref = (card: InformationCard) => {
    const value = card.url?.trim();
    const categorySlug = (card.category || card.title).toLocaleLowerCase().trim();
    if (categorySlug === "services" || categorySlug.includes("service") || value?.startsWith("#mission-services")) return `/government/institutions/${mission.slug}/services`;
    if (card.content_points?.some((point) => point.trim()) || card.faqs?.some((faq) => faq.question.trim() && faq.answer.trim())) return `/government/institutions/${mission.slug}/${categorySlug.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    if (value?.startsWith("#")) return `/government/institutions/${mission.slug}/${(card.category || card.title).toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    if (value?.startsWith("/") && !value.startsWith("//")) return value;
    const externalUrl = value ? safeExternalUrl(value) : null;
    if (externalUrl) return externalUrl;
    return `/government/institutions/${mission.slug}/${(card.category || card.title).toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  };

  return (
    <div className="govuk-width-container individual-mission-profile">
      <GovUKBreadcrumbs items={breadcrumbItems} />

      <div className="govuk-main-wrapper govuk-!-padding-top-2">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-full">
            
            {/* Context Caption Identifier */}
            <span className="govuk-caption-l">
              {ext?.mission_direction === "Outbound" ? "Kenya Mission Abroad" : "Hosted Foreign Mission"}
            </span>
            <h1 className="govuk-heading-l govuk-!-margin-bottom-2">{mission.name}</h1>
            {missionCountry && <p className="govuk-body-l govuk-!-margin-bottom-5">{ext?.mission_direction === "Outbound" ? "Host country" : "Country represented"}: <strong>{missionCountry}</strong></p>}
            {mission.description && !descriptionIsFax && <p className="govuk-body govuk-!-margin-bottom-4">{mission.description}</p>}
            {informationCards.length > 0 && <section className={styles.quickLinksSection} aria-labelledby="mission-quick-links-heading"><h2 id="mission-quick-links-heading" className="govuk-heading-m">Explore this mission</h2><div className={styles.quickLinks}>{informationCards.map((card, index) => {
              const href = cardHref(card);
              const external = Boolean(safeExternalUrl(card.url)) && !href.endsWith("/services");
              const content = <><span className={styles.cardCategory}>{card.category || "Mission information"}</span><h3 className="govuk-heading-s">{card.title}</h3>{card.description && <p className="govuk-body-s">{card.description}</p>}<span className={styles.cardAction}>{card.link_label || "View information"}{external && <ExternalLinkIcon />}</span></>;
              return <a key={`${card.title}-${index}`} className={styles.quickLinkCard} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{content}{external && <span className="govuk-visually-hidden"> (opens in a new tab)</span>}</a>;
            })}</div></section>}
            <MissionContactInfo name={mission.name} email={mission.email} phone={mission.phone} fax={mission.fax || (descriptionIsFax ? mission.description : null)} physicalAddress={mission.physical_address} postalAddress={mission.postal_address} websiteUrl={mission.website_url} mapUrl={mission.map_url} />


          </div>
        </div>
      </div>
    </div>
  );
}
