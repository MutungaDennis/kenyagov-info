import { describe, expect, it } from "vitest";
import type { SmartAnswerFlow } from "@/components/admin/services/types";
import { normalizeSmartAnswerFlow, resolveSmartAnswerRoute, validateSmartAnswerFlow } from "@/lib/services/smart-answer";

const flow: SmartAnswerFlow = {
  questions: [
    { id: "location", question_text: "Where was the child born?", slug: "birth-location", type: "radio", options: [
      { label: "In Nairobi", value: "nairobi", next_question_id: "age" },
      { label: "Outside Nairobi", value: "outside-nairobi", result_id: "in-person" },
    ] },
    { id: "age", question_text: "Has it been 30 days?", slug: "time-elapsed", type: "radio", options: [
      { label: "Yes", value: "yes", result_id: "online" },
      { label: "No", value: "no", result_id: "wait" },
    ] },
  ],
  results: [
    { id: "in-person", title: "Apply in person", content: "Follow local guidance.", fee_summary: "Confirm online.", documents_required: [], official_url: "https://example.org" },
    { id: "online", title: "Apply online", content: "Follow online guidance.", fee_summary: "Confirm online.", documents_required: [], official_url: "https://example.org" },
    { id: "wait", title: "Wait before applying", content: "Wait until eligible.", fee_summary: "No fee yet.", documents_required: [], official_url: "https://example.org" },
  ],
};

describe("Smart Answer routes", () => {
  it("resolves nested answers to a question with recorded answer history", () => {
    const resolved = resolveSmartAnswerRoute(flow, ["nairobi"]);
    expect(resolved.kind).toBe("question");
    if (resolved.kind === "question") {
      expect(resolved.question.id).toBe("age");
      expect(resolved.history.map(({ option }) => option.value)).toEqual(["nairobi"]);
    }
  });

  it("resolves an answer path to its result", () => {
    const resolved = resolveSmartAnswerRoute(flow, ["nairobi", "no"]);
    expect(resolved.kind).toBe("result");
    if (resolved.kind === "result") expect(resolved.result.id).toBe("wait");
  });

  it("rejects unknown or over-complete answer paths", () => {
    expect(resolveSmartAnswerRoute(flow, ["missing"]).kind).toBe("invalid");
    expect(resolveSmartAnswerRoute(flow, ["outside-nairobi", "yes"]).kind).toBe("invalid");
  });

  it("validates flow destinations and URLs while allowing a blank optional official link", () => {
    expect(validateSmartAnswerFlow(flow)).toBeNull();
    expect(validateSmartAnswerFlow({ ...flow, results: flow.results.map((result) => ({ ...result, official_url: "" })) })).toBeNull();
    expect(validateSmartAnswerFlow({ ...flow, questions: [{ ...flow.questions[0], options: [{ label: "Broken", value: "broken", next_question_id: "missing" }, flow.questions[0].options[1]] }] })).toContain("no longer exists");
  });

  it("rejects malformed nested options without throwing", () => {
    expect(validateSmartAnswerFlow({ ...flow, questions: [null, ...flow.questions] })).toContain("question");
    expect(validateSmartAnswerFlow({ ...flow, questions: [{ ...flow.questions[0], options: [null] }] })).toContain("option must be an object");
  });

  it("accepts an explicit end-flow destination", () => {
    const terminalFlow = {
      ...flow,
      questions: [{ ...flow.questions[0], options: [{ label: "Stop here", value: "stop-here", end_flow: true }] }],
    };
    expect(validateSmartAnswerFlow(terminalFlow)).toBeNull();
    expect(resolveSmartAnswerRoute(terminalFlow, ["stop-here"]).kind).toBe("end");
  });

  it("rejects orphan questions and empty option lists", () => {
    expect(validateSmartAnswerFlow({ ...flow, questions: [...flow.questions, { ...flow.questions[1], id: "orphan", slug: "orphan", options: [{ label: "End", value: "end", end_flow: true }] }] })).toContain("reachable");
    expect(validateSmartAnswerFlow({ ...flow, questions: [{ ...flow.questions[0], options: [] }] })).toContain("at least one");
  });

  it("persists only allowlisted Smart Answer fields", () => {
    const extended = { ...flow, privileged: true, questions: flow.questions.map((question) => ({ ...question, extra: "ignored" })) };
    const normalized = normalizeSmartAnswerFlow(extended);
    expect(normalized).not.toHaveProperty("privileged");
    expect(normalized.questions[0]).not.toHaveProperty("extra");
  });
});
