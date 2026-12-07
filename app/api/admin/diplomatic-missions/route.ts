import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";

export const dynamic = "force-dynamic";

const COUNTRY_CODE = /^[A-Z]{2}$/;
const DIRECTIONS = new Set(["Outbound", "Inbound"]);
const STATUSES = new Set(["Active", "Closed", "Suspended"]);
const TEXT_FIELDS = ["service_name", "category", "audience", "description", "eligibility", "requirements", "process", "fee_information", "processing_time", "service_url"] as const;
const CONTENT_TEXT_FIELDS = ["visa_eta_guidance", "legalization_guidance", "consular_hours", "what_mission_does_not_do", "before_you_visit"] as const;
const CONTENT_ARRAY_FIELDS = ["holiday_closures", "faqs", "protocol_guides", "accreditation_bodies", "honorary_consulates"] as const;
const VISIT_STATUSES = new Set(["regular", "appointment_only", "temporarily_closed"]);

type MissionService = Record<(typeof TEXT_FIELDS)[number], string> & { faqs: JsonEntry[] };
type JsonEntry = Record<string, string>;
type InformationCard = { title: string; category: string; description: string; link_label: string; url: string; visible: boolean; content_points: string[]; faqs: JsonEntry[] };

function cleanInformationCards(value: unknown): InformationCard[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const cards: InformationCard[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const source = item as Record<string, unknown>;
    const card: InformationCard = {
      title: cleanText(source.title, 300),
      category: cleanText(source.category, 120),
      description: cleanText(source.description),
      link_label: cleanText(source.link_label, 120),
      url: cleanText(source.url, 2000),
      visible: source.visible !== false,
      content_points: Array.isArray(source.content_points) && source.content_points.length <= 100
        ? source.content_points.filter((point): point is string => typeof point === "string").map((point) => cleanText(point))
        : [],
      faqs: [],
    };
    if (source.content_points !== undefined && (!Array.isArray(source.content_points) || source.content_points.length > 100 || source.content_points.some((point) => typeof point !== "string"))) return null;
    const faqs = cleanArray(source.faqs ?? [], ["question", "answer"]);
    if (!faqs) return null;
    card.faqs = faqs;
    if (!card.title) return null;
    if (card.url && !((card.url.startsWith("/") && !card.url.startsWith("//")) || card.url.startsWith("#") || /^https?:\/\//i.test(card.url))) return null;
    cards.push(card);
  }
  return cards;
}

function cleanText(value: unknown, max = 10000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanArray(value: unknown, fields: readonly string[]): JsonEntry[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const entries: JsonEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const result: JsonEntry = {};
    for (const field of fields) result[field] = cleanText((item as Record<string, unknown>)[field]);
    if (Object.values(result).some(Boolean)) entries.push(result);
  }
  return entries;
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("institutions")
    .select(`id, slug, name, email, phone, physical_address, website_url, is_active, diplomatic_extensions!inner(id, mission_direction, host_country_iso_code, origin_country_iso_code, mission_status, diplomatic_plate_code, credentials_presentation_date, diplomatic_accreditations(id, accredited_country_iso_code))`)
    .order("name");
  if (error) return NextResponse.json({ error: "Diplomatic missions could not be loaded." }, { status: 500 });

  const ids = (data || []).map((mission) => mission.id);
  const [servicesResult, contentResult, leadersResult, officialsResult] = await Promise.all([
    auth.supabase.from("institution_services").select("id, institution_id, service_name, service_slug, category, audience, description, eligibility, requirements, process, fee_information, processing_time, service_url, faqs, online_available, display_order").in("institution_id", ids).order("display_order").order("service_name"),
    auth.supabase.from("diplomatic_mission_content").select("institution_id, visa_eta_guidance, legalization_guidance, consular_hours, holiday_closures, faqs, protocol_guides, what_mission_does_not_do, before_you_visit, visit_status, accreditation_bodies, honorary_consulates, information_cards, updated_at").in("institution_id", ids),
    auth.supabase.from("institution_leaders").select("id, institution_id, official_id, name, title, start_date, end_date, is_current, profile_url, image_url").in("institution_id", ids).order("start_date", { ascending: false }),
    auth.supabase.from("officials").select("id, full_name, is_active").order("full_name"),
  ]);
  if (servicesResult.error || contentResult.error || leadersResult.error || officialsResult.error) return NextResponse.json({ error: "Mission services, staff and guidance could not be loaded." }, { status: 500 });

  const servicesByInstitution = new Map<string, unknown[]>();
  for (const service of servicesResult.data || []) servicesByInstitution.set(service.institution_id, [...(servicesByInstitution.get(service.institution_id) || []), service]);
  const contentByInstitution = new Map((contentResult.data || []).map((entry) => [entry.institution_id, entry]));
  const leadersByInstitution = new Map<string, unknown[]>();
  for (const leader of leadersResult.data || []) leadersByInstitution.set(leader.institution_id, [...(leadersByInstitution.get(leader.institution_id) || []), leader]);
  const missions = (data || []).map((mission) => ({
    ...mission,
    services: servicesByInstitution.get(mission.id) || [],
    leaders: leadersByInstitution.get(mission.id) || [],
    content: contentByInstitution.get(mission.id) || { visa_eta_guidance: "", legalization_guidance: "", consular_hours: "", holiday_closures: [], faqs: [], protocol_guides: [], what_mission_does_not_do: "", before_you_visit: "", visit_status: "regular", accreditation_bodies: [], honorary_consulates: [], information_cards: [], updated_at: null },
  }));
  return NextResponse.json({ data: missions, officials: officialsResult.data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const institutionId = cleanText(body.institution_id, 100);
  const direction = typeof body.mission_direction === "string" ? body.mission_direction : "";
  const hostCode = cleanText(body.host_country_iso_code, 2).toUpperCase();
  const originCode = cleanText(body.origin_country_iso_code, 2).toUpperCase();
  const status = typeof body.mission_status === "string" ? body.mission_status : "";
  const plateCode = body.diplomatic_plate_code === "" || body.diplomatic_plate_code == null ? null : Number(body.diplomatic_plate_code);
  const credentialsDate = typeof body.credentials_presentation_date === "string" && body.credentials_presentation_date ? body.credentials_presentation_date : null;
  const accreditationInput = body.accreditations;
  const visitStatus = typeof body.visit_status === "string" ? body.visit_status : "regular";
  if (!institutionId || !DIRECTIONS.has(direction)) return NextResponse.json({ error: "Choose a mission and a valid direction." }, { status: 400 });
  if (!COUNTRY_CODE.test(hostCode) || !COUNTRY_CODE.test(originCode)) return NextResponse.json({ error: "Enter valid two-letter host and origin country codes." }, { status: 400 });
  if (!STATUSES.has(status)) return NextResponse.json({ error: "Choose a valid mission status." }, { status: 400 });
  if (!VISIT_STATUSES.has(visitStatus)) return NextResponse.json({ error: "Choose a valid visitor status." }, { status: 400 });
  if (plateCode !== null && (!Number.isInteger(plateCode) || plateCode < 1 || plateCode > 9999)) return NextResponse.json({ error: "The diplomatic plate code must be a positive whole number." }, { status: 400 });
  if (credentialsDate && !/^\d{4}-\d{2}-\d{2}$/.test(credentialsDate)) return NextResponse.json({ error: "Enter the credentials date as YYYY-MM-DD." }, { status: 400 });
  if (!Array.isArray(accreditationInput) || accreditationInput.length > 50 || accreditationInput.some((code) => typeof code !== "string")) return NextResponse.json({ error: "Accreditations must be a list of up to 50 country codes." }, { status: 400 });
  const rawAccreditations = accreditationInput.map((code) => (code as string).trim().toUpperCase()).filter(Boolean);
  const accreditations = [...new Set(rawAccreditations)];
  if (accreditations.length !== rawAccreditations.length || accreditations.some((code) => !COUNTRY_CODE.test(code))) return NextResponse.json({ error: "Use unique two-letter ISO country codes for accreditations." }, { status: 400 });

  const serviceInput = body.services;
  if (!Array.isArray(serviceInput) || serviceInput.length > 100) return NextResponse.json({ error: "Add no more than 100 mission services." }, { status: 400 });
  const services: MissionService[] = [];
  for (const [index, service] of serviceInput.entries()) {
    if (!service || typeof service !== "object" || Array.isArray(service)) return NextResponse.json({ error: `Service ${index + 1} is invalid.` }, { status: 400 });
    const source = service as Record<string, unknown>;
    const item = Object.fromEntries(TEXT_FIELDS.map((field) => [field, cleanText(source[field])])) as Record<(typeof TEXT_FIELDS)[number], string>;
    const faqs = cleanArray(source.faqs ?? [], ["question", "answer"]);
    if (!faqs) return NextResponse.json({ error: `Service ${index + 1} FAQs must be a list of up to 100 questions.` }, { status: 400 });
    if (!item.service_name) return NextResponse.json({ error: `Service ${index + 1} needs a name.` }, { status: 400 });
    if (item.service_url && !item.service_url.startsWith("/") && !/^https?:\/\//i.test(item.service_url)) return NextResponse.json({ error: `Service ${index + 1} link must be a website URL or start with /.` }, { status: 400 });
    services.push({ ...item, faqs });
  }
  const contentInput = body.content && typeof body.content === "object" ? body.content as Record<string, unknown> : {};
  const content = Object.fromEntries(CONTENT_TEXT_FIELDS.map((field) => [field, cleanText(contentInput[field])])) as Record<(typeof CONTENT_TEXT_FIELDS)[number], string>;
  const arrayShapes: Record<(typeof CONTENT_ARRAY_FIELDS)[number], string[]> = {
    holiday_closures: ["date", "name"], faqs: ["question", "answer"], protocol_guides: ["title", "url", "description"],
    accreditation_bodies: ["name", "relationship"], honorary_consulates: ["country_iso_code", "location"],
  };
  const contentArrays: Record<string, JsonEntry[]> = {};
  for (const field of CONTENT_ARRAY_FIELDS) {
    const entries = cleanArray(contentInput[field], arrayShapes[field]);
    if (!entries) return NextResponse.json({ error: `${field.replaceAll("_", " ")} must be a list of up to 100 entries.` }, { status: 400 });
    contentArrays[field] = entries;
  }
  const informationCards = cleanInformationCards(contentInput.information_cards);
  if (!informationCards) return NextResponse.json({ error: "Information cards need a title, valid destination URL, up to 100 content points and up to 100 FAQs each." }, { status: 400 });
  if (contentArrays.holiday_closures.some((entry) => !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || !entry.name)) return NextResponse.json({ error: "Each holiday closure needs a name and a date in YYYY-MM-DD format." }, { status: 400 });
  if (contentArrays.accreditation_bodies.some((entry) => !entry.name)) return NextResponse.json({ error: "Each regional accreditation body needs a name." }, { status: 400 });
  if (contentArrays.honorary_consulates.some((entry) => !COUNTRY_CODE.test(entry.country_iso_code))) return NextResponse.json({ error: "Each honorary consulate needs a valid two-letter country code." }, { status: 400 });
  const leaderInput = body.leaders;
  if (!Array.isArray(leaderInput) || leaderInput.length > 100) return NextResponse.json({ error: "Mission staff must be a list of up to 100 people." }, { status: 400 });
  const leaders: Array<Record<string, unknown>> = [];
  const seenLeaderIds = new Set<string>();
  const seenOfficialIds = new Set<string>();
  for (const [index, value] of leaderInput.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return NextResponse.json({ error: `Staff member ${index + 1} is invalid.` }, { status: 400 });
    const entry = value as Record<string, unknown>;
    const name = cleanText(entry.name, 300);
    const title = cleanText(entry.title, 300);
    const id = cleanText(entry.id, 100);
    const officialId = cleanText(entry.official_id, 100);
    if (!title || (direction === "Outbound" && !officialId) || (direction === "Inbound" && !officialId && !name)) return NextResponse.json({ error: direction === "Outbound" ? `Staff member ${index + 1} must be linked to a Kenyan Official and have a role or title.` : `Staff member ${index + 1} needs a name and title.` }, { status: 400 });
    if (id && seenLeaderIds.has(id)) return NextResponse.json({ error: "A staff record was included more than once." }, { status: 400 });
    if (id) seenLeaderIds.add(id);
    if (officialId && seenOfficialIds.has(officialId)) return NextResponse.json({ error: "A Kenyan Official was assigned to this mission more than once." }, { status: 400 });
    if (officialId) seenOfficialIds.add(officialId);
    const startDate = cleanText(entry.start_date, 10);
    const endDate = cleanText(entry.end_date, 10);
    const profileUrl = cleanText(entry.profile_url, 2000);
    const imageUrl = cleanText(entry.image_url, 2000);
    for (const date of [startDate, endDate]) if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: `Staff member ${index + 1} dates must use YYYY-MM-DD.` }, { status: 400 });
    for (const url of [profileUrl, imageUrl]) if (url && !/^https?:\/\//i.test(url)) return NextResponse.json({ error: `Staff member ${index + 1} profile and image links must be HTTP(S) URLs.` }, { status: 400 });
    leaders.push({ ...(id ? { id } : {}), institution_id: institutionId, official_id: officialId || null, name, title, start_date: startDate || null, end_date: endDate || null, is_current: entry.is_current === true, profile_url: profileUrl || null, image_url: imageUrl || null });
  }

  const officialIds = [...seenOfficialIds];
  if (officialIds.length) {
    const { data: officials, error: officialsError } = await auth.supabase.from("officials").select("id, full_name").in("id", officialIds);
    if (officialsError) return NextResponse.json({ error: "Kenyan Official records could not be checked." }, { status: 500 });
    const officialsById = new Map((officials || []).map((official) => [official.id, official.full_name]));
    if (officialIds.some((id) => !officialsById.has(id))) return NextResponse.json({ error: "Choose an existing Kenyan Official for each linked staff member." }, { status: 400 });
    for (const leader of leaders) if (typeof leader.official_id === "string") leader.name = officialsById.get(leader.official_id) || leader.name;
  }

  const { data: institution, error: institutionError } = await auth.supabase.from("institutions").select("id").eq("id", institutionId).maybeSingle();
  if (institutionError || !institution) return NextResponse.json({ error: "The selected institution was not found." }, { status: 404 });
  const { data: existingLeaders, error: existingLeadersError } = await auth.supabase.from("institution_leaders").select("id").eq("institution_id", institutionId);
  if (existingLeadersError) return NextResponse.json({ error: "Mission staff records could not be checked." }, { status: 500 });
  const existingLeaderIds = new Set((existingLeaders || []).map((leader) => leader.id));
  if ([...seenLeaderIds].some((id) => !existingLeaderIds.has(id))) return NextResponse.json({ error: "A submitted staff record does not belong to this mission." }, { status: 400 });
  const { data: extension, error: extensionError } = await auth.supabase.from("diplomatic_extensions").upsert({
    institution_id: institutionId, mission_direction: direction, host_country_iso_code: hostCode, origin_country_iso_code: originCode,
    mission_status: status, diplomatic_plate_code: plateCode, credentials_presentation_date: credentialsDate, updated_at: new Date().toISOString(),
  }, { onConflict: "institution_id" }).select("id").single();
  if (extensionError || !extension) return NextResponse.json({ error: "Mission details could not be saved." }, { status: 500 });

  const { error: deleteAccreditationsError } = await auth.supabase.from("diplomatic_accreditations").delete().eq("diplomatic_extension_id", extension.id);
  if (deleteAccreditationsError) return NextResponse.json({ error: "Mission details were saved, but accreditation coverage could not be updated." }, { status: 500 });
  if (accreditations.length) {
    const { error } = await auth.supabase.from("diplomatic_accreditations").insert(accreditations.map((accredited_country_iso_code) => ({ diplomatic_extension_id: extension.id, accredited_country_iso_code })));
    if (error) return NextResponse.json({ error: "Mission details were saved, but accreditation coverage could not be updated." }, { status: 500 });
  }

  const { error: contentError } = await auth.supabase.from("diplomatic_mission_content").upsert({ institution_id: institutionId, ...content, ...contentArrays, information_cards: informationCards, visit_status: visitStatus, updated_at: new Date().toISOString() }, { onConflict: "institution_id" });
  if (contentError) return NextResponse.json({ error: "Mission details were saved, but guidance could not be updated." }, { status: 500 });

  const existingLeaderUpdates = leaders.filter((leader) => typeof leader.id === "string");
  const newLeaders = leaders.filter((leader) => typeof leader.id !== "string");
  if (existingLeaderUpdates.length) {
    const { error } = await auth.supabase.from("institution_leaders").upsert(existingLeaderUpdates, { onConflict: "id" });
    if (error) return NextResponse.json({ error: "Mission details were saved, but staff records could not be updated." }, { status: 500 });
  }
  if (newLeaders.length) {
    const { error } = await auth.supabase.from("institution_leaders").insert(newLeaders);
    if (error) return NextResponse.json({ error: "Mission details were saved, but new staff records could not be added." }, { status: 500 });
  }
  const { error: deleteServicesError } = await auth.supabase.from("institution_services").delete().eq("institution_id", institutionId);
  if (deleteServicesError) return NextResponse.json({ error: "Mission guidance was saved, but existing services could not be updated." }, { status: 500 });
  if (services.length) {
    const usedSlugs = new Set<string>();
    const { error } = await auth.supabase.from("institution_services").insert(services.map((service, display_order) => {
      const baseSlug = service.service_name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90) || `service-${display_order + 1}`;
      let serviceSlug = baseSlug;
      let suffix = 2;
      while (usedSlugs.has(serviceSlug)) serviceSlug = `${baseSlug}-${suffix++}`;
      usedSlugs.add(serviceSlug);
      return {
        institution_id: institutionId,
        service_name: service.service_name,
        service_slug: serviceSlug,
        category: service.category || null, audience: service.audience || null, description: service.description || null,
        eligibility: service.eligibility || null, requirements: service.requirements || null, process: service.process || null,
        fee_information: service.fee_information || null, processing_time: service.processing_time || null, service_url: service.service_url || null,
        faqs: service.faqs, online_available: Boolean(service.service_url), display_order,
      };
    }));
    if (error) return NextResponse.json({ error: "Guidance was saved, but mission services could not be updated." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
