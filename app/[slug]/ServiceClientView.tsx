// app/[slug]/ServiceClientView.tsx
"use client";

import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";
import React, { useState } from "react";
import Link from "next/link";
import { getInternalHref } from "@/lib/services/internal-link";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import GovUKSummaryList from "@/components/govuk/SummaryList";
import FromAttribution from "@/components/site/FromAttribution";
import ServiceRecency from "@/components/site/ServiceRecency";
import ServicePortableText from "@/components/sanity/ServicePortableText";
import ServiceVisualiseLink from "@/components/ServiceVisualiseLink";
import SmartAnswerEntry from "./SmartAnswerEntry";
import type { SmartAnswerFlow } from "@/components/admin/services/types";

interface MinistryReference {
  name: string;
  slug: string;
  parentMinistry?: {
    name: string;
    slug: string;
  };
}

export interface ServiceClientViewProps {
  service: {
    title: string;
    slug?: string;
    template_type?: "default" | "smart_answer";
    smart_answer_flow?: SmartAnswerFlow | null;
    smart_answer_text?: string | null;
    is_visualization_public?: boolean;
    summary: string;
    body?: unknown;
    reviewedAt?: string;
    moreInformationUrl?: string;
    copyrightNotice?: string;
    licenseUrl?: string;
    sourceLinks?: Array<{ label: string; href: string }>;
    pathwayQuestion?: string;
    pathways?: Array<{ title: string; summary?: string; details?: string; portalUrl?: string }>;
    countyRequirements?: Array<{ county: string; requirements: string; sourceUrl?: string }>;
    relatedLinks?: Array<{ label: string; href: string }>;
    _createdAt?: string;
    _updatedAt?: string;
    providingInstitutions?: Array<{
      institutionId?: string;
      name: string;
      slug?: string;
      shortName?: string;
      parentName?: string;
    }>;
    providingBodies?: MinistryReference[];
    processingTime?: string;
    baseCostLabel?: string;
    executionMode: string;
    timelineGuidancePoints?: string[];
    beforeYouStart?: string[];
    requiredDocuments?: string[];
    steps?: Array<{
      stepNumber: number;
      stepTitle: string;
      stepDescription: string;
    }>;
    feesTable?: Array<{ itemName: string; amount: string; condition?: string }>;
    criticalBlockers?: Array<{ title: string; message: string }>;
    warnings?: Array<{ title: string; message: string }>;
    publicWarnings?: Array<{ title: string; text: string }>;
    edgeCases?: Array<{ scenario: string; guidance: string; sourceUrl?: string }>;
    internationalUseGuidance?: string;
    gazetteReference?: string;
    physicalVisits?: Array<{ purpose: string; locations: string }>;
    downloadableResources?: Array<{
      label: string;
      fileUrl?: string;
      fileSize?: number;
      sourceUrl?: string;
    }>;
    commonMistakes?: Array<{ errorTitle: string; errorFix: string }>;
    faqs?: Array<{ question: string; answer: string }>;
    relatedServices?: Array<{ title: string; slug: string }>;
    transactionPortals?: Array<{ portalLabel: string; portalUrl: string }>;
    parentCategory?: { title: string; slug: string };
  };
}

