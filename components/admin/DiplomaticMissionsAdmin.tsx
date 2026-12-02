"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import GovUKBackLink from "@/components/govuk/BackLink";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import { adminPath } from "@/lib/admin-path";
import styles from "./diplomatic-missions-admin.module.css";

type MissionExtension = {
  id: string;
  mission_direction: "Outbound" | "Inbound";
  host_country_iso_code: string;
  origin_country_iso_code: string;
  mission_status: "Active" | "Closed" | "Suspended";
  diplomatic_plate_code: number | null;
  credentials_presentation_date: string | null;
  diplomatic_accreditations?: Array<{ id: string; accredited_country_iso_code: string }>;
};

type Mission = {
  id: string;
  slug: string;
  name: string;
  email: string | null;
  phone: string | null;
  website_url: string | null;
  physical_address: string | null;
  is_active: boolean;
  diplomatic_extensions: MissionExtension | MissionExtension[];
};

type FormState = {
  mission_direction: "Outbound" | "Inbound";
  host_country_iso_code: string;
  origin_country_iso_code: string;
  mission_status: "Active" | "Closed" | "Suspended";
  diplomatic_plate_code: string;
  credentials_presentation_date: string;
  accreditations: string;
};

const fetcher = async (url: string): Promise<Mission[]> => {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error || "Missions could not be loaded.");
  return (json.data || []) as Mission[];
};

function extensionFor(mission: Mission): MissionExtension {
  return Array.isArray(mission.diplomatic_extensions) ? mission.diplomatic_extensions[0] : mission.diplomatic_extensions;
}

function formFor(mission: Mission): FormState {
  const extension = extensionFor(mission);
  return {
    mission_direction: extension.mission_direction,
    host_country_iso_code: extension.host_country_iso_code || "KE",
    origin_country_iso_code: extension.origin_country_iso_code || "KE",
    mission_status: extension.mission_status || "Active",
    diplomatic_plate_code: extension.diplomatic_plate_code == null ? "" : String(extension.diplomatic_plate_code),
    credentials_presentation_date: extension.credentials_presentation_date || "",
    accreditations: (extension.diplomatic_accreditations || []).map((item) => item.accredited_country_iso_code).join(", "),
  };
}

