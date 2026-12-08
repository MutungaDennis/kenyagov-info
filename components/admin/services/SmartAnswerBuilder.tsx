"use client";

import type {
  SmartAnswerFlow,
  SmartAnswerNode,
  SmartAnswerOption,
  SmartAnswerResult,
} from "./types";
import { ExpandableTextarea } from "./form-controls";

type Props = {
  flow: SmartAnswerFlow;
  onChange: (flow: SmartAnswerFlow) => void;
};

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function SmartAnswerBuilder({ flow, onChange }: Props) {
  const updateQuestion = (index: number, patch: Partial<SmartAnswerNode>) => {
    onChange({ ...flow, questions: flow.questions.map((question, current) => current === index ? { ...question, ...patch } : question) });
  };

  const updateOption = (questionIndex: number, optionIndex: number, patch: Partial<SmartAnswerOption>) => {
    const questions = [...flow.questions];
    const question = questions[questionIndex];
    questions[questionIndex] = {
      ...question,
      options: question.options.map((option, current) => current === optionIndex ? { ...option, ...patch } : option),
    };
    onChange({ ...flow, questions });
  };

  const updateResult = (index: number, patch: Partial<SmartAnswerResult>) => {
    onChange({ ...flow, results: flow.results.map((result, current) => current === index ? { ...result, ...patch } : result) });
  };

  const addQuestion = () => onChange({
    ...flow,
    questions: [...flow.questions, { id: newId("question"), question_text: "", slug: "", type: "radio", options: [] }],
  });

  const addResult = () => onChange({
    ...flow,
    results: [...flow.results, { id: newId("result"), title: "", content: "", fee_summary: "", documents_required: [], official_url: "" }],
  });

  return (
    <section aria-labelledby="smart-answer-builder-title" className="govuk-!-margin-bottom-6">
      <h3 id="smart-answer-builder-title" className="govuk-heading-m">Smart Answer builder</h3>
      <p className="govuk-body">Build a branching questionnaire. Each selected option adds its URL-safe value to the service address, and links to another question or a result.</p>

      <div className="govuk-inset-text">
        <strong>URL example</strong>: /{`{service-slug}`}/smart-answer/nairobi/hospital/over-30-days
      </div>

      <div className="govuk-!-margin-bottom-6">
        <h4 className="govuk-heading-s">Questions</h4>
        {flow.questions.map((question, questionIndex) => (
          <fieldset className="govuk-fieldset govuk-!-margin-bottom-5 p-4 border border-gray-300" key={question.id}>
            <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Question {questionIndex + 1}</legend>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor={`${question.id}-text`}>Question text</label>
              <input className="govuk-input" id={`${question.id}-text`} value={question.question_text} onChange={(event) => updateQuestion(questionIndex, { question_text: event.target.value })} />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor={`${question.id}-slug`}>Question URL slug</label>
              <div className="govuk-hint">Used for identification; selected option values make up the visible answer URL.</div>
              <input className="govuk-input govuk-input--width-20" id={`${question.id}-slug`} value={question.slug} onChange={(event) => updateQuestion(questionIndex, { slug: slugify(event.target.value) })} />
            </div>
            <div className="govuk-!-margin-bottom-4">
              <h5 className="govuk-heading-s">Options</h5>
              {question.options.map((option, optionIndex) => (
                <div className="govuk-inset-text" key={`${question.id}-${optionIndex}`}>
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor={`${question.id}-option-${optionIndex}-label`}>Option label</label>
                    <input className="govuk-input" id={`${question.id}-option-${optionIndex}-label`} value={option.label} onChange={(event) => updateOption(questionIndex, optionIndex, { label: event.target.value })} />
                  </div>
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor={`${question.id}-option-${optionIndex}-value`}>URL value</label>
                    <input className="govuk-input govuk-input--width-20" id={`${question.id}-option-${optionIndex}-value`} value={option.value} onChange={(event) => updateOption(questionIndex, optionIndex, { value: slugify(event.target.value) })} />
                  </div>
                  <div className="govuk-form-group">
                    <label className="govuk-label" htmlFor={`${question.id}-option-${optionIndex}-destination`}>Continue to</label>
                    <select
                      className="govuk-select"
                      id={`${question.id}-option-${optionIndex}-destination`}
                      value={option.next_question_id ? `question:${option.next_question_id}` : option.result_id ? `result:${option.result_id}` : ""}
                      onChange={(event) => {
                        const [kind, id] = event.target.value.split(":");
                        updateOption(questionIndex, optionIndex, {
                          next_question_id: kind === "question" ? id : undefined,
                          result_id: kind === "result" ? id : undefined,
                        });
                      }}
                    >
                      <option value="">Choose a destination</option>
                      <optgroup label="Questions">
                        {flow.questions.filter((item) => item.id !== question.id).map((item, index) => <option key={item.id} value={`question:${item.id}`}>{item.question_text || `Question ${index + 1}`}</option>)}
                      </optgroup>
                      <optgroup label="Results">
                        {flow.results.map((result) => <option key={result.id} value={`result:${result.id}`}>{result.title || "Untitled result"}</option>)}
                      </optgroup>
                    </select>
                  </div>
                  <button type="button" className="govuk-link" onClick={() => updateQuestion(questionIndex, { options: question.options.filter((_, index) => index !== optionIndex) })}>Remove option</button>
                </div>
              ))}
              <button type="button" className="govuk-button govuk-button--secondary" onClick={() => updateQuestion(questionIndex, { options: [...question.options, { label: "", value: "" }] })}>Add option</button>
            </div>
            <button type="button" className="govuk-link" onClick={() => onChange({ ...flow, questions: flow.questions.filter((_, index) => index !== questionIndex) })}>Remove question</button>
          </fieldset>
        ))}
        <button type="button" className="govuk-button govuk-button--secondary" onClick={addQuestion}>Add question</button>
      </div>

      <div>
        <h4 className="govuk-heading-s">Results</h4>
        {flow.results.map((result, index) => (
          <fieldset className="govuk-fieldset govuk-!-margin-bottom-5 p-4 border border-gray-300" key={result.id}>
            <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">Result {index + 1}</legend>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-title`}>Title</label><input className="govuk-input" id={`${result.id}-title`} value={result.title} onChange={(event) => updateResult(index, { title: event.target.value })} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-content`}>Content</label><div className="govuk-hint">Markdown or HTML. Only safe formatting is displayed to users.</div><ExpandableTextarea id={`${result.id}-content`} minRows={4} maxRows={20} value={result.content} onChange={(event) => updateResult(index, { content: event.target.value })} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-fee`}>Fee summary</label><input className="govuk-input" id={`${result.id}-fee`} value={result.fee_summary} onChange={(event) => updateResult(index, { fee_summary: event.target.value })} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-documents`}>Documents required</label><div className="govuk-hint">One document per line.</div><ExpandableTextarea id={`${result.id}-documents`} minRows={3} maxRows={12} value={result.documents_required.join("\n")} onChange={(event) => updateResult(index, { documents_required: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) })} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-warning`}>Warning (optional)</label><ExpandableTextarea id={`${result.id}-warning`} minRows={2} maxRows={8} value={result.warning_text || ""} onChange={(event) => updateResult(index, { warning_text: event.target.value })} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-url`}>Official URL</label><input className="govuk-input" id={`${result.id}-url`} type="url" value={result.official_url} onChange={(event) => updateResult(index, { official_url: event.target.value })} /></div>
            <button type="button" className="govuk-link" onClick={() => onChange({ ...flow, results: flow.results.filter((_, current) => current !== index) })}>Remove result</button>
          </fieldset>
        ))}
        <button type="button" className="govuk-button govuk-button--secondary" onClick={addResult}>Add result</button>
      </div>
    </section>
  );
}
