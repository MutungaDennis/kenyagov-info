import { SITE_URL } from "@/lib/seo";
import type { ServiceView } from "@/lib/services/queries";

export function createServiceStructuredData(service: ServiceView, slug: string) {
  const url = `${SITE_URL}/${encodeURIComponent(slug)}`;
  const serviceId = `${url}#service`;
  const pageId = `${url}#webpage`;
  const providers = (service.providingBodies || []).map((body) => ({
    "@type": "GovernmentOrganization",
    name: body.name,
    url: body.slug ? `${SITE_URL}/government/institutions/${encodeURIComponent(body.slug)}` : undefined,
  }));
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": pageId,
      url,
      name: service.title,
      description: service.summary,
      inLanguage: "en-KE",
      dateCreated: service._createdAt,
      dateModified: service._updatedAt || service.reviewedAt,
      lastReviewed: service.reviewedAt,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": serviceId },
    },
    {
      "@type": "Service",
      "@id": serviceId,
      name: service.title,
      description: service.summary,
      serviceType: "Kenyan government service information",
      areaServed: { "@type": "Country", name: "Kenya" },
      ...(providers.length ? { provider: providers } : {}),
      mainEntityOfPage: { "@id": pageId },
    },
  ];

  const howToSteps = (service.steps || []).filter((step) => step.stepTitle?.trim() || step.stepDescription?.trim());
  if (howToSteps.length) {
    graph.push({
      "@type": "HowTo",
      name: service.title,
      description: service.summary,
      url,
      step: howToSteps.map((step) => ({
        "@type": "HowToStep",
        position: step.stepNumber,
        name: step.stepTitle,
        text: step.stepDescription,
      })),
    });
  }

  const faqItems = (service.faqs || []).filter((faq) => faq.question?.trim() && faq.answer?.trim());
  if (faqItems.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqItems.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}
