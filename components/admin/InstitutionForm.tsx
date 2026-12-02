"use client";

import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  ARM_OF_GOVERNMENT_OPTIONS,
  CONSTITUTIONAL_STATUS_OPTIONS,
  FUNDING_MODEL_OPTIONS,
  GOVERNMENT_LEVEL_OPTIONS,
  INSTITUTION_CATEGORY_OPTIONS,
  INSTITUTION_CHANGE_NATURE_OPTIONS,
  INSTITUTION_NATURE_OPTIONS,
  INSTITUTION_STATUS_OPTIONS,
  LEGAL_BASIS_TYPE_OPTIONS,
  OPERATIONAL_MODEL_OPTIONS,
  TEMPORARY_BODY_TYPES,
  VERIFICATION_STATUS_OPTIONS,
  formHasOrganisationalChange,
  formatTextArray,
  fundingModelImpliesExchequer,
  isInstitutionEarmarked,
  isInstitutionHistorical,
  isInstitutionLifecycleNoted,
  joinMultiValueField,
  lifecycleChangeUi,
  parseMultiValueField,
} from "@/lib/institutions/fields";
import InstitutionLinkPicker from "@/components/admin/InstitutionLinkPicker";
import TemplateFieldEditor from "@/components/admin/TemplateFieldEditor";
import SuggestField from "@/components/admin/SuggestField";
import {
  SOCIAL_PLATFORM_OPTIONS,
  parseSocialLinks,
  type SocialLink,
} from "@/lib/leaders/titles-social";
import {
  COFOG_DIVISIONS,
  groupsForDivisionValue,
  withCurrentOption,
  mergeOptionLists,
} from "@/lib/institutions/cofog";

export const HEALTHCARE_LEVELS = [
  { key: "level-1", label: "Level 1 — Community health units", mandate: "Preventive care, health promotion and community follow-up." },
  { key: "level-2", label: "Level 2 — Dispensaries and clinics", mandate: "Basic outpatient care, common ailments, simple tests and immunisation." },
  { key: "level-3", label: "Level 3 — Health centres", mandate: "Comprehensive outpatient care, normal maternity, minor procedures and chronic disease care." },
  { key: "level-4", label: "Level 4 — Sub-county hospitals", mandate: "Primary referral care, specialist clinics, surgery, imaging and emergency care." },
  { key: "level-5", label: "Level 5 — County referral hospitals", mandate: "Regional specialist care, ICU/HDU, advanced imaging and multidisciplinary surgery." },
  { key: "level-6", label: "Level 6 — National teaching and referral hospitals", mandate: "Highly specialised care, research, training and complex rehabilitation." },
] as const;

function readTemplateLevel(value: string) {
  try { return (JSON.parse(value || "{}").healthcareLevel as string) || ""; } catch { return ""; }
}

function setTemplateLevel(value: string, level: string) {
  let data: Record<string, unknown> = {};
  try { data = JSON.parse(value || "{}"); } catch { data = {}; }
  return JSON.stringify({ ...data, healthcareLevel: level }, null, 2);
}

type InstitutionContactPoint = { type: "email" | "telephone" | "mobile"; purpose: string; value: string };

function contactPointsFromRow(data: Record<string, unknown>): InstitutionContactPoint[] {
  const raw = data.contact_points;
  let points: unknown = raw;
  if (typeof raw === "string") {
    try {
      points = JSON.parse(raw);
    } catch {
      points = [];
    }
  }
  if (Array.isArray(points) && points.length) {
    return points.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const point = item as Record<string, unknown>;
      const type = point.type === "email" ? "email" : point.type === "mobile" ? "mobile" : point.type === "telephone" || point.type === "phone" ? "telephone" : null;
      const value = String(point.value ?? "").trim();
      if (!type || !value) return [];
      return [{ type, purpose: String(point.purpose ?? "General inquiries"), value }];
    });
  }
  return [
    ...(data.email ? [{ type: "email" as const, purpose: "General inquiries", value: String(data.email) }] : []),
    ...(data.phone ? [{ type: "telephone" as const, purpose: "General inquiries", value: String(data.phone) }] : []),
    ...(data.toll_free ? [{ type: "telephone" as const, purpose: "Toll-free", value: String(data.toll_free) }] : []),
    ...(data.whatsapp ? [{ type: "mobile" as const, purpose: "WhatsApp", value: String(data.whatsapp) }] : []),
  ];
}

function parseContactPoints(value: string): InstitutionContactPoint[] {
  try {
    const points = JSON.parse(value) as unknown;
    return Array.isArray(points)
      ? points.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const point = item as Record<string, unknown>;
          const type = point.type === "email" ? "email" : point.type === "mobile" ? "mobile" : point.type === "telephone" || point.type === "phone" ? "telephone" : null;
          const value = String(point.value ?? "").trim();
          if (!type) return [];
          return [{ type, purpose: String(point.purpose ?? "General inquiries").trim(), value }];
        })
      : [];
  } catch {
    return [];
  }
}

export type InstitutionFormState = {
  name: string;
  short_name: string;
  official_name: string;
  slug: string;
  record_kind: "institution" | "temporary_body" | "fund_levy";
  temporary_body_type: string;
  fund_levy_type: string;
  fund_classification: string;
  fund_legal_form: string;
  accessibility_type: string;
  funding_source: string;
  application_url: string;
  fund_operational_structure: string;
  term_start_date: string;
  term_end_date: string;
  /** Hierarchy — UUIDs linking to other institutions */
  parent_institution_id: string;
  parent_institution_label: string;
  supervising_ministry_id: string;
  supervising_ministry_label: string;
  reports_to_institution_id: string;
  reports_to_institution_label: string;
  /** Historical lineage: this body replaced / was renamed from */
  predecessor_institution_id: string;
  predecessor_institution_label: string;
  /** Historical lineage: renamed to / merged into / succeeded by */
  successor_institution_id: string;
  successor_institution_label: string;
  former_names: string;
  aliases: string;
  common_misspellings: string;
  institution_category: string;
  institution_type: string;
  institution_subtype: string;
  institution_nature: string;
  government_level: string;
  arm_of_government: string;
  constitutional_status: string;
  mtef_sector: string;
  jurisdiction_scope: string;
  operational_model: string;
  cofog_division: string;
  cofog_group: string;
  legal_basis_type: string;
  legal_basis_name: string;
  legal_basis_reference: string;
  establishment_act: string;
  established_date: string;
  operational_date: string;
  /** When the current Status took effect (merged, dissolved, renamed, …) or planned date if earmarked */
  status_effective_date: string;
  /** Why the change happened or why it is planned */
  lifecycle_change_reason: string;
  appointing_authority: string;
  funding_model: string;
  is_exchequer_funded: boolean;
  generates_own_revenue: boolean;
  receives_donor_funding: boolean;
  is_commercial_entity: boolean;
  is_regulator: boolean;
  regulated_sectors: string;
  offers_public_services: boolean;
  service_delivery_modes: string;
  has_online_services: boolean;
  ecitizen_integrated: boolean;
  api_available: boolean;
  open_data_available: boolean;
  publishes_annual_reports: boolean;
  publishes_budget: boolean;
  description: string;
  mandate: string;
  vision: string;
  mission: string;
  functions: string;
  keywords: string;
  target_population: string;
  headquarters: string;
  physical_address: string;
  postal_address: string;
  map_url: string;
  website_url: string;
  portal_url: string;
  email: string;
  phone: string;
  contact_points: string;
  fax: string;
  toll_free: string;
  whatsapp: string;
  latitude: string;
  longitude: string;
  /** FK to leaders.id when head is linked from the directory */
  current_head_id: string;
  /** Display name snapshot (auto-filled when a leader is picked) */
  current_head: string;
  head_title: string;
  head_appointment_date: string;
  board_chair: string;
  /** Organisation social profiles (saved as social_media jsonb) */
  social_links: SocialLink[];
  logo_url: string;
  cover_image_url: string;
  citizen_charter_url: string;
  complaints_mechanism_url: string;
  procurement_portal_url: string;
  last_annual_report_year: string;
  last_audit_opinion: string;
  transparency_score: string;
  number_of_employees: string;
  annual_budget_estimate: string;
  status: string;
  verification_status: string;
  is_active: boolean;
  /**
   * UI-only: admin ticked that organisational change(s) occurred.
   * Not a DB column — drives nature-of-change / successor fields.
   */
  has_organisational_change: boolean;
  data_source: string;
  source_url: string;
  template_key: string;
  template_data: string;
};

