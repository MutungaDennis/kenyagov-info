"use client";

import { useId, useMemo } from "react";
import { useDebounce } from "use-debounce";
import SmartAnswerDiagram from "@/components/SmartAnswerDiagram";
import {
  SMART_ANSWER_TEXT_EXAMPLE,
  parseSmartAnswerText,
  smartAnswerFlowToPlainText,
} from "@/lib/smart-answer-graph";
import type { SmartAnswerFlow } from "./types";

type Props = {
  text: string;
  onTextChange: (value: string) => void;
  flow: SmartAnswerFlow;
  isPublic: boolean;
  onPublicChange: (value: boolean) => void;
};

export default function SmartAnswerVisualEditor({
  text,
  onTextChange,
  flow,
  isPublic,
  onPublicChange,
}: Props) {
  const rawId = useId();
  const fieldId = `smart-answer-visual-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const textId = `${fieldId}-text`;
  const hintId = `${fieldId}-hint`;
  const warningTitleId = `${fieldId}-warnings-title`;

  const builderText = useMemo(() => smartAnswerFlowToPlainText(flow), [flow]);
  const effectiveSource = text.trim() ? text : builderText;
  const [debouncedSource] = useDebounce(effectiveSource, 400);
  const graph = useMemo(() => parseSmartAnswerText(debouncedSource), [debouncedSource]);
  const warnings = debouncedSource.trim() ? graph.warnings : [];

  return (
    <section aria-labelledby={`${fieldId}-title`} className="govuk-!-margin-bottom-8">
      <h3 id={`${fieldId}-title`} className="govuk-heading-m">
        Decision tree visualisation
      </h3>
      <p className="govuk-body">
        Write the Smart Answer logic as plain text. CitizenGuide.KE turns it into a flowchart so
        you can check every branch, broken jump and dead end before publishing.
      </p>

      <div className="govuk-form-group">
        <label className="govuk-label govuk-label--s" htmlFor={textId}>
          Plain-text Smart Answer logic
        </label>
        <div id={hintId} className="govuk-hint">
          Start each question with &quot;Question:&quot; and each outcome with &quot;Outcome:&quot;.
          Add an ID in square brackets, then list each answer as &quot;- Answer -&gt; target-id&quot;.
          If the text is empty, the questionnaire builder below is used for the preview.
        </div>
        <textarea
          className="govuk-textarea"
          id={textId}
          name="smart_answer_text"
          rows={10}
          spellCheck={false}
          value={text}
          aria-describedby={hintId}
          placeholder={SMART_ANSWER_TEXT_EXAMPLE}
          onChange={(event) => onTextChange(event.target.value)}
        />
      </div>

      <details className="govuk-details govuk-!-margin-bottom-4">
        <summary className="govuk-details__summary">
          <span className="govuk-details__summary-text">Show a plain-text logic example</span>
        </summary>
        <div className="govuk-details__text">
          <pre
            className="govuk-body-s govuk-!-margin-bottom-0"
            style={{
              whiteSpace: "pre-wrap",
              backgroundColor: "#f3f2f1",
              border: "1px solid #b1b4b6",
              padding: "1rem",
              overflowX: "auto",
            }}
          >
            {SMART_ANSWER_TEXT_EXAMPLE}
          </pre>
        </div>
      </details>

      {builderText && text.trim() !== builderText.trim() ? (
        <button
          type="button"
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-4"
          onClick={() => onTextChange(builderText)}
        >
          Copy the questionnaire builder into plain text
        </button>
      ) : null}

      {warnings.length > 0 ? (
        <div
          className="govuk-error-summary"
          aria-labelledby={warningTitleId}
          data-module="govuk-error-summary"
        >
          <h4 id={warningTitleId} className="govuk-error-summary__title">
            Check your decision tree logic
          </h4>
          <div className="govuk-error-summary__body">
            <ul className="govuk-list govuk-error-summary__list">
              {warnings.map((warning, index) => (
                <li key={`${warning.type}-${index}`}>{warning.message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <SmartAnswerDiagram
        text={debouncedSource}
        graph={graph}
        ariaLabel="Preview of the decision tree for this service"
        emptyMessage="Enter Smart Answer logic above, or build the questionnaire below, to see the decision tree."
        className="govuk-!-margin-bottom-6"
      />

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
          Public visibility
        </legend>
        <div className="govuk-checkboxes" data-module="govuk-checkboxes">
          <div className="govuk-checkboxes__item">
            <input
              className="govuk-checkboxes__input"
              id={`${fieldId}-public`}
              name="is_visualization_public"
              type="checkbox"
              checked={isPublic}
              aria-describedby={`${fieldId}-public-hint`}
              onChange={(event) => onPublicChange(event.target.checked)}
            />
            <label className="govuk-label govuk-checkboxes__label" htmlFor={`${fieldId}-public`}>
              Make decision tree visualization public to users
            </label>
            <div className="govuk-hint govuk-checkboxes__hint" id={`${fieldId}-public-hint`}>
              When enabled, a &quot;View the full decision tree&quot; link will appear at the
              bottom of this service for citizens and researchers. Keep disabled for overly
              complex trees with more than 20 steps.
            </div>
          </div>
        </div>
      </fieldset>
    </section>
  );
}
