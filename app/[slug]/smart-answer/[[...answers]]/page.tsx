import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServiceBySlug } from "@/lib/services/queries";
import { resolveSmartAnswerRoute } from "@/lib/services/smart-answer";
import { smartAnswerContentToSafeHtml } from "@/lib/services/smart-answer-content";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import SmartAnswerClientView from "../../SmartAnswerClientView";

export const revalidate = 60;

type PageProps = { params: Promise<{ slug: string; answers?: string[] }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  return service ? { title: `Check your situation: ${service.title} - citizenguide.KE`, description: service.summary, robots: { index: false, follow: true } } : { title: "Smart Answer not found - citizenguide.KE", robots: { index: false, follow: false } };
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
      <SmartAnswerClientView serviceSlug={slug} serviceTitle={service.title} answerValues={answers} resolution={clientResolution} />
    </>
  );
}
