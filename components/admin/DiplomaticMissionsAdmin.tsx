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
type MissionContent = {
  visa_eta_guidance: string;
  legalization_guidance: string;
  consular_hours: string;
  holiday_closures: Array<{ date: string; name: string }>;
  faqs: Array<{ question: string; answer: string }>;
  protocol_guides: Array<{ title: string; url: string; description: string }>;
};
type MissionService = {
  service_name: string;
  category: string;
  audience: string;
  description: string;
  eligibility: string;
  requirements: string;
  process: string;
  fee_information: string;
  processing_time: string;
  service_url: string;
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
  services: MissionService[];
  content: MissionContent;
};
type FormState = {
  mission_direction: "Outbound" | "Inbound";
  host_country_iso_code: string;
  origin_country_iso_code: string;
  mission_status: "Active" | "Closed" | "Suspended";
  diplomatic_plate_code: string;
  credentials_presentation_date: string;
  accreditations: string;
  services: string;
  visa_eta_guidance: string;
  legalization_guidance: string;
  consular_hours: string;
  holiday_closures: string;
  faqs: string;
  protocol_guides: string;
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
  const content = mission.content || { visa_eta_guidance: "", legalization_guidance: "", consular_hours: "", holiday_closures: [], faqs: [], protocol_guides: [] };
  return {
    mission_direction: extension.mission_direction,
    host_country_iso_code: extension.host_country_iso_code || "KE",
    origin_country_iso_code: extension.origin_country_iso_code || "KE",
    mission_status: extension.mission_status || "Active",
    diplomatic_plate_code: extension.diplomatic_plate_code == null ? "" : String(extension.diplomatic_plate_code),
    credentials_presentation_date: extension.credentials_presentation_date || "",
    accreditations: (extension.diplomatic_accreditations || []).map((item) => item.accredited_country_iso_code).join(", "),
    services: JSON.stringify(mission.services || [], null, 2),
    visa_eta_guidance: content.visa_eta_guidance || "",
    legalization_guidance: content.legalization_guidance || "",
    consular_hours: content.consular_hours || "",
    holiday_closures: JSON.stringify(content.holiday_closures || [], null, 2),
    faqs: JSON.stringify(content.faqs || [], null, 2),
    protocol_guides: JSON.stringify(content.protocol_guides || [], null, 2),
  };
}
function parseJsonArray(value: string, label: string) {
  let result: unknown;
  try { result = JSON.parse(value || "[]"); } catch { throw new Error(`${label} must be valid JSON.`); }
  if (!Array.isArray(result)) throw new Error(`${label} must be a JSON list.`);
  return result;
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
  const choose = (mission: Mission) => { setSelectedId(mission.id); setForm(formFor(mission)); setSaveError(""); setSaveMessage(""); };
  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((previous) => previous ? { ...previous, [key]: value } : previous);
    setSaveError(""); setSaveMessage("");
  };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !form || saving) return;
    setSaving(true); setSaveError(""); setSaveMessage("");
    try {
      const services = parseJsonArray(form.services, "Services");
      const content = {
        visa_eta_guidance: form.visa_eta_guidance,
        legalization_guidance: form.legalization_guidance,
        consular_hours: form.consular_hours,
        holiday_closures: parseJsonArray(form.holiday_closures, "Holiday closures"),
        faqs: parseJsonArray(form.faqs, "FAQs"),
        protocol_guides: parseJsonArray(form.protocol_guides, "Protocol and accreditation guides"),
      };
      const response = await fetch("/api/admin/diplomatic-missions", {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institution_id: selected.id, mission_direction: form.mission_direction,
          host_country_iso_code: form.host_country_iso_code, origin_country_iso_code: form.origin_country_iso_code,
          mission_status: form.mission_status, diplomatic_plate_code: form.diplomatic_plate_code,
          credentials_presentation_date: form.credentials_presentation_date,
          accreditations: form.accreditations.split(/[\s,;]+/).filter(Boolean), services, content,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Changes could not be saved.");
      await mutate();
      setSaveMessage("Mission profile, services and guidance saved.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Changes could not be saved.");
    } finally { setSaving(false); }
  };

  return (
    <div className="govuk-width-container">
      <GovUKBackLink href={adminPath()} />
      <GovUKBreadcrumbs items={[{ text: "Home", href: "/" }, { text: "Admin", href: adminPath() }, { text: "Diplomatic missions", href: adminPath("diplomatic-missions") }]} />
      <main className="govuk-main-wrapper" id="main-content">
        <h1 className="govuk-heading-xl">Diplomatic missions</h1>
        <p className="govuk-body-l">Manage Kenyan missions abroad and foreign missions in Kenya, including their services, visa guidance, consular hours, closures, FAQs and protocol guides.</p>
        <p className="govuk-body">This workspace is also available from the Admin sidebar under <strong>Government directory → Diplomatic missions</strong>.</p>
        {error && <div className="govuk-error-summary" role="alert"><h2 className="govuk-error-summary__title">Missions could not be loaded</h2><p className="govuk-body">{error.message}</p></div>}
        {saveError && <div className="govuk-error-summary" role="alert"><h2 className="govuk-error-summary__title">Save failed</h2><p className="govuk-body">{saveError}</p></div>}
        {saveMessage && <div className="govuk-notification-banner govuk-notification-banner--success" role="status"><div className="govuk-notification-banner__content"><p className="govuk-notification-banner__heading">{saveMessage}</p></div></div>}

        <div className="govuk-grid-row diplomatic-admin-layout">
          <section className="govuk-grid-column-one-third" aria-labelledby="mission-list-heading">
            <h2 id="mission-list-heading" className="govuk-heading-m">Mission records</h2>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="mission-admin-search">Search missions</label><input id="mission-admin-search" className="govuk-input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="mission-direction-filter">Mission direction</label><select id="mission-direction-filter" className="govuk-select" value={directionFilter} onChange={(event) => setDirectionFilter(event.target.value as typeof directionFilter)}><option value="all">All directions</option><option value="Outbound">Kenyan missions abroad</option><option value="Inbound">Foreign missions in Kenya</option></select></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="mission-status-filter">Mission status</label><select id="mission-status-filter" className="govuk-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">All statuses</option><option value="Active">Active</option><option value="Suspended">Suspended</option><option value="Closed">Closed</option></select></div>
            <p className="govuk-body-s" aria-live="polite">{filtered.length} mission records shown</p>
            {isLoading ? <p className="govuk-body">Loading missions…</p> : <ul className={`govuk-list ${styles.missionList}`}>
              {filtered.map((mission) => { const extension = extensionFor(mission); const active = selectedId === mission.id; return <li key={mission.id} className={styles.missionListItem}><button type="button" className={styles.missionSelect} aria-current={active ? "true" : undefined} onClick={() => choose(mission)}><strong>{mission.name}</strong><span className={styles.missionMeta}>{extension.mission_direction === "Outbound" ? "Kenyan mission abroad" : "Foreign mission in Kenya"} · {extension.mission_status || "Active"}</span></button></li>; })}
              {!filtered.length && <li className="govuk-body-s">No mission records match your search.</li>}
            </ul>}
          </section>

          <section className="govuk-grid-column-two-thirds" aria-labelledby="mission-editor-heading">
            {!selected || !form ? <div className="govuk-inset-text">Choose a mission to edit its diplomatic details, then use the profile sections below to manage its visitor information.</div> : <>
              <h2 id="mission-editor-heading" className="govuk-heading-m">{selected.name}</h2>
              <p className="govuk-body-s"><Link className="govuk-link" href={`/government/institutions/${selected.slug}`} target="_blank">View public profile<span className="govuk-visually-hidden"> (opens in a new tab)</span></Link>{" · "}<Link className="govuk-link" href={adminPath(`institutions/${selected.id}/edit`)}>Edit address, contacts and website</Link></p>
              <form onSubmit={save}>
                <details className="govuk-details" open><summary className="govuk-details__summary"><span className="govuk-details__summary-text">Mission direction and accreditation</span></summary><div className="govuk-details__text">
                  <div className="govuk-form-group"><label htmlFor="mission-direction" className="govuk-label">Mission direction</label><select id="mission-direction" className="govuk-select" value={form.mission_direction} onChange={(event) => update("mission_direction", event.target.value as FormState["mission_direction"])}><option value="Outbound">Kenyan mission abroad</option><option value="Inbound">Foreign mission in Kenya</option></select></div>
                  <div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="host-country-code" className="govuk-label">Host country ISO code</label><input id="host-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.host_country_iso_code} onChange={(event) => update("host_country_iso_code", event.target.value.toUpperCase())} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="origin-country-code" className="govuk-label">Origin country ISO code</label><input id="origin-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.origin_country_iso_code} onChange={(event) => update("origin_country_iso_code", event.target.value.toUpperCase())} /></div></div>
                  <div className="govuk-form-group"><label htmlFor="mission-status" className="govuk-label">Mission status</label><select id="mission-status" className="govuk-select" value={form.mission_status} onChange={(event) => update("mission_status", event.target.value as FormState["mission_status"])}><option value="Active">Active</option><option value="Suspended">Suspended</option><option value="Closed">Closed</option></select></div>
                  <div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="diplomatic-plate-code" className="govuk-label">Diplomatic plate code</label><input id="diplomatic-plate-code" className="govuk-input" inputMode="numeric" value={form.diplomatic_plate_code} onChange={(event) => update("diplomatic_plate_code", event.target.value)} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="credentials-date" className="govuk-label">Credentials presentation date</label><input id="credentials-date" className="govuk-input" type="date" value={form.credentials_presentation_date} onChange={(event) => update("credentials_presentation_date", event.target.value)} /></div></div>
                  <div className="govuk-form-group"><label htmlFor="mission-accreditations" className="govuk-label">Accredited countries</label><textarea id="mission-accreditations" className="govuk-textarea" rows={2} value={form.accreditations} onChange={(event) => update("accreditations", event.target.value)} /><p className="govuk-hint">Two-letter ISO country codes, separated by commas.</p></div>
                </div></details>

                <h3 className="govuk-heading-m">Services and consular support</h3>
                <div className="govuk-form-group"><label htmlFor="mission-services" className="govuk-label">Services offered</label><p className="govuk-hint">JSON list. Example: {`[{"service_name":"Passport renewal","category":"Consular","audience":"Kenyan diaspora","description":"Renew an expired passport.","eligibility":"Kenyan citizens","requirements":"Current passport and application form","process":"Book an appointment and submit documents.","fee_information":"See the linked official service page.","processing_time":"Varies by case","service_url":"/government/institutions/example-embassy/services/passport-renewal"}]`}. For Kenya missions, link diaspora users to existing Kenyan services. Foreign mission services open under this mission&apos;s own URL.</p><textarea id="mission-services" className="govuk-textarea" rows={12} value={form.services} onChange={(event) => update("services", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="visa-guidance" className="govuk-label">Foreign visa and eTA guidance</label><textarea id="visa-guidance" className="govuk-textarea" rows={4} value={form.visa_eta_guidance} onChange={(event) => update("visa_eta_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="legalization-guidance" className="govuk-label">Legalisation and document guidance</label><textarea id="legalization-guidance" className="govuk-textarea" rows={4} value={form.legalization_guidance} onChange={(event) => update("legalization_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="consular-hours" className="govuk-label">Consular hours and holiday closures</label><textarea id="consular-hours" className="govuk-textarea" rows={4} value={form.consular_hours} onChange={(event) => update("consular_hours", event.target.value)} /><p className="govuk-hint">Regular opening days, appointment requirements and seasonal hours.</p></div>
                <div className="govuk-form-group"><label htmlFor="holiday-closures" className="govuk-label">Holiday closure dates</label><textarea id="holiday-closures" className="govuk-textarea" rows={4} value={form.holiday_closures} onChange={(event) => update("holiday_closures", event.target.value)} /><p className="govuk-hint">JSON list, for example: [{`{"date":"2026-12-25","name":"Christmas Day"}`}].</p></div>
                <div className="govuk-form-group"><label htmlFor="mission-faqs" className="govuk-label">Frequently asked questions</label><textarea id="mission-faqs" className="govuk-textarea" rows={6} value={form.faqs} onChange={(event) => update("faqs", event.target.value)} /><p className="govuk-hint">JSON list with question and answer fields.</p></div>
                <div className="govuk-form-group"><label htmlFor="protocol-guides" className="govuk-label">Protocol and accreditation task guides</label><textarea id="protocol-guides" className="govuk-textarea" rows={6} value={form.protocol_guides} onChange={(event) => update("protocol_guides", event.target.value)} /><p className="govuk-hint">JSON list with title, description and URL fields. These can link to documents or existing guide pages.</p></div>
                <button type="submit" className="govuk-button" disabled={saving}>{saving ? "Saving…" : "Save mission profile and services"}</button>
              </form>
            </>}
          </section>
        </div>
      </main>
    </div>
  );
}
