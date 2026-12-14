import { describe, expect, it } from "vitest";
import type { ServiceView } from "@/lib/services/queries";
import { createServiceStructuredData, serializeJsonLd } from "@/lib/services/seo";

describe("service structured data", () => {
  it("publishes service dates, procedural steps and FAQs for crawlers", () => {
    const service = {
      _id: "service-1",
      title: "Apply for a permit",
      summary: "A public guide to applying for a permit.",
      slug: "apply-for-a-permit",
      template_type: "default",
      executionMode: "online",
      steps: [{ stepNumber: 1, stepTitle: "Prepare", stepDescription: "Gather the required details." }],
      faqs: [{ question: "Who can apply?", answer: "Eligible residents can apply." }],
      _createdAt: "2026-01-02T00:00:00.000Z",
      _updatedAt: "2026-02-03T00:00:00.000Z",
      reviewedAt: "2026-02-01",
    } as ServiceView;

    const data = createServiceStructuredData(service, service.slug);
    const graph = data["@graph"] as Array<Record<string, unknown>>;

    expect(graph[0]).toMatchObject({
      "@type": "WebPage",
      dateCreated: service._createdAt,
      dateModified: service._updatedAt,
      lastReviewed: service.reviewedAt,
    });
    expect(graph.map((item) => item["@type"])).toEqual(["WebPage", "Service", "HowTo", "FAQPage"]);
  });

  it("escapes script-closing characters when serialized", () => {
    expect(serializeJsonLd({ name: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});
