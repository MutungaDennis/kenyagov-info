import type { Metadata } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import MissionsDirectoryView, { type MissionItem } from "@/components/views/MissionsDirectoryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Diplomatic missions — citizenguide.Ke",
  description: "Find contact and location details for Kenya's missions abroad and foreign diplomatic missions in Kenya.",
  alternates: { canonical: "https://www.citizenguide.ke/government/diplomatic-missions" },
  robots: { index: true, follow: true },
};

async function getMissions(): Promise<{ items: MissionItem[]; unavailable: boolean }> {
  try {
    const { data, error } = await createPublicClient()
      .from("institutions")
      .select(`
        id, slug, name, email, phone, physical_address, website_url,
        diplomatic_extensions!inner(
          mission_direction, host_country_iso_code, origin_country_iso_code,
          mission_status, diplomatic_plate_code
        )
      `)
      .eq("is_active", true)
      .eq("diplomatic_extensions.mission_status", "Active")
      .order("name");

    if (error || !data) return { items: [], unavailable: true };
    return { items: data as unknown as MissionItem[], unavailable: false };
  } catch {
    return { items: [], unavailable: true };
  }
}

export default async function DiplomaticMissionsPage() {
  const { items, unavailable } = await getMissions();
  return (
    <MissionsDirectoryView
      items={items}
      parentName="Ministry of Foreign Affairs and Diaspora"
      segments={["diplomatic-missions"]}
      unavailable={unavailable}
    />
  );
}
