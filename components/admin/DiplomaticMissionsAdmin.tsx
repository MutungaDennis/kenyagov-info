"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import GovUKBackLink from "@/components/govuk/BackLink";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";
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
type AccreditationBody = { name: string; relationship: string };
type HonoraryConsulate = { country_iso_code: string; location: string };
type MissionLeader = { id?: string; name: string; title: string; start_date: string | null; end_date: string | null; is_current: boolean; profile_url: string | null; image_url: string | null };
type InformationCard = { title: string; category: string; description: string; link_label: string; url: string };
type MissionContent = {
  information_cards: InformationCard[];
  visa_eta_guidance: string;
  legalization_guidance: string;
  consular_hours: string;
  what_mission_does_not_do: string;
  before_you_visit: string;
  visit_status: "regular" | "appointment_only" | "temporarily_closed";
  updated_at?: string | null;
  holiday_closures: Array<{ date: string; name: string }>;
  faqs: Array<{ question: string; answer: string }>;
  protocol_guides: Array<{ title: string; url: string; description: string }>;
  accreditation_bodies: AccreditationBody[];
  honorary_consulates: HonoraryConsulate[];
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
  leaders: MissionLeader[];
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
  accreditation_bodies: AccreditationBody[];
  honorary_consulates: HonoraryConsulate[];
  services: MissionService[];
  leaders: MissionLeader[];
  visa_eta_guidance: string;
  legalization_guidance: string;
  consular_hours: string;
  what_mission_does_not_do: string;
  before_you_visit: string;
  visit_status: MissionContent["visit_status"];
  holiday_closures: Array<{ date: string; name: string }>;
  faqs: Array<{ question: string; answer: string }>;
  protocol_guides: Array<{ title: string; url: string; description: string }>;
  information_cards: InformationCard[];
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
  const content = mission.content || { information_cards: [], visa_eta_guidance: "", legalization_guidance: "", consular_hours: "", what_mission_does_not_do: "", before_you_visit: "", visit_status: "regular" as const, holiday_closures: [], faqs: [], protocol_guides: [], accreditation_bodies: [], honorary_consulates: [] };
  return {
    mission_direction: extension.mission_direction,
    host_country_iso_code: extension.host_country_iso_code || "KE",
    origin_country_iso_code: extension.origin_country_iso_code || "KE",
    mission_status: extension.mission_status || "Active",
    diplomatic_plate_code: extension.diplomatic_plate_code == null ? "" : String(extension.diplomatic_plate_code),
    credentials_presentation_date: extension.credentials_presentation_date || "",
    accreditations: (extension.diplomatic_accreditations || []).map((item) => item.accredited_country_iso_code).join(", "),
    services: mission.services || [],
    leaders: mission.leaders || [],
    accreditation_bodies: content.accreditation_bodies || [],
    honorary_consulates: content.honorary_consulates || [],
    visa_eta_guidance: content.visa_eta_guidance || "",
    legalization_guidance: content.legalization_guidance || "",
    consular_hours: content.consular_hours || "",
    what_mission_does_not_do: content.what_mission_does_not_do || "",
    before_you_visit: content.before_you_visit || "",
    visit_status: content.visit_status || "regular",
    holiday_closures: content.holiday_closures || [],
    faqs: content.faqs || [],
    protocol_guides: content.protocol_guides || [],
    information_cards: content.information_cards || [],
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
        what_mission_does_not_do: form.what_mission_does_not_do,
        before_you_visit: form.before_you_visit,
        accreditation_bodies: form.accreditation_bodies,
        honorary_consulates: form.honorary_consulates,
        holiday_closures: form.holiday_closures,
        faqs: form.faqs,
        protocol_guides: form.protocol_guides,
        information_cards: form.information_cards,
      };
      const response = await fetch("/api/admin/diplomatic-missions", {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institution_id: selected.id, mission_direction: form.mission_direction,
          host_country_iso_code: form.host_country_iso_code, origin_country_iso_code: form.origin_country_iso_code,
          mission_status: form.mission_status, diplomatic_plate_code: form.diplomatic_plate_code,
          credentials_presentation_date: form.credentials_presentation_date,
          accreditations: form.accreditations.split(/[\s,;]+/).filter(Boolean), visit_status: form.visit_status, leaders: form.leaders, services, content,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Changes could not be saved.");
      await mutate();
      setSaveMessage("Mission profile, cards, services and guidance saved.");
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Changes could not be saved.");
    } finally { setSaving(false); }
  };

  type EditableArrayKey = "services" | "holiday_closures" | "faqs" | "protocol_guides" | "accreditation_bodies" | "honorary_consulates" | "leaders" | "information_cards";
  const updateArrayItem = <K extends EditableArrayKey,>(key: K, index: number, field: string, value: string | boolean) => {
    const rows = form?.[key] as Array<Record<string, unknown>> | undefined;
    if (!rows) return;
    update(key, rows.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row) as FormState[K]);
  };
  const removeArrayItem = <K extends EditableArrayKey,>(key: K, index: number) => {
    const rows = form?.[key] as Array<Record<string, unknown>> | undefined;
    if (rows) update(key, rows.filter((_, rowIndex) => rowIndex !== index) as FormState[K]);
  };
  const addArrayItem = <K extends EditableArrayKey,>(key: K, item: Record<string, unknown>) => {
    const rows = form?.[key] as Array<Record<string, unknown>> | undefined;
    if (rows) update(key, [...rows, item] as FormState[K]);
  };
  const moveInformationCard = (index: number, offset: -1 | 1) => {
    if (!form) return;
    const cards = [...form.information_cards];
    const destination = index + offset;
    if (destination < 0 || destination >= cards.length) return;
    [cards[index], cards[destination]] = [cards[destination], cards[index]];
    update("information_cards", cards);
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
              <p className="govuk-body-s"><Link className="govuk-link" href={`/government/institutions/${selected.slug}`} target="_blank">View public profile<ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></Link>{" · "}<Link className="govuk-link" href={adminPath(`institutions/${selected.id}/edit`)}>Edit address, contacts and website</Link></p>
              <form onSubmit={save}>
                <details className="govuk-details" open><summary className="govuk-details__summary"><span className="govuk-details__summary-text">Mission direction and accreditation</span></summary><div className="govuk-details__text">
                  <div className="govuk-form-group"><label htmlFor="mission-direction" className="govuk-label">Mission direction</label><select id="mission-direction" className="govuk-select" value={form.mission_direction} onChange={(event) => update("mission_direction", event.target.value as FormState["mission_direction"])}><option value="Outbound">Kenyan mission abroad</option><option value="Inbound">Foreign mission in Kenya</option></select></div>
                  <div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="host-country-code" className="govuk-label">Host country ISO code</label><input id="host-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.host_country_iso_code} onChange={(event) => update("host_country_iso_code", event.target.value.toUpperCase())} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="origin-country-code" className="govuk-label">Origin country ISO code</label><input id="origin-country-code" className="govuk-input" maxLength={2} autoCapitalize="characters" value={form.origin_country_iso_code} onChange={(event) => update("origin_country_iso_code", event.target.value.toUpperCase())} /></div></div>
                  <div className="govuk-form-group"><label htmlFor="mission-status" className="govuk-label">Mission status</label><select id="mission-status" className="govuk-select" value={form.mission_status} onChange={(event) => update("mission_status", event.target.value as FormState["mission_status"])}><option value="Active">Active</option><option value="Suspended">Suspended</option><option value="Closed">Closed</option></select></div>
                  <div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="diplomatic-plate-code" className="govuk-label">Diplomatic plate code</label><input id="diplomatic-plate-code" className="govuk-input" inputMode="numeric" value={form.diplomatic_plate_code} onChange={(event) => update("diplomatic_plate_code", event.target.value)} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label htmlFor="credentials-date" className="govuk-label">Credentials presentation date</label><input id="credentials-date" className="govuk-input" type="date" value={form.credentials_presentation_date} onChange={(event) => update("credentials_presentation_date", event.target.value)} /></div></div>
                  <div className="govuk-form-group"><label htmlFor="mission-accreditations" className="govuk-label">Accredited countries</label><textarea id="mission-accreditations" className="govuk-textarea" rows={2} value={form.accreditations} onChange={(event) => update("accreditations", event.target.value)} /><p className="govuk-hint">Two-letter ISO country codes, separated by commas.</p></div>
                  <h3 className="govuk-heading-s">Regional organizations and bodies</h3>
                  <p className="govuk-hint">Add regional organizations, UN agencies, and other bodies separately from country ISO codes.</p>
                  {form.accreditation_bodies.map((body, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-4" key={`body-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Organization {index + 1}</legend><div className="govuk-form-group"><label className="govuk-label" htmlFor={`body-name-${index}`}>Organization or body</label><input id={`body-name-${index}`} className="govuk-input" value={body.name} onChange={(event) => updateArrayItem("accreditation_bodies", index, "name", event.target.value)} /></div><div className="govuk-form-group"><label className="govuk-label" htmlFor={`body-relationship-${index}`}>Relationship</label><input id={`body-relationship-${index}`} className="govuk-input" value={body.relationship} onChange={(event) => updateArrayItem("accreditation_bodies", index, "relationship", event.target.value)} placeholder="For example: accredited to, represents at, or liaison with" /></div><button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem("accreditation_bodies", index)}>Remove organization</button></fieldset>)}
                  <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem("accreditation_bodies", { name: "", relationship: "" })}>Add an organization or body</button>
                  <h3 className="govuk-heading-s">Honorary consulates</h3>
                  {form.honorary_consulates.map((consulate, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-4" key={`consulate-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Honorary consulate {index + 1}</legend><div className="govuk-form-group"><label className="govuk-label" htmlFor={`consulate-country-${index}`}>Country ISO code</label><input id={`consulate-country-${index}`} className="govuk-input" maxLength={2} value={consulate.country_iso_code} onChange={(event) => updateArrayItem("honorary_consulates", index, "country_iso_code", event.target.value.toUpperCase())} /></div><div className="govuk-form-group"><label className="govuk-label" htmlFor={`consulate-location-${index}`}>City or office details</label><input id={`consulate-location-${index}`} className="govuk-input" value={consulate.location} onChange={(event) => updateArrayItem("honorary_consulates", index, "location", event.target.value)} /></div><button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem("honorary_consulates", index)}>Remove honorary consulate</button></fieldset>)}
                  <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem("honorary_consulates", { country_iso_code: "", location: "" })}>Add an honorary consulate</button>
                </div></details>

                <h3 className="govuk-heading-m">Mission staff and diplomatic heads</h3>
                <p className="govuk-body">Update names and titles, or switch off public display when someone no longer serves. Inactive records are retained in the admin list for history.</p>
                {form.leaders.map((leader, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5 govuk-!-padding-3 govuk-!-border" key={leader.id || `new-leader-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Person {index + 1}{leader.is_current ? " — shown publicly" : " — not shown publicly"}</legend><div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`leader-name-${index}`}>Full name</label><input id={`leader-name-${index}`} className="govuk-input" value={leader.name} onChange={(event) => updateArrayItem("leaders", index, "name", event.target.value)} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`leader-title-${index}`}>Role or title</label><input id={`leader-title-${index}`} className="govuk-input" value={leader.title} onChange={(event) => updateArrayItem("leaders", index, "title", event.target.value)} /></div></div><div className="govuk-grid-row"><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`leader-start-${index}`}>Start date</label><input id={`leader-start-${index}`} type="date" className="govuk-input" value={leader.start_date || ""} onChange={(event) => updateArrayItem("leaders", index, "start_date", event.target.value)} /></div><div className="govuk-grid-column-one-half govuk-form-group"><label className="govuk-label" htmlFor={`leader-end-${index}`}>End date</label><input id={`leader-end-${index}`} type="date" className="govuk-input" value={leader.end_date || ""} onChange={(event) => updateArrayItem("leaders", index, "end_date", event.target.value)} /></div></div><div className="govuk-form-group"><label className="govuk-label" htmlFor={`leader-profile-${index}`}>Public profile link (optional)</label><input id={`leader-profile-${index}`} type="url" className="govuk-input" value={leader.profile_url || ""} onChange={(event) => updateArrayItem("leaders", index, "profile_url", event.target.value)} /></div><div className="govuk-checkboxes"><div className="govuk-checkboxes__item"><input id={`leader-current-${index}`} type="checkbox" className="govuk-checkboxes__input" checked={leader.is_current} onChange={(event) => updateArrayItem("leaders", index, "is_current", event.target.checked)} /><label className="govuk-label govuk-checkboxes__label" htmlFor={`leader-current-${index}`}>Show this person on the public mission profile</label></div></div></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem("leaders", { name: "", title: "", start_date: null, end_date: null, is_current: true, profile_url: null, image_url: null })}>Add a staff member</button>

                <h3 className="govuk-heading-m">Homepage information cards</h3>
                <p className="govuk-body">Add only information that is ready for visitors. Use the same category for related cards to group them together. Cards open a mission information page from their category; Services and Leadership pages are populated from the records below. Leave contact information to the mission profile so it stays visible across all mission pages. A destination URL may be an internal path or an official HTTP(S) website.</p>
                {form.information_cards.map((card, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5 govuk-!-padding-3 govuk-!-border" key={`information-card-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Card {index + 1}</legend>{([['title','Card title'],['category','Category'],['description','Short description'],['link_label','Link label'],['url','Destination URL']] as const).map(([field, label]) => <div className="govuk-form-group" key={field}><label className="govuk-label" htmlFor={`information-card-${index}-${field}`}>{label}</label>{field === 'description' ? <textarea id={`information-card-${index}-${field}`} className="govuk-textarea" rows={2} value={card[field]} onChange={(event) => updateArrayItem('information_cards', index, field, event.target.value)} /> : <input id={`information-card-${index}-${field}`} className="govuk-input" type="text" inputMode={field === 'url' ? 'url' : undefined} placeholder={field === 'url' ? '#mission-services or https://example.gov' : undefined} value={card[field]} onChange={(event) => updateArrayItem('information_cards', index, field, event.target.value)} />}</div>)}<button type="button" className="govuk-button govuk-button--secondary" disabled={index === 0} onClick={() => moveInformationCard(index, -1)}>Move card up</button><button type="button" className="govuk-button govuk-button--secondary" disabled={index === form.information_cards.length - 1} onClick={() => moveInformationCard(index, 1)}>Move card down</button><button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('information_cards', index)}>Remove card</button></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('information_cards', { title: '', category: '', description: '', link_label: '', url: '' })}>Add an information card</button>

                <h3 className="govuk-heading-m">Services and consular support</h3>
                <p className="govuk-body">Add each service or item using the fields below. You can write normally; the site stores and formats the information for you.</p>
                <h4 className="govuk-heading-s">Services offered</h4>
                {form.services.map((service, index) => <fieldset className="govuk-fieldset govuk-!-margin-bottom-5" key={`service-${index}`}><legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Service {index + 1}</legend>{([['service_name','Service name'],['category','Category'],['audience','Who this is for'],['description','Description'],['eligibility','Eligibility'],['requirements','What you need'],['process','How to apply'],['fee_information','Fees'],['processing_time','Processing time'],['service_url','Link to service']] as const).map(([field, label]) => <div className="govuk-form-group" key={field}><label className="govuk-label" htmlFor={`service-${index}-${field}`}>{label}</label>{['description','requirements','process','fee_information'].includes(field) ? <textarea id={`service-${index}-${field}`} className="govuk-textarea" rows={3} value={service[field] || ''} onChange={(event) => updateArrayItem('services', index, field, event.target.value)} /> : <input id={`service-${index}-${field}`} className="govuk-input" type={field === 'service_url' ? 'url' : 'text'} value={service[field] || ''} onChange={(event) => updateArrayItem('services', index, field, event.target.value)} />}</div>)}<button type="button" className="govuk-button govuk-button--secondary" onClick={() => removeArrayItem('services', index)}>Remove service</button></fieldset>)}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => addArrayItem('services', { service_name: '', category: '', audience: '', description: '', eligibility: '', requirements: '', process: '', fee_information: '', processing_time: '', service_url: '' })}>Add a service</button>
                <div className="govuk-form-group"><label htmlFor="visa-guidance" className="govuk-label">Foreign visa and eTA guidance</label><textarea id="visa-guidance" className="govuk-textarea" rows={4} value={form.visa_eta_guidance} onChange={(event) => update("visa_eta_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="legalization-guidance" className="govuk-label">Legalisation and document guidance</label><textarea id="legalization-guidance" className="govuk-textarea" rows={4} value={form.legalization_guidance} onChange={(event) => update("legalization_guidance", event.target.value)} /></div>
                <div className="govuk-form-group"><label htmlFor="consular-hours" className="govuk-label">Consular hours and holiday closures</label><textarea id="consular-hours" className="govuk-textarea" rows={5} value={form.consular_hours} onChange={(event) => update("consular_hours", event.target.value)} /><p className="govuk-hint">Enter each opening-hours note on a separate line. The public profile preserves these lines.</p></div>
                <div className="govuk-form-group"><label htmlFor="visit-status" className="govuk-label">Visitor status</label><select id="visit-status" className="govuk-select" value={form.visit_status} onChange={(event) => update("visit_status", event.target.value as FormState["visit_status"])}><option value="regular">Regular visitor arrangements</option><option value="appointment_only">Open by appointment only</option><option value="temporarily_closed">Temporarily closed to visitors</option></select><p className="govuk-hint">A holiday closure date automatically overrides this status for that day.</p></div>
                <div className="govuk-form-group"><label htmlFor="does-not-do" className="govuk-label">What this mission DOES NOT do</label><textarea id="does-not-do" className="govuk-textarea" rows={4} value={form.what_mission_does_not_do} onChange={(event) => update("what_mission_does_not_do", event.target.value)} /><p className="govuk-hint">Use separate lines for separate points. For example, explain whether visa applications are handled at the counter.</p></div>
                <div className="govuk-form-group"><label htmlFor="before-you-visit" className="govuk-label">Before you visit — gate and security rules</label><textarea id="before-you-visit" className="govuk-textarea" rows={5} value={form.before_you_visit} onChange={(event) => update("before_you_visit", event.target.value)} /><p className="govuk-hint">List ID, bag, electronics, appointment, and entry requirements on separate lines.</p></div>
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
