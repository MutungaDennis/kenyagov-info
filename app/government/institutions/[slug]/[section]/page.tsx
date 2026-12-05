import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import ReferralInfoPage from "@/components/healthcare/ReferralInfoPage";
import MissionContactInfo from "@/components/views/MissionContactInfo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; section: string }> };

type ContentCard = {
  title?: string;
  category?: string;
  description?: string;
  link_label?: string;
  url?: string;
};

function slugify(value: string) {
  return value.toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function readableValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(readableValue).filter(Boolean).join(" · ");
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== null && entry !== undefined && entry !== "")
      .map(([key, entry]) => `${key.replaceAll("_", " ")}: ${readableValue(entry)}`)
      .join(" · ");
  }
  return "";
}

function countryName(code: string) {
  if (code === "EH") return "Western Sahara";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

function safeExternalUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export default async function MissionInformationPage({ params }: Props) {
  const { slug, section } = await params;
  const supabase = createPublicClient();
  const { data: institution, error } = await supabase
    .from("institutions")
    .select("id, name, short_name, slug, email, phone, fax, physical_address, postal_address, map_url, website_url, template_key, template_data")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error("The institution directory is temporarily unavailable.");
  if (!institution) notFound();

  const hospitalSections = ["contact", "patient-information", "how-to-get-care"] as const;
  if (["healthcare-referral-hospital", "healthcare"].includes(institution.template_key || "")) {
    if (!hospitalSections.includes(section as (typeof hospitalSections)[number])) notFound();
    return <ReferralInfoPage slug={slug} institution={institution} kind={section as (typeof hospitalSections)[number]} />;
  }

  const [extensionResult, contentResult, leadersResult] = await Promise.all([
    supabase.from("diplomatic_extensions").select("mission_direction, diplomatic_accreditations(accredited_country_iso_code)").eq("institution_id", institution.id).maybeSingle(),
    supabase.from("diplomatic_mission_content").select("visa_eta_guidance, legalization_guidance, consular_hours, holiday_closures, faqs, protocol_guides, before_you_visit, accreditation_bodies, honorary_consulates, information_cards").eq("institution_id", institution.id).maybeSingle(),
    supabase.from("institution_leaders").select("id, name, title, is_current").eq("institution_id", institution.id).eq("is_current", true).order("name"),
  ]);
  if (extensionResult.error || contentResult.error || leadersResult.error) throw new Error("Mission information is temporarily unavailable.");
  const extension = extensionResult.data;
  if (!extension) notFound();

  const content = contentResult.data;
  const cards = ((content?.information_cards || []) as ContentCard[]).filter((card) => card.title?.trim() && (card.description?.trim() || card.url?.trim()));
  const categoryCards = cards.filter((card) => slugify(card.category || card.title || "") === section);
  const leaders = leadersResult.data || [];
  const isLeadership = section === "leadership";
  const isVisiting = section === "visiting";
  const isRepresentation = section === "representation";
  const hasVisitorContent = Boolean(content?.visa_eta_guidance || content?.legalization_guidance || content?.consular_hours || content?.before_you_visit || content?.holiday_closures?.length || content?.faqs?.length || content?.protocol_guides?.length);
  const hasRepresentation = Boolean(extension.diplomatic_accreditations?.length || content?.accreditation_bodies?.length || content?.honorary_consulates?.length);
  if (!categoryCards.length && !(isLeadership && leaders.length) && !(isVisiting && hasVisitorContent) && !(isRepresentation && hasRepresentation)) notFound();

  const name = institution.short_name || institution.name;
  const direction = extension.mission_direction === "Outbound" ? "Kenyan mission abroad" : "Foreign mission in Kenya";
  const infoSections: Array<[string, unknown]> = [
    ["Visa and eTA guidance", content?.visa_eta_guidance],
    ["Legalisation guidance", content?.legalization_guidance],
    ["Consular hours", content?.consular_hours],
    ["Before you visit", content?.before_you_visit],
    ["Holiday closures", content?.holiday_closures],
    ["Frequently asked questions", content?.faqs],
    ["Protocol guides", content?.protocol_guides],
  ];
  const representationSections: Array<[string, unknown]> = [
    ["Accredited countries", extension.diplomatic_accreditations?.map((entry) => countryName(entry.accredited_country_iso_code))],
    ["Accreditation bodies", content?.accreditation_bodies],
    ["Honorary consulates", content?.honorary_consulates],
  ];

  return (
    <div className="govuk-width-container">
      <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
        <ol className="govuk-breadcrumbs__list">
          <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href="/government/diplomatic-missions">Diplomatic missions</Link></li>
          <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href={`/government/institutions/${slug}`}>{name}</Link></li>
          <li className="govuk-breadcrumbs__list-item" aria-current="page">{isLeadership ? "Leadership" : isVisiting ? "Visitor information" : isRepresentation ? "Regional representation" : categoryCards[0]?.category || categoryCards[0]?.title}</li>
        </ol>
      </nav>
      <div className="govuk-main-wrapper">
        <span className="govuk-caption-l">{direction}</span>
        <h1 className="govuk-heading-xl">{isLeadership ? "Mission leadership" : isVisiting ? "Visitor and consular information" : isRepresentation ? "Regional representation" : categoryCards[0]?.category || categoryCards[0]?.title}</h1>

        {isLeadership && leaders.length > 0 && <section className="govuk-!-margin-bottom-6" aria-labelledby="leadership-heading"><h2 id="leadership-heading" className="govuk-heading-m">Current leadership and staff</h2><ul className="govuk-list govuk-list--spaced">{leaders.map((leader) => <li key={leader.id} className="govuk-!-padding-3 govuk-!-border-bottom"><h3 className="govuk-heading-s govuk-!-margin-bottom-1">{leader.name}</h3>{leader.title && <p className="govuk-body-s govuk-!-margin-bottom-0">{leader.title}</p>}</li>)}</ul></section>}

        {isVisiting && infoSections.filter(([, value]) => value).map(([title, value]) => <section key={title} className="govuk-!-margin-bottom-5"><h2 className="govuk-heading-m">{title}</h2>{Array.isArray(value) ? <ul className="govuk-list govuk-list--bullet">{value.map((item, index) => <li key={`${title}-${index}`}>{readableValue(item)}</li>)}</ul> : <p className="govuk-body">{readableValue(value)}</p>}</section>)}

        {isRepresentation && representationSections.filter(([, value]) => Array.isArray(value) ? value.length : Boolean(value)).map(([title, value]) => <section key={title} className="govuk-!-margin-bottom-5"><h2 className="govuk-heading-m">{title}</h2><ul className="govuk-list govuk-list--bullet">{(Array.isArray(value) ? value : [value]).map((item, index) => <li key={`${title}-${index}`}>{readableValue(item)}</li>)}</ul></section>)}

        {categoryCards.length > 0 && <section aria-labelledby="category-information-heading" className="govuk-!-margin-bottom-6"><h2 id="category-information-heading" className="govuk-heading-m">{isLeadership ? "More leadership information" : isVisiting ? "Related information" : isRepresentation ? "Related information" : "Information"}</h2>{categoryCards.map((card, index) => {
          const destination = safeExternalUrl(card.url || "");
          return <article key={`${card.title}-${index}`} className="govuk-!-padding-3 govuk-!-margin-bottom-3 govuk-!-border-bottom"><h3 className="govuk-heading-s">{card.title}</h3>{card.description && <p className="govuk-body">{card.description}</p>}{destination && <p className="govuk-body"><a className="govuk-link" href={destination} target="_blank" rel="noopener noreferrer">{card.link_label || "Visit official website"}<span className="govuk-visually-hidden"> (opens in a new tab)</span></a></p>}</article>;
        })}</section>}

        <MissionContactInfo name={name} email={institution.email} phone={institution.phone} fax={institution.fax} physicalAddress={institution.physical_address} postalAddress={institution.postal_address} websiteUrl={institution.website_url} mapUrl={institution.map_url} />
        <p className="govuk-body"><Link className="govuk-link" href={`/government/institutions/${slug}`}>Back to {name}</Link></p>
      </div>
    </div>
  );
}
