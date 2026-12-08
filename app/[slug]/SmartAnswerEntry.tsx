import Link from "next/link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";

export default function SmartAnswerEntry({ service }: {
  service: {
    title: string;
    summary: string;
    slug: string;
    beforeYouStart?: string[];
    requiredDocuments?: string[];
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
          <p className="govuk-body">Answer a few questions to find guidance for your situation. Your answers are shown in the web address so you can revisit or share this page.</p>
          <Link className="govuk-button" href={`/${encodeURIComponent(service.slug)}/smart-answer`} data-module="govuk-button">Start now</Link>
          {service.beforeYouStart?.length ? (
            <section className="govuk-!-margin-top-6">
              <h2 className="govuk-heading-m">Before you start</h2>
              <ul className="govuk-list govuk-list--bullet">{service.beforeYouStart.map((item, index) => <li key={`before-${index}`}>{item}</li>)}</ul>
            </section>
          ) : null}
          {service.requiredDocuments?.length ? (
            <section className="govuk-!-margin-top-6">
              <h2 className="govuk-heading-m">Documents you may need</h2>
              <ul className="govuk-list govuk-list--bullet">{service.requiredDocuments.map((item, index) => <li key={`doc-${index}`}>{item}</li>)}</ul>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
