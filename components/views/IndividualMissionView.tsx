// components/views/IndividualMissionView.tsx (Part 1 of 3)
"use client";

import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import { generateBreadcrumbs } from "@/lib/breadcrumbs";
import { PortableText } from "@portabletext/react";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";
import type { ReactNode } from "react";
import styles from "./individual-mission-view.module.css";

// Custom GOV.UK typography layout overrides for Sanity's Portable Text blocks
const govukPortableTextComponents = {
  block: {
    normal: ({ children }: { children?: ReactNode }) => <p className="govuk-body govuk-!-margin-bottom-4">{children}</p>,
    h2: ({ children }: { children?: ReactNode }) => <h2 className="govuk-heading-m govuk-!-margin-top-4 govuk-!-margin-bottom-2">{children}</h2>,
    h3: ({ children }: { children?: ReactNode }) => <h3 className="govuk-heading-s govuk-!-margin-top-3 govuk-!-margin-bottom-1">{children}</h3>,
  },
  list: {
    bullet: ({ children }: { children?: ReactNode }) => <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-4">{children}</ul>,
    number: ({ children }: { children?: ReactNode }) => <ol className="govuk-list govuk-list--number govuk-!-margin-bottom-4">{children}</ol>,
  },
};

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

function missionServices(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (typeof value === "string") return value.split(/[,;\\n]+/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function GuidanceText({ value }: { value?: string | null }) {
  if (!value?.trim()) return null;
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const blocks: Array<{ type: "paragraph" | "list"; lines: string[] }> = [];
  for (const line of lines) {
    const isListItem = /^[-*•]\s+/.test(line);
    const text = isListItem ? line.replace(/^[-*•]\s+/, "") : line;
    const last = blocks.at(-1);
    if (last?.type === (isListItem ? "list" : "paragraph")) last.lines.push(text);
    else blocks.push({ type: isListItem ? "list" : "paragraph", lines: [text] });
  }
  return <div className="govuk-!-margin-bottom-4">{blocks.map((block, index) => block.type === "list" ? <ul key={index} className="govuk-list govuk-list--bullet">{block.lines.map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}</ul> : <p key={index} className="govuk-body govuk-!-margin-bottom-2">{block.lines.map((line, lineIndex) => <span key={lineIndex}>{line}{lineIndex < block.lines.length - 1 && <br />}</span>)}</p>)}</div>;
}

function formatKenyaDate(value?: string | null) {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day, 12));
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(parsed);
}

function emergencyContacts(value: unknown): Array<{ type: string; purpose: string; value: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const contact = item as Record<string, unknown>;
    const purpose = typeof contact.purpose === "string" ? contact.purpose.trim() : "";
    const contactValue = typeof contact.value === "string" ? contact.value.trim() : "";
    const type = typeof contact.type === "string" ? contact.type : "";
    return /emergency|after.hours|24.?7/i.test(purpose) && contactValue ? [{ type, purpose, value: contactValue }] : [];
  });
}

type MissionService = {
  id: string;
  service_name: string;
  service_slug?: string | null;
  category?: string | null;
  audience?: string | null;
  description?: string | null;
  eligibility?: string | null;
  requirements?: string | null;
  process?: string | null;
  fee_information?: string | null;
  processing_time?: string | null;
  service_url?: string | null;
};
type InformationCard = { title: string; category?: string; description?: string; link_label?: string; url?: string };
type MissionContent = {
  information_cards?: InformationCard[];
  visa_eta_guidance?: string;
  legalization_guidance?: string;
  consular_hours?: string;
  what_mission_does_not_do?: string;
  before_you_visit?: string;
  visit_status?: "regular" | "appointment_only" | "temporarily_closed";
  updated_at?: string | null;
  holiday_closures?: Array<{ date: string; name: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  protocol_guides?: Array<{ title: string; url: string; description: string }>;
  accreditation_bodies?: Array<{ name: string; relationship: string }>;
  honorary_consulates?: Array<{ country_iso_code: string; location: string }>;
};

type DiplomaticExtension = {
  mission_direction?: "Outbound" | "Inbound";
  host_country_iso_code?: string;
  origin_country_iso_code?: string;
  mission_status?: string;
  updated_at?: string | null;
  diplomatic_plate_code?: number | null;
  diplomatic_accreditations?: Array<{ accredited_country_iso_code: string }>;
};
type MissionLeader = { name: string; title: string; is_current?: boolean };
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
  aliases?: string[] | null;
  functions?: unknown;
  contact_points?: unknown;
  diplomatic_extensions?: DiplomaticExtension | null;
  institution_leaders?: MissionLeader[];
  mission_services?: MissionService[];
  mission_content?: MissionContent | null;
};
type PortableTextContent = NonNullable<Parameters<typeof PortableText>[0]["value"]>;

