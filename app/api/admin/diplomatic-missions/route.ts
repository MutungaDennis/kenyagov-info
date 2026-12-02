import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";

export const dynamic = "force-dynamic";

const COUNTRY_CODE = /^[A-Z]{2}$/;
const DIRECTIONS = new Set(["Outbound", "Inbound"]);
const STATUSES = new Set(["Active", "Closed", "Suspended"]);

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("institutions")
    .select(`
      id, slug, name, email, phone, physical_address, website_url, is_active,
      diplomatic_extensions!inner(
        id, mission_direction, host_country_iso_code, origin_country_iso_code,
        mission_status, diplomatic_plate_code, credentials_presentation_date,
        diplomatic_accreditations(id, accredited_country_iso_code)
      )
    `)
    .order("name");

  if (error) return NextResponse.json({ error: "Diplomatic missions could not be loaded." }, { status: 500 });
  return NextResponse.json({ data: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const institutionId = typeof body.institution_id === "string" ? body.institution_id.trim() : "";
  const direction = typeof body.mission_direction === "string" ? body.mission_direction : "";
  const hostCode = typeof body.host_country_iso_code === "string" ? body.host_country_iso_code.trim().toUpperCase() : "";
  const originCode = typeof body.origin_country_iso_code === "string" ? body.origin_country_iso_code.trim().toUpperCase() : "";
  const status = typeof body.mission_status === "string" ? body.mission_status : "";
  const plateCode = body.diplomatic_plate_code === "" || body.diplomatic_plate_code == null ? null : Number(body.diplomatic_plate_code);
  const credentialsDate = typeof body.credentials_presentation_date === "string" && body.credentials_presentation_date ? body.credentials_presentation_date : null;
  const accreditationInput = body.accreditations;

  if (!institutionId || !DIRECTIONS.has(direction)) return NextResponse.json({ error: "Choose a mission and a valid direction." }, { status: 400 });
  if (!COUNTRY_CODE.test(hostCode) || !COUNTRY_CODE.test(originCode)) return NextResponse.json({ error: "Enter valid two-letter host and origin country codes." }, { status: 400 });
  if (!STATUSES.has(status)) return NextResponse.json({ error: "Choose a valid mission status." }, { status: 400 });
  if (plateCode !== null && (!Number.isInteger(plateCode) || plateCode < 1 || plateCode > 9999)) return NextResponse.json({ error: "The diplomatic plate code must be a positive whole number." }, { status: 400 });
  if (credentialsDate && !/^\d{4}-\d{2}-\d{2}$/.test(credentialsDate)) return NextResponse.json({ error: "Enter the credentials date as YYYY-MM-DD." }, { status: 400 });
  if (!Array.isArray(accreditationInput) || accreditationInput.length > 50) return NextResponse.json({ error: "Accreditations must be a list of up to 50 country codes." }, { status: 400 });

  if (accreditationInput.some((code) => typeof code !== "string")) {
    return NextResponse.json({ error: "Accreditations must contain only country codes." }, { status: 400 });
  }
  const rawAccreditations = accreditationInput.map((code) => (code as string).trim().toUpperCase()).filter(Boolean);
  const accreditations = [...new Set(rawAccreditations)];
  if (accreditations.length !== rawAccreditations.length || accreditations.some((code) => !COUNTRY_CODE.test(code))) {
    return NextResponse.json({ error: "Use unique two-letter ISO country codes for accreditations." }, { status: 400 });
  }

  const { data: institution, error: institutionError } = await auth.supabase
    .from("institutions")
    .select("id")
    .eq("id", institutionId)
    .maybeSingle();
  if (institutionError || !institution) return NextResponse.json({ error: "The selected institution was not found." }, { status: 404 });

  const { data: extension, error: extensionError } = await auth.supabase
    .from("diplomatic_extensions")
    .upsert({
      institution_id: institutionId,
      mission_direction: direction,
      host_country_iso_code: hostCode,
      origin_country_iso_code: originCode,
      mission_status: status,
      diplomatic_plate_code: plateCode,
      credentials_presentation_date: credentialsDate,
    }, { onConflict: "institution_id" })
    .select("id")
    .single();

  if (extensionError || !extension) return NextResponse.json({ error: "Mission details could not be saved." }, { status: 500 });

  const { error: deleteError } = await auth.supabase
    .from("diplomatic_accreditations")
    .delete()
    .eq("diplomatic_extension_id", extension.id);
  if (deleteError) return NextResponse.json({ error: "Mission details were saved, but existing accreditations could not be updated." }, { status: 500 });

  if (accreditations.length) {
    const { error: insertError } = await auth.supabase
      .from("diplomatic_accreditations")
      .insert(accreditations.map((accredited_country_iso_code) => ({
        diplomatic_extension_id: extension.id,
        accredited_country_iso_code,
      })));
    if (insertError) return NextResponse.json({ error: "Mission details were saved, but accreditations could not be updated." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
