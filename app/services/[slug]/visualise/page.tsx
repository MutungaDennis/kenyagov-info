import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo";
import { getServiceBySlug } from "@/lib/services/queries";
import { getServiceVisualisationText } from "@/lib/smart-answer-graph";
import SmartAnswerDiagram from "@/components/SmartAnswerDiagram";

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);

  if (
    !service ||
    !service.is_visualization_public ||
    !getServiceVisualisationText(service).trim()
  ) {
    return {
      title: "Decision tree not found - CitizenGuide.KE",
      robots: { index: false, follow: false },
    };
  }

  return buildPageMetadata({
    title: `Decision tree: ${service.title}`,
    description: `See the full decision tree for ${service.title}, showing how each answer leads to a question or an outcome.`,
    path: `/services/${encodeURIComponent(slug)}/visualise`,
    keywords: [service.title, "decision tree", "Kenya government service"],
    type: "article",
  });
}

export default async function ServiceVisualisePage({ params }: PageProps) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);

  if (!service || !service.is_visualization_public) notFound();

  const text = getServiceVisualisationText(service);
  if (!text.trim()) notFound();

  return (
    <>
      <Link href={`/${encodeURIComponent(slug)}`} className="govuk-back-link">
        Back to the service guide
      </Link>

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <span className="govuk-caption-xl">Decision tree</span>
          <h1 className="govuk-heading-xl">{service.title}</h1>
          <p className="govuk-body-l">
            This diagram shows how each answer leads to the next question or a final outcome.
          </p>
        </div>
      </div>

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-full">
          <h2 className="govuk-heading-s">How to read this diagram</h2>
          <ul className="govuk-list govuk-!-margin-bottom-6">
            <li>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: "1.5rem",
                  height: "1rem",
                  border: "2px solid #0b0c0c",
                  backgroundColor: "#ffffff",
                  marginRight: "0.5rem",
                  verticalAlign: "middle",
                }}
              />
              White boxes are questions.
            </li>
            <li>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: "1.5rem",
                  height: "1rem",
                  border: "2px solid #00703c",
                  backgroundColor: "#cce2d8",
                  marginRight: "0.5rem",
                  verticalAlign: "middle",
                }}
              />
              Green rounded boxes are outcomes.
            </li>
          </ul>

          <SmartAnswerDiagram
            text={text}
            ariaLabel={`Decision tree for ${service.title}`}
          />

          <p className="govuk-body-s">
            This page is published for transparency. To get guidance for your situation, use the{" "}
            <Link href={`/${encodeURIComponent(slug)}`} className="govuk-link">
              {service.title} service guide
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}