export default function DiplomaticMissionsAdmin() {
  const { data: missions, error, isLoading, mutate } = useSWR<Mission[]>("/api/admin/diplomatic-missions", fetcher);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState<"all" | "Outbound" | "Inbound">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Closed" | "Suspended">("all");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (missions || []).filter((mission) => {
      const extension = extensionFor(mission);
      return (directionFilter === "all" || extension.mission_direction === directionFilter)
        && (statusFilter === "all" || extension.mission_status === statusFilter)
        && (!term || `${mission.name} ${mission.slug}`.toLocaleLowerCase().includes(term));
    });
  }, [missions, search, directionFilter, statusFilter]);
  const selected = missions?.find((mission) => mission.id === selectedId);

  const choose = (mission: Mission) => {
    setSelectedId(mission.id);
    setForm(formFor(mission));
    setSaveError("");
    setSaveMessage("");
  };

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((previous) => previous ? { ...previous, [key]: value } : previous);
    setSaveError("");
    setSaveMessage("");
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !form || saving) return;
    setSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const response = await fetch("/api/admin/diplomatic-missions", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institution_id: selected.id,
          ...form,
          accreditations: form.accreditations.split(/[\s,;]+/).filter(Boolean),
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Changes could not be saved.");
      await mutate();
      setSaveMessage("Diplomatic mission details saved.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Changes could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="govuk-width-container">
      <GovUKBackLink href={adminPath()} />
      <GovUKBreadcrumbs items={[
        { text: "Home", href: "/" },
        { text: "Admin", href: adminPath() },
        { text: "Diplomatic missions", href: adminPath("diplomatic-missions") },
      ]} />
      <main className="govuk-main-wrapper" id="main-content">
        <h1 className="govuk-heading-xl">Diplomatic missions</h1>
        <p className="govuk-body-l">Update mission direction, country codes, accreditation coverage and diplomatic status. Use the linked institution editor to maintain the website, address, Google Maps pin, description, mandate and available service information.</p>

        {error && <div className="govuk-error-summary" role="alert"><h2 className="govuk-error-summary__title">Missions could not be loaded</h2><p className="govuk-body">{error.message}</p></div>}
        {saveError && <div className="govuk-error-summary" role="alert"><h2 className="govuk-error-summary__title">Save failed</h2><p className="govuk-body">{saveError}</p></div>}
        {saveMessage && <div className="govuk-notification-banner govuk-notification-banner--success" role="status"><div className="govuk-notification-banner__content"><p className="govuk-notification-banner__heading">{saveMessage}</p></div></div>}

        <div className="govuk-grid-row diplomatic-admin-layout">
          <section className="govuk-grid-column-one-third" aria-labelledby="mission-list-heading">
            <h2 id="mission-list-heading" className="govuk-heading-m">Mission records</h2>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="mission-admin-search">Search missions</label>
              <input id="mission-admin-search" className="govuk-input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="mission-direction-filter">Mission direction</label>
              <select id="mission-direction-filter" className="govuk-select" value={directionFilter} onChange={(event) => setDirectionFilter(event.target.value as typeof directionFilter)}>
                <option value="all">All directions</option>
                <option value="Outbound">Kenyan missions abroad</option>
                <option value="Inbound">Foreign missions in Kenya</option>
              </select>
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="mission-status-filter">Mission status</label>
              <select id="mission-status-filter" className="govuk-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
                <option value="all">All statuses</option>
                <option value="Active">Active</option>
                <option value="Suspended">Suspended</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <p className="govuk-body-s" aria-live="polite">{filtered.length} mission records shown</p>
            {isLoading ? <p className="govuk-body">Loading missions…</p> : (
              <ul className={`govuk-list ${styles.missionList}`}>
                {filtered.map((mission) => {
                  const extension = extensionFor(mission);
                  const active = selectedId === mission.id;
                  return <li key={mission.id} className={styles.missionListItem}>
                    <button type="button" className={styles.missionSelect} aria-current={active ? "true" : undefined} onClick={() => choose(mission)}>
                      <strong>{mission.name}</strong>
                      <span className={styles.missionMeta}>{extension.mission_direction} · {extension.mission_status || "Active"}</span>
                    </button>
                  </li>;
                })}
                {!filtered.length && <li className="govuk-body-s">No mission records match your search.</li>}
              </ul>
            )}
          </section>

          <section className="govuk-grid-column-two-thirds" aria-labelledby="mission-editor-heading">
            {!selected || !form ? (
              <div className="govuk-inset-text">Choose a mission to edit its diplomatic details.</div>
            ) : (
              <>
                <h2 id="mission-editor-heading" className="govuk-heading-m">{selected.name}</h2>
                <p className="govuk-body-s">
                  <Link className="govuk-link" href={`/government/institutions/${selected.slug}`} target="_blank">View public profile<span className="govuk-visually-hidden"> (opens in a new tab)</span></Link>
                  {" · "}
                  <Link className="govuk-link" href={adminPath(`institutions/${selected.id}/edit`)}>Edit website, contacts, map pin and services</Link>
                </p>
                <form onSubmit={save}>
                  <div className="govuk-form-group">
                    <label htmlFor="mission-direction" className="govuk-label">Mission direction</label>
                    <select id="mission-direction" className="govuk-select" value={form.mission_direction} onChange={(event) => update("mission_direction", event.target.value as FormState["mission_direction"])}>
                      <option value="Outbound">Kenya mission abroad</option>
                      <option value="Inbound">Foreign mission in Kenya</option>
                    </select>
                  </div>
                  <div className="govuk-grid-row">
                    <div className="govuk-grid-column-one-half govuk-form-group">
                      <label htmlFor="host-country-code" className="govuk-label">Host country ISO code</label>
                      <input id="host-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.host_country_iso_code} onChange={(event) => update("host_country_iso_code", event.target.value.toUpperCase())} />
                      <p className="govuk-hint">Two-letter ISO 3166-1 alpha-2 code, for example KE.</p>
                    </div>
                    <div className="govuk-grid-column-one-half govuk-form-group">
                      <label htmlFor="origin-country-code" className="govuk-label">Origin country ISO code</label>
                      <input id="origin-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.origin_country_iso_code} onChange={(event) => update("origin_country_iso_code", event.target.value.toUpperCase())} />
                      <p className="govuk-hint">Two-letter ISO 3166-1 alpha-2 code.</p>
                    </div>
                  </div>
                  <div className="govuk-form-group">
                    <label htmlFor="mission-status" className="govuk-label">Mission status</label>
                    <select id="mission-status" className="govuk-select" value={form.mission_status} onChange={(event) => update("mission_status", event.target.value as FormState["mission_status"])}>
                      <option value="Active">Active</option><option value="Suspended">Suspended</option><option value="Closed">Closed</option>
                    </select>
                  </div>
                  <div className="govuk-grid-row">
                    <div className="govuk-grid-column-one-half govuk-form-group">
                      <label htmlFor="diplomatic-plate-code" className="govuk-label">Diplomatic plate code</label>
                      <input id="diplomatic-plate-code" className="govuk-input" inputMode="numeric" value={form.diplomatic_plate_code} onChange={(event) => update("diplomatic_plate_code", event.target.value)} />
                    </div>
                    <div className="govuk-grid-column-one-half govuk-form-group">
                      <label htmlFor="credentials-date" className="govuk-label">Credentials presentation date</label>
                      <input id="credentials-date" className="govuk-input" type="date" value={form.credentials_presentation_date} onChange={(event) => update("credentials_presentation_date", event.target.value)} />
                    </div>
                  </div>
                  <div className="govuk-form-group">
                    <label htmlFor="mission-accreditations" className="govuk-label">Accredited countries</label>
                    <textarea id="mission-accreditations" className="govuk-textarea" rows={3} value={form.accreditations} onChange={(event) => update("accreditations", event.target.value)} aria-describedby="accreditation-hint" />
                    <p id="accreditation-hint" className="govuk-hint">Enter two-letter country codes separated by commas, for example TZ, UG, RW.</p>
                  </div>
                  <button type="submit" className="govuk-button" disabled={saving}>{saving ? "Saving…" : "Save diplomatic details"}</button>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
