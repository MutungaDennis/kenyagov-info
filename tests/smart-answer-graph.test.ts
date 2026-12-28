import { describe, expect, it } from "vitest";
import type { SmartAnswerFlow } from "@/components/admin/services/types";
import {
  SMART_ANSWER_TEXT_EXAMPLE,
  getServiceVisualisationText,
  parseSmartAnswerText,
  smartAnswerFlowToPlainText,
  smartAnswerGraphToMermaid,
} from "@/lib/smart-answer-graph";

const flow: SmartAnswerFlow = {
  questions: [
    {
      id: "location",
      question_text: "Where was the child born?",
      slug: "birth-location",
      type: "radio",
      options: [
        { label: "In Nairobi", value: "nairobi", next_question_id: "age" },
        { label: "Outside Nairobi", value: "outside-nairobi", result_id: "in-person" },
      ],
    },
    {
      id: "age",
      question_text: "Has it been 30 days?",
      slug: "time-elapsed",
      type: "radio",
      options: [
        { label: "Yes", value: "yes", result_id: "online" },
        { label: "No", value: "no", result_id: "wait" },
      ],
    },
  ],
  results: [
    { id: "in-person", title: "Apply in person", content: "Follow local guidance.", fee_summary: "", documents_required: [], official_url: "https://example.org" },
    { id: "online", title: "Apply online", content: "Follow online guidance.", fee_summary: "", documents_required: [], official_url: "https://example.org" },
    { id: "wait", title: "Wait before applying", content: "Wait until eligible.", fee_summary: "", documents_required: [], official_url: "https://example.org" },
  ],
};

describe("Smart Answer plain-text graph", () => {
  it("parses questions, answer branches and outcomes with explicit IDs", () => {
    const graph = parseSmartAnswerText(SMART_ANSWER_TEXT_EXAMPLE);

    expect(graph.nodes.map((node) => node.id)).toEqual([
      "has-certificate",
      "check-name",
      "no-certificate",
      "done",
      "correction",
    ]);
    expect(graph.nodes.map((node) => node.kind)).toEqual([
      "question",
      "question",
      "outcome",
      "outcome",
      "outcome",
    ]);
    expect(graph.edges).toHaveLength(4);
    expect(graph.edges.find((edge) => edge.label === "No" && edge.from === "has-certificate")?.to).toBe("no-certificate");
    expect(graph.warnings).toEqual([]);
  });

  it("reports broken targets, dead-end questions and unreachable nodes", () => {
    const graph = parseSmartAnswerText(`Question: First [first]
- Yes -> missing
- No -> second

Question: Second [second]

Outcome: Lonely [lonely]`);

    const broken = graph.warnings.filter((warning) => warning.type === "broken-reference");
    const deadEnds = graph.warnings.filter((warning) => warning.type === "dead-end-question");
    const orphans = graph.warnings.filter((warning) => warning.type === "orphan-node");

    expect(broken).toHaveLength(1);
    expect(broken[0].message).toContain("missing");
    expect(deadEnds).toHaveLength(1);
    expect(deadEnds[0].nodeId).toBe("second");
    expect(orphans).toHaveLength(1);
    expect(orphans[0].nodeId).toBe("lonely");
  });

  it("escapes quotes and brackets before building Mermaid syntax", () => {
    const graph = parseSmartAnswerText(`Question: Does it include "quotes" and [brackets]? [mixed]
- Yes (or "ok") -> done

Outcome: Done [done]`);
    const mermaid = smartAnswerGraphToMermaid(graph);

    expect(mermaid).toContain("flowchart TD");
    expect(mermaid).toContain("#quot;quotes#quot;");
    expect(mermaid).toContain("#91;brackets#93;");
    expect(mermaid).toContain('-->|"Yes #40;or #quot;ok#quot;#41;"|');
    expect(mermaid).toContain("classDef question fill:#ffffff,stroke:#0b0c0c,stroke-width:2px,color:#0b0c0c;");
    expect(mermaid).toContain("classDef outcome fill:#cce2d8,stroke:#00703c,stroke-width:2px,color:#0b0c0c;");
  });

  it("converts the structured questionnaire into plain text that parses cleanly", () => {
    const text = smartAnswerFlowToPlainText(flow);
    const graph = parseSmartAnswerText(text);

    expect(graph.warnings).toEqual([]);
    expect(graph.nodes.map((node) => node.id)).toEqual([
      "location",
      "age",
      "in-person",
      "online",
      "wait",
    ]);
    expect(graph.edges).toHaveLength(4);
  });

  it("prefers stored plain text and falls back to the questionnaire flow", () => {
    expect(getServiceVisualisationText({ smart_answer_text: "  Question: Saved [saved]  " })).toBe("Question: Saved [saved]");
    expect(getServiceVisualisationText({ smart_answer_text: "", smart_answer_flow: flow })).toContain("Question: Where was the child born? [location]");
  });
});
