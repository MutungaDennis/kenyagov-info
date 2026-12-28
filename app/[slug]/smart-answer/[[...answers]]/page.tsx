import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo";
import { getServiceBySlug } from "@/lib/services/queries";
import { resolveSmartAnswerRoute } from "@/lib/services/smart-answer";
import { smartAnswerContentToSafeHtml } from "@/lib/services/smart-answer-content";
import { hasSmartAnswerVisualisation } from "@/lib/smart-answer-graph";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import SmartAnswerClientView from "../../SmartAnswerClientView";

export const revalidate = 60;

type PageProps = { params: Promise<{ slug: string; answers?: string[] }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, answers = [] } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) return { title: "Smart Answer not found - CitizenGuide.KE", robots: { index: false, follow: false } };

  return buildPageMetadata({
    title: `Check your situation: ${service.title}`,
    description: service.summary,
    path: `/${encodeURIComponent(slug)}/smart-answer`,
    keywords: [service.title, "Kenya government service", ...(service.requiredDocuments || [])],
    noIndex: answers.length > 0,
    type: "article",
  });
}

export default async function SmartAnswerPage({ params }: PageProps) {
  const { slug, answers = [] } = await params;
  const service = await getServiceBySlug(slug);
  if (!service || service.template_type !== "smart_answer" || !service.smart_answer_flow) notFound();
  if (answers.length > 50 || answers.some((value) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))) notFound();

  const resolution = resolveSmartAnswerRoute(service.smart_answer_flow, answers);
  const clientResolution = resolution.kind === "result"
    ? { ...resolution, resultHtml: smartAnswerContentToSafeHtml(resolution.result.content) }
    : resolution;

  return (
    <>
      <GovUKBreadcrumbs items={[{ text: "Home", href: "/" }, { text: "Services", href: "/services" }, { text: service.title, href: `/${encodeURIComponent(slug)}` }, { text: "Check your situation" }]} />
      <SmartAnswerClientView serviceSlug={slug} serviceTitle={service.title} serviceCreatedAt={service._createdAt} serviceUpdatedAt={service._updatedAt} serviceReviewedAt={service.reviewedAt} hasSmartAnswers={hasSmartAnswerVisualisation(service)} isVisualizationPublic={Boolean(service.is_visualization_public)} answerValues={answers} resolution={clientResolution} />
    </>
  );
}