export interface IndividualMissionProps {
  mission: MissionProfile;
  segments: string[];
  cms?: {
    contentType?: string;
    whatItDoes?: PortableTextContent;
    servicesCharter?: PortableTextContent;
    consularHoursDescription?: string;
    localPublicHolidays?: Array<{ name: string; dateObserved: string }>;
    coverBannerUrl?: string;
    downloadableDocuments?: Array<{ documentName: string; fileUrl: string }>;
    governingActs?: Array<{ shortTitle: string; citation: string; slug: string }>;
  } | null;
}
// components/views/IndividualMissionView.tsx (Part 2 of 3)
export default function IndividualMissionView({ mission, segments, cms }: IndividualMissionProps) {
  const breadcrumbItems = generateBreadcrumbs(segments, mission.name);
  const ext = mission.diplomatic_extensions;
  const currentLeaders = mission.institution_leaders || [];
  const countryCode = ext?.mission_direction === "Outbound" ? ext?.host_country_iso_code : ext?.origin_country_iso_code;
  const missionCountry = countryName(countryCode);
  const services = missionServices(mission.functions);
  const emergencyContactPoints = emergencyContacts(mission.contact_points);
  const missionServicesList: MissionService[] = Array.isArray(mission.mission_services) ? mission.mission_services : [];
  const missionContent = (mission.mission_content || {}) as MissionContent;
  const closures = (missionContent.holiday_closures || []).filter((holiday) => holiday.date && holiday.name).slice().sort((a, b) => a.date.localeCompare(b.date));
  const accreditedCountries: string[] = (ext?.diplomatic_accreditations || []).map((item: { accredited_country_iso_code: string }) => countryName(item.accredited_country_iso_code)).filter(Boolean);
  const customCards = (missionContent.information_cards || []).filter((card) => card.title?.trim());
  const serviceCategories = [...new Set(missionServicesList.map((service) => service.category?.trim()).filter(Boolean))];
  const defaultCards: InformationCard[] = [
    ...((missionServicesList.length || services.length) ? (serviceCategories.length ? serviceCategories : ["Services"]).map((category) => ({ title: category || "Services", category: "Services", description: "Find out what this mission can help you with.", link_label: "View services", url: "#mission-services" })) : []),
    ...((missionContent.visa_eta_guidance || missionContent.legalization_guidance || missionContent.consular_hours || missionContent.before_you_visit || closures.length || missionContent.faqs?.length) ? [{ title: "Visitor and consular information", category: "Visiting", description: "Check guidance, opening times and what to prepare before contacting or visiting.", link_label: "Read visitor information", url: "#mission-guidance" }] : []),
    ...((mission.email || mission.phone || mission.physical_address || mission.website_url) ? [{ title: "Contact and location", category: "Contact", description: "Find contact details and where to reach this mission.", link_label: "View contact details", url: "#mission-contact" }] : []),
    ...((accreditedCountries.length || missionContent.honorary_consulates?.length) ? [{ title: "Regional representation", category: "Representation", description: "See the countries and consulates served by this mission.", link_label: "View representation", url: "#regional-accreditation-heading" }] : []),
  ];
  const informationCards = customCards.length ? customCards : defaultCards;
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const closureToday = closures.find((holiday) => holiday.date.slice(0, 10) === todayKey);
  const nextHoliday = closures.find((holiday) => holiday.date.slice(0, 10) > todayKey);
  const visitStatusText = closureToday ? `Closed today for ${closureToday.name}` : missionContent.visit_status === "appointment_only" ? "Open by appointment only" : missionContent.visit_status === "temporarily_closed" ? "Temporarily closed to visitors" : null;
  const lastUpdated = missionContent.updated_at || ext?.updated_at;
  const missionServiceHref = (service: MissionService) => {
    const localDetail = `/government/institutions/${mission.slug}/services/${service.service_slug || service.id}`;
    if (ext?.mission_direction === "Inbound") return localDetail;
    const configured = typeof service.service_url === "string" ? service.service_url.trim() : "";
    if (configured.startsWith("/") && !configured.startsWith("//")) return configured;
    return safeExternalUrl(configured) || localDetail;
  };
  const descriptionIsFax = typeof mission.description === "string" && /^\s*(?:fax|telefax)\b/i.test(mission.description);
  const hasContactDetails = Boolean(mission.email || mission.phone || mission.fax || descriptionIsFax || mission.website_url);
  const cardHref = (value?: string) => {
    if (!value) return null;
    if (value.startsWith("#")) return value;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    return safeExternalUrl(value);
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
            {ext?.mission_status && ext.mission_status !== "Active" && <p className="govuk-tag govuk-tag--grey govuk-!-margin-bottom-4">{ext.mission_status} mission</p>}
            {(visitStatusText || nextHoliday || lastUpdated) && <div className="govuk-inset-text govuk-!-margin-bottom-5" aria-label="Mission visitor status">
              {visitStatusText && <p className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-1">{visitStatusText}</p>}
              {!closureToday && nextHoliday && <p className="govuk-body-s govuk-!-margin-bottom-1"><strong>Next holiday:</strong> {nextHoliday.name} — {formatKenyaDate(nextHoliday.date)}</p>}
              {lastUpdated && <p className="govuk-body-s govuk-!-margin-bottom-0"><strong>Last updated:</strong> {new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }).format(new Date(lastUpdated))}</p>}
            </div>}
            {emergencyContactPoints.length > 0 && (
              <aside className="govuk-notification-banner govuk-notification-banner--important" role="region" aria-labelledby="mission-emergency-heading">
                <div className="govuk-notification-banner__content">
                  <h2 id="mission-emergency-heading" className="govuk-notification-banner__heading">Emergency consular contact</h2>
                  <p className="govuk-body-s">For urgent assistance, contact the mission using the emergency details below.</p>
                  <ul className="govuk-list govuk-list--spaced govuk-!-margin-bottom-0">
                    {emergencyContactPoints.map((contact, index) => (
                      <li key={`${contact.type}-${contact.value}-${index}`}>
                        <strong>{contact.purpose}:</strong> {contact.type === "email" ? <a className="govuk-link" href={`mailto:${contact.value}`}>{contact.value}</a> : <a className="govuk-link" href={`tel:${contact.value.replace(/[^+\\d]/g, "")}`}>{contact.value}</a>}
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            )}
            
            {/* Multi-Personnel Leadership Registry Panel */}
            {currentLeaders.length > 0 && (
              <div className="govuk-!-margin-bottom-6 govuk-!-border-left-4 govuk-!-padding-left-3 govuk-!-background-grey govuk-!-padding-2">
                <h3 className="govuk-heading-s govuk-!-margin-bottom-2">Active Diplomatic Leadership</h3>
                {currentLeaders.map((leader, idx: number) => (
                  <div key={idx} className="govuk-!-margin-bottom-2">
                    <p className="govuk-body-s govuk-!-font-weight-bold govuk-!-margin-bottom-0">{leader.name}</p>
                    <p className="govuk-body-s govuk-text-secondary govuk-!-margin-bottom-0">{leader.title}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Core Operational Abstract / History Overview */}
            {cms?.whatItDoes ? (
              <div className="govuk-!-margin-bottom-6">
                <PortableText value={cms.whatItDoes} components={govukPortableTextComponents} />
              </div>
            ) : mission.description && !descriptionIsFax ? (
              <p className="govuk-body govuk-!-margin-bottom-4">{mission.description}</p>
            ) : null}

            {informationCards.length > 0 && <section className={styles.quickLinksSection} aria-labelledby="mission-quick-links-heading"><h2 id="mission-quick-links-heading" className="govuk-heading-m">Find information and services</h2><div className={styles.quickLinks}>{informationCards.map((card, index) => {
              const href = cardHref(card.url);
              const external = Boolean(safeExternalUrl(card.url));
              const content = <><span className={styles.cardCategory}>{card.category || "Mission information"}</span><h3 className="govuk-heading-s">{card.title}</h3>{card.description && <p className="govuk-body-s">{card.description}</p>}{href && <span className={styles.cardAction}>{card.link_label || "View information"}{external && <ExternalLinkIcon />}</span>}</>;
              return href ? <a key={`${card.title}-${index}`} className={styles.quickLinkCard} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{content}{external && <span className="govuk-visually-hidden"> (opens in a new tab)</span>}</a> : <article key={`${card.title}-${index}`} className={styles.quickLinkCard}>{content}</article>;
            })}</div></section>}

            {missionContent.what_mission_does_not_do && <aside className="govuk-notification-banner govuk-notification-banner--important govuk-!-margin-bottom-6" role="note" aria-labelledby="mission-does-not-heading">
              <div className="govuk-notification-banner__content">
                <h2 id="mission-does-not-heading" className="govuk-notification-banner__heading">What this mission DOES NOT do</h2>
                <GuidanceText value={missionContent.what_mission_does_not_do} />
              </div>
            </aside>}

            {(missionServicesList.length > 0 || services.length > 0) && (
              <section id="mission-services" className="govuk-!-margin-bottom-6" aria-labelledby="mission-services-heading">
                <h2 id="mission-services-heading" className="govuk-heading-m">Services available from this mission</h2>
                {missionServicesList.length > 0 ? <ul className="govuk-list govuk-list--spaced">
                  {missionServicesList.map((service) => <li key={service.id} className="govuk-!-padding-3 govuk-!-border-bottom"><h3 className="govuk-heading-s govuk-!-margin-bottom-1"><a className="govuk-link" href={missionServiceHref(service)} target={missionServiceHref(service).startsWith("http") ? "_blank" : undefined} rel={missionServiceHref(service).startsWith("http") ? "noopener noreferrer" : undefined}>{service.service_name}{missionServiceHref(service).startsWith("http") && <><ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></>}</a></h3>{service.audience && <p className="govuk-body-s govuk-!-margin-bottom-1"><strong>Who this is for:</strong> {service.audience}</p>}{service.description && <p className="govuk-body govuk-!-margin-bottom-0">{service.description}</p>}</li>)}
                </ul> : <ul className="govuk-list govuk-list--bullet">{services.map((service, index) => <li key={`${service}-${index}`}>{service}</li>)}</ul>}
              </section>
            )}

            {(missionContent.visa_eta_guidance || missionContent.legalization_guidance || missionContent.consular_hours || cms?.consularHoursDescription || missionContent.holiday_closures?.length || missionContent.faqs?.length || missionContent.protocol_guides?.length) && <section id="mission-guidance" className="govuk-!-margin-bottom-6" aria-labelledby="mission-guidance-heading">
              <h2 id="mission-guidance-heading" className="govuk-heading-m">Visitor information and consular guidance</h2>
              {missionContent.visa_eta_guidance && <><h3 className="govuk-heading-s">Visa and eTA guidance</h3><GuidanceText value={missionContent.visa_eta_guidance} /></>}
              {missionContent.legalization_guidance && <><h3 className="govuk-heading-s">Legalisation of documents</h3><GuidanceText value={missionContent.legalization_guidance} /></>}
              {(cms?.consularHoursDescription || missionContent.consular_hours) && <><h3 className="govuk-heading-s">Consular hours and closures</h3><GuidanceText value={cms?.consularHoursDescription || missionContent.consular_hours} /></>}
              {missionContent.holiday_closures && missionContent.holiday_closures.length > 0 && <ul className="govuk-list govuk-list--bullet">{missionContent.holiday_closures.map((holiday, index) => <li key={`${holiday.date}-${index}`}><strong>{holiday.date}:</strong> {holiday.name}</li>)}</ul>}
              {missionContent.faqs && missionContent.faqs.length > 0 && <><h3 className="govuk-heading-s">Frequently asked questions</h3>{missionContent.faqs.map((faq, index) => <details className="govuk-details" key={`${faq.question}-${index}`}><summary className="govuk-details__summary"><span className="govuk-details__summary-text">{faq.question}</span></summary><div className="govuk-details__text">{faq.answer}</div></details>)}</>}
              {missionContent.protocol_guides && missionContent.protocol_guides.length > 0 && <><h3 className="govuk-heading-s">Protocol and accreditation guides</h3><ul className="govuk-list govuk-list--bullet">{missionContent.protocol_guides.map((guide, index) => <li key={`${guide.title}-${index}`}>{guide.url && <a className="govuk-link" href={guide.url.startsWith("/") && !guide.url.startsWith("//") ? guide.url : safeExternalUrl(guide.url) || undefined} target={safeExternalUrl(guide.url) ? "_blank" : undefined} rel={safeExternalUrl(guide.url) ? "noopener noreferrer" : undefined}>{guide.title}{safeExternalUrl(guide.url) && <><ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></>}</a>}{!guide.url && <strong>{guide.title}</strong>}{guide.description && <span>: {guide.description}</span>}</li>)}</ul></>}
            </section>}

            {/* Structural Geographical & Multi-Box Addresses */}
            {(mission.physical_address || mission.postal_address || (mission.aliases?.length ?? 0) > 0) && <>
            <h2 className="govuk-heading-m govuk-!-margin-bottom-2">Location & postal address</h2>
            <div className="govuk-inset-text govuk-!-margin-bottom-6">
              {mission.physical_address && <><strong>Physical office location:</strong> {mission.physical_address}<br /></>}
              {mission.postal_address && <><strong>Postal address:</strong> {mission.postal_address}<br /></>}
              {(safeExternalUrl(mission.map_url) || mission.physical_address) && (
                <a
                  className="govuk-link"
                  href={safeExternalUrl(mission.map_url) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([mission.name, mission.physical_address].filter(Boolean).join(", "))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open location in Google Maps<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
              
              {/* Maps out dynamic P.O. Box arrays cleanly from your Supabase aliases schema */}
              {mission.aliases && mission.aliases.length > 0 && (
                <span className="govuk-!-margin-top-2 govuk-!-display-block">
                  <strong>Postal Delivery Channels:</strong>
                  <ul className="govuk-list govuk-list--bullet govuk-!-margin-top-1 govuk-!-margin-bottom-0">
                    {mission.aliases.map((box: string, i: number) => (
                      <li key={i} className="govuk-body-s">{box}</li>
                    ))}
                  </ul>
                </span>
              )}
            </div>
            </>}

            {missionContent.before_you_visit && <section className="govuk-inset-text govuk-!-margin-bottom-6" aria-labelledby="before-you-visit-heading">
              <h2 id="before-you-visit-heading" className="govuk-heading-s">Before you visit</h2>
              <GuidanceText value={missionContent.before_you_visit} />
            </section>}

            {/* Contact and mission details are rendered only when a value exists. */}
            {(hasContactDetails || ext?.diplomatic_plate_code) && (
              <>
                <h2 id="mission-contact" className="govuk-heading-m govuk-!-margin-bottom-3">Contact and mission details</h2>
                <dl className="govuk-summary-list govuk-!-margin-bottom-6">
                  {mission.email && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Email</dt><dd className="govuk-summary-list__value"><a className="govuk-link" href={`mailto:${mission.email}`}>{mission.email}</a></dd></div>}
                  {mission.phone && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Telephone</dt><dd className="govuk-summary-list__value"><a className="govuk-link" href={`tel:${String(mission.phone).replace(/[^+\d]/g, "")}`}>{mission.phone}</a></dd></div>}
                  {(mission.fax || descriptionIsFax) && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Fax</dt><dd className="govuk-summary-list__value">{mission.fax || mission.description}</dd></div>}
                  {safeExternalUrl(mission.website_url) && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Official website</dt><dd className="govuk-summary-list__value"><a href={safeExternalUrl(mission.website_url) || undefined} target="_blank" rel="noopener noreferrer" className="govuk-link">{mission.website_url}<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a></dd></div>}
                  {ext?.diplomatic_plate_code && <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Diplomatic plate code</dt><dd className="govuk-summary-list__value">{ext.diplomatic_plate_code} CD</dd></div>}
                </dl>
              </>
            )}

            {/* Public Service Delivery Charter Layout (Sanity CMS Portable Text) */}
            {cms?.servicesCharter && (
              <div className="govuk-!-margin-top-6 govuk-!-margin-bottom-6" style={{ borderTop: "1px solid #b1b4b6", paddingTop: "20px" }}>
                <h2 className="govuk-heading-m govuk-!-margin-bottom-3">Public Service Delivery Charter</h2>
                <PortableText value={cms.servicesCharter} components={govukPortableTextComponents} />
              </div>
            )}

            {/* Host Nation Local Closures Calendar Panel (Sanity CMS Array Objects) */}
            {cms?.localPublicHolidays && cms.localPublicHolidays.length > 0 && (
              <div className="govuk-!-margin-bottom-6" style={{ backgroundColor: "#f3f4f5", padding: "15px", borderLeft: "4px solid #b1b4b6" }}>
                <h3 className="govuk-heading-s govuk-!-margin-bottom-2">Host Nation Local Holidays</h3>
                <p className="govuk-body-s govuk-text-secondary govuk-!-margin-bottom-2">
                  This administrative center is physically closed to the public on the following sovereign dates outside of standard Kenyan statutory public holidays:
                </p>
                <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
                  {cms.localPublicHolidays.map((holiday, idx: number) => (
                    <li key={idx} className="govuk-body-s">
                      <strong>{holiday.dateObserved}:</strong> {holiday.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Downloadable Content Attachments List Module */}
            {cms?.downloadableDocuments && cms.downloadableDocuments.length > 0 && (
              <div className="govuk-!-margin-top-6 govuk-!-margin-bottom-8" style={{ border: "1px solid #b1b4b6", padding: "15px", backgroundColor: "#f3f4f5" }}>
                <h2 className="govuk-heading-m govuk-!-margin-bottom-2">Downloadable Application Forms</h2>
                <p className="govuk-body-s govuk-!-margin-bottom-3">Print, complete, and compile these official paperwork briefs prior to scheduling validation windows:</p>
                <ul className="govuk-list govuk-list--spaced govuk-!-margin-bottom-0">
                  {cms.downloadableDocuments.map((doc, idx: number) => (
                    <li key={idx}>
                      <a href={doc.fileUrl} className="govuk-link govuk-!-font-weight-bold" download target="_blank" rel="noreferrer">
                        Download {doc.documentName} (PDF document)
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(accreditedCountries.length > 0 || missionContent.accreditation_bodies?.length || missionContent.honorary_consulates?.length) && <section className="govuk-inset-text govuk-!-margin-top-6" aria-labelledby="regional-accreditation-heading">
              <h2 id="regional-accreditation-heading" className="govuk-heading-m">Regional accreditation and representation</h2>
              {accreditedCountries.length > 0 && <>
                <h3 className="govuk-heading-s">Concurrently accredited countries</h3>
                <p className="govuk-body-s">This mission also serves the following countries from its regional office:</p>
                <ul className="govuk-list govuk-list--bullet">{accreditedCountries.map((country, index) => <li key={`${country}-${index}`}>{country}</li>)}</ul>
              </>}
              {missionContent.accreditation_bodies?.length ? <>
                <h3 className="govuk-heading-s">Regional organizations and bodies</h3>
                <ul className="govuk-list govuk-list--bullet">{missionContent.accreditation_bodies.map((body, index) => <li key={`${body.name}-${index}`}><strong>{body.name}</strong>{body.relationship && ` — ${body.relationship}`}</li>)}</ul>
              </> : null}
              {missionContent.honorary_consulates?.length ? <>
                <h3 className="govuk-heading-s">Honorary consulates</h3>
                <ul className="govuk-list govuk-list--bullet">{missionContent.honorary_consulates.map((consulate, index) => <li key={`${consulate.country_iso_code}-${index}`}>{countryName(consulate.country_iso_code)}{consulate.location && ` — ${consulate.location}`}</li>)}</ul>
              </> : null}
            </section>}

          </div>
        </div>
      </div>
    </div>
  );
}
