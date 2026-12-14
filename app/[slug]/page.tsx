// app/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo";
import { createServiceStructuredData, serializeJsonLd } from "@/lib/services/seo";
import { getServiceBySlug } from "@/lib/services/queries";
import ServiceClientView from "./ServiceClientView";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug = "" } = await params;
  if (!slug) return { title: "Service Not Found - CitizenGuide.KE" };

  const service = await getServiceBySlug(slug);
  if (!service) return { title: "Service Not Found - CitizenGuide.KE" };

  const keywords = [...new Set([
    service.title,
    "Kenya government services",
    ...(service.providingBodies || []).map((body) => body.name),
    ...(service.requiredDocuments || []),
    ...(service.faqs || []).map((faq) => faq.question),
  ].filter(Boolean))];

  return buildPageMetadata({
    title: service.title,
    description: service.summary,
    path: `/${encodeURIComponent(slug)}`,
    keywords,
    type: "article",
  });
}

export default async function ServicePage({ params }: PageProps) {
  const { slug = "" } = await params;
  if (!slug) notFound();

  const service = await getServiceBySlug(slug);
  if (!service) notFound();

  const structuredData = serializeJsonLd(createServiceStructuredData(service, slug));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <ServiceClientView service={service} />
    </>
  );
}

// Keep SQL-driven service edits visible promptly, including edits made outside the admin form.
export const revalidate = 60;
