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

function questionName(question: SmartAnswerNode, index: number) {
  return `Question ${index + 1}: ${question.name?.trim() || question.question_text.trim() || "Untitled"}`;
}

function resultName(result: SmartAnswerResult, index: number) {
  return `Result ${index + 1}: ${result.name?.trim() || result.title.trim() || "Untitled"}`;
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
    questions: [...flow.questions, { id: newId("question"), name: "", question_text: "", slug: "", type: "radio", options: [] }],
  });

  const addResult = () => onChange({
    ...flow,
    results: [...flow.results, { id: newId("result"), name: "", title: "", content: "", fee_summary: "", documents_required: [], official_url: "" }],
  });

  const destinationName = (option: SmartAnswerOption) => {
    if (option.end_flow) return "End of flow";
    if (option.next_question_id) {
      const index = flow.questions.findIndex((question) => question.id === option.next_question_id);
      return index >= 0 ? questionName(flow.questions[index], index) : "Question no longer exists";
    }
    if (option.result_id) {
      const index = flow.results.findIndex((result) => result.id === option.result_id);
      return index >= 0 ? resultName(flow.results[index], index) : "Result no longer exists";
    }
    return "No destination selected";
  };

  return (
    <section aria-labelledby="smart-answer-builder-title" className="govuk-!-margin-bottom-6">
      <h3 id="smart-answer-builder-title" className="govuk-heading-m">Smart Answer builder</h3>
      <p className="govuk-body">Build a branching questionnaire. Each selected option adds its URL-safe value to the service address, then continues to a question, result, or end of flow.</p>
      <div className="govuk-inset-text"><strong>URL example</strong>: /{`{service-slug}`}/smart-answer/nairobi/hospital/over-30-days</div>

      <div className="govuk-!-margin-bottom-6">
        <h4 className="govuk-heading-s">Questions</h4>
        {flow.questions.map((question, questionIndex) => (
          <details className="govuk-details govuk-!-margin-bottom-4 border border-gray-300 p-4" key={question.id} open={questionIndex === 0}>
            <summary className="govuk-details__summary"><span className="govuk-details__summary-text">{questionName(question, questionIndex)}</span></summary>
            <div className="govuk-details__text">
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${question.id}-name`}>Question name</label><div className="govuk-hint">Admin label used to identify this step in the flow.</div><input className="govuk-input" id={`${question.id}-name`} value={question.name || ""} onChange={(event) => updateQuestion(questionIndex, { name: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${question.id}-text`}>Question text</label><input className="govuk-input" id={`${question.id}-text`} value={question.question_text} onChange={(event) => updateQuestion(questionIndex, { question_text: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${question.id}-slug`}>Question URL slug</label><div className="govuk-hint">Used for identification; selected option values make up the visible answer URL.</div><input className="govuk-input govuk-input--width-20" id={`${question.id}-slug`} value={question.slug} onChange={(event) => updateQuestion(questionIndex, { slug: slugify(event.target.value) })} /></div>
              <div className="govuk-!-margin-bottom-4">
                <h5 className="govuk-heading-s">Options</h5>
                {question.options.map((option, optionIndex) => {
                  const optionId = `${question.id}-option-${optionIndex}`;
                  const currentDestination = option.end_flow ? "end" : option.next_question_id ? `question:${option.next_question_id}` : option.result_id ? `result:${option.result_id}` : "";
                  return (
                    <div className="govuk-inset-text" key={`${question.id}-${optionIndex}`}>
                      <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${optionId}-label`}>Option label</label><input className="govuk-input" id={`${optionId}-label`} value={option.label} onChange={(event) => {
                        const label = event.target.value;
                        const oldGeneratedValue = slugify(option.label);
                        updateOption(questionIndex, optionIndex, { label, ...(option.value === oldGeneratedValue || !option.value ? { value: slugify(label) } : {}) });
                      }} /></div>
                      <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${optionId}-value`}>URL-safe value</label><input className="govuk-input govuk-input--width-20" id={`${optionId}-value`} value={option.value} onChange={(event) => updateOption(questionIndex, optionIndex, { value: slugify(event.target.value) })} /></div>
                      <div className="govuk-form-group">
                        <label className="govuk-label" htmlFor={`${optionId}-destination`}>Next step</label>
                        <select className="govuk-select" id={`${optionId}-destination`} value={currentDestination} onChange={(event) => {
                          const destination = event.target.value;
                          const [kind, id] = destination.split(":");
                          updateOption(questionIndex, optionIndex, {
                            next_question_id: kind === "question" ? id : undefined,
                            result_id: kind === "result" ? id : undefined,
                            end_flow: destination === "end" ? true : undefined,
                          });
                        }}>
                          <option value="">Choose a destination</option>
                          <optgroup label="Questions">{flow.questions.filter((item) => item.id !== question.id).map((item) => {
                            const index = flow.questions.findIndex((candidate) => candidate.id === item.id);
                            return <option key={item.id} value={`question:${item.id}`}>Go to {questionName(item, index)}</option>;
                          })}</optgroup>
                          <optgroup label="Results">{flow.results.map((result, index) => <option key={result.id} value={`result:${result.id}`}>Show {resultName(result, index)}</option>)}</optgroup>
                          <option value="end">None (End flow)</option>
                        </select>
                      </div>
                      <p className="govuk-hint" aria-live="polite">→ Goes to {destinationName(option)}</p>
                      <button type="button" className="govuk-link" onClick={() => updateQuestion(questionIndex, { options: question.options.filter((_, index) => index !== optionIndex) })}>Remove option</button>
                    </div>
                  );
                })}
                <button type="button" className="govuk-button govuk-button--secondary" onClick={() => updateQuestion(questionIndex, { options: [...question.options, { label: "", value: "" }] })}>Add option</button>
              </div>
              <button type="button" className="govuk-link" onClick={() => onChange({ ...flow, questions: flow.questions.filter((_, index) => index !== questionIndex) })}>Remove question</button>
            </div>
          </details>
        ))}
        <button type="button" className="govuk-button govuk-button--secondary" onClick={addQuestion}>Add question</button>
      </div>

      <div>
        <h4 className="govuk-heading-s">Results</h4>
        {flow.results.map((result, index) => (
          <details className="govuk-details govuk-!-margin-bottom-4 border border-gray-300 p-4" key={result.id} open={index === 0}>
            <summary className="govuk-details__summary"><span className="govuk-details__summary-text">{resultName(result, index)}</span></summary>
            <div className="govuk-details__text">
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-name`}>Result name</label><div className="govuk-hint">Admin label used in destination menus.</div><input className="govuk-input" id={`${result.id}-name`} value={result.name || ""} onChange={(event) => updateResult(index, { name: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-title`}>Title</label><input className="govuk-input" id={`${result.id}-title`} value={result.title} onChange={(event) => updateResult(index, { title: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-content`}>Content</label><div className="govuk-hint">Markdown or HTML. Only safe formatting is displayed to users.</div><ExpandableTextarea id={`${result.id}-content`} minRows={4} maxRows={20} value={result.content} onChange={(event) => updateResult(index, { content: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-fee`}>Fee summary</label><input className="govuk-input" id={`${result.id}-fee`} value={result.fee_summary} onChange={(event) => updateResult(index, { fee_summary: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-documents`}>Documents required</label><div className="govuk-hint">One document per line.</div><ExpandableTextarea id={`${result.id}-documents`} minRows={3} maxRows={12} value={result.documents_required.join("\n")} onChange={(event) => updateResult(index, { documents_required: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-warning`}>Warning text (optional)</label><ExpandableTextarea id={`${result.id}-warning`} minRows={2} maxRows={8} value={result.warning_text || ""} onChange={(event) => updateResult(index, { warning_text: event.target.value })} /></div>
              <div className="govuk-form-group"><label className="govuk-label" htmlFor={`${result.id}-url`}>Official URL</label><input className="govuk-input" id={`${result.id}-url`} type="url" value={result.official_url} onChange={(event) => updateResult(index, { official_url: event.target.value })} /></div>
              <button type="button" className="govuk-link" onClick={() => onChange({ ...flow, results: flow.results.filter((_, current) => current !== index) })}>Remove result</button>
            </div>
          </details>
        ))}
        <button type="button" className="govuk-button govuk-button--secondary" onClick={addResult}>Add result</button>
      </div>
    </section>
  );
}