function ServiceLink({
  href,
  className,
  children,
  showExternalIcon = true,
  dataModule,
  clarityEvent,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
  showExternalIcon?: boolean;
  dataModule?: string;
  clarityEvent?: string;
}) {
  const internalHref = getInternalHref(href);
  if (internalHref) {
    return (
      <Link href={internalHref} className={className} data-module={dataModule} data-clarity-click={clarityEvent} data-clarity-tag-key={clarityEvent ? "journey_area" : undefined} data-clarity-tag-value={clarityEvent ? "service" : undefined}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer" data-module={dataModule} data-clarity-click={clarityEvent} data-clarity-tag-key={clarityEvent ? "journey_area" : undefined} data-clarity-tag-value={clarityEvent ? "service" : undefined}>
      {children}
      {showExternalIcon ? <ExternalLinkIcon /> : null}
      <span className="govuk-visually-hidden">{" "}(opens in a new tab)</span>
    </a>
  );
}

export default function ServiceClientView({ service }: ServiceClientViewProps) {
  const modeLabels: Record<string, string> = {
    online: "Online only",
    hybrid: "Online and in person",
    manual: "In person only",
  };

  const [openFaqs, setOpenFaqs] = useState<Record<number, boolean>>({});
  const [selectedCounty, setSelectedCounty] = useState("");
  const [selectedPathwayIndex, setSelectedPathwayIndex] = useState<number | null>(null);

  const formatBytes = (bytes?: number): string => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    const kib = bytes / 1024;
    if (kib < 1024) return `${kib.toFixed(1)} KB`;
    const mib = kib / 1024;
    return `${mib.toFixed(1)} MB`;
  };

  if (!service || !service.title) {
    const fallbackBreadcrumbs = [
      { text: "Home", href: "/" },
      ...(service?.parentCategory
        ? [
            {
              text: service.parentCategory.title,
              href: `/services/${service.parentCategory.slug}`,
            },
          ]
        : [{ text: "Services", href: "/services" }]),
      { text: "Page not found" },
    ];

    return (
      <>
        <GovUKBreadcrumbs items={fallbackBreadcrumbs} />
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-xl">Page not found</h1>
            <p className="govuk-body">
              If you typed the web address, check it is correct.
            </p>
            <p className="govuk-body">
              <Link href="/services" className="govuk-link">
                Browse services
              </Link>
            </p>
          </div>
        </div>
      </>
    );
  }

  if (service.template_type === "smart_answer") {
    const hasSmartAnswers = Boolean(service.smart_answer_text?.trim() || service.smart_answer_flow?.questions?.length);
    return <SmartAnswerEntry service={{ title: service.title, summary: service.summary, slug: service.slug || "", publicWarnings: service.publicWarnings, beforeYouStart: service.beforeYouStart, requiredDocuments: service.requiredDocuments, createdAt: service._createdAt, updatedAt: service._updatedAt, reviewedAt: service.reviewedAt, hasSmartAnswers, isVisualizationPublic: Boolean(service.is_visualization_public) }} />;
  }

  const breadcrumbItems = [
    { text: "Home", href: "/" },
    { text: "Services", href: "/services" },
    ...(service.parentCategory
      ? [
          {
            text: service.parentCategory.title,
            href: `/services/${service.parentCategory.slug}`,
          },
        ]
      : []),
    { text: service.title },
  ];

  const primaryPortal = service.transactionPortals?.[0];
  const secondaryPortals = service.transactionPortals?.slice(1) ?? [];
  const pathways = service.pathways ?? [];
  const beforeYouStart = (service.beforeYouStart ?? []).map((item) => item.trim()).filter(Boolean);
  const requiredDocuments = (service.requiredDocuments ?? []).map((item) => item.trim()).filter(Boolean);
  const steps = (service.steps ?? []).filter((step) => step.stepTitle?.trim() || step.stepDescription?.trim());
  const quickFacts = [
    service.processingTime?.trim()
      ? { key: "Processing time", value: service.processingTime.trim() }
      : null,
    service.baseCostLabel?.trim()
      ? { key: "Base cost", value: service.baseCostLabel.trim() }
      : null,
    modeLabels[service.executionMode]
      ? { key: "How to apply", value: modeLabels[service.executionMode] }
      : null,
  ].filter((fact): fact is { key: string; value: string } => Boolean(fact));
  const hasPathwayChooser = pathways.length > 1;
  const selectedPathway =
    selectedPathwayIndex === null ? undefined : pathways[selectedPathwayIndex];

  const hasRelated =
    Boolean(service.relatedServices?.length) ||
    Boolean(service.relatedLinks?.length) ||
    Boolean(service.moreInformationUrl);

  const contentItems = [
    { href: "#overview", text: "Overview" },
    ...(quickFacts.length ? [{ href: "#quick-facts", text: "Quick facts" }] : []),
    ...(Array.isArray(service.body) && service.body.length
      ? [{ href: "#guidance", text: "Guidance" }]
      : []),
    ...(service.pathways?.length
      ? [{ href: "#pathways", text: "Choose a pathway" }]
      : []),
    ...(service.countyRequirements?.length
      ? [{ href: "#county-requirements", text: "Requirements by county" }]
      : []),
    ...(service.criticalBlockers?.length || service.warnings?.length
      ? [{ href: "#important-information", text: "Important information" }]
      : []),
    ...(service.publicWarnings?.length ? [{ href: "#public-warnings", text: "Public notices" }] : []),
    ...(beforeYouStart.length ? [{ href: "#before-you-start", text: "General overview" }] : []),
    ...(service.edgeCases?.length
      ? [{ href: "#edge-cases", text: "Special situations" }]
      : []),
    ...(service.internationalUseGuidance || service.gazetteReference
      ? [{ href: "#international-use", text: "Trust and international use" }]
      : []),
    ...(service.timelineGuidancePoints?.length
      ? [{ href: "#timeline", text: "Timeline" }]
      : []),
    ...(requiredDocuments.length ? [{ href: "#required-documents", text: "Documents you need" }] : []),
    ...(steps.length
      ? [{ href: "#step-by-step", text: "Step by step" }]
      : []),
    ...(service.feesTable?.length
      ? [{ href: "#fees", text: "Fees" }]
      : []),
    ...(service.physicalVisits?.length
      ? [{ href: "#office-visits", text: "Office visits" }]
      : []),
    ...(service.commonMistakes?.length
      ? [{ href: "#common-mistakes", text: "Common mistakes" }]
      : []),
    ...(service.downloadableResources?.length
      ? [{ href: "#downloads", text: "Downloads" }]
      : []),
    ...(service.faqs?.length ? [{ href: "#faqs", text: "Questions" }] : []),
    ...(hasRelated ? [{ href: "#related", text: "Related" }] : []),
  ];
  const primaryContentHrefs = new Set([
    "#overview",
    "#pathways",
    "#quick-facts",
    "#step-by-step",
    "#fees",
  ]);
  const primaryContentItems = contentItems.filter((item) =>
    primaryContentHrefs.has(item.href),
  );
  const additionalContentItems = contentItems.filter(
    (item) => !primaryContentHrefs.has(item.href),
  );

  const fromBodies =
    (service.providingInstitutions?.length
      ? service.providingInstitutions.map((inst) => ({
          name: inst.parentName
            ? `${inst.name} (under ${inst.parentName})`
            : inst.name,
          href: inst.slug
            ? `/government/institutions/${inst.slug}`
            : undefined,
        }))
      : service.providingBodies?.map((body) => ({
          name: body.parentMinistry
            ? `${body.name} (under ${body.parentMinistry.name})`
            : body.name,
          href: body.slug
            ? `/government/institutions/${body.slug}`
            : undefined,
        }))) ?? [];

  return (
    <>
      <GovUKBreadcrumbs items={breadcrumbItems} />

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          {contentItems.length > 2 ? <nav
            aria-labelledby="contents-heading"
            className="govuk-!-margin-bottom-6 govuk-!-padding-top-2 app-service-contents"
          >
            <h2
              id="contents-heading"
              className="govuk-heading-s govuk-!-margin-bottom-2"
            >
              Contents
            </h2>
            <ol className="govuk-list govuk-list--number">
              {primaryContentItems.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="govuk-link">
                    {item.text}
                  </a>
                </li>
              ))}
            </ol>
            {additionalContentItems.length > 0 ? (
              <details className="govuk-details">
                <summary className="govuk-details__summary">
                  <span className="govuk-details__summary-text">
                    More on this page ({additionalContentItems.length})
                  </span>
                </summary>
                <div className="govuk-details__text">
                  <ul className="govuk-list">
                    {additionalContentItems.map((item) => (
                      <li key={item.href}>
                        <a href={item.href} className="govuk-link">
                          {item.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            ) : null}
          </nav> : null}
        </div>

        <div className="govuk-grid-column-two-thirds">
          <div id="overview">
            <h1 className="govuk-heading-xl govuk-!-margin-bottom-3">
              {service.title}
            </h1>

            <p className="govuk-body-l govuk-!-margin-bottom-4">
              {service.summary}
            </p>
            <ServiceRecency createdAt={service._createdAt} updatedAt={service._updatedAt} reviewedAt={service.reviewedAt} />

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

            <p className="govuk-body-s govuk-!-margin-bottom-6">
              Use this guide to understand the process, then start on the official
              website below. You do not apply through CitizenGuide.KE.
            </p>
          </div>

          {quickFacts.length > 0 ? (
            <section
              id="quick-facts"
              aria-labelledby="quick-facts-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2
                id="quick-facts-heading"
                className="govuk-heading-m govuk-!-margin-bottom-3"
              >
                Quick facts
              </h2>
              <GovUKSummaryList items={quickFacts} />
              <p className="govuk-body-s">
                Fees and times can change. Confirm on the official site before you
                pay.
              </p>
            </section>
          ) : null}

          {hasPathwayChooser ? (
            <section
              id="pathways"
              aria-labelledby="pathways-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="pathways-heading" className="govuk-heading-m">
                Choose a pathway
              </h2>
              <p className="govuk-body">
                Select the option that best matches your situation to see what to do next.
              </p>
              <fieldset className="govuk-fieldset">
                <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
                  {service.pathwayQuestion?.trim() ||
                    "Which option best describes your situation?"}
                </legend>
                <div className="govuk-radios">
                  {pathways.map((pathway, index) => {
                    const optionId = `service-pathway-${index}`;
                    const hintId = `${optionId}-hint`;

                    return (
                      <div className="govuk-radios__item" key={optionId}>
                        <input
                          className="govuk-radios__input"
                          id={optionId}
                          name="service-pathway"
                          type="radio"
                          value={index}
                          checked={selectedPathwayIndex === index}
                          aria-describedby={pathway.summary ? hintId : undefined}
                          data-clarity-change="service_pathway_selected"
                          data-clarity-tag-key="journey_area"
                          data-clarity-tag-value="service"
                          onChange={() => setSelectedPathwayIndex(index)}
                        />
                        <label
                          className="govuk-label govuk-radios__label"
                          htmlFor={optionId}
                        >
                          {pathway.title}
                        </label>
                        {pathway.summary ? (
                          <div
                            className="govuk-hint govuk-radios__hint"
                            id={hintId}
                          >
                            {pathway.summary}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </fieldset>
              {selectedPathway ? (
                <div
                  className="govuk-inset-text govuk-!-margin-top-5"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <h3 className="govuk-heading-s">What to do next</h3>
                  {selectedPathway.details
                    ? selectedPathway.details
                        .split(/\n\n+/)
                        .map((paragraph, index) => (
                          <p className="govuk-body" key={index}>
                            {paragraph}
                          </p>
                        ))
                    : null}
                  {selectedPathway.portalUrl ? (
                    <ServiceLink href={selectedPathway.portalUrl} className="govuk-link" clarityEvent="service_pathway_portal_clicked">
                      Continue to {selectedPathway.title} on the official website
                    </ServiceLink>
                  ) : !selectedPathway.details ? (
                    <p className="govuk-body">
                      No direct application link or further guidance has been added for this pathway.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* GOV.UK Start now — single primary CTA (external) */}
          <div className="govuk-!-margin-bottom-6">
            {hasPathwayChooser ? null : primaryPortal?.portalUrl ? (
              <>
                <ServiceLink
                  href={primaryPortal.portalUrl}
                  className="govuk-button"
                  showExternalIcon
                  dataModule="govuk-button"
                  clarityEvent="service_official_application_clicked"
                >
                  Continue to the Official Service
                </ServiceLink>
              </>
            ) : (
              <p className="govuk-body">
                No direct application link is listed yet. Try{" "}
                <Link href="/ecitizen" className="govuk-link">
                  eCitizen
                </Link>{" "}
                or{" "}
                <Link href="/contact-government" className="govuk-link">
                  contact government
                </Link>
                .
              </p>
            )}
            {!hasPathwayChooser && secondaryPortals.length > 0 && (
              <ul className="govuk-list govuk-list--bullet govuk-!-margin-top-3">
                {secondaryPortals.map((portal, pIdx) => (
                  <li key={pIdx}>
                    <ServiceLink href={portal.portalUrl} className="govuk-link" clarityEvent="service_related_portal_clicked">
                      {portal.portalLabel || "Related official website"}
                    </ServiceLink>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {Array.isArray(service.body) && service.body.length > 0 ? (
            <section
              id="guidance"
              aria-labelledby="guidance-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="guidance-heading" className="govuk-heading-m">
                Guidance
              </h2>
              <ServicePortableText value={service.body} />
            </section>
          ) : null}

  {pathways.length === 1 ? (
    <section id="pathways" aria-labelledby="pathways-heading" className="govuk-!-margin-bottom-6">
      <h2 id="pathways-heading" className="govuk-heading-m">Pathway guidance</h2>
      <details className="govuk-details">
        <summary className="govuk-details__summary"><span className="govuk-details__summary-text">{pathways[0].title}</span></summary>
        <div className="govuk-details__text">
          {pathways[0].summary ? <p className="govuk-body">{pathways[0].summary}</p> : null}
          {pathways[0].details
            ? pathways[0].details.split(/\n\n+/).map((paragraph, paragraphIndex) => (
                <p className="govuk-body" key={paragraphIndex}>{paragraph}</p>
              ))
            : null}
          {pathways[0].portalUrl ? (
            <ServiceLink href={pathways[0].portalUrl} className="govuk-link">
              Apply for {pathways[0].title}
            </ServiceLink>
          ) : null}
        </div>
      </details>
    </section>
  ) : null}

  {service.countyRequirements && service.countyRequirements.length > 0 ? (
    <section id="county-requirements" aria-labelledby="county-heading" className="govuk-!-margin-bottom-6">
      <h2 id="county-heading" className="govuk-heading-m">Requirements by county</h2>
      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="county-select">Select a county</label>
        <select id="county-select" className="govuk-select" value={selectedCounty} onChange={(event) => setSelectedCounty(event.target.value)}>
          <option value="">Select a county</option>
          {service.countyRequirements.map((item) => <option key={item.county} value={item.county}>{item.county}</option>)}
        </select>
      </div>
      {selectedCounty ? (() => {
        const county = service.countyRequirements?.find((item) => item.county === selectedCounty);
        return county ? <div className="govuk-inset-text"><p className="govuk-body">{county.requirements}</p>{county.sourceUrl ? <a className="govuk-link" href={county.sourceUrl} target="_blank" rel="noopener noreferrer">Check the county source</a> : null}</div> : null;
      })() : null}
    </section>
  ) : null}

          {(service.criticalBlockers?.length || service.warnings?.length) ? (
            <section id="important-information" aria-labelledby="important-information-heading" className="govuk-!-margin-bottom-6">
              <h2 id="important-information-heading" className="govuk-heading-m">Important information</h2>
              {service.criticalBlockers?.map((item, idx) => (
                <div key={`blocker-${idx}`} className="govuk-error-summary" role="note">
                  <h3 className="govuk-error-summary__title">{item.title}</h3>
                  <div className="govuk-error-summary__body"><p className="govuk-body">{item.message}</p></div>
                </div>
              ))}
              {service.warnings?.map((item, idx) => (
                <div key={`warning-${idx}`} className="govuk-warning-text" role="note">
                  <span className="govuk-warning-text__icon" aria-hidden="true">!</span>
                  <strong className="govuk-warning-text__text">
                    <span className="govuk-visually-hidden">Warning</span>
                    {item.title ? <>{item.title}: </> : null}{item.message}
                  </strong>
                </div>
              ))}
            </section>
          ) : null}

          {beforeYouStart.length > 0 && (
            <section id="before-you-start" className="govuk-!-margin-bottom-6" aria-label="General overview">
              <details className="govuk-details">
                <summary className="govuk-details__summary">
                    <span className="govuk-details__summary-text">General overview</span>

                </summary>
                  <div className="govuk-details__text">
                    <p className="govuk-hint">This is a general overview, not a requirement to continue to the official service.</p>
                    <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
                      {beforeYouStart.map((item, idx) => <li key={idx}>{item}</li>)}

                  </ul>
                </div>
              </details>
            </section>
          )}


          {service.timelineGuidancePoints &&
            service.timelineGuidancePoints.length > 0 && (
              <section id="timeline" className="govuk-!-margin-bottom-6">
                <details className="govuk-details">
                  <summary className="govuk-details__summary">
                    <span className="govuk-details__summary-text">Timeline</span>
                  </summary>
                  <div className="govuk-details__text">
                    <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
                      {service.timelineGuidancePoints.map((point, idx) => <li key={idx}>{point}</li>)}
                    </ul>
                  </div>
                </details>
              </section>
            )}

          {requiredDocuments.length > 0 && (
            <section id="required-documents" className="govuk-!-margin-bottom-6">
              <details className="govuk-details">
                <summary className="govuk-details__summary">
                  <span className="govuk-details__summary-text">Documents you need</span>
                </summary>
                <div className="govuk-details__text">
                  <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
                    {requiredDocuments.map((doc, idx) => <li key={idx}>{doc}</li>)}
                  </ul>
                </div>
              </details>
            </section>
          )}

          {steps.length > 0 && (
            <section
              id="step-by-step"
              aria-labelledby="step-by-step-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="step-by-step-heading" className="govuk-heading-m">
                Step by step
              </h2>
              <ol className="govuk-list govuk-list--number">
                {steps.map((step, idx) => (
                  <li key={idx} className="govuk-!-margin-bottom-3">
                    <span className="govuk-!-font-weight-bold">
                      {step.stepTitle}
                    </span>
                    {step.stepDescription && (
                      <p className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-0">
                        {step.stepDescription}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {service.feesTable && service.feesTable.length > 0 && (
            <section
              id="fees"
              aria-labelledby="fees-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="fees-heading" className="govuk-heading-m">
                Fees and charges
              </h2>
              <table className="govuk-table">
                <thead className="govuk-table__head">
                  <tr className="govuk-table__row">
                    <th scope="col" className="govuk-table__header">
                      Item
                    </th>
                    <th
                      scope="col"
                      className="govuk-table__header govuk-table__header--numeric"
                    >
                      Cost
                    </th>
                    {service.feesTable.some((fee) => fee.condition) ? (
                      <th scope="col" className="govuk-table__header">When it applies</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="govuk-table__body">
                  {service.feesTable.map((fee, idx) => (
                    <tr key={idx} className="govuk-table__row">
                      <td className="govuk-table__cell">{fee.itemName}</td>
                      <td className="govuk-table__cell govuk-table__cell--numeric">
                        {fee.amount}
                      </td>
                      {service.feesTable?.some((item) => item.condition) ? (
                        <td className="govuk-table__cell">{fee.condition || "—"}</td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {service.edgeCases && service.edgeCases.length > 0 ? (
            <section id="edge-cases" aria-labelledby="edge-cases-heading" className="govuk-!-margin-bottom-6">
              <h2 id="edge-cases-heading" className="govuk-heading-m">Special situations</h2>
              <p className="govuk-body">
                If none of these situations match, contact the service provider through its official channel before paying or submitting an application.
              </p>
              {service.edgeCases.map((item, idx) => (
                <details key={`edge-${idx}`} className="govuk-details">
                  <summary className="govuk-details__summary"><span className="govuk-details__summary-text">{item.scenario}</span></summary>
                  <div className="govuk-details__text">
                    <p className="govuk-body">{item.guidance}</p>
                    {item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl) ? (
                      <a className="govuk-link" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Check the official source
                        <ExternalLinkIcon />
                        <span className="govuk-visually-hidden">{" "}(opens in a new tab)</span>
                      </a>
                    ) : null}
                  </div>
                </details>
              ))}
            </section>
          ) : null}

          {service.physicalVisits && service.physicalVisits.length > 0 && (
            <section
              id="office-visits"
              aria-labelledby="office-visits-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="office-visits-heading" className="govuk-heading-m">
                Office visits
              </h2>
              <ul className="govuk-list govuk-list--bullet">
                {service.physicalVisits.map((visit, idx) => (
                  <li key={idx}>
                    <strong>{visit.purpose}</strong>
                    {visit.locations ? ` — ${visit.locations}` : null}
                  </li>
                ))}
              </ul>
              <p className="govuk-body">
                You may also use a{" "}
                <Link href="/huduma-centres" className="govuk-link">
                  Huduma Centre
                </Link>{" "}
                where the service is offered.
              </p>
            </section>
          )}

          {service.commonMistakes && service.commonMistakes.length > 0 && (
            <section
              id="common-mistakes"
              aria-labelledby="common-mistakes-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="common-mistakes-heading" className="govuk-heading-m">
                Common mistakes
              </h2>
              <dl className="govuk-summary-list">
                {service.commonMistakes.map((mistake, idx) => (
                  <div
                    key={idx}
                    className="govuk-summary-list__row"
                  >
                    <dt className="govuk-summary-list__key">
                      {mistake.errorTitle}
                    </dt>
                    <dd className="govuk-summary-list__value">
                      {mistake.errorFix || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {service.downloadableResources &&
            service.downloadableResources.length > 0 && (
              <section
                id="downloads"
                aria-labelledby="downloads-heading"
                className="govuk-!-margin-bottom-6"
              >
                <h2 id="downloads-heading" className="govuk-heading-m">
                  Downloads
                </h2>
                <ul className="govuk-list govuk-list--bullet">
                  {service.downloadableResources.map((res, idx) => {
                    const href = res.fileUrl || res.sourceUrl || "";
                    return (
                      <li key={idx}>
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="govuk-link"
                          >
                            {res.label}
                            {res.fileSize
                              ? ` (${formatBytes(res.fileSize)})`
                              : ""}
                            <span className="govuk-visually-hidden">
                              {" "}
                              (opens in a new tab)
                            </span>
                          </a>
                        ) : (
                          res.label
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

          {(service.internationalUseGuidance || service.gazetteReference) ? (
            <section id="international-use" aria-labelledby="international-use-heading" className="govuk-!-margin-bottom-6">
              <h2 id="international-use-heading" className="govuk-heading-m">Trust and international use</h2>
              {service.internationalUseGuidance ? <p className="govuk-body">{service.internationalUseGuidance}</p> : null}
              {service.gazetteReference ? <p className="govuk-body-s"><strong>Official reference:</strong> {service.gazetteReference}</p> : null}
            </section>
          ) : null}

          {service.faqs && service.faqs.length > 0 && (
            <section
              id="faqs"
              aria-labelledby="faqs-heading"
              className="govuk-!-margin-bottom-6"
            >
              <h2 id="faqs-heading" className="govuk-heading-m">
                Questions
              </h2>
              {service.faqs.map((faq, idx) => {
                const isOpen = !!openFaqs[idx];
                return (
                  <details
                    key={idx}
                    open={isOpen}
                    onToggle={(e) => {
                      const target = e.target as HTMLDetailsElement;
                      setOpenFaqs((prev) => ({
                        ...prev,
                        [idx]: target.open,
                      }));
                    }}
                    className="govuk-details"
                    data-clarity-toggle="service_faq_opened"
                    data-clarity-tag-key="journey_area"
                    data-clarity-tag-value="service"
                  >
                    <summary className="govuk-details__summary">
                      <span className="govuk-details__summary-text">
                        {faq.question}
                      </span>
                    </summary>
                    <div className="govuk-details__text">{faq.answer}</div>
                  </details>
                );
              })}
            </section>
          )}

          <section
            id="related"
            aria-labelledby="related-heading"
            className="govuk-!-margin-bottom-6"
          >
            <h2 id="related-heading" className="govuk-heading-m">
              Explore the topic
            </h2>
            <ul className="govuk-list govuk-list--bullet">
              {service.relatedLinks?.map((link, idx) => {
                const internalHref = getInternalHref(link.href);
                return (
                  <li key={`rl-${idx}`}>
                    {internalHref ? (
                      <Link href={internalHref} className="govuk-link">
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="govuk-link"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {link.label}
                        <span className="govuk-visually-hidden">
                          {" "}
                          (opens in a new tab)
                        </span>
                      </a>
                    )}
                  </li>
                );
              })}
              {service.parentCategory && (
                <li>
                  <Link
                    href={`/services/${service.parentCategory.slug}`}
                    className="govuk-link"
                  >
                    More in {service.parentCategory.title}
                  </Link>
                </li>
              )}
              <li>
                <Link href="/services/popular" className="govuk-link">
                  Popular services
                </Link>
              </li>
              <li>
                <Link href="/ecitizen" className="govuk-link">
                  eCitizen explained
                </Link>
              </li>
              <li>
                <Link href="/disclaimer" className="govuk-link">
                  Disclaimer
                </Link>
              </li>
            </ul>
            {service.relatedServices && service.relatedServices.length > 0 && (
              <>
                <h3 className="govuk-heading-s">Related services</h3>
                <ul className="govuk-list">
                  {service.relatedServices.map((rel, idx) => (
                    <li key={idx}>
                      <Link href={`/${rel.slug}`} className="govuk-link">
                        {rel.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <div className="govuk-!-margin-top-8 govuk-!-margin-bottom-4">
            <FromAttribution
              bodies={
                fromBodies.length
                  ? fromBodies
                  : [{ name: "Government of Kenya (public information)" }]
              }
            />
            {service.copyrightNotice ? <p className="govuk-body-s govuk-!-margin-top-2">{service.copyrightNotice}{service.licenseUrl ? <> <a className="govuk-link" href={service.licenseUrl} target="_blank" rel="noopener noreferrer">Read the licence</a></> : null}</p> : null}
            {service.sourceLinks && service.sourceLinks.length > 0 ? (
              <div className="govuk-!-margin-top-3"><h3 className="govuk-heading-s">Sources</h3><ul className="govuk-list govuk-list--bullet">{service.sourceLinks.map((source, idx) => <li key={idx}><a className="govuk-link" href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}</ul></div>
            ) : null}
          </div>

          {!hasPathwayChooser && primaryPortal?.portalUrl && (
            <div className="govuk-!-margin-top-4">
                <ServiceLink
                  href={primaryPortal.portalUrl}
                  className="govuk-button"
                  showExternalIcon
                  dataModule="govuk-button"
                  clarityEvent="service_official_application_clicked"
                >
                  Continue to the Official Service
                </ServiceLink>
            </div>
          )}

          <ServiceVisualiseLink
            slug={service.slug || ""}
            hasSmartAnswers={Boolean(service.smart_answer_text?.trim())}
            isVisualizationPublic={Boolean(service.is_visualization_public)}
          />
        </div>
      </div>
    </>
  );
}
