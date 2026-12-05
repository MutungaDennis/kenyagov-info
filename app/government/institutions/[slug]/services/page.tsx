import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { getServices, serviceSlug, type ReferralTemplateData } from "@/lib/healthcare/referral-data";
import MissionContactInfo from "@/components/views/MissionContactInfo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export default async function InstitutionServicesPage({ params }: Props) {
  const { slug } = await params;
  const supabase = createPublicClient();
  const { data: institution, error } = await supabase
    .from("institutions")
    .select("id,name,short_name,slug,template_key,template_data,email,phone,fax,physical_address,postal_address,map_url,website_url")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error("The institution directory is temporarily unavailable.");
  if (!institution) notFound();
  const displayName = institution.short_name || institution.name;

  if (["healthcare-referral-hospital", "healthcare"].includes(institution.template_key || "")) {
    const services = getServices(institution.template_data as ReferralTemplateData);
    return (
      <div className="govuk-width-container healthcare-page-shell">
        <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
          <ol className="govuk-breadcrumbs__list">
            <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href="/government/institutions">Institutions</Link></li>
            <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href={`/government/institutions/${slug}`}>{displayName}</Link></li>
            <li className="govuk-breadcrumbs__list-item" aria-current="page">Services</li>
          </ol>
        </nav>
        <div className="govuk-main-wrapper">
          <span className="govuk-caption-l">{displayName}</span>
          <h1 className="govuk-heading-xl">Services and clinics</h1>
          <p className="govuk-body-l">Find specialist care, clinics and departments. Select a service to see how to access it and what to expect.</p>
          {services.length ? Object.entries(Object.groupBy(services, (service) => service.category || "Other services")).map(([category, categoryServices]) => (
            <section className="healthcare-service-group" key={category}>
              <h2 className="govuk-heading-l">{category}</h2>
              <div className="healthcare-service-directory-grid">
                {(categoryServices ?? []).map((service) => (
                  <Link className="healthcare-service-directory-card" href={`/government/institutions/${slug}/services/${serviceSlug(service)}`} key={serviceSlug(service)}>
                    <h3 className="govuk-heading-m">{service.name}<span className="healthcare-card-arrow" aria-hidden="true">→</span></h3>
                    <p className="govuk-body">{service.description || "Information about this service, access and what to expect."}</p>
                  </Link>
                ))}
              </div>
            </section>
          )) : <div className="govuk-inset-text">Services have not yet been added. Please contact the institution for help.</div>}
          <p className="govuk-body"><Link className="govuk-link" href={`/government/institutions/${slug}`}>Back to {displayName}</Link></p>
        </div>
      </div>
    );
  }

  const { data: mission } = await supabase
    .from("diplomatic_extensions")
    .select("mission_direction")
    .eq("institution_id", institution.id)
    .maybeSingle();
  if (!mission) notFound();
  const { data: services, error: servicesError } = await supabase
    .from("institution_services")
    .select("id, service_name, service_slug, category, audience, description, service_url")
    .eq("institution_id", institution.id)
    .order("display_order")
    .order("service_name");
  if (servicesError) throw new Error("Mission services are temporarily unavailable.");
  const serviceGroups = new Map<string, NonNullable<typeof services>[number][]>();
  for (const service of services || []) {
    const category = service.category?.trim() || "Other services";
    serviceGroups.set(category, [...(serviceGroups.get(category) || []), service]);
  }

  return (
    <div className="govuk-width-container">
      <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
        <ol className="govuk-breadcrumbs__list">
          <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href="/government/diplomatic-missions">Diplomatic missions</Link></li>
          <li className="govuk-breadcrumbs__list-item"><Link className="govuk-breadcrumbs__link" href={`/government/institutions/${slug}`}>{displayName}</Link></li>
          <li className="govuk-breadcrumbs__list-item" aria-current="page">Services</li>
        </ol>
      </nav>
      <div className="govuk-main-wrapper">
        <span className="govuk-caption-l">{mission.mission_direction === "Outbound" ? "Kenyan mission abroad" : "Foreign mission in Kenya"}</span>
        <h1 className="govuk-heading-xl">Services and consular assistance</h1>
        <p className="govuk-body-l">{mission.mission_direction === "Outbound" ? "Services for Kenyans abroad, including diaspora-focused information." : `Services provided by ${displayName}.`}</p>
        {serviceGroups.size ? [...serviceGroups.entries()].map(([category, categoryServices]) => (
          <section className="govuk-!-margin-bottom-6" key={category} aria-labelledby={`service-category-${category.replace(/[^a-z0-9]+/gi, "-")}`}>
            <h2 id={`service-category-${category.replace(/[^a-z0-9]+/gi, "-")}`} className="govuk-heading-m">{category}</h2>
            <ul className="govuk-list govuk-list--spaced">{categoryServices.map((service) => {
              const localDetail = `/government/institutions/${slug}/services/${service.service_slug || service.id}`;
              return <li key={service.id} className="govuk-!-padding-3 govuk-!-border-bottom"><h3 className="govuk-heading-s"><Link className="govuk-link" href={localDetail}>{service.service_name}</Link></h3>{service.audience && <p className="govuk-body-s"><strong>Who this is for:</strong> {service.audience}</p>}{service.description && <p className="govuk-body">{service.description}</p>}</li>;
            })}</ul>
          </section>
        )) : <div className="govuk-inset-text">Mission services have not yet been added.</div>}
        <MissionContactInfo name={displayName} email={institution.email} phone={institution.phone} fax={institution.fax} physicalAddress={institution.physical_address} postalAddress={institution.postal_address} websiteUrl={institution.website_url} mapUrl={institution.map_url} />
        <p className="govuk-body"><Link className="govuk-link" href={`/government/institutions/${slug}`}>Back to {displayName}</Link></p>
      </div>
    </div>
  );
}