export const emptyInstitutionForm = (): InstitutionFormState => ({
  name: "",
  short_name: "",
  official_name: "",
  slug: "",
  record_kind: "institution",
  temporary_body_type: "",
  fund_levy_type: "",
  fund_classification: "",
  fund_legal_form: "",
  accessibility_type: "",
  funding_source: "",
  application_url: "",
  fund_operational_structure: "",
  term_start_date: "",
  term_end_date: "",
  parent_institution_id: "",
  parent_institution_label: "",
  supervising_ministry_id: "",
  supervising_ministry_label: "",
  reports_to_institution_id: "",
  reports_to_institution_label: "",
  predecessor_institution_id: "",
  predecessor_institution_label: "",
  successor_institution_id: "",
  successor_institution_label: "",
  former_names: "",
  aliases: "",
  common_misspellings: "",
  institution_category: "",
  institution_type: "",
  institution_subtype: "",
  institution_nature: "",
  government_level: "National",
  arm_of_government: "Executive",
  constitutional_status: "",
  mtef_sector: "",
  jurisdiction_scope: "",
  operational_model: "",
  cofog_division: "",
  cofog_group: "",
  legal_basis_type: "",
  legal_basis_name: "",
  legal_basis_reference: "",
  establishment_act: "",
  established_date: "",
  operational_date: "",
  status_effective_date: "",
  lifecycle_change_reason: "",
  appointing_authority: "",
  funding_model: "",
  is_exchequer_funded: false,
  generates_own_revenue: false,
  receives_donor_funding: false,
  is_commercial_entity: false,
  is_regulator: false,
  regulated_sectors: "",
  offers_public_services: false,
  service_delivery_modes: "",
  has_online_services: false,
  ecitizen_integrated: false,
  api_available: false,
  open_data_available: false,
  publishes_annual_reports: false,
  publishes_budget: false,
  description: "",
  mandate: "",
  vision: "",
  mission: "",
  functions: "",
  keywords: "",
  target_population: "",
  headquarters: "",
  physical_address: "",
  postal_address: "",
  map_url: "",
  website_url: "",
  portal_url: "",
  email: "",
  phone: "",
  contact_points: "[]",
  fax: "",
  toll_free: "",
  whatsapp: "",
  latitude: "",
  longitude: "",
  current_head_id: "",
  current_head: "",
  head_title: "",
  head_appointment_date: "",
  board_chair: "",
  social_links: [],
  logo_url: "",
  cover_image_url: "",
  citizen_charter_url: "",
  complaints_mechanism_url: "",
  procurement_portal_url: "",
  last_annual_report_year: "",
  last_audit_opinion: "",
  transparency_score: "",
  number_of_employees: "",
  annual_budget_estimate: "",
  status: "Active",
  verification_status: "Unverified",
  is_active: true,
  has_organisational_change: false,
  data_source: "",
  source_url: "",
  template_key: "",
  template_data: "{}",
});

export function institutionFormFromRow(
  data: Record<string, unknown>,
): InstitutionFormState {
  const s = (k: string) =>
    data[k] != null && data[k] !== "" ? String(data[k]) : "";
  const b = (k: string) => Boolean(data[k]);
  const d = (k: string) => {
    const v = data[k];
    if (!v) return "";
    return String(v).slice(0, 10);
  };
  const n = (k: string) =>
    data[k] != null && data[k] !== "" ? String(data[k]) : "";

  return {
    ...emptyInstitutionForm(),
    name: s("name"),
    short_name: s("short_name"),
    official_name: s("official_name"),
    slug: s("slug"),
    record_kind: s("record_kind") === "temporary_body" ? "temporary_body" : s("record_kind") === "fund_levy" ? "fund_levy" : "institution",
    temporary_body_type: s("temporary_body_type"),
    fund_levy_type: s("fund_levy_type"),
    fund_classification: s("fund_classification"),
    fund_legal_form: s("fund_legal_form"),
    accessibility_type: s("accessibility_type"),
    funding_source: s("funding_source"),
    application_url: s("application_url"),
    fund_operational_structure: s("fund_operational_structure"),
    term_start_date: d("term_start_date"),
    term_end_date: d("term_end_date"),
    parent_institution_id: s("parent_institution_id"),
    parent_institution_label: s("parent_institution_label"),
    supervising_ministry_id: s("supervising_ministry_id"),
    supervising_ministry_label: s("supervising_ministry_label"),
    reports_to_institution_id: s("reports_to_institution_id"),
    reports_to_institution_label: s("reports_to_institution_label"),
    predecessor_institution_id: s("predecessor_institution_id"),
    predecessor_institution_label: s("predecessor_institution_label"),
    successor_institution_id: s("successor_institution_id"),
    successor_institution_label: s("successor_institution_label"),
    former_names: formatTextArray(data.former_names),
    aliases: formatTextArray(data.aliases),
    common_misspellings: formatTextArray(data.common_misspellings),
    institution_category: s("institution_category"),
    institution_type: s("institution_type"),
    institution_subtype: s("institution_subtype"),
    institution_nature: s("institution_nature"),
    government_level: s("government_level") || "National",
    arm_of_government: s("arm_of_government") || "Executive",
    constitutional_status: s("constitutional_status"),
    mtef_sector: s("mtef_sector"),
    jurisdiction_scope: s("jurisdiction_scope"),
    operational_model: s("operational_model"),
    cofog_division: s("cofog_division"),
    cofog_group: s("cofog_group"),
    legal_basis_type: s("legal_basis_type"),
    legal_basis_name: s("legal_basis_name"),
    legal_basis_reference: s("legal_basis_reference"),
    establishment_act: s("establishment_act"),
    established_date: d("established_date"),
    operational_date: d("operational_date"),
    status_effective_date: d("status_effective_date"),
    lifecycle_change_reason: s("lifecycle_change_reason"),
    appointing_authority: s("appointing_authority"),
    funding_model: s("funding_model"),
    is_exchequer_funded: b("is_exchequer_funded"),
    generates_own_revenue: b("generates_own_revenue"),
    receives_donor_funding: b("receives_donor_funding"),
    is_commercial_entity: b("is_commercial_entity"),
    is_regulator: b("is_regulator"),
    regulated_sectors: formatTextArray(data.regulated_sectors),
    offers_public_services: b("offers_public_services"),
    service_delivery_modes: formatTextArray(data.service_delivery_modes),
    has_online_services: b("has_online_services"),
    ecitizen_integrated: b("ecitizen_integrated"),
    api_available: b("api_available"),
    open_data_available: b("open_data_available"),
    publishes_annual_reports: b("publishes_annual_reports"),
    publishes_budget: b("publishes_budget"),
    description: s("description"),
    mandate: s("mandate"),
    vision: s("vision"),
    mission: s("mission"),
    functions: formatTextArray(data.functions),
    keywords: formatTextArray(data.keywords),
    target_population: s("target_population"),
    headquarters: s("headquarters"),
    physical_address: s("physical_address"),
    postal_address: s("postal_address"),
    map_url: s("map_url"),
    website_url: s("website_url"),
    portal_url: s("portal_url"),
  email: s("email"),
  phone: s("phone"),
  contact_points: JSON.stringify(contactPointsFromRow(data)),
  fax: s("fax"),
    toll_free: s("toll_free"),
    whatsapp: s("whatsapp"),
    latitude: n("latitude"),
    longitude: n("longitude"),
    current_head_id: s("current_head_id"),
    current_head: s("current_head"),
    head_title: s("head_title"),
    head_appointment_date: d("head_appointment_date"),
    board_chair: s("board_chair"),
    social_links: parseSocialLinks(data.social_media),
    logo_url: s("logo_url"),
    cover_image_url: s("cover_image_url"),
    citizen_charter_url: s("citizen_charter_url"),
    complaints_mechanism_url: s("complaints_mechanism_url"),
    procurement_portal_url: s("procurement_portal_url"),
  last_annual_report_year: s("last_annual_report_year"),
  last_audit_opinion: s("last_audit_opinion"),
  transparency_score: n("transparency_score"),
  number_of_employees: s("number_of_employees"),
  annual_budget_estimate: s("annual_budget_estimate"),
    status: s("status") || "Active",
    verification_status: s("verification_status") || "Unverified",
    is_active: data.is_active !== false,
    has_organisational_change: formHasOrganisationalChange({
      status: data.status,
      status_effective_date: data.status_effective_date,
      successor_institution_id: data.successor_institution_id,
      predecessor_institution_id: data.predecessor_institution_id,
      lifecycle_change_reason: data.lifecycle_change_reason,
    }),
    data_source: s("data_source"),
    source_url: s("source_url"),
    template_key: s("template_key"),
    template_data: data.template_data ? JSON.stringify(data.template_data, null, 2) : "{}",
  };
}

