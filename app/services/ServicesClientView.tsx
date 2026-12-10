// app/services/ServicesClientView.tsx
import Link from "next/link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import ChevronLinkList from "@/components/site/ChevronLinkList";

export interface GovernmentServiceSummary {
  _id: string;
  title: string;
  summary: string;
  slug: string;
  popularityWeight: number;
  servicePriority?: number;
  executionMode: string;
  categorySlug: string | string[];
  subcategorySlug?: string;
  subcategoryParent?: string;
  providingBody?: string;
}

export interface GovernmentCategoryFilter {
  title: string;
  slug: string;
  description?: string;
  subcategories?: Array<{ title: string; slug: string; priority?: number }>;
}

interface ServicesClientViewProps {
  initialServices: GovernmentServiceSummary[];
  categories: GovernmentCategoryFilter[];
  pathCategorySlug?: string;
}

function categoryHasService(service: GovernmentServiceSummary, slug: string) {
  return Array.isArray(service.categorySlug)
    ? service.categorySlug.includes(slug)
    : service.categorySlug === slug;
}

export default function ServicesClientView({
  initialServices,
  categories,
  pathCategorySlug,
}: ServicesClientViewProps) {
  const category = pathCategorySlug
    ? categories.find((item) => item.slug === pathCategorySlug)
    : undefined;

  if (!pathCategorySlug) {
    return (
      <>
        <GovUKBreadcrumbs items={[{ text: "Home", href: "/" }, { text: "Services" }]} />
        <section className="service-directory-header" aria-labelledby="services-heading">
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-two-thirds">
              <h1 id="services-heading" className="govuk-heading-xl">Services and information</h1>
              <p className="govuk-body-l">Find the service or information you need from the Kenyan government.</p>
            </div>
          </div>
        </section>
        <section aria-labelledby="browse-services-heading" className="govuk-!-margin-top-6">
          <h2 id="browse-services-heading" className="govuk-heading-l">Browse services by topic</h2>
          <ChevronLinkList
            ariaLabel="Browse services by topic"
            items={categories.map((item) => ({
              href: `/services/${item.slug}`,
              title: item.title,
              description: item.description || "Government services and information",
            }))}
          />
        </section>
      </>
    );
  }

  const services = initialServices
    .filter((service) => categoryHasService(service, pathCategorySlug))
    .sort((a, b) => (a.servicePriority || Number.MAX_SAFE_INTEGER) - (b.servicePriority || Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title));
    
  const grouped = new Map<string, GovernmentServiceSummary[]>();
  for (const service of services) {
    const heading = service.subcategorySlug || "Services in this topic";
    grouped.set(heading, [...(grouped.get(heading) || []), service]);
  }
  const groupParent = (heading: string) => grouped.get(heading)?.[0]?.subcategoryParent;

  return (
    <>
      <GovUKBreadcrumbs items={[{ text: "Home", href: "/" }, { text: "Services", href: "/services" }, { text: category?.title || pathCategorySlug }]} />
      <section className="service-directory-header" aria-labelledby="service-category-heading">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 id="service-category-heading" className="govuk-heading-xl">{category?.title || pathCategorySlug.replaceAll("-", " ")}</h1>
            <p className="govuk-body-l">{category?.description || "Find government services and information in this topic."}</p>
          </div>
        </div>
      </section>
      {services.length === 0 ? (
        <p className="govuk-body">There are no published services in this topic yet.</p>
      ) : (
        <div className="govuk-!-margin-top-6">
          {Array.from(grouped.entries())
            .sort(([a], [b]) => {
              const aIndex = category?.subcategories?.findIndex((item) => item.title === a) ?? -1;
              const bIndex = category?.subcategories?.findIndex((item) => item.title === b) ?? -1;
              return (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) - (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex) || a.localeCompare(b);
            })
            .map(([heading, items]) => (
            <section key={heading} aria-labelledby={`group-${heading}`} className={`service-topic-group govuk-!-margin-bottom-7 ${groupParent(heading) ? "service-topic-group--nested" : ""}`}>
              {groupParent(heading) && <p className="govuk-hint govuk-!-margin-bottom-1">{groupParent(heading)}</p>}
              <h2 id={`group-${heading}`} className="govuk-heading-l">{heading}</h2>
              <ChevronLinkList
                ariaLabel={heading}
                items={items.map((service) => ({ href: `/${service.slug}`, title: service.title, meta: service.providingBody || undefined }))}
              />
            </section>
          ))}
        </div>
      )}
      <p className="govuk-body govuk-!-margin-top-6"><Link href="/services" className="govuk-link">Browse all service topics</Link></p>
    </>
  );
}
