"use client";

import Link from "next/link";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";
import ServiceRecency from "@/components/site/ServiceRecency";
import ServiceVisualiseLink from "@/components/ServiceVisualiseLink";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect, type FormEvent } from "react";
import type { SmartAnswerNode, SmartAnswerResult } from "@/components/admin/services/types";
import type { SmartAnswerHistoryEntry, SmartAnswerResolution } from "@/lib/services/smart-answer";

type Props = {
  serviceSlug: string;
  serviceTitle: string;
  serviceCreatedAt?: string;
  serviceUpdatedAt?: string;
  serviceReviewedAt?: string;
  hasSmartAnswers?: boolean;
  isVisualizationPublic?: boolean;
  answerValues: string[];
  resolution: SmartAnswerResolution | (Extract<SmartAnswerResolution, { kind: "result" }> & { resultHtml: string });
};

function answerUrl(serviceSlug: string, values: string[]) {
  const root = `/${encodeURIComponent(serviceSlug)}/smart-answer`;
  return values.length ? `${root}/${values.map(encodeURIComponent).join("/")}` : root;
}

function AnswerSummary({ serviceSlug, answers }: { serviceSlug: string; answers: SmartAnswerHistoryEntry[] }) {
  if (!answers.length) return null;
  return (
    <section className="govuk-!-margin-top-7" aria-labelledby="answers-heading">
      <h2 id="answers-heading" className="govuk-heading-m">Your answers</h2>
      <Link className="govuk-link govuk-!-display-inline-block govuk-!-margin-bottom-3" href={answerUrl(serviceSlug, [])}>Start again</Link>
      <dl className="govuk-summary-list">
        {answers.map(({ question, option }, index) => (
          <div className="govuk-summary-list__row" key={`${question.id}-${index}`}>
            <dt className="govuk-summary-list__key">{question.question_text}</dt>
            <dd className="govuk-summary-list__value">{option.label}</dd>
            <dd className="govuk-summary-list__actions">
              <Link className="govuk-link" href={answerUrl(serviceSlug, answers.slice(0, index).map((answer) => answer.option.value))}>
                Change<span className="govuk-visually-hidden"> {question.question_text}</span>
              </Link>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ✅ Smart Answer Content Renderer
function SmartAnswerContent({ html }: { html: string }) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contentRef.current) return;
    const links = contentRef.current.querySelectorAll('a');
    
    links.forEach(link => {
      const href = link.getAttribute('href');
      if (!href) return;

      // Add govuk-link class to ALL links for consistent GOV.UK styling
      link.classList.add('govuk-link');

      // 1. Internal links, Phone and Email links
      if (href.startsWith('/') || href.startsWith('#') || href.startsWith('tel:') || href.startsWith('mailto:')) {
        link.removeAttribute('target');
        link.removeAttribute('rel');
        // Remove any external icons if present
        const icon = link.querySelector('.govuk-external-link-icon');
        if (icon) icon.remove();
        const hiddenText = link.querySelector('.govuk-visually-hidden');
        if (hiddenText && hiddenText.textContent?.includes('opens in a new tab')) hiddenText.remove();
      } 
      // 2. External website links
      else if (href.startsWith('http://') || href.startsWith('https://')) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        
        // Inject external icon if not already present
        if (!link.querySelector('.govuk-external-link-icon')) {
          const iconSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          iconSvg.setAttribute('class', 'govuk-external-link-icon');
          iconSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          iconSvg.setAttribute('viewBox', '0 0 24 24'); // ✅ Fixed viewBox to match the path
          iconSvg.setAttribute('width', '17.5');
          iconSvg.setAttribute('height', '19');
          iconSvg.setAttribute('aria-hidden', 'true');
          iconSvg.setAttribute('focusable', 'false');
          
          // ✅ Fixed CSS to keep it inline and aligned with text
          iconSvg.style.cssText = 'display: inline-block; vertical-align: middle; margin-left: 2px; fill: currentColor;';
          
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('fill', 'currentColor');
          // Standard GOV.UK external link path
          path.setAttribute('d', 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z');
          iconSvg.appendChild(path);
          
          link.appendChild(iconSvg);
          
          const hiddenSpan = document.createElement('span');
          hiddenSpan.className = 'govuk-visually-hidden';
          hiddenSpan.textContent = ' (opens in a new tab)';
          link.appendChild(hiddenSpan);
        }
      }
    });
  }, [html]);

  return <div className="govuk-body" ref={contentRef} dangerouslySetInnerHTML={{ __html: html }} />;
}

function AutocompleteInput({ 
  question, 
  selected, 
  onSelect 
}: { 
  question: SmartAnswerNode; 
  selected: string; 
  onSelect: (value: string) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filteredOptions = question.options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (option: { label: string; value: string }) => {
    setSearchTerm(option.label);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onSelect(option.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
      setIsOpen(true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      e.preventDefault();
      handleSelect(filteredOptions[highlightedIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="govuk-form-group" ref={wrapperRef}>
      <label className="govuk-label" htmlFor={`autocomplete-${question.id}`}>
        Type to search (e.g., "France", "Nigeria")
      </label>
      <div className="govuk-hint" id={`autocomplete-${question.id}-hint`}>
        Start typing the name. Use the up and down arrows to select.
      </div>
      <input
        className="govuk-input"
        id={`autocomplete-${question.id}`}
        name={`answer-${question.id}`}
        type="text"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={`autocomplete-${question.id}-listbox`}
        aria-activedescendant={highlightedIndex >= 0 ? `autocomplete-${question.id}-option-${highlightedIndex}` : undefined}
        value={searchTerm}
        onChange={(e) => {
          setSearchTerm(e.target.value);
          onSelect("");
          setIsOpen(true);
          setHighlightedIndex(-1);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
      />
      
      {isOpen && filteredOptions.length > 0 && (
        <ul
          className="govuk-list"
          id={`autocomplete-${question.id}-listbox`}
          role="listbox"
          style={{
            position: "absolute", zIndex: 100, width: "100%", maxHeight: "340px", overflowY: "auto",
            backgroundColor: "#ffffff", border: "2px solid #0b0c0c", borderTop: "none", margin: 0, padding: 0, listStyle: "none",
          }}
        >
          {filteredOptions.map((opt, index) => (
            <li
              key={opt.value}
              id={`autocomplete-${question.id}-option-${index}`}
              role="option"
              aria-selected={highlightedIndex === index}
              style={{
                padding: "10px 15px", cursor: "pointer",
                backgroundColor: highlightedIndex === index ? "#1d70b8" : "#ffffff",
                color: highlightedIndex === index ? "#ffffff" : "#0b0c0c",
                borderBottom: "1px solid #b1b4b6",
              }}
              onMouseEnter={() => setHighlightedIndex(index)}
              onMouseDown={(e) => { e.preventDefault(); handleSelect(opt); }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
      
      {isOpen && filteredOptions.length === 0 && (
        <div style={{ position: "absolute", zIndex: 100, width: "100%", backgroundColor: "#ffffff", border: "2px solid #0b0c0c", borderTop: "none", padding: "10px 15px", color: "#505a5f" }}>
          No matches found.
        </div>
      )}
    </div>
  );
}

function QuestionPage({ serviceSlug, serviceTitle, answerValues, question, history }: {
  serviceSlug: string;
  serviceTitle: string;
  answerValues: string[];
  question: SmartAnswerNode;
  history: SmartAnswerHistoryEntry[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const selectedOption = question.options.find((option) => option.value === selected);

  const continueFlow = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOption) return;
    router.push(answerUrl(serviceSlug, [...answerValues, selectedOption.value]));
  };

  const backUrl = history.length
    ? answerUrl(serviceSlug, answerValues.slice(0, -1))
    : `/${encodeURIComponent(serviceSlug)}`;

  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-two-thirds">
        <Link href={backUrl} className="govuk-back-link">Back</Link>
        <p className="govuk-caption-l">{serviceTitle}</p>
        <form onSubmit={continueFlow}>
          <fieldset className="govuk-fieldset" aria-describedby="smart-answer-hint">
            <legend className="govuk-fieldset__legend govuk-fieldset__legend--l">
              <h1 className="govuk-fieldset__heading">{question.question_text}</h1>
            </legend>
            
            {question.type === "autocomplete" ? (
              <AutocompleteInput 
                question={question} 
                selected={selected} 
                onSelect={setSelected} 
              />
            ) : (
              <>
                <div id="smart-answer-hint" className="govuk-hint">Select one option.</div>
                <div className="govuk-radios" data-module="govuk-radios">
                  {question.options.map((option, index) => {
                    const id = `smart-answer-${question.id}-${index}`;
                    return (
                      <div className="govuk-radios__item" key={id}>
                        <input 
                          className="govuk-radios__input" 
                          id={id} 
                          name={`answer-${question.id}`} 
                          type="radio" 
                          value={option.value} 
                          checked={selected === option.value} 
                          onChange={() => setSelected(option.value)} 
                        />
                        <label className="govuk-label govuk-radios__label" htmlFor={id}>
                          {option.label}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </fieldset>
          <button className="govuk-button govuk-!-margin-top-5" type="submit" disabled={!selectedOption} data-module="govuk-button">
            Continue
          </button>
        </form>
        <AnswerSummary serviceSlug={serviceSlug} answers={history} />
      </div>
    </div>
  );
}

function ResultPage({ serviceSlug, serviceTitle, serviceCreatedAt, serviceUpdatedAt, serviceReviewedAt, hasSmartAnswers, isVisualizationPublic, result, resultHtml, history }: {
  serviceSlug: string;
  serviceTitle: string;
  serviceCreatedAt?: string;
  serviceUpdatedAt?: string;
  serviceReviewedAt?: string;
  hasSmartAnswers?: boolean;
  isVisualizationPublic?: boolean;
  result: SmartAnswerResult;
  resultHtml: string;
  history: SmartAnswerHistoryEntry[];
}) {
  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-two-thirds">
        <Link href={answerUrl(serviceSlug, history.slice(0, -1).map((answer) => answer.option.value))} className="govuk-back-link">Back</Link>
        <p className="govuk-caption-l">{serviceTitle}</p>
        <h1 className="govuk-heading-xl">Information based on your answers</h1>
        <section className="govuk-!-margin-top-7" aria-labelledby="result-heading">
          <h2 id="result-heading" className="govuk-heading-m">{result.title}</h2>
          
          {/* ✅ UPDATED: Use SmartAnswerContent to handle links intelligently */}
          <SmartAnswerContent html={resultHtml} />
          
          {result.warning_text?.trim() ? (
            <div className="govuk-inset-text govuk-!-margin-top-3" role="note">
              <p className="govuk-body govuk-!-margin-bottom-1"><strong>Warning</strong></p>
              <p className="govuk-body govuk-!-margin-bottom-0">{result.warning_text}</p>
            </div>
          ) : null}
          {result.fee_summary?.trim() ? <p className="govuk-body"><strong>Fee:</strong> {result.fee_summary}</p> : null}
          {result.documents_required.length ? (
            <>
              <h3 className="govuk-heading-s">Documents you may need</h3>
              <ul className="govuk-list govuk-list--bullet">
                {result.documents_required.map((document, index) => <li key={`result-doc-${index}`}>{document}</li>)}
              </ul>
            </>
          ) : null}
          {result.official_url ? (
            <a className="govuk-button" href={result.official_url} target="_blank" rel="noopener noreferrer" data-module="govuk-button">
              Continue to the Official Service <ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : null}
        </section>
        <AnswerSummary serviceSlug={serviceSlug} answers={history} />
        <p className="govuk-body"><Link href={`/${encodeURIComponent(serviceSlug)}`} className="govuk-link">Return to the service guide</Link></p>
        <ServiceVisualiseLink
          slug={serviceSlug}
          hasSmartAnswers={Boolean(hasSmartAnswers)}
          isVisualizationPublic={Boolean(isVisualizationPublic)}
        />
        <ServiceRecency createdAt={serviceCreatedAt} updatedAt={serviceUpdatedAt} reviewedAt={serviceReviewedAt} />
      </div>
    </div>
  );
}

export default function SmartAnswerClientView({ serviceSlug, serviceTitle, serviceCreatedAt, serviceUpdatedAt, serviceReviewedAt, hasSmartAnswers, isVisualizationPublic, answerValues, resolution }: Props) {
  if (resolution.kind === "invalid") {
    return (
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <div className="govuk-error-summary" role="alert">
            <h1 className="govuk-error-summary__title">We could not find that answer path</h1>
            <div className="govuk-error-summary__body">
              <p className="govuk-body">The service guide may have changed since this address was created.</p>
            </div>
          </div>
          <Link href={`/${encodeURIComponent(serviceSlug)}/smart-answer`} className="govuk-button">Start again</Link>
        </div>
      </div>
    );
  }

  if (resolution.kind === "result") {
    const resultHtml = "resultHtml" in resolution ? resolution.resultHtml : "";
    return <ResultPage serviceSlug={serviceSlug} serviceTitle={serviceTitle} serviceCreatedAt={serviceCreatedAt} serviceUpdatedAt={serviceUpdatedAt} serviceReviewedAt={serviceReviewedAt} hasSmartAnswers={hasSmartAnswers} isVisualizationPublic={isVisualizationPublic} result={resolution.result} resultHtml={resultHtml} history={resolution.history} />;
  }

  if (resolution.kind === "end") {
    return (
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <Link href={answerUrl(serviceSlug, answerValues.slice(0, -1))} className="govuk-back-link">Back</Link>
          <p className="govuk-caption-l">{serviceTitle}</p>
          <h1 className="govuk-heading-xl">This flow has ended</h1>
          <p className="govuk-body">No further steps are available for this answer.</p>
          <AnswerSummary serviceSlug={serviceSlug} answers={resolution.history} />
          <p className="govuk-body"><Link href={`/${encodeURIComponent(serviceSlug)}/smart-answer`} className="govuk-button">Start again</Link></p>
          <ServiceVisualiseLink
            slug={serviceSlug}
            hasSmartAnswers={Boolean(hasSmartAnswers)}
            isVisualizationPublic={Boolean(isVisualizationPublic)}
          />
        </div>
      </div>
    );
  }

  return <QuestionPage key={`${resolution.question.id}:${answerValues.join("/")}`} serviceSlug={serviceSlug} serviceTitle={serviceTitle} answerValues={answerValues} question={resolution.question} history={resolution.history} />;
}
