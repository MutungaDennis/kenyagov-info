import Link from "next/link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import ServiceRecency from "@/components/site/ServiceRecency";
import ServiceVisualiseLink from "@/components/ServiceVisualiseLink";

export default function SmartAnswerEntry({ service }: {
  service: {
    title: string;
    summary: string;
    slug: string;
    publicWarnings?: Array<{ title: string; text: string }>;
    beforeYouStart?: string[];
    requiredDocuments?: string[];
    createdAt?: string;
    updatedAt?: string;
    reviewedAt?: string;
    hasSmartAnswers?: boolean;
    isVisualizationPublic?: boolean;
  };
}) {
  return (
    <>
      <GovUKBreadcrumbs items={[{ text: "Home", href: "/" }, { text: "Services", href: "/services" }, { text: service.title }]} />
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <p className="govuk-caption-l">Service guide</p>
          <h1 className="govuk-heading-xl">{service.title}</h1>
          <p className="govuk-body-l">{service.summary}</p>
          <ServiceRecency createdAt={service.createdAt} updatedAt={service.updatedAt} reviewedAt={service.reviewedAt} />
          {service.publicWarnings?.length ? (
            <section id="public-warnings" className="govuk-!-margin-bottom-6" aria-label="Important service information">
              {service.publicWarnings.map((warning, index) => (
                <div className="govuk-warning-text" role="note" key={`public-warning-${index}`}>
                  <span className="govuk-warning-text__icon" aria-hidden="true">!</span>
                  <strong className="govuk-warning-text__text">
                    <span className="govuk-visually-hidden">Warning: </span>
                    <span>{warning.title}</span><br />{warning.text}
                  </strong>
                </div>
              ))}
            </section>
          ) : null}
          <p className="govuk-body">Answer a few questions to check your situation and see guidance that may fit. This is an information guide, not the official application. Your answers appear in the web address so you can revisit or share them.</p>
          {service.beforeYouStart?.length ? (
            <section className="govuk-!-margin-top-6">
              <h2 className="govuk-heading-m">General overview</h2>
              <p className="govuk-hint">This is background information, not a requirement to continue. Answer the questions to see advice for your situation.</p>
              <ul className="govuk-list govuk-list--bullet">{service.beforeYouStart.map((item, index) => <li key={`before-${index}`}>{item}</li>)}</ul>
            </section>
          ) : null}
          <Link className="govuk-button" href={`/${encodeURIComponent(service.slug)}/smart-answer`} data-module="govuk-button">Check your situation</Link>
          {service.requiredDocuments?.length ? (
            <section className="govuk-!-margin-top-6">
              <h2 className="govuk-heading-m">Documents you may need</h2>
              <ul className="govuk-list govuk-list--bullet">{service.requiredDocuments.map((item, index) => <li key={`doc-${index}`}>{item}</li>)}</ul>
            </section>
          ) : null}
          <ServiceVisualiseLink
            slug={service.slug}
            hasSmartAnswers={Boolean(service.hasSmartAnswers)}
            isVisualizationPublic={Boolean(service.isVisualizationPublic)}
          />
        </div>
      </div>
    </>
  );
}
