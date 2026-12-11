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
  categoryTopics?: Array<{ categorySlug: string; heading: string; parentHeading?: string }>;
  providingBody?: string;
}

export interface GovernmentCategoryFilter {
  title: string;
  slug: string;
  description?: string;
  subcategories?: Array<{ title: string; slug: string; parentHeading?: string; priority?: number }>;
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
    
  const topics = category?.subcategories || [];
  const topicServices = (heading: string) => services.filter((service) => {
    const topic = service.categoryTopics?.find((item) => item.categorySlug === pathCategorySlug);
    return (topic?.heading || service.subcategorySlug || "Services in this topic") === heading;
  });
  const rootTopics = topics.filter((topic) => !topic.parentHeading);
  const childTopics = (heading: string) => topics
    .filter((topic) => topic.parentHeading === heading)
    .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100) || a.title.localeCompare(b.title));
  const visibleRootTopics = rootTopics.filter((root) =>
    topicServices(root.title).length > 0 || childTopics(root.title).some((child) => topicServices(child.title).length > 0),
  );
  const topicId = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const knownHeadings = new Set(topics.map((topic) => topic.title));
  const uncategorizedServices = services.filter((service) => {
    const topic = service.categoryTopics?.find((item) => item.categorySlug === pathCategorySlug);
    return !knownHeadings.has(topic?.heading || service.subcategorySlug || "Services in this topic");
  });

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
          {visibleRootTopics.map((root) => {
            const children = childTopics(root.title);
            const directServices = topicServices(root.title);
            const displayedServices = children.length === 1
              ? [...directServices, ...topicServices(children[0].title)].sort((a, b) =>
                  (a.servicePriority || Number.MAX_SAFE_INTEGER) - (b.servicePriority || Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title),
                )
              : directServices;

            return (
              <section key={root.title} aria-labelledby={`topic-${topicId(root.slug || root.title)}`} className="service-topic-group govuk-!-margin-bottom-7">
                <h2 id={`topic-${topicId(root.slug || root.title)}`} className="govuk-heading-l">{root.title}</h2>
                {displayedServices.length > 0 && (
                  <ChevronLinkList
                    ariaLabel={`${root.title} services`}
                    items={displayedServices.map((service) => ({ href: `/${service.slug}`, title: service.title, meta: service.providingBody || undefined }))}
                  />
                )}
                {children.length > 1 && children.map((child) => {
                  const childServices = topicServices(child.title);
                  if (childServices.length === 0) return null;
                  const childId = `topic-${topicId(child.slug || child.title)}`;
                  return (
                    <section key={child.title} aria-labelledby={childId} className="govuk-!-margin-top-5">
                      <h3 id={childId} className="govuk-heading-m">{child.title}</h3>
                      <ChevronLinkList
                        ariaLabel={`${child.title} services`}
                        items={childServices.map((service) => ({ href: `/${service.slug}`, title: service.title, meta: service.providingBody || undefined }))}
                      />
                    </section>
                  );
                })}
              </section>
            );
          })}
          {uncategorizedServices.length > 0 && (
            <section aria-labelledby="topic-other-services" className="service-topic-group govuk-!-margin-bottom-7">
              <h2 id="topic-other-services" className="govuk-heading-l">Services in this topic</h2>
              <ChevronLinkList
                ariaLabel="Services in this topic"
                items={uncategorizedServices.map((service) => ({ href: `/${service.slug}`, title: service.title, meta: service.providingBody || undefined }))}
              />
            </section>
          )}
        </div>
      )}
      <p className="govuk-body govuk-!-margin-top-6"><Link href="/services" className="govuk-link">Browse all service topics</Link></p>
    </>
  );
}
