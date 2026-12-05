import type { Metadata } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import MissionsDirectoryView, { type InternationalOrganizationItem, type MissionItem } from "@/components/views/MissionsDirectoryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Diplomatic missions — citizenguide.Ke",
  description: "Find contact and location details for Kenya's missions abroad and foreign diplomatic missions in Kenya.",
  alternates: { canonical: "https://www.citizenguide.ke/government/diplomatic-missions" },
  robots: { index: true, follow: true },
};

async function getDirectoryData(): Promise<{ items: MissionItem[]; organizations: InternationalOrganizationItem[]; unavailable: boolean }> {
  try {
    const supabase = createPublicClient();
    const [missionsResult, organizationsResult] = await Promise.all([
      supabase
        .from("institutions")
        .select(`
          id, slug, name, email, phone, physical_address, map_url, website_url,
          diplomatic_extensions!inner(
            mission_direction, host_country_iso_code, origin_country_iso_code,
            mission_status, diplomatic_plate_code, diplomatic_accreditations(accredited_country_iso_code)
          )
        `)
        .eq("is_active", true)
        .eq("diplomatic_extensions.mission_status", "Active")
        .order("name"),
      supabase
        .from("institutions")
        .select("id, slug, name, description, mandate, physical_address, map_url, email, phone, website_url")
        .eq("is_active", true)
        .ilike("institution_type", "%international organization%")
        .order("name"),
    ]);

    if (missionsResult.error || organizationsResult.error || !missionsResult.data || !organizationsResult.data) {
      return { items: [], organizations: [], unavailable: true };
    }
    return {
      items: missionsResult.data as unknown as MissionItem[],
      organizations: organizationsResult.data as InternationalOrganizationItem[],
      unavailable: false,
    };
  } catch {
    return { items: [], organizations: [], unavailable: true };
  }
}

export default async function DiplomaticMissionsPage() {
  const { items, organizations, unavailable } = await getDirectoryData();
  return (
    <MissionsDirectoryView
      items={items}
      organizations={organizations}
      parentName="Ministry of Foreign Affairs and Diaspora"
      segments={["diplomatic-missions"]}
      unavailable={unavailable}
    />
  );
}
