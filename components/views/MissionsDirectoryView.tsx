"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import { generateBreadcrumbs } from "@/lib/breadcrumbs";
import styles from "./missions-directory.module.css";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";

type DiplomaticExtension = {
  mission_direction: "Outbound" | "Inbound";
  host_country_iso_code: string;
  origin_country_iso_code: string;
  diplomatic_plate_code?: number | null;
  mission_status?: "Active" | "Closed" | "Suspended" | null;
  diplomatic_accreditations?: Array<{ accredited_country_iso_code: string }>;
};

export interface MissionItem {
  id: string;
  name: string;
  slug: string;
  email?: string | null;
  phone?: string | null;
  physical_address?: string | null;
  map_url?: string | null;
  website_url?: string | null;
  diplomatic_extensions: DiplomaticExtension | DiplomaticExtension[];
}

export interface InternationalOrganizationItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  mandate?: string | null;
  physical_address?: string | null;
  map_url?: string | null;
  email?: string | null;
  phone?: string | null;
  website_url?: string | null;
}

interface DirectoryProps {
  items: MissionItem[];
  organizations: InternationalOrganizationItem[];
  parentName: string;
  segments: string[];
  unavailable?: boolean;
}

function getExtension(item: MissionItem): DiplomaticExtension {
  return Array.isArray(item.diplomatic_extensions)
    ? item.diplomatic_extensions[0]
    : item.diplomatic_extensions;
}

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function accreditedCountries(item: MissionItem) {
  return getExtension(item).diplomatic_accreditations || [];
}

function safeExternalUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function mapLink(mapUrl?: string | null, address?: string | null, name?: string) {
  const savedPin = safeExternalUrl(mapUrl);
  if (savedPin) return savedPin;
  const search = [name, address].filter(Boolean).join(", ");
  return search ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(search)}` : null;
}

export default function MissionsDirectoryView({ items, organizations, parentName, segments, unavailable = false }: DirectoryProps) {
  const [activeTab, setActiveTab] = useState<"Outbound" | "Inbound" | "Organizations">("Outbound");
  const [query, setQuery] = useState("");
  const breadcrumbItems = generateBreadcrumbs(segments, "Diplomatic missions");
  const directoryEntries = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return items
      .filter((item) => getExtension(item).mission_direction === activeTab)
      .flatMap((mission) => {
        const extension = getExtension(mission);
        const baseCode = activeTab === "Outbound" ? extension.host_country_iso_code : extension.origin_country_iso_code;
        const entries = [{ countryCode: baseCode, mission, isAccredited: false }];
        if (activeTab === "Outbound") {
          for (const { accredited_country_iso_code } of accreditedCountries(mission)) {
            const code = accredited_country_iso_code.toUpperCase();
            if (code !== baseCode.toUpperCase()) entries.push({ countryCode: code, mission, isAccredited: true });
          }
        }
        return entries;
      })
      .filter(({ countryCode, mission }) => {
        if (!term) return true;
        const extension = getExtension(mission);
        return `${mission.name} ${countryName(countryCode)} ${countryCode} ${countryName(extension.host_country_iso_code)}`.toLocaleLowerCase().includes(term);
      })
      .sort((a, b) => countryName(a.countryCode).localeCompare(countryName(b.countryCode)) || a.mission.name.localeCompare(b.mission.name));
  }, [activeTab, items, query]);

  const hasRegionalAccreditationResults = activeTab === "Outbound" && Boolean(query.trim()) && directoryEntries.some((entry) => entry.isAccredited);

  const groups = useMemo(() => {
    const result = new Map<string, Array<{ mission: MissionItem; isAccredited: boolean }>>();
    for (const entry of directoryEntries) {
      const country = countryName(entry.countryCode);
      result.set(country, [...(result.get(country) || []), { mission: entry.mission, isAccredited: entry.isAccredited }]);
    }
    return [...result.entries()];
  }, [directoryEntries]);
  const availableLetters = useMemo(
    () => new Set(groups.map(([country]) => country.charAt(0).toLocaleUpperCase())),
    [groups],
  );
  const countryAnchor = (country: string) => `country-${country.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs items={breadcrumbItems} />
      <div className="govuk-main-wrapper govuk-!-padding-top-2">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-l">{parentName}</span>
            <h1 className="govuk-heading-xl govuk-!-margin-bottom-3">Diplomatic missions</h1>
            <p className="govuk-body-l govuk-!-margin-bottom-4">
              Search Kenya&apos;s missions abroad, foreign missions in Kenya and international organizations based in Kenya.
            </p>
            <p className="govuk-body-s govuk-!-margin-bottom-6">
              Directory source: <a className="govuk-link" href="https://mfa.go.ke/sites/default/files/2025-06/DIPLOMATIC%20DIRECTORY%20MAY%202025%20FINAL.pdf" target="_blank" rel="noopener noreferrer">Directory of Diplomatic Corps and International Organizations 2025/2026<ExternalLinkIcon /><span className="govuk-visually-hidden"> (PDF, opens in a new tab)</span></a>. Confirm details with the organization before visiting.
            </p>

            <div className={styles.tabs} role="group" aria-label="Directory category">
              {(["Outbound", "Inbound", "Organizations"] as const).map((tab) => {
                const count = tab === "Organizations" ? organizations.length : items.filter((item) => getExtension(item).mission_direction === tab).length;
                const selected = activeTab === tab;
                const label = tab === "Outbound" ? "Kenyan missions abroad" : tab === "Inbound" ? "Foreign missions in Kenya" : "International organizations";
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={selected}
                    className={styles.tab}
                    onClick={() => { setActiveTab(tab); setQuery(""); }}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>

              <section id="mission-directory-panel" aria-label={activeTab === "Outbound" ? "Kenyan missions abroad" : activeTab === "Inbound" ? "Foreign missions in Kenya" : "International organizations"}>
                <p className="govuk-visually-hidden" aria-live="polite">{activeTab === "Organizations" ? organizations.length : directoryEntries.length} records shown.</p>
                <div className="govuk-form-group">
                  <label htmlFor="mission-search" className="govuk-label govuk-label--s">{activeTab === "Organizations" ? "Search by organization" : "Search by country or mission"}</label>
                  <input
                    id="mission-search"
                    className="govuk-input"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                  />
                  <p className="govuk-hint">{activeTab === "Organizations" ? "Search organization names and mandates." : "Results are grouped alphabetically by country."}</p>
                </div>

                {activeTab !== "Organizations" && groups.length > 0 && <>
                  <nav className={styles.alphabet} aria-label="Jump to country initial"><span className="govuk-label govuk-label--s">Browse by letter</span><ul>{"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => <li key={letter}>{availableLetters.has(letter) ? <a href={`#${countryAnchor(groups.find(([country]) => country.charAt(0).toLocaleUpperCase() === letter)?.[0] || "")}`} className="govuk-link">{letter}</a> : <span aria-disabled="true">{letter}</span>}</li>)}</ul></nav>
                  {activeTab === "Outbound" && <nav className={styles.countryIndex} aria-label="Country index">
                    <span className="govuk-label govuk-label--s">Countries served by each letter</span>
                    <div className={styles.countryIndexGrid}>{"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => {
                      const countries = groups.filter(([country]) => country.charAt(0).toLocaleUpperCase() === letter);
                      if (!countries.length) return null;
                      return <section key={letter} aria-labelledby={`country-index-${letter}`}><h3 id={`country-index-${letter}`} className="govuk-heading-s govuk-!-margin-bottom-1">{letter}</h3><ul className="govuk-list govuk-!-margin-bottom-3">{countries.map(([country]) => <li key={country}><a className="govuk-link" href={`#${countryAnchor(country)}`}>{country}</a></li>)}</ul></section>;
                    })}</div>
                  </nav>}
                </>}

                {hasRegionalAccreditationResults && <div className="govuk-inset-text" role="status"><strong>Regional accreditation:</strong> these missions serve the country you searched for from another location. Contact the mission before travelling to confirm where services are provided.</div>}

                {unavailable ? (
                  <div className="govuk-inset-text" role="status">Directory information is temporarily unavailable. Please try again later.</div>
                ) : activeTab === "Organizations" ? (
                  <ul className="govuk-list govuk-list--spaced">
                    {organizations.filter((organization) => !query.trim() || `${organization.name} ${organization.description || ""} ${organization.mandate || ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map((organization) => {
                      const location = mapLink(organization.map_url, organization.physical_address, organization.name);
                      return <li key={organization.id} className={styles.entry}>
                        <Link href={`/government/institutions/${organization.slug}`} className="govuk-link govuk-link--no-visited-state govuk-!-font-weight-bold">{organization.name}</Link>
                        {(organization.mandate || organization.description) && <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-1">{organization.mandate || organization.description}</p>}
                        {organization.physical_address && <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-1">{organization.physical_address}</p>}
                        <div className={`govuk-body-s ${styles.contact}`}>
                          {organization.email && <a className="govuk-link" href={`mailto:${organization.email}`}>{organization.email}</a>}
                          {organization.email && organization.phone && <span aria-hidden="true"> · </span>}
                          {organization.phone && <a className="govuk-link" href={`tel:${organization.phone.replace(/[^+\\d]/g, "")}`}>{organization.phone}</a>}
                          {location && <a className="govuk-link" href={location} target="_blank" rel="noopener noreferrer">Open map pin<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}
                          {safeExternalUrl(organization.website_url) && <a className="govuk-link" href={safeExternalUrl(organization.website_url) || undefined} target="_blank" rel="noopener noreferrer">Official website<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}
                        </div>
                      </li>;
                    })}
                    {!organizations.some((organization) => !query.trim() || `${organization.name} ${organization.description || ""} ${organization.mandate || ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) && <li className="govuk-body">No international organizations match your search. Organization records can be added from institution administration.</li>}
                  </ul>
                ) : groups.length === 0 ? (
                  <p className="govuk-body">No missions match your search.</p>
                ) : (
                  <div className="mission-directory-groups">
                    {groups.map(([country, countryMissions]) => (
                      <section key={country} className="govuk-!-margin-bottom-6" aria-labelledby={countryAnchor(country)}>
                        <h2 className={`govuk-heading-m govuk-!-margin-bottom-2 ${styles.countryHeading}`} id={countryAnchor(country)}>{country}</h2>
                        <ul className="govuk-list govuk-list--spaced">
                          {countryMissions.map(({ mission, isAccredited }) => (
                            <li key={`${mission.id}-${isAccredited ? "accredited" : "resident"}`} className={styles.entry}>
                              {isAccredited ? <>
                                <span className="govuk-body">{country} — see </span>
                                <Link href={`/government/institutions/${mission.slug}`} className="govuk-link govuk-link--no-visited-state govuk-!-font-weight-bold">
                                  {countryName(getExtension(mission).host_country_iso_code)} ({mission.name})
                                </Link>
                              </> : <>
                                <Link href={`/government/institutions/${mission.slug}`} className="govuk-link govuk-link--no-visited-state govuk-!-font-weight-bold">{mission.name}</Link>
                                {accreditedCountries(mission).length > 0 && <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-1"><strong>Also serves:</strong> {accreditedCountries(mission).map((entry) => countryName(entry.accredited_country_iso_code)).join(", ")}</p>}
                                {mission.physical_address && <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-1">{mission.physical_address}</p>}
                                <div className={`govuk-body-s ${styles.contact}`}>
                                  {mission.email && <a className="govuk-link" href={`mailto:${mission.email}`}>{mission.email}</a>}
                                  {mission.email && mission.phone && <span aria-hidden="true"> · </span>}
                                  {mission.phone && <a className="govuk-link" href={`tel:${mission.phone.replace(/[^+\\d]/g, "")}`}>{mission.phone}</a>}
                                  {!mission.email && !mission.phone && <span>Contact details not listed</span>}
                                  {mapLink(mission.map_url, mission.physical_address, mission.name) && <a className="govuk-link" href={mapLink(mission.map_url, mission.physical_address, mission.name) || undefined} target="_blank" rel="noopener noreferrer">Open map pin<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}
                                  {safeExternalUrl(mission.website_url) && <a className="govuk-link" href={safeExternalUrl(mission.website_url) || undefined} target="_blank" rel="noopener noreferrer">Official website<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}
                                </div>
                              </>}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
      </div>
    </div>
  );
}
