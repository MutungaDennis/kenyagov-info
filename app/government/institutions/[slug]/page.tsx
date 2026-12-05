import { notFound, permanentRedirect, redirect } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import InstitutionProfileClient from "./InstitutionProfileClient";
import { getPublicSchool } from "@/lib/schools/queries";
import SchoolProfile from "@/components/schools/SchoolProfile";
import EducationDirectorateLanding, { isEducationDirectorateSlug } from "@/components/schools/EducationDirectorateLanding";
import InstitutionPeople from "@/components/institutions/InstitutionPeople";
import InstitutionCommittees from "@/components/institutions/InstitutionCommittees";
import IndividualMissionView from "@/components/views/IndividualMissionView";
import { parliamentaryChamberForInstitution } from "@/lib/legislature/committees";

type Props = {
  params: Promise<{ slug: string }>;
};

// Publishing changes must take effect without waiting for a cached profile to expire.
export const dynamic = "force-dynamic";

/**
 * Server gate: missing institutions return HTTP 404 (not a soft-404 client page).
 * Full profile still loads client-side to stay under Cloudflare Free CPU limits.
 */
export default async function InstitutionProfilePage({ params }: Props) {
  const { slug } = await params;
  if (!slug?.trim()) notFound();

  if (isEducationDirectorateSlug(slug)) {
    return <EducationDirectorateLanding slug={slug} />;
  }

  const supabase = createPublicClient();
  let data: { id: string; status: string | null; record_kind?: string | null; slug?: string | null; name?: string | null } | null = null;
  let error: { message: string } | null = null;
  const current = await supabase
    .from("institutions")
    .select("id,status,record_kind,slug,name")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (
    current.error &&
    /record_kind|schema cache|column .* does not exist/i.test(
      current.error.message,
    )
  ) {
    const legacy = await supabase
      .from("institutions")
      .select("id,status,slug,name")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    data = legacy.data;
    error = legacy.error;
  } else {
    data = current.data;
    error = current.error;
  }

  if (error) {
    const school = await getPublicSchool(slug);
    if (school) {
      if (school.slug !== slug) permanentRedirect(`/government/institutions/${school.slug}`);
      return <SchoolProfile school={school} />;
    }
    throw new Error("The institution directory is temporarily unavailable.");
  }

  if (data) {
    if (data.record_kind === "temporary_body") {
      redirect(`/government/temporary-bodies/${slug}`);
    }

    const missionResult = await supabase
      .from("diplomatic_extensions")
      .select(`id, mission_direction, host_country_iso_code, origin_country_iso_code, diplomatic_plate_code, mission_status, updated_at, diplomatic_accreditations(accredited_country_iso_code)`)
      .eq("institution_id", data.id)
      .maybeSingle();

    if (!missionResult.error && missionResult.data) {
      const [profileResult, leadersResult, servicesResult, missionContentResult] = await Promise.all([
        supabase
          .from("institutions")
          .select("id, slug, name, description, email, phone, fax, physical_address, postal_address, map_url, website_url, aliases, functions, contact_points")
          .eq("id", data.id)
          .maybeSingle(),
        supabase
          .from("institution_leaders")
          .select("id, name, title, is_current")
          .eq("institution_id", data.id)
          .eq("is_current", true)
          .order("name"),
        supabase
          .from("institution_services")
          .select("id, service_name, service_slug, category, audience, description, eligibility, requirements, process, fee_information, processing_time, service_url, display_order")
          .eq("institution_id", data.id)
          .order("display_order")
          .order("service_name"),
        supabase
          .from("diplomatic_mission_content")
          .select("visa_eta_guidance, legalization_guidance, consular_hours, holiday_closures, faqs, protocol_guides, what_mission_does_not_do, before_you_visit, visit_status, accreditation_bodies, honorary_consulates, information_cards, updated_at")
          .eq("institution_id", data.id)
          .maybeSingle(),
      ]);

      if (profileResult.data) {
        return (
          <IndividualMissionView
            mission={{
              ...profileResult.data,
              diplomatic_extensions: missionResult.data,
              institution_leaders: leadersResult.data || [],
              mission_services: servicesResult.data || [],
              mission_content: missionContentResult.data || null,
            }}
            segments={["institutions", slug]}
          />
        );
      }
    }

    const chamber = parliamentaryChamberForInstitution(data.slug, data.name);
    return (
      <InstitutionProfileClient
        people={
          <InstitutionPeople
            institutionId={data.id}
            status={data.status}
            committeeChamber={chamber}
            afterCurrent={chamber ? <InstitutionCommittees chamber={chamber} institutionId={data.id} /> : null}
          />
        }
      />
    );
  }
  const school = await getPublicSchool(slug);
  if (school) {
    if (school.slug !== slug) permanentRedirect(`/government/institutions/${school.slug}`);
    return <SchoolProfile school={school} />;
  }

  notFound();
}
