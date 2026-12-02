"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovUKFeedback from "@/components/govuk/Feedback";
import { generateBreadcrumbs } from "@/lib/breadcrumbs";
import styles from "./missions-directory.module.css";

type DiplomaticExtension = {
  mission_direction: "Outbound" | "Inbound";
  host_country_iso_code: string;
  origin_country_iso_code: string;
  diplomatic_plate_code?: number | null;
  mission_status?: "Active" | "Closed" | "Suspended" | null;
};

export interface MissionItem {
  id: string;
  name: string;
  slug: string;
  email?: string | null;
  phone?: string | null;
  physical_address?: string | null;
  website_url?: string | null;
  diplomatic_extensions: DiplomaticExtension | DiplomaticExtension[];
}

interface DirectoryProps {
  items: MissionItem[];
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

function safeExternalUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export default function MissionsDirectoryView({ items, parentName, segments, unavailable = false }: DirectoryProps) {
  const [activeTab, setActiveTab] = useState<"Outbound" | "Inbound">("Outbound");
  const [query, setQuery] = useState("");
  const breadcrumbItems = generateBreadcrumbs(segments, "Diplomatic missions");
  const filteredItems = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return items
      .filter((item) => getExtension(item).mission_direction === activeTab)
      .filter((item) => {
        if (!term) return true;
        const extension = getExtension(item);
        const code = activeTab === "Outbound" ? extension.host_country_iso_code : extension.origin_country_iso_code;
        return `${item.name} ${countryName(code)} ${code}`.toLocaleLowerCase().includes(term);
      })
      .sort((a, b) => {
        const aExtension = getExtension(a);
        const bExtension = getExtension(b);
        const aCountry = activeTab === "Outbound" ? aExtension.host_country_iso_code : aExtension.origin_country_iso_code;
        const bCountry = activeTab === "Outbound" ? bExtension.host_country_iso_code : bExtension.origin_country_iso_code;
        return countryName(aCountry).localeCompare(countryName(bCountry)) || a.name.localeCompare(b.name);
      });
  }, [activeTab, items, query]);

  const groups = useMemo(() => {
    const result = new Map<string, MissionItem[]>();
    for (const item of filteredItems) {
      const extension = getExtension(item);
      const code = activeTab === "Outbound" ? extension.host_country_iso_code : extension.origin_country_iso_code;
      const country = countryName(code);
      result.set(country, [...(result.get(country) || []), item]);
    }
    return [...result.entries()];
  }, [activeTab, filteredItems]);

  return (
    <div className="govuk-width-container">
      <GovUKBreadcrumbs items={breadcrumbItems} />
      <div className="govuk-main-wrapper govuk-!-padding-top-2">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <span className="govuk-caption-l">{parentName}</span>
            <h1 className="govuk-heading-xl govuk-!-margin-bottom-3">Diplomatic missions</h1>
            <p className="govuk-body-l govuk-!-margin-bottom-6">
              Find contact and location details for Kenya&apos;s missions abroad and foreign missions accredited to Kenya.
            </p>

            <div className={styles.tabs} role="group" aria-label="Diplomatic mission direction">
              {(["Outbound", "Inbound"] as const).map((direction) => {
                const count = items.filter((item) => getExtension(item).mission_direction === direction).length;
                const selected = activeTab === direction;
                return (
                  <button
                    key={direction}
                    type="button"
                    aria-pressed={selected}
                    className={styles.tab}
                    onClick={() => setActiveTab(direction)}
                  >
                    {direction === "Outbound" ? "Kenyan missions abroad" : "Foreign missions in Kenya"} ({count})
                  </button>
                );
              })}
            </div>

              <section id="mission-directory-panel" aria-label={activeTab === "Outbound" ? "Kenyan missions abroad" : "Foreign missions in Kenya"}>
                <p className="govuk-visually-hidden" aria-live="polite">{filteredItems.length} missions shown for {activeTab === "Outbound" ? "Kenyan missions abroad" : "foreign missions in Kenya"}.</p>
                <div className="govuk-form-group">
                  <label htmlFor="mission-search" className="govuk-label govuk-label--s">Search by country or mission</label>
                  <input
                    id="mission-search"
                    className="govuk-input"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                  />
                  <p className="govuk-hint">Results are grouped alphabetically by country.</p>
                </div>

                {unavailable ? (
                  <div className="govuk-inset-text" role="status">Mission information is temporarily unavailable. Please try again later.</div>
                ) : groups.length === 0 ? (
                  <p className="govuk-body">No missions match your search.</p>
                ) : (
                  <div className="mission-directory-groups">
                    {groups.map(([country, countryMissions]) => (
                      <section key={country} className="govuk-!-margin-bottom-6" aria-labelledby={`country-${country.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`}>
                        <h2 className="govuk-heading-m govuk-!-margin-bottom-2" id={`country-${country.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`}>{country}</h2>
                        <ul className="govuk-list govuk-list--spaced">
                          {countryMissions.map((mission) => (
                            <li key={mission.id} className={styles.entry}>
                              <Link href={`/government/institutions/${mission.slug}`} className="govuk-link govuk-link--no-visited-state govuk-!-font-weight-bold">
                                {mission.name}
                              </Link>
                              {mission.physical_address && <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-1">{mission.physical_address}</p>}
                              <div className={`govuk-body-s ${styles.contact}`}>
                                {mission.email && <a className="govuk-link" href={`mailto:${mission.email}`}>{mission.email}</a>}
                                {mission.email && mission.phone && <span aria-hidden="true"> · </span>}
                                {mission.phone && <a className="govuk-link" href={`tel:${mission.phone.replace(/[^+\d]/g, "")}`}>{mission.phone}</a>}
                                {!mission.email && !mission.phone && <span>Contact details not listed</span>}
                                {safeExternalUrl(mission.website_url) && <a className="govuk-link" href={safeExternalUrl(mission.website_url) || undefined} target="_blank" rel="noopener noreferrer">Official website<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </section>
              <GovUKFeedback />
            </div>
          </div>
      </div>
    </div>
  );
}