type Props = {
  form: InstitutionFormState;
  onChange: (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => void;
  /** Update hierarchy / lineage UUID + display label fields */
  onHierarchyChange?: (
    field:
      | "parent_institution"
      | "supervising_ministry"
      | "reports_to_institution"
      | "predecessor_institution"
      | "successor_institution",
    pick: { id: string; label: string },
  ) => void;
  /** Social media rows */
  onSocialLinksChange?: (links: SocialLink[]) => void;
  onSubmit: (e: FormEvent) => void;
  submitting: boolean;
  submitLabel: string;
  /** When false, Save is disabled (no unsaved changes) */
  canSave?: boolean;
  /** Distinct values from DB — free-text entries reappear in suggestions after save */
  fieldOptions?: Partial<Record<string, string[]>>;
  /** @deprecated use fieldOptions.institution_type */
  institutionTypes?: string[];
  /** @deprecated use fieldOptions.mtef_sector */
  mtefSectors?: string[];
  cancelHref: string;
  extraActions?: ReactNode;
  /** Exclude this institution when picking parents (edit mode) */
  excludeInstitutionId?: string;
};

function Field({
  id,
  label,
  children,
  hint,
}: {
  id?: string;
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="govuk-form-group">
      <label className="govuk-label" htmlFor={id}>
        {label}
      </label>
      {hint && <div className="govuk-hint">{hint}</div>}
      {children}
    </div>
  );
}

export default function InstitutionForm({
  form,
  onChange,
  onHierarchyChange,
  onSocialLinksChange,
  onSubmit,
  submitting,
  submitLabel,
  canSave = true,
  fieldOptions = {},
  institutionTypes = [],
  mtefSectors = [],
  cancelHref,
  extraActions,
  excludeInstitutionId,
}: Props) {
  const saveEnabled = canSave && !submitting;
  const isTemporaryBody = form.record_kind === "temporary_body";
  const isFundLevy = form.record_kind === "fund_levy";
  const db = (key: string) => fieldOptions[key] || [];
  const typeOpts = db("institution_type").length
    ? db("institution_type")
    : institutionTypes;
  const mtefOpts = db("mtef_sector").length ? db("mtef_sector") : mtefSectors;

  const cofogDivisionOptions = withCurrentOption(
    mergeOptionLists(
      COFOG_DIVISIONS.map((d) => d.value),
      db("cofog_division"),
    ),
    form.cofog_division,
  );
  const selectedCofogGroups = parseMultiValueField(form.cofog_group);
  const selectedLegalBasisTypes = parseMultiValueField(form.legal_basis_type);

  const cofogGroupOptions = withCurrentOption(
    mergeOptionLists(
      groupsForDivisionValue(form.cofog_division).map((g) => g.value),
      selectedCofogGroups,
    ),
    "",
  );

  const legalBasisOptions = withCurrentOption(
    mergeOptionLists(LEGAL_BASIS_TYPE_OPTIONS, db("legal_basis_type"), selectedLegalBasisTypes),
    "",
  );

  const fundingImpliesExchequer = fundingModelImpliesExchequer(
    form.funding_model || "",
  );
  const contactPoints = parseContactPoints(form.contact_points);

  /** Emit a field change without a real DOM event (multi-select / sync) */
  const emitField = (name: string, value: string | boolean) => {
    if (typeof value === "boolean") {
      onChange({
        target: {
          name,
          type: "checkbox",
          checked: value,
          value: value ? "true" : "false",
        },
      } as ChangeEvent<HTMLInputElement>);
      return;
    }
    onChange({
      target: { name, type: "text", value },
    } as ChangeEvent<HTMLInputElement>);
  };

  const toggleMulti = (
    field: "cofog_group" | "legal_basis_type",
    option: string,
    selected: string[],
  ) => {
    const has = selected.some(
      (s) => s.toLowerCase() === option.toLowerCase(),
    );
    const next = has
      ? selected.filter((s) => s.toLowerCase() !== option.toLowerCase())
      : [...selected, option];
    emitField(field, joinMultiValueField(next));
  };

  const hasChange = Boolean(form.has_organisational_change);
  const earmarked = isInstitutionEarmarked(form.status);
  const historical = isInstitutionHistorical(form.status);
  const lifecycleNoted = isInstitutionLifecycleNoted(form.status);
  const changeUi = lifecycleChangeUi(form.status);
  const knownNatures = new Set<string>(
    INSTITUTION_CHANGE_NATURE_OPTIONS.map((o) => o.value),
  );
  const natureIsCustom =
    hasChange &&
    Boolean(form.status) &&
    form.status !== "Active" &&
    !knownNatures.has(form.status);
  const natureSelectValue = !hasChange
    ? ""
    : natureIsCustom
      ? "__other__"
      : knownNatures.has(form.status)
        ? form.status
        : "";

  /**
   * Toggle change section in one form update path.
   * Important: do NOT also emit status=Active when enabling — parent handlers
   * used to clear has_organisational_change whenever status was Active.
   */
  const setLifecycleChangeEnabled = (enabled: boolean) => {
    if (enabled) {
      // Single update: tick only. Nature of change is chosen next.
      onChange({
        target: {
          name: "has_organisational_change",
          type: "checkbox",
          checked: true,
          value: "true",
        },
      } as ChangeEvent<HTMLInputElement>);
      return;
    }
    const hasRecordedLifecycleDetails =
      form.status !== "Active" ||
      Boolean(
        form.status_effective_date ||
          form.lifecycle_change_reason ||
          form.successor_institution_id ||
          form.predecessor_institution_id,
      );
    if (
      hasRecordedLifecycleDetails &&
      !window.confirm(
        "Clear this institution's lifecycle status, effective date, reason and predecessor or successor links? This does not remove entries in Lifecycle, lineage and names.",
      )
    ) {
      return;
    }
    // Untick: clear lifecycle fields in one shot via sequential emits is racy;
    // use a dedicated synthetic that parent pages also handle via checkbox first.
    onChange({
      target: {
        name: "has_organisational_change",
        type: "checkbox",
        checked: false,
        value: "false",
      },
    } as ChangeEvent<HTMLInputElement>);
  };

  const onNatureOfChange = (value: string) => {
    if (value === "__other__") {
      if (
        !form.status ||
        form.status === "Active" ||
        knownNatures.has(form.status)
      ) {
        emitField("status", "Other");
      }
      return;
    }
    if (!value) {
      // Keep the section open; user cleared the dropdown only
      emitField("status", "Active");
      return;
    }
    emitField("status", value);
    if (
      (isInstitutionHistorical(value) || isInstitutionEarmarked(value)) &&
      !form.is_active
    ) {
      emitField("is_active", true);
    }
  };

  const statusOptions = withCurrentOption(
    mergeOptionLists(INSTITUTION_STATUS_OPTIONS, db("status")),
    form.status,
  );
  const verificationOptions = withCurrentOption(
    mergeOptionLists(VERIFICATION_STATUS_OPTIONS, db("verification_status")),
    form.verification_status,
  );

  return (
    <form onSubmit={onSubmit} className="govuk-!-margin-top-4">
      <h2 className="govuk-heading-m">Identity</h2>
      <div className="govuk-checkboxes govuk-!-margin-bottom-4">
        <div className="govuk-checkboxes__item">
          <input
            className="govuk-checkboxes__input"
            id="record_kind_temporary_body"
            type="checkbox"
            checked={isTemporaryBody}
            onChange={() =>
              emitField(
                "record_kind",
                isTemporaryBody ? "institution" : "temporary_body",
              )
            }
          />
          <label
            className="govuk-label govuk-checkboxes__label"
            htmlFor="record_kind_temporary_body"
          >
            This is a temporary public body, not an institution
          </label>
        </div>
      </div>
      <div className="govuk-checkboxes govuk-!-margin-bottom-4">
        <div className="govuk-checkboxes__item">
          <input className="govuk-checkboxes__input" id="record_kind_fund_levy" type="checkbox" checked={isFundLevy} onChange={() => emitField("record_kind", isFundLevy ? "institution" : "fund_levy")} />
          <label className="govuk-label govuk-checkboxes__label" htmlFor="record_kind_fund_levy">This is a fund or levy, not an institution</label>
        </div>
      </div>
      {(isTemporaryBody || isFundLevy) && (
        <p className="govuk-inset-text">
          {isFundLevy ? "Funds and levies are linked to their administering institution and are listed separately from the institution directory." : "Temporary bodies are recorded so their members’ service can be assigned accurately. They are shown under their creating institution, not in the public institutions directory."}
        </p>
      )}
      <Field id="name" label="Name *">
        <input
          className="govuk-input"
          id="name"
          name="name"
          value={form.name}
          onChange={onChange}
          required
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="short_name" label="Short name / acronym">
            <input
              className="govuk-input"
              id="short_name"
              name="short_name"
              value={form.short_name}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="official_name" label="Official name">
            <input
              className="govuk-input"
              id="official_name"
              name="official_name"
              value={form.official_name}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <Field
        id="slug"
        label="URL slug *"
        hint={
          isTemporaryBody
            ? "Public page: /government/temporary-bodies/{slug}"
            : "Public page: /government/institutions/{slug}"
        }
      >
        <input
          className="govuk-input"
          id="slug"
          name="slug"
          value={form.slug}
          onChange={onChange}
          required
        />
      </Field>
      <Field
        id="template_key"
        label="Frontend template"
        hint="Choose a main category. Healthcare reveals a required Kenya level-of-care subcategory; other template categories can be added later."
      >
        <select className="govuk-select" id="template_key" name="template_key" value={form.template_key} onChange={onChange}>
          <option value="">Default institution profile</option>
          <option value="healthcare">Healthcare</option>
        </select>
      </Field>
      {form.template_key === "healthcare" && <Field id="healthcare_level" label="Healthcare level" hint="Healthcare is the main category. Select exactly one level-of-care subcategory; it appears in search and on the facility profile."><select required className="govuk-select" id="healthcare_level" value={readTemplateLevel(form.template_data)} onChange={(event) => onChange({ target: { name: "template_data", value: setTemplateLevel(form.template_data, event.target.value) } } as ChangeEvent<HTMLInputElement>)}><option value="">Select a level</option>{HEALTHCARE_LEVELS.map((level) => <option value={level.key} key={level.key}>{level.label}</option>)}</select></Field>}
      {form.template_key && <p className="govuk-inset-text">Template-specific fields add to the shared institution record. All standard fields below remain available and are saved for every template.</p>}
      <TemplateFieldEditor key={form.template_key} templateKey={form.template_key} value={form.template_data} onChange={(value) => onChange({ target: { name: "template_data", value } } as ChangeEvent<HTMLInputElement>)} />
      <h2 className="govuk-heading-m">Shared institution details</h2>
      <p className="govuk-hint">These fields are available for default institutions and every selected template.</p>
      <Field
        id="former_names"
        label="Former names"
        hint="Comma-separated list"
      >
        <input
          className="govuk-input"
          id="former_names"
          name="former_names"
          value={form.former_names}
          onChange={onChange}
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="aliases" label="Aliases" hint="Comma-separated">
            <input
              className="govuk-input"
              id="aliases"
              name="aliases"
              value={form.aliases}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field
            id="common_misspellings"
            label="Common misspellings"
            hint="Comma-separated"
          >
            <input
              className="govuk-input"
              id="common_misspellings"
              name="common_misspellings"
              value={form.common_misspellings}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>

      {isFundLevy && (
        <>
          <h2 className="govuk-heading-m">Fund or levy details</h2>
          <InstitutionLinkPicker id="fund_levy_parent" label="Administering institution *" hint="Select the institution responsible for administering this fund or levy." valueId={form.parent_institution_id} valueLabel={form.parent_institution_label} excludeId={excludeInstitutionId} onChange={(pick) => onHierarchyChange?.("parent_institution", pick)} />
          <div className="govuk-grid-row">
            {([["fund_levy_type", "Fund / levy type"], ["fund_classification", "Classification"], ["fund_legal_form", "Legal form"], ["accessibility_type", "Accessibility type"], ["funding_source", "Funding source"], ["fund_operational_structure", "Operational structure"]] as const).map(([key, label]) => (
              <div className="govuk-grid-column-one-half" key={key}><Field id={key} label={label}><input className="govuk-input" id={key} name={key} value={form[key]} onChange={onChange} /></Field></div>
            ))}
          </div>
          <Field id="application_url" label="Application URL"><input className="govuk-input" id="application_url" name="application_url" type="url" value={form.application_url} onChange={onChange} /></Field>
        </>
      )}

      {isTemporaryBody && (
        <>
          <h2 className="govuk-heading-m">Temporary body details</h2>
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-one-half">
              <Field id="temporary_body_type" label="Body type *">
                <select
                  className="govuk-select"
                  id="temporary_body_type"
                  name="temporary_body_type"
                  value={form.temporary_body_type}
                  onChange={onChange}
                  required
                >
                  <option value="">Select a type</option>
                  {TEMPORARY_BODY_TYPES.map((bodyType) => (
                    <option key={bodyType} value={bodyType}>
                      {bodyType}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="govuk-grid-column-one-half">
              <Field
                id="appointing_authority"
                label="Appointing authority"
                hint="For example, the President or Cabinet Secretary"
              >
                <input
                  className="govuk-input"
                  id="appointing_authority"
                  name="appointing_authority"
                  value={form.appointing_authority}
                  onChange={onChange}
                />
              </Field>
            </div>
          </div>
          <InstitutionLinkPicker
            id="temporary_body_parent"
            label="Creating / parent institution *"
            hint="The ministry, executive office, or other institution that created or hosts this body"
            valueId={form.parent_institution_id}
            valueLabel={form.parent_institution_label}
            excludeId={excludeInstitutionId}
            onChange={(pick) => onHierarchyChange?.("parent_institution", pick)}
          />
          <Field
            id="establishment_act"
            label="Appointment instrument / Gazette notice"
            hint="Record the order, Gazette Notice, Cabinet decision or other instrument that established the body"
          >
            <input
              className="govuk-input"
              id="establishment_act"
              name="establishment_act"
              value={form.establishment_act}
              onChange={onChange}
            />
          </Field>
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-one-half">
              <Field id="term_start_date" label="Term start date">
                <input
                  className="govuk-input"
                  id="term_start_date"
                  name="term_start_date"
                  type="date"
                  value={form.term_start_date}
                  onChange={onChange}
                />
              </Field>
            </div>
            <div className="govuk-grid-column-one-half">
              <Field
                id="term_end_date"
                label="Term end date"
                hint="Leave blank while active or if the date is unknown"
              >
                <input
                  className="govuk-input"
                  id="term_end_date"
                  name="term_end_date"
                  type="date"
                  value={form.term_end_date}
                  onChange={onChange}
                />
              </Field>
            </div>
          </div>
        </>
      )}

      {!isTemporaryBody && (
        <>
      <h2 className="govuk-heading-m">Government hierarchy</h2>
      <p className="govuk-body">
        Link this body to its parent so the structure is clear — e.g. Kenya Air
        Force under Kenya Defence Forces under the Ministry of Defence. Major
        parents (ministries, constitutional commissions) may have no parent.
      </p>
      <InstitutionLinkPicker
        id="parent_institution"
        label="Parent institution"
        hint="Direct organisational parent (e.g. KAF → KDF)"
        valueId={form.parent_institution_id}
        valueLabel={form.parent_institution_label}
        excludeId={excludeInstitutionId}
        onChange={(pick) => onHierarchyChange?.("parent_institution", pick)}
      />
      <InstitutionLinkPicker
        id="supervising_ministry"
        label="Supervising ministry / parent body"
        hint="Policy ministry or constitutional body that oversees this entity"
        valueId={form.supervising_ministry_id}
        valueLabel={form.supervising_ministry_label}
        excludeId={excludeInstitutionId}
        onChange={(pick) => onHierarchyChange?.("supervising_ministry", pick)}
      />
      <InstitutionLinkPicker
        id="reports_to"
        label="Reports to (if different)"
        hint="Optional: formal reporting line when not the same as parent"
        valueId={form.reports_to_institution_id}
        valueLabel={form.reports_to_institution_label}
        excludeId={excludeInstitutionId}
        onChange={(pick) =>
          onHierarchyChange?.("reports_to_institution", pick)
        }
      />

      <h2 className="govuk-heading-m">Classification</h2>
      <p className="govuk-hint">
        Pick a suggestion or type a new value. After you save, custom values
        become available in the dropdown for every admin.
      </p>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="institution_category"
            name="institution_category"
            label="Institution category"
            value={form.institution_category}
            onChange={onChange}
            options={INSTITUTION_CATEGORY_OPTIONS}
            dbOptions={db("institution_category")}
            placeholder="e.g. State Corporation"
          />
        </div>
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="institution_type"
            name="institution_type"
            label="Institution type"
            value={form.institution_type}
            onChange={onChange}
            options={typeOpts}
            dbOptions={typeOpts}
            placeholder="Ministry, State Corporation…"
          />
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="institution_subtype"
            name="institution_subtype"
            label="Subtype"
            value={form.institution_subtype}
            onChange={onChange}
            dbOptions={db("institution_subtype")}
          />
        </div>
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="institution_nature"
            name="institution_nature"
            label="Nature"
            value={form.institution_nature}
            onChange={onChange}
            options={INSTITUTION_NATURE_OPTIONS}
            dbOptions={db("institution_nature")}
            placeholder="e.g. Service delivery agency"
          />
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          <SuggestField
            id="government_level"
            name="government_level"
            label="Government level"
            value={form.government_level}
            onChange={onChange}
            options={GOVERNMENT_LEVEL_OPTIONS}
            dbOptions={db("government_level")}
          />
        </div>
        <div className="govuk-grid-column-one-third">
          <SuggestField
            id="arm_of_government"
            name="arm_of_government"
            label="Arm of government"
            value={form.arm_of_government}
            onChange={onChange}
            options={ARM_OF_GOVERNMENT_OPTIONS}
            dbOptions={db("arm_of_government")}
          />
        </div>
        <div className="govuk-grid-column-one-third">
          <SuggestField
            id="constitutional_status"
            name="constitutional_status"
            label="Constitutional status"
            value={form.constitutional_status}
            onChange={onChange}
            options={CONSTITUTIONAL_STATUS_OPTIONS}
            dbOptions={db("constitutional_status")}
          />
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="mtef_sector"
            name="mtef_sector"
            label="MTEF sector"
            value={form.mtef_sector}
            onChange={onChange}
            dbOptions={mtefOpts}
          />
        </div>
        <div className="govuk-grid-column-one-half">
          <SuggestField
            id="operational_model"
            name="operational_model"
            label="Operational model"
            value={form.operational_model}
            onChange={onChange}
            options={OPERATIONAL_MODEL_OPTIONS}
            dbOptions={db("operational_model")}
            placeholder="e.g. Department, Service agency"
          />
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          <SuggestField
            id="jurisdiction_scope"
            name="jurisdiction_scope"
            label="Jurisdiction scope"
            value={form.jurisdiction_scope}
            onChange={onChange}
            dbOptions={db("jurisdiction_scope")}
          />
        </div>
        <div className="govuk-grid-column-one-third">
          <Field
            id="cofog_division"
            label="COFOG division"
            hint="UN Classification of the Functions of Government"
          >
            <select
              className="govuk-select"
              id="cofog_division"
              name="cofog_division"
              value={form.cofog_division}
              onChange={(event) => {
                onChange(event);
                if (event.target.value !== form.cofog_division) emitField("cofog_group", "");
              }}
            >
              <option value="">— Select —</option>
              {cofogDivisionOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {form.cofog_division && <div className="govuk-grid-column-one-third">
          <Field
            id="cofog_group"
            label="COFOG group"
            hint="Select one or more groups (ministries often span several). Stored as a combined list."
          >
            <div
              className="govuk-checkboxes govuk-checkboxes--small"
              style={{
                maxHeight: 220,
                overflowY: "auto",
                border: "1px solid #b1b4b6",
                padding: "8px 12px",
                background: "#fff",
              }}
            >
              {cofogGroupOptions.length === 0 && (
                <p className="govuk-hint">
                  No listed groups for this division. Add a group using the free-text field below.
                </p>
              )}
              {cofogGroupOptions.map((o) => {
                const checked = selectedCofogGroups.some(
                  (s) => s.toLowerCase() === o.toLowerCase(),
                );
                return (
                  <div className="govuk-checkboxes__item" key={o}>
                    <input
                      className="govuk-checkboxes__input"
                      id={`cofog-g-${o.slice(0, 40)}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleMulti("cofog_group", o, selectedCofogGroups)
                      }
                    />
                    <label
                      className="govuk-label govuk-checkboxes__label"
                      htmlFor={`cofog-g-${o.slice(0, 40)}`}
                    >
                      {o}
                    </label>
                  </div>
                );
              })}
            </div>
            {selectedCofogGroups.length > 0 && (
              <p className="govuk-body-s govuk-!-margin-top-2">
                <strong>Selected:</strong> {selectedCofogGroups.join(" · ")}
              </p>
            )}
            <label
              className="govuk-label govuk-!-margin-top-2"
              htmlFor="cofog_group_extra"
            >
              Add another group (free text)
            </label>
            <input
              className="govuk-input"
              id="cofog_group_extra"
              type="text"
              placeholder="Type and press Enter to add"
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const v = (e.target as HTMLInputElement).value.trim();
                if (!v) return;
                toggleMulti("cofog_group", v, selectedCofogGroups);
                (e.target as HTMLInputElement).value = "";
              }}
            />
            {/* Hidden field keeps native form payload in sync for any legacy submit paths */}
            <input type="hidden" name="cofog_group" value={form.cofog_group} />
          </Field>
        </div>}
      </div>

      <h2 className="govuk-heading-m">Legal basis & history</h2>
      <Field
        id="legal_basis_type"
        label="Legal basis type"
        hint="Select all that apply (e.g. Constitution and Act of Parliament). New free-text values are saved and reappear next time."
      >
        <div
          className="govuk-checkboxes govuk-checkboxes--small"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(14rem, 1fr))",
            gap: "0.25rem 1rem",
          }}
        >
          {legalBasisOptions.map((o) => {
            const checked = selectedLegalBasisTypes.some(
              (s) => s.toLowerCase() === o.toLowerCase(),
            );
            return (
              <div className="govuk-checkboxes__item" key={o}>
                <input
                  className="govuk-checkboxes__input"
                  id={`lbt-${o}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    toggleMulti("legal_basis_type", o, selectedLegalBasisTypes)
                  }
                />
                <label
                  className="govuk-label govuk-checkboxes__label"
                  htmlFor={`lbt-${o}`}
                >
                  {o}
                </label>
              </div>
            );
          })}
        </div>
        {selectedLegalBasisTypes.length > 0 && (
          <p className="govuk-body-s govuk-!-margin-top-2">
            <strong>Selected:</strong> {selectedLegalBasisTypes.join(" · ")}
          </p>
        )}
        <label
          className="govuk-label govuk-!-margin-top-2"
          htmlFor="legal_basis_type_extra"
        >
          Add another legal basis type
        </label>
        <input
          className="govuk-input"
          id="legal_basis_type_extra"
          type="text"
          placeholder="Type and press Enter to add"
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const v = (e.target as HTMLInputElement).value.trim();
            if (!v) return;
            toggleMulti("legal_basis_type", v, selectedLegalBasisTypes);
            (e.target as HTMLInputElement).value = "";
          }}
        />
        <input
          type="hidden"
          name="legal_basis_type"
          value={form.legal_basis_type}
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="legal_basis_name" label="Legal basis name">
            <input
              className="govuk-input"
              id="legal_basis_name"
              name="legal_basis_name"
              value={form.legal_basis_name}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="establishment_act" label="Establishment act">
            <input
              className="govuk-input"
              id="establishment_act"
              name="establishment_act"
              value={form.establishment_act}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <Field id="legal_basis_reference" label="Legal basis reference">
        <input
          className="govuk-input"
          id="legal_basis_reference"
          name="legal_basis_reference"
          value={form.legal_basis_reference}
          onChange={onChange}
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field
            id="established_date"
            label="Established date"
            hint="When this body was first created under law or policy"
          >
            <input
              className="govuk-input"
              id="established_date"
              name="established_date"
              type="date"
              value={form.established_date}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field
            id="operational_date"
            label="Operational date"
            hint="When it began operating (if different)"
          >
            <input
              className="govuk-input"
              id="operational_date"
              name="operational_date"
              type="date"
              value={form.operational_date}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <Field id="appointing_authority" label="Appointing authority">
            <input
              className="govuk-input"
              id="appointing_authority"
              name="appointing_authority"
              value={form.appointing_authority}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>

      <h2 className="govuk-heading-m">Organisational changes over time</h2>
      <p className="govuk-body">
        Tick the box if this institution was <strong>renamed</strong>,{" "}
        <strong>merged</strong>, <strong>dissolved</strong>,{" "}
        <strong>restructured</strong>, is <strong>earmarked for upcoming change</strong>,
        or otherwise needs a historical trail. That lets citizens follow history —
        e.g. former “Ministry of Education, Science and Technology” → current
        Ministry of Education — instead of confusing two different bodies with
        similar names.
      </p>
      <p className="govuk-body">
        This form records a simple change and one main predecessor or successor.
        For multiple operating periods, dated names, or links to several related
        bodies, use the optional{" "}
        <a className="govuk-link" href="#institution-lifecycle-history">
          Detailed institution history
        </a>{" "}
        below. Save that section separately after saving this form.
      </p>

      <div className="govuk-form-group">
        <div className="govuk-checkboxes">
          <div className="govuk-checkboxes__item">
            <input
              className="govuk-checkboxes__input"
              id="has_organisational_change"
              name="has_organisational_change"
              type="checkbox"
              checked={hasChange}
              onChange={(e) => setLifecycleChangeEnabled(e.target.checked)}
            />
            <label
              className="govuk-label govuk-checkboxes__label"
              htmlFor="has_organisational_change"
            >
              Record organisational change (past or upcoming)
            </label>
            <div className="govuk-hint govuk-checkboxes__hint">
              Past: rename, merger, split, dissolution, abolition or closure.
              Upcoming changes can be recorded without marking the body historical.
              Selecting a historical status publishes the record automatically;
              clearing this box asks before saved details are removed.
            </div>
          </div>
        </div>
      </div>

      {hasChange && (
        <div className="govuk-!-margin-top-4">
          <div className="govuk-form-group">
            <label className="govuk-label" htmlFor="nature_of_change">
              Nature of the change
            </label>
            <div className="govuk-hint" id="nature_of_change-hint">
              What happened — or what is planned? This sets{" "}
              <strong>Status</strong> and controls which institution links appear
              below.
            </div>
            <select
              className="govuk-select"
              id="nature_of_change"
              name="nature_of_change"
              aria-describedby="nature_of_change-hint"
              value={natureSelectValue}
              onChange={(e) => onNatureOfChange(e.target.value)}
            >
              <option value="">Select nature of change</option>
              {INSTITUTION_CHANGE_NATURE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value="__other__">Other (type a custom status)</option>
            </select>
          </div>

          {(natureSelectValue === "__other__" || natureIsCustom) && (
            <SuggestField
              id="status"
              name="status"
              label="Custom status"
              value={form.status === "Active" ? "" : form.status}
              onChange={onChange}
              options={statusOptions}
              dbOptions={db("status")}
              hint="e.g. Split, Wound up, Transferred — or any label used in your records"
            />
          )}

          {/* Show detail fields once a nature is chosen, or while custom status is entered */}
          {(lifecycleNoted ||
            natureSelectValue === "__other__" ||
            (hasChange && form.status && form.status !== "Active")) && (
            <>
              <div className="govuk-grid-row">
                <div className="govuk-grid-column-one-half">
                  <Field
                    id="status_effective_date"
                    label={changeUi.dateLabel}
                    hint={
                      earmarked
                        ? "When the change is expected to take effect"
                        : "When this change took place"
                    }
                  >
                    <input
                      className="govuk-input"
                      id="status_effective_date"
                      name="status_effective_date"
                      type="date"
                      value={form.status_effective_date}
                      onChange={onChange}
                    />
                  </Field>
                </div>
              </div>

              <Field
                id="lifecycle_change_reason"
                label={
                  earmarked
                    ? "Why this change is planned / earmarked"
                    : "Why this change took place"
                }
                hint="e.g. Executive Order, Act of Parliament, Cabinet decision, presidential directive, merger announcement — explain clearly for citizens"
              >
                <textarea
                  className="govuk-textarea"
                  id="lifecycle_change_reason"
                  name="lifecycle_change_reason"
                  rows={4}
                  value={form.lifecycle_change_reason}
                  onChange={onChange}
                  placeholder={
                    earmarked
                      ? "e.g. Announced for merger under Executive Order … effective from …"
                      : "e.g. Renamed under the … Act / Merged following Cabinet decision of …"
                  }
                />
              </Field>

              {changeUi.showSuccessor && (
                <InstitutionLinkPicker
                  id="successor_institution"
                  label={
                    changeUi.successorRequired
                      ? `${changeUi.successorLabel} *`
                      : changeUi.successorLabel
                  }
                  hint={changeUi.successorHint}
                  valueId={form.successor_institution_id}
                  valueLabel={form.successor_institution_label}
                  excludeId={excludeInstitutionId}
                  onChange={(pick) =>
                    onHierarchyChange?.("successor_institution", pick)
                  }
                />
              )}

              {changeUi.showPredecessor && (
                <InstitutionLinkPicker
                  id="predecessor_institution"
                  label={changeUi.predecessorLabel}
                  hint={changeUi.predecessorHint}
                  valueId={form.predecessor_institution_id}
                  valueLabel={form.predecessor_institution_label}
                  excludeId={excludeInstitutionId}
                  onChange={(pick) =>
                    onHierarchyChange?.("predecessor_institution", pick)
                  }
                />
              )}

              {form.status === "Merged" && (
                <p className="govuk-body-s">
                  <strong>Tip for multi-body mergers:</strong> create or edit each
                  former body and set <em>Merged into</em> to the surviving
                  institution. On the survivor, leave this box unticked (or link
                  a predecessor if useful). Citizens can then walk from each
                  former name to the current organisation.
                </p>
              )}

              {earmarked && (
                <div className="govuk-warning-text">
                  <span className="govuk-warning-text__icon" aria-hidden="true">
                    !
                  </span>
                  <strong className="govuk-warning-text__text">
                    <span className="govuk-warning-text__assistive">Warning</span>
                    This body is still current. Keep it <strong>Published</strong>{" "}
                    and explain the planned change so citizens know what is
                    coming. Update status again when the change takes effect
                    (e.g. to Renamed or Merged).
                  </strong>
                </div>
              )}

              {historical && (
                <div className="govuk-warning-text">
                  <span className="govuk-warning-text__icon" aria-hidden="true">
                    !
                  </span>
                  <strong className="govuk-warning-text__text">
                    <span className="govuk-warning-text__assistive">Warning</span>
                    Keep this record <strong>Published</strong> so the public can
                    see the change and follow the linked institution. Prefer
                    historical location over live contacts (emails/phones may no
                    longer work).
                  </strong>
                </div>
              )}

              {changeUi.successorRequired &&
                !form.successor_institution_id && (
                  <p className="govuk-error-message" role="status">
                    Link the institution this body became (or was merged into) so
                    users can track the change.
                  </p>
                )}
            </>
          )}

          {hasChange &&
            (!form.status || form.status === "Active") &&
            natureSelectValue === "" && (
              <p className="govuk-hint">
                Select the nature of the change above to enter the date, reason,
                and related institutions.
              </p>
            )}
        </div>
      )}

      <h2 className="govuk-heading-m">Funding & services</h2>
      <SuggestField
        id="funding_model"
        name="funding_model"
        label="Funding model"
        value={form.funding_model}
        onChange={(e) => {
          onChange(e);
          const v = e.target.value;
          // Auto-set Exchequer flag when the model already says so
          if (fundingModelImpliesExchequer(v) && !form.is_exchequer_funded) {
            emitField("is_exchequer_funded", true);
          }
        }}
        options={FUNDING_MODEL_OPTIONS}
        dbOptions={db("funding_model")}
        hint="Pick a suggestion or type a model not yet listed. Models that include Exchequer automatically mark “Exchequer funded”."
      />
      {fundingImpliesExchequer && (
        <p className="govuk-inset-text">
          <strong>Exchequer funded</strong> is set automatically because the
          funding model includes Exchequer. You do not need to tick it again.
        </p>
      )}
      {form.funding_model.trim() && (
        <>
          <h3 className="govuk-heading-s">Funding characteristics</h3>
          <div
            className="govuk-checkboxes govuk-!-margin-bottom-4"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(14rem, 1fr))",
              columnGap: "1rem",
              rowGap: "0.25rem",
            }}
          >
            {(
              [
                ...(fundingImpliesExchequer
                  ? []
                  : ([["is_exchequer_funded", "Exchequer funded"]] as [string, string][])),
                ["generates_own_revenue", "Generates own revenue"],
                ["receives_donor_funding", "Receives donor funding"],
                ["is_commercial_entity", "Commercial entity"],
              ] as [string, string][]
            ).map(([name, label]) => (
              <div className="govuk-checkboxes__item" key={name}>
                <input
                  className="govuk-checkboxes__input"
                  id={name}
                  name={name}
                  type="checkbox"
                  checked={Boolean(form[name as keyof InstitutionFormState])}
                  onChange={onChange}
                />
                <label className="govuk-label govuk-checkboxes__label" htmlFor={name}>
                  {label}
                </label>
              </div>
            ))}
          </div>
        </>
      )}
      <h3 className="govuk-heading-s">Services and transparency</h3>
      <div
        className="govuk-checkboxes govuk-!-margin-bottom-4"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(14rem, 1fr))",
          columnGap: "1rem",
          rowGap: "0.25rem",
        }}
      >
        {(
          [
            ["is_regulator", "Regulator"],
            ["offers_public_services", "Offers public services"],
            ["has_online_services", "Has online services"],
            ["ecitizen_integrated", "eCitizen integrated"],
            ["api_available", "API available"],
            ["open_data_available", "Open data available"],
            ["publishes_annual_reports", "Publishes annual reports"],
            ["publishes_budget", "Publishes budget"],
          ] as [string, string][]
        ).map(([name, label]) => (
          <div className="govuk-checkboxes__item" key={name}>
            <input
              className="govuk-checkboxes__input"
              id={name}
              name={name}
              type="checkbox"
              checked={Boolean(form[name as keyof InstitutionFormState])}
              onChange={onChange}
            />
            <label className="govuk-label govuk-checkboxes__label" htmlFor={name}>
              {label}
            </label>
          </div>
        ))}
      </div>
      <div className="govuk-grid-row">
        {form.is_regulator && <div className="govuk-grid-column-one-half">
          <Field
            id="regulated_sectors"
            label="Regulated sectors"
            hint="Comma-separated"
          >
            <input
              className="govuk-input"
              id="regulated_sectors"
              name="regulated_sectors"
              value={form.regulated_sectors}
              onChange={onChange}
            />
          </Field>
        </div>}
        {form.offers_public_services && <div className="govuk-grid-column-one-half">
          <Field
            id="service_delivery_modes"
            label="Service delivery modes"
            hint="Comma-separated"
          >
            <input
              className="govuk-input"
              id="service_delivery_modes"
              name="service_delivery_modes"
              value={form.service_delivery_modes}
              onChange={onChange}
            />
          </Field>
        </div>}
      </div>

        </>
      )}

      <h2 className="govuk-heading-m">
        {isTemporaryBody ? "Purpose & mandate" : "Description & mandate"}
      </h2>
      <Field id="description" label="Description">
        <textarea
          className="govuk-textarea"
          id="description"
          name="description"
          rows={4}
          value={form.description}
          onChange={onChange}
        />
      </Field>
      <Field id="mandate" label="Mandate">
        <textarea
          className="govuk-textarea"
          id="mandate"
          name="mandate"
          rows={3}
          value={form.mandate}
          onChange={onChange}
        />
      </Field>
      {!isTemporaryBody && <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="vision" label="Vision">
            <textarea
              className="govuk-textarea"
              id="vision"
              name="vision"
              rows={2}
              value={form.vision}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="mission" label="Mission">
            <textarea
              className="govuk-textarea"
              id="mission"
              name="mission"
              rows={2}
              value={form.mission}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>}
      {!isTemporaryBody && <Field id="functions" label="Functions / services offered" hint="For a diplomatic mission, enter each service users can access, separated by commas. Leave blank if this mission has no confirmed service information.">
        <textarea
          className="govuk-textarea"
          id="functions"
          name="functions"
          rows={2}
          value={form.functions}
          onChange={onChange}
        />
      </Field>}
      {!isTemporaryBody && <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="keywords" label="Keywords" hint="Comma-separated">
            <input
              className="govuk-input"
              id="keywords"
              name="keywords"
              value={form.keywords}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="target_population" label="Target population">
            <input
              className="govuk-input"
              id="target_population"
              name="target_population"
              value={form.target_population}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>}

      {/* Institution leadership is derived from leader assignments, not edited here. */}
      {!isTemporaryBody && <>
      <h2 className="govuk-heading-m">Contact & location</h2>
      {historical && (
        <p className="govuk-inset-text">
          This body is historical. Prefer filling <strong>headquarters / address</strong>{" "}
          (shown in past tense on the public site). Leave email and phone empty if they
          no longer work.
        </p>
      )}
      <Field
        id="headquarters"
        label={historical ? "Headquarters (was located / headquartered)" : "Headquarters"}
      >
        <input
          className="govuk-input"
          id="headquarters"
          name="headquarters"
          value={form.headquarters}
          onChange={onChange}
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field
            id="physical_address"
            label={
              historical
                ? "Physical address (was located at)"
                : "Physical address"
            }
          >
            <textarea
              className="govuk-textarea"
              id="physical_address"
              name="physical_address"
              rows={2}
              value={form.physical_address}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field
            id="postal_address"
            label={
              historical
                ? "Postal address (historical)"
                : "Postal address"
            }
          >
            <textarea
              className="govuk-textarea"
              id="postal_address"
              name="postal_address"
              rows={2}
              value={form.postal_address}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <Field id="map_url" label="Google Maps pin link" hint="Paste the share link for the facility pin. It will appear in the Contact & find us section.">
        <input
          className="govuk-input"
          id="map_url"
          name="map_url"
          type="url"
          value={form.map_url}
          onChange={onChange}
        />
      </Field>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="website_url" label="Website">
            <input
              className="govuk-input"
              id="website_url"
              name="website_url"
              type="url"
              value={form.website_url}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="portal_url" label="Service portal URL">
            <input
              className="govuk-input"
              id="portal_url"
              name="portal_url"
              type="url"
              value={form.portal_url}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-4">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Contact methods</legend>
        <p className="govuk-hint">Add email addresses, telephone lines or mobile numbers in any order. The public profile groups them by type.</p>
        {contactPoints.length > 0 && (
          <div className="govuk-!-margin-bottom-4">
            {contactPoints.map((point, index) => (
              <div className="govuk-grid-row govuk-!-margin-bottom-3" key={`${index}-${point.type}`}>
                <div className="govuk-grid-column-one-quarter">
                  <label className="govuk-label" htmlFor={`contact-type-${index}`}>Type</label>
                  <select
                    className="govuk-select"
                    id={`contact-type-${index}`}
                    value={point.type}
                    onChange={(event) => {
                      const next = [...contactPoints];
                      next[index] = { ...point, type: event.target.value as InstitutionContactPoint["type"] };
                      emitField("contact_points", JSON.stringify(next));
                    }}
                  >
                    <option value="email">Email</option>
                    <option value="telephone">Telephone</option>
                    <option value="mobile">Mobile</option>
                  </select>
                </div>
                <div className="govuk-grid-column-one-quarter">
                  <label className="govuk-label" htmlFor={`contact-purpose-${index}`}>Purpose</label>
                  <input
                    className="govuk-input"
                    id={`contact-purpose-${index}`}
                    value={point.purpose}
                    onChange={(event) => {
                      const next = [...contactPoints];
                      next[index] = { ...point, purpose: event.target.value };
                      emitField("contact_points", JSON.stringify(next));
                    }}
                  />
                </div>
                <div className="govuk-grid-column-one-third">
                  <label className="govuk-label" htmlFor={`contact-value-${index}`}>Contact detail</label>
                  <input
                    className="govuk-input"
                    id={`contact-value-${index}`}
                    type={point.type === "email" ? "email" : "tel"}
                    value={point.value}
                    onChange={(event) => {
                      const next = [...contactPoints];
                      next[index] = { ...point, value: event.target.value };
                      emitField("contact_points", JSON.stringify(next));
                    }}
                  />
                </div>
                <div className="govuk-grid-column-one-sixth">
                  <span className="govuk-label" aria-hidden="true">&nbsp;</span>
                  <button
                    className="govuk-button govuk-button--secondary"
                    type="button"
                    aria-label={`Remove contact method ${index + 1}`}
                    onClick={() => emitField("contact_points", JSON.stringify(contactPoints.filter((_, i) => i !== index)))}
                  >Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <button
          className="govuk-button govuk-button--secondary"
          type="button"
          onClick={() => emitField("contact_points", JSON.stringify([...contactPoints, { type: "email", purpose: "General inquiries", value: "" }]))}
        >Add contact method</button>
      </fieldset>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          <Field id="fax" label="Fax">
            <input
              className="govuk-input"
              id="fax"
              name="fax"
              value={form.fax}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-third">
          <Field id="latitude" label="Latitude">
            <input
              className="govuk-input"
              id="latitude"
              name="latitude"
              value={form.latitude}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-third">
          <Field id="longitude" label="Longitude">
            <input
              className="govuk-input"
              id="longitude"
              name="longitude"
              value={form.longitude}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      </>}

      {!isTemporaryBody && <>
      <h2 className="govuk-heading-m">Social media</h2>
      <p className="govuk-hint">
        Organisation profiles (not the head’s personal accounts). Choose the
        platform, then paste the full profile URL.
      </p>
      {(form.social_links || []).map((link, i) => (
        <div
          key={i}
          className="govuk-grid-row govuk-!-margin-bottom-2"
          style={{ alignItems: "end" }}
        >
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor={`inst-soc-plat-${i}`}>
                Platform
              </label>
              <select
                id={`inst-soc-plat-${i}`}
                className="govuk-select"
                value={link.platform}
                onChange={(e) => {
                  if (!onSocialLinksChange) return;
                  const next = [...(form.social_links || [])];
                  next[i] = { ...next[i], platform: e.target.value };
                  onSocialLinksChange(next);
                }}
              >
                <option value="">— Select —</option>
                {SOCIAL_PLATFORM_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="govuk-grid-column-one-half">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor={`inst-soc-url-${i}`}>
                Profile URL
              </label>
              <input
                id={`inst-soc-url-${i}`}
                className="govuk-input"
                type="url"
                value={link.url}
                onChange={(e) => {
                  if (!onSocialLinksChange) return;
                  const next = [...(form.social_links || [])];
                  next[i] = { ...next[i], url: e.target.value };
                  onSocialLinksChange(next);
                }}
                placeholder="https://x.com/…"
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-sixth">
            <button
              type="button"
              className="govuk-button govuk-button--secondary"
              onClick={() => {
                if (!onSocialLinksChange) return;
                onSocialLinksChange(
                  (form.social_links || []).filter((_, j) => j !== i),
                );
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="govuk-button govuk-button--secondary govuk-!-margin-bottom-6"
        onClick={() => {
          if (!onSocialLinksChange) return;
          onSocialLinksChange([
            ...(form.social_links || []),
            { platform: "x", url: "" },
          ]);
        }}
      >
        Add social link
      </button>
      </>}

      {!isTemporaryBody && <>
      <h2 className="govuk-heading-m">Transparency & size</h2>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="citizen_charter_url" label="Citizen charter URL">
            <input
              className="govuk-input"
              id="citizen_charter_url"
              name="citizen_charter_url"
              type="url"
              value={form.citizen_charter_url}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field
            id="complaints_mechanism_url"
            label="Complaints mechanism URL"
          >
            <input
              className="govuk-input"
              id="complaints_mechanism_url"
              name="complaints_mechanism_url"
              type="url"
              value={form.complaints_mechanism_url}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="procurement_portal_url" label="Procurement portal URL">
            <input
              className="govuk-input"
              id="procurement_portal_url"
              name="procurement_portal_url"
              type="url"
              value={form.procurement_portal_url}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="logo_url" label="Logo URL">
            <input
              className="govuk-input"
              id="logo_url"
              name="logo_url"
              type="url"
              value={form.logo_url}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-quarter">
          <SuggestField
            id="last_annual_report_year"
            name="last_annual_report_year"
            label="Last annual report year"
            value={form.last_annual_report_year}
            onChange={onChange}
            dbOptions={db("last_annual_report_year")}
            placeholder="e.g. 2023/24"
          />
        </div>
        <div className="govuk-grid-column-one-quarter">
          <SuggestField
            id="last_audit_opinion"
            name="last_audit_opinion"
            label="Last audit opinion"
            value={form.last_audit_opinion}
            onChange={onChange}
            dbOptions={db("last_audit_opinion")}
            placeholder="e.g. Unqualified opinion"
          />
        </div>
        <div className="govuk-grid-column-one-quarter">
          <SuggestField
            id="number_of_employees"
            name="number_of_employees"
            label="Number of employees"
            value={form.number_of_employees}
            onChange={onChange}
            dbOptions={db("number_of_employees")}
            placeholder="e.g. 5,000+ where available"
          />
        </div>
        <div className="govuk-grid-column-one-quarter">
          <SuggestField
            id="annual_budget_estimate"
            name="annual_budget_estimate"
            label="Annual budget estimate"
            value={form.annual_budget_estimate}
            onChange={onChange}
            dbOptions={db("annual_budget_estimate")}
            placeholder="e.g. KES 10–15bn"
          />
        </div>
      </div>
      </>}

      <h2 className="govuk-heading-m">Status & publishing</h2>
      {!isTemporaryBody && <p className="govuk-hint">
        Lifecycle status is set under <strong>Organisational changes over time</strong>{" "}
        when the change box is ticked.{" "}
        <strong>Publish / Unpublish</strong> only controls directory visibility —
        keep historical bodies published so citizens can track what they became.
      </p>}
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          {isTemporaryBody ? (
            <Field id="status" label="Status">
              <select
                className="govuk-select"
                id="status"
                name="status"
                value={form.status}
                onChange={onChange}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </Field>
          ) : hasChange ? (
            <div className="govuk-form-group">
              <p className="govuk-label">Status</p>
              <p className="govuk-body">
                <strong>{form.status || "— (select nature of change)"}</strong>
              </p>
              <p className="govuk-hint">
                Date, reason, and related institutions are under Organisational
                changes over time (above).
              </p>
            </div>
          ) : (
            <SuggestField
              id="status"
              name="status"
              label="Status"
              value={form.status}
              onChange={onChange}
              options={statusOptions}
              dbOptions={db("status")}
              hint="Normally Active. Tick organisational change above for rename, merger, dissolution, etc."
            />
          )}
        </div>
        <div className="govuk-grid-column-one-third">
          <SuggestField
            id="verification_status"
            name="verification_status"
            label="Verification"
            value={form.verification_status}
            onChange={onChange}
            options={verificationOptions}
            dbOptions={db("verification_status")}
            hint="Default Unverified. Mark Verified when checked."
          />
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <div className="govuk-form-group">
            <fieldset className="govuk-fieldset">
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
                Public visibility
              </legend>
              <div className="govuk-hint">
                For former / renamed / dissolved bodies, prefer{" "}
                <strong>Published</strong> so citizens can find the history and
                successor. Unpublish only for drafts or admin-only records.
              </div>
              <div className="govuk-radios" data-module="govuk-radios">
                <div className="govuk-radios__item">
                  <input
                    className="govuk-radios__input"
                    id="is_active_published"
                    name="is_active"
                    type="radio"
                    value="true"
                    checked={form.is_active === true}
                    onChange={(e) => {
                      // Synthesize checkbox-compatible change for parent handlers
                      const synthetic = {
                        ...e,
                        target: {
                          ...e.target,
                          name: "is_active",
                          type: "checkbox",
                          checked: true,
                          value: "true",
                        },
                      } as ChangeEvent<HTMLInputElement>;
                      onChange(synthetic);
                    }}
                  />
                  <label
                    className="govuk-label govuk-radios__label"
                    htmlFor="is_active_published"
                  >
                    Published
                  </label>
                </div>
                <div className="govuk-radios__item">
                  <input
                    className="govuk-radios__input"
                    id="is_active_unpublished"
                    name="is_active"
                    type="radio"
                    value="false"
                    checked={form.is_active === false}
                    onChange={(e) => {
                      const synthetic = {
                        ...e,
                        target: {
                          ...e.target,
                          name: "is_active",
                          type: "checkbox",
                          checked: false,
                          value: "false",
                        },
                      } as ChangeEvent<HTMLInputElement>;
                      onChange(synthetic);
                    }}
                  />
                  <label
                    className="govuk-label govuk-radios__label"
                    htmlFor="is_active_unpublished"
                  >
                    Unpublished
                  </label>
                </div>
              </div>
            </fieldset>
          </div>
        </div>
      </div>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-half">
          <Field id="data_source" label="Data source">
            <input
              className="govuk-input"
              id="data_source"
              name="data_source"
              value={form.data_source}
              onChange={onChange}
            />
          </Field>
        </div>
        <div className="govuk-grid-column-one-half">
          <Field id="source_url" label="Source URL">
            <input
              className="govuk-input"
              id="source_url"
              name="source_url"
              type="url"
              value={form.source_url}
              onChange={onChange}
            />
          </Field>
        </div>
      </div>

      <div className="govuk-button-group govuk-!-margin-top-6">
        <button
          type="submit"
          className="govuk-button"
          disabled={!saveEnabled}
          aria-disabled={!saveEnabled}
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
        <a href={cancelHref} className="govuk-button govuk-button--secondary">
          Cancel
        </a>
        {extraActions}
      </div>
      {!canSave && !submitting && (
        <p className="govuk-hint">No unsaved changes.</p>
      )}
    </form>
  );
}

/** Stable snapshot for dirty-checking (ignores label-only hierarchy fields). */
export function institutionFormSnapshot(form: InstitutionFormState): string {
  const {
    parent_institution_label: _p,
    supervising_ministry_label: _s,
    reports_to_institution_label: _r,
    predecessor_institution_label: _pred,
    successor_institution_label: _succ,
    social_links,
    ...rest
  } = form;
  void _p;
  void _s;
  void _r;
  void _pred;
  void _succ;
  return JSON.stringify({
    ...rest,
    // Normalize empties so dirty state is stable after load/save
    parent_institution_id: form.parent_institution_id || "",
    supervising_ministry_id: form.supervising_ministry_id || "",
    reports_to_institution_id: form.reports_to_institution_id || "",
    predecessor_institution_id: form.predecessor_institution_id || "",
    successor_institution_id: form.successor_institution_id || "",
    current_head_id: form.current_head_id || "",
    status_effective_date: form.status_effective_date || "",
    lifecycle_change_reason: (form.lifecycle_change_reason || "").trim(),
    social_links: (social_links || [])
      .map((l) => ({
        platform: (l.platform || "").trim().toLowerCase(),
        url: (l.url || "").trim(),
      }))
      .filter((l) => l.platform || l.url)
      .sort((a, b) => a.platform.localeCompare(b.platform)),
  });
}

const UUID_LIKE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function nullIfEmptyId(id: string | null | undefined): string | null {
  const s = String(id || "").trim();
  if (!s) return null;
  return s;
}

/** Payload for create/update APIs (maps social_links → social_media). */
export function institutionFormToPayload(
  form: InstitutionFormState,
): Record<string, unknown> {
  const {
    social_links,
    contact_points,
    email,
    phone,
    toll_free,
    whatsapp,
    current_head_id,
    current_head,
    head_title,
    head_appointment_date,
    board_chair,
    parent_institution_label,
    supervising_ministry_label,
    reports_to_institution_label,
    predecessor_institution_label,
    successor_institution_label,
    has_organisational_change,
    ...rest
  } = form;
  void parent_institution_label;
  void supervising_ministry_label;
  void reports_to_institution_label;
  void predecessor_institution_label;
  void successor_institution_label;
  void has_organisational_change;
  void email;
  void phone;
  void toll_free;
  void whatsapp;
  void current_head_id;
  void current_head;
  void head_title;
  void head_appointment_date;
  void board_chair;

  const fk = (id: string) => {
    const v = nullIfEmptyId(id);
    if (!v) return null;
    // Only send well-formed UUIDs; bad values would fail the whole PATCH
    return UUID_LIKE.test(v) ? v : null;
  };

  let templateData: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(form.template_data || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) templateData = parsed;
  } catch {
    templateData = {};
  }
  const contacts = parseContactPoints(contact_points);

  return {
    ...rest,
    contact_points: contacts,
    email: contacts.find((point) => point.type === "email")?.value || null,
    phone: contacts.find((point) => point.type === "telephone" && !/toll.?free|whats.?app/i.test(point.purpose))?.value || null,
    toll_free: contacts.find((point) => point.type === "telephone" && /toll.?free/i.test(point.purpose))?.value || null,
    whatsapp: contacts.find((point) => (point.type === "mobile" || point.type === "telephone") && /whats.?app/i.test(point.purpose))?.value || null,
    template_data: templateData,
    social_media: (social_links || []).filter((l) => l.platform && l.url.trim()),
    parent_institution_id: fk(form.parent_institution_id),
    supervising_ministry_id: fk(form.supervising_ministry_id),
    reports_to_institution_id: fk(form.reports_to_institution_id),
    predecessor_institution_id: fk(form.predecessor_institution_id),
    successor_institution_id: fk(form.successor_institution_id),
    status_effective_date: form.status_effective_date || null,
    lifecycle_change_reason: (form.lifecycle_change_reason || "").trim() || null,
  };
}
