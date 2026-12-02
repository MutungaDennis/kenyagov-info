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
  services: MissionService[];
  visa_eta_guidance: string;
  legalization_guidance: string;
  consular_hours: string;
  holiday_closures: Array<{ date: string; name: string }>;
  faqs: Array<{ question: string; answer: string }>;
  protocol_guides: Array<{ title: string; url: string; description: string }>;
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
    services: mission.services || [],
    visa_eta_guidance: content.visa_eta_guidance || "",
    legalization_guidance: content.legalization_guidance || "",
    consular_hours: content.consular_hours || "",
    holiday_closures: content.holiday_closures || [],
    faqs: content.faqs || [],
    protocol_guides: content.protocol_guides || [],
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
      const services = form.services;
      const content = {
        visa_eta_guidance: form.visa_eta_guidance,
        legalization_guidance: form.legalization_guidance,
        consular_hours: form.consular_hours,
        holiday_closures: form.holiday_closures,
        faqs: form.faqs,
        protocol_guides: form.protocol_guides,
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

  const updateArrayItem = <K extends "services" | "holiday_closures" | "faqs" | "protocol_guides",>(key: K, index: number, field: string, value: string) => {
    const rows = form?.[key] as Array<Record<string, string>> | undefined;
    if (!rows) return;
    update(key, rows.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row) as FormState[K]);
  };
  const removeArrayItem = <K extends "services" | "holiday_closures" | "faqs" | "protocol_guides",>(key: K, index: number) => {
    const rows = form?.[key] as Array<Record<string, string>> | undefined;
    if (rows) update(key, rows.filter((_, rowIndex) => rowIndex !== index) as FormState[K]);
  };
  const addArrayItem = <K extends "services" | "holiday_closures" | "faqs" | "protocol_guides",>(key: K, item: Record<string, string>) => {
    const rows = form?.[key] as Array<Record<string, string>> | undefined;
    if (rows) update(key, [...rows, item] as FormState[K]);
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
                <p className="govuk-body">Add each service or item using the fields below. You can write normally; the site stores and formats the information for you.</p>
                <h4 className="govuk-heading-s">Services offered</h4>
                {form.services.map((service, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5" key={`service-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Service {index + 1}</legend>{([['service_name','Service name'],['category','Category'],['audience','Who this is for'],['description','Description'],['eligibility','Eligibility'],['requirements','What you need'],['process','How to apply'],['fee_information','Fees'],['processing_time','Processing time'],['service_url','Link to service']] as const).map(([field, label]) => <div className="govuk-form-group" key={field}><label className="govuk-label" htmlFor={`service-${index}-${field}`}>{label}</label>{['description','requirements','process','fee_information'].includes(field) ? <textarea id={`service-${index}-${field}`} className="govuk-textarea" rows={3} value={service[field] || ''} onChange={(event) => updateArrayItem('services', index, field, event.target.value)} /> : <input id={`service-${index}-${field}`} className="govuk-input" type={field === 'service_url' ? 'url' : 'text'} value={service[field] || ''} onChange={(event) => updateArrayItem('services', index, field, event.target.value)} />}</div>)}<button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('services', index)}>Remove service</button></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('services', { service_name: '', category: '', audience: '', description: '', eligibility: '', requirements: '', process: '', fee_information: '', processing_time: '', service_url: '' })}>Add a service</button>
                <div className="govuk-form-group"><label htmlFor="visa-guidance" className="govuk-label">Foreign visa and eTA guidance</label><textarea id="visa-guidance" className="govuk-textarea" rows={4} value={form.visa_eta_guidance} onChange={(event) => update("visa_eta_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="legalization-guidance" className="govuk-label">Legalisation and document guidance</label><textarea id="legalization-guidance" className="govuk-textarea" rows={4} value={form.legalization_guidance} onChange={(event) => update("legalization_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="consular-hours" className="govuk-label">Consular hours and holiday closures</label><textarea id="consular-hours" className="govuk-textarea" rows={4} value={form.consular_hours} onChange={(event) => update("consular_hours", event.target.value)} /><p className="govuk-hint">Regular opening days, appointment requirements and seasonal hours.</p></div>
                <h4 className="govuk-heading-s">Holiday closure dates</h4>
                {form.holiday_closures.map((closure, index) => <div className="govuk-grid-row govuk-!-margin-bottom-3" key={`closure-${index}`}><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`closure-date-${index}`}>Date</label><input id={`closure-date-${index}`} type="date" className="govuk-input" value={closure.date} onChange={(event) => updateArrayItem('holiday_closures', index, 'date', event.target.value)} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`closure-name-${index}`}>Holiday or closure name</label><input id={`closure-name-${index}`} className="govuk-input" value={closure.name} onChange={(event) => updateArrayItem('holiday_closures', index, 'name', event.target.value)} /><button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('holiday_closures', index)}>Remove date</button></div></div>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('holiday_closures', { date: '', name: '' })}>Add closure date</button>
                <h4 className="govuk-heading-s">Frequently asked questions</h4>
                {form.faqs.map((faq, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5" key={`faq-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Question {index + 1}</legend><div className="govuk-form-group"><label className="govuk-label" htmlFor={`faq-q-${index}`}>Question</label><input id={`faq-q-${index}`} className="govuk-input" value={faq.question} onChange={(event) => updateArrayItem('faqs', index, 'question', event.target.value)} /></div><div className="govuk-form-group"><label className="govuk-label" htmlFor={`faq-a-${index}`}>Answer</label><textarea id={`faq-a-${index}`} className="govuk-textarea" rows={4} value={faq.answer} onChange={(event) => updateArrayItem('faqs', index, 'answer', event.target.value)} /></div><button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('faqs', index)}>Remove question</button></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('faqs', { question: '', answer: '' })}>Add a question</button>
                <h4 className="govuk-heading-s">Protocol and accreditation guides</h4>
                {form.protocol_guides.map((guide, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5" key={`guide-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Guide {index + 1}</legend>{([['title','Title'],['description','Description'],['url','Link']] as const).map(([field, label]) => <div className="govuk-form-group" key={field}><label className="govuk-label" htmlFor={`guide-${index}-${field}`}>{label}</label>{field === 'description' ? <textarea id={`guide-${index}-${field}`} className="govuk-textarea" rows={3} value={guide[field]} onChange={(event) => updateArrayItem('protocol_guides', index, field, event.target.value)} /> : <input id={`guide-${index}-${field}`} className="govuk-input" value={guide[field]} onChange={(event) => updateArrayItem('protocol_guides', index, field, event.target.value)} />}</div>)}<button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('protocol_guides', index)}>Remove guide</button></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('protocol_guides', { title: '', url: '', description: '' })}>Add a guide</button>
                <button type="submit" className="govuk-button" disabled={saving}>{saving ? "Saving…" : "Save mission profile and services"}</button>
              </form>
            </>}
          </section>
        </div>
      </main>
    </div>
  );
}
