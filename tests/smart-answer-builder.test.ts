import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SmartAnswerBuilder from "@/components/admin/services/SmartAnswerBuilder";
import type { SmartAnswerFlow } from "@/components/admin/services/types";

const initialFlow: SmartAnswerFlow = {
  questions: [
    { id: "birth-place", question_text: "Where did the birth take place?", slug: "location", type: "radio", options: [{ label: "At home", value: "home", next_question_id: "birth-time" }] },
    { id: "birth-time", question_text: "How long has it been since the baby was born?", slug: "time", type: "radio", options: [{ label: "Less than 30 days", value: "under-30-days", result_id: "too-early" }] },
  ],
  results: [
    { id: "too-early", title: "Too Early (Wait until day 31)", content: "Wait until day 31.", fee_summary: "KSh 0 (Wait to pay)", documents_required: [], official_url: "" },
  ],
};

function markupFor(flow: SmartAnswerFlow) {
  return renderToStaticMarkup(createElement(SmartAnswerBuilder, { flow, onChange: () => undefined })).replaceAll("&quot;", '"');
}

describe("Smart Answer builder destination labels", () => {
  it("uses question text and result titles instead of internal IDs", () => {
    const markup = markupFor(initialFlow);
    expect(markup).toContain('Go to Question: "How long has it been since the baby was born?"');
    expect(markup).toContain('Show Result: "Too Early (Wait until day 31)"');
    expect(markup).not.toContain("Question name");
    expect(markup).not.toContain("Result name");
  });

  it("includes questions and results added to the current flow", () => {
    const expandedFlow: SmartAnswerFlow = {
      ...initialFlow,
      questions: [...initialFlow.questions, { id: "father-status", question_text: "Will the father cooperate?", slug: "father", type: "radio", options: [{ label: "Yes", value: "yes", result_id: "standard" }] }],
      results: [...initialFlow.results, { id: "standard", title: "Standard Registration (Father Cooperates)", content: "Continue.", fee_summary: "KSh 210", documents_required: [], official_url: "https://dcrs.ecitizen.go.ke/" }],
    };
    const markup = markupFor(expandedFlow);
    expect(markup).toContain('Go to Question: "Will the father cooperate?"');
    expect(markup).toContain('Show Result: "Standard Registration (Father Cooperates)"');
  });
});
