import type { SmartAnswerFlow } from "@/components/admin/services/types";

export type SmartAnswerGraphNodeKind = "question" | "outcome";

export interface SmartAnswerGraphNode {
  id: string;
  kind: SmartAnswerGraphNodeKind;
  label: string;
  line?: number;
}

export interface SmartAnswerGraphEdge {
  from: string;
  to: string;
  label: string;
  line?: number;
  broken?: boolean;
}

export type SmartAnswerGraphWarningType =
  | "broken-reference"
  | "orphan-node"
  | "dead-end-question"
  | "missing-target"
  | "duplicate-id"
  | "empty-graph";

export interface SmartAnswerGraphWarning {
  type: SmartAnswerGraphWarningType;
  message: string;
  nodeId?: string;
  line?: number;
}

export interface SmartAnswerGraph {
  nodes: SmartAnswerGraphNode[];
  edges: SmartAnswerGraphEdge[];
  warnings: SmartAnswerGraphWarning[];
}

export interface SmartAnswerVisualisationSource {
  smart_answer_text?: string | null;
  smart_answer_flow?: SmartAnswerFlow | null;
}

export const SMART_ANSWER_TEXT_EXAMPLE = `Question: Do you have a birth certificate? [has-certificate]
- Yes -> check-name
- No -> no-certificate

Question: Is the name spelled correctly? [check-name]
- Yes -> done
- No -> correction

Outcome: Apply for the certificate [no-certificate]
Outcome: You can use it as it is [done]
Outcome: Ask for a correction [correction]`;

// TODO: Adapt regex to match existing CitizenGuide.KE plain-text parser.
const QUESTION_HEADER_RE = /^\s*(?:question|q)\s*[:.)-]\s*(.+)$/i;
const QUESTION_MARK_RE = /^\s*\?\s*(.+)$/;
const MARKDOWN_QUESTION_RE = /^\s*#{2,}\s+(.+)$/;
const OUTCOME_HEADER_RE = /^\s*(?:outcome|result|answer|end)\s*[:.)-]\s*(.+)$/i;
const BULLET_RE = /^\s*(?:[-*+•]|\d+[.)])\s+(.+)$/;
const ARROW_RE = /\s*(?:->|→|=>|⟶)\s*/;
const COMMENT_PREFIXES = ["//", ";", "<!--"];

function isComment(line: string): boolean {
  return COMMENT_PREFIXES.some((prefix) => line.startsWith(prefix));
}

function parseHeader(
  line: string,
): { kind: SmartAnswerGraphNodeKind; rawLabel: string } | null {
  const questionMatch =
    QUESTION_HEADER_RE.exec(line) ||
    QUESTION_MARK_RE.exec(line) ||
    MARKDOWN_QUESTION_RE.exec(line);
  if (questionMatch) return { kind: "question", rawLabel: questionMatch[1] };

  const outcomeMatch = OUTCOME_HEADER_RE.exec(line);
  if (outcomeMatch) return { kind: "outcome", rawLabel: outcomeMatch[1] };

  return null;
}

function extractNodeId(raw: string): { label: string; id?: string } {
  let label = raw.trim();
  let id: string | undefined;

  const trailing = /\s*\[([A-Za-z0-9._:-]+)\]\s*$/.exec(label);
  if (trailing) {
    id = trailing[1];
    label = label.slice(0, trailing.index).trim();
  }

  if (!id) {
    const leading = /^\[([A-Za-z0-9._:-]+)\]\s*/.exec(label);
    if (leading) {
      id = leading[1];
      label = label.slice(leading[0].length).trim();
    }
  }

  if (!id) {
    const trailingCurly = /\s*\{#([A-Za-z0-9._:-]+)\}\s*$/.exec(label);
    if (trailingCurly) {
      id = trailingCurly[1];
      label = label.slice(0, trailingCurly.index).trim();
    }
  }

  return { label: label.replace(/\s+/g, " ").trim(), id };
}

function slugifyNodeId(label: string, prefix: string, index: number): string {
  const slug = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `${prefix}-${index + 1}`;
}

function splitBranch(line: string): { label: string; target: string } | null {
  const bullet = BULLET_RE.exec(line);
  const candidate = bullet ? bullet[1] : line;
  const arrowMatch = new RegExp(`^(.+?)${ARROW_RE.source}(.+?)$`).exec(candidate.trim());
  if (!arrowMatch) return null;

  const label = arrowMatch[1].trim();
  const target = arrowMatch[2].trim();
  if (!label || !target) return null;
  return { label, target };
}

function resolveTarget(
  rawTarget: string,
  idLookup: Map<string, string>,
  labelLookup: Map<string, string>,
): string | null {
  const cleaned = rawTarget
    .trim()
    .replace(/^\[(.*)\]$/, "$1")
    .replace(/^["']|["']$/g, "")
    .trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  const byId = idLookup.get(lower);
  if (byId) return byId;

  const byLabel = labelLookup.get(lower);
  if (byLabel) return byLabel;

  const slug = slugifyNodeId(cleaned, "", 0);
  return idLookup.get(slug) ?? null;
}

export function parseSmartAnswerText(source: string): SmartAnswerGraph {
  const nodes: SmartAnswerGraphNode[] = [];
  const edges: SmartAnswerGraphEdge[] = [];
  const warnings: SmartAnswerGraphWarning[] = [];
  const rawEdges: Array<{ from: string; label: string; target: string; line: number }> = [];
  const usedIds = new Map<string, number>();

  let currentNode: SmartAnswerGraphNode | null = null;
  let nodeIndex = 0;

  const registerNode = (
    kind: SmartAnswerGraphNodeKind,
    rawLabel: string,
    line: number,
  ): SmartAnswerGraphNode | null => {
    const { label, id: explicitId } = extractNodeId(rawLabel);
    if (!label) return null;

    const baseId = explicitId || slugifyNodeId(label, kind, nodeIndex);
    let id = baseId;
    const seen = usedIds.get(baseId) ?? 0;
    if (seen > 0) {
      id = `${baseId}-${seen + 1}`;
      usedIds.set(baseId, seen + 1);
      usedIds.set(id, 1);
      if (explicitId) {
        warnings.push({
          type: "duplicate-id",
          message: `The ID "${explicitId}" is used more than once. Rename one of them so answer branches point to the right box.`,
          line,
        });
      }
    } else {
      usedIds.set(baseId, 1);
    }

    const node: SmartAnswerGraphNode = { id, kind, label, line };
    nodes.push(node);
    nodeIndex += 1;
    return node;
  };

  const lines = source.replace(/\r\n?/g, "\n").split("\n");

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || isComment(trimmed)) return;

    const header = parseHeader(trimmed);
    if (header) {
      currentNode = registerNode(header.kind, header.rawLabel, lineNumber);
      return;
    }

    const branch = splitBranch(trimmed);
    if (branch) {
      if (!currentNode) {
        warnings.push({
          type: "broken-reference",
          message: `Answer "${branch.label}" has no question above it. Add a "Question:" line before its options.`,
          line: lineNumber,
        });
        return;
      }
      if (currentNode.kind === "outcome") {
        warnings.push({
          type: "broken-reference",
          message: `Outcomes cannot have answer branches ("${branch.label}").`,
          nodeId: currentNode.id,
          line: lineNumber,
        });
        return;
      }
      rawEdges.push({
        from: currentNode.id,
        label: branch.label,
        target: branch.target,
        line: lineNumber,
      });
      return;
    }

    if (BULLET_RE.test(trimmed)) {
      warnings.push({
        type: "missing-target",
        message: `The answer "${trimmed.replace(BULLET_RE, "$1").trim()}" is missing an arrow and destination. Write it as "- Answer -> target-id".`,
        nodeId: currentNode?.id,
        line: lineNumber,
      });
      return;
    }

    if (currentNode) {
      currentNode.label = `${currentNode.label} ${trimmed}`.trim();
    }
  });

  const idLookup = new Map<string, string>();
  const labelLookup = new Map<string, string>();
  for (const node of nodes) {
    idLookup.set(node.id.toLowerCase(), node.id);
    if (!labelLookup.has(node.label.toLowerCase())) {
      labelLookup.set(node.label.toLowerCase(), node.id);
    }
  }

  for (const raw of rawEdges) {
    const resolved = resolveTarget(raw.target, idLookup, labelLookup);
    if (resolved) {
      edges.push({ from: raw.from, to: resolved, label: raw.label, line: raw.line });
      continue;
    }
    edges.push({
      from: raw.from,
      to: raw.target,
      label: raw.label,
      line: raw.line,
      broken: true,
    });
    warnings.push({
      type: "broken-reference",
      message: `"${raw.label}" points to "${raw.target}", which does not match any question or outcome ID.`,
      nodeId: raw.from,
      line: raw.line,
    });
  }

  if (!nodes.length && source.trim()) {
    warnings.push({
      type: "empty-graph",
      message: `No questions or outcomes were recognised. Start a question with "Question:" and an outcome with "Outcome:".`,
    });
  }

  const firstQuestion = nodes.find((node) => node.kind === "question");
  if (firstQuestion) {
    const incoming = new Set(edges.filter((edge) => !edge.broken).map((edge) => edge.to));
    for (const node of nodes) {
      if (node.id === firstQuestion.id) continue;
      if (!incoming.has(node.id)) {
        warnings.push({
          type: "orphan-node",
          message: `"${node.label}" is not reachable from any answer branch.`,
          nodeId: node.id,
          line: node.line,
        });
      }
    }
  }

  const outgoing = new Map<string, number>();
  for (const edge of edges) {
    outgoing.set(edge.from, (outgoing.get(edge.from) ?? 0) + 1);
  }
  for (const node of nodes) {
    if (node.kind === "question" && !outgoing.get(node.id)) {
      warnings.push({
        type: "dead-end-question",
        message: `Question "${node.label}" has no answer branches. Add at least one option with "-> target".`,
        nodeId: node.id,
        line: node.line,
      });
    }
  }

  return { nodes, edges, warnings };
}

function sanitizeMermaidId(value: string, index: number): string {
  const cleaned = value.replace(/[^A-Za-z0-9_]/g, "_").replace(/^_+/, "");
  const base = cleaned || `n_${index}`;
  return /^[A-Za-z]/.test(base) ? base : `n_${base}`;
}

function escapeMermaidLabel(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "#quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\[/g, "#91;")
    .replace(/\]/g, "#93;")
    .replace(/\(/g, "#40;")
    .replace(/\)/g, "#41;")
    .replace(/\{/g, "#123;")
    .replace(/\}/g, "#125;")
    .replace(/\|/g, "#124;")
    .replace(/\r?\n/g, "<br/>")
    .trim();
}

export function smartAnswerGraphToMermaid(graph: SmartAnswerGraph): string {
  if (!graph.nodes.length) return "";

  const mermaidIds = new Map<string, string>();
  const usedMermaidIds = new Set<string>();
  graph.nodes.forEach((node, index) => {
    const base = sanitizeMermaidId(node.id, index);
    let candidate = base;
    let suffix = 2;
    while (usedMermaidIds.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }
    usedMermaidIds.add(candidate);
    mermaidIds.set(node.id, candidate);
  });

  const lines: string[] = ["flowchart TD"];
  const classAssignments: string[] = [];

  for (const node of graph.nodes) {
    const mermaidId = mermaidIds.get(node.id);
    if (!mermaidId) continue;
    const label = escapeMermaidLabel(node.label);
    if (node.kind === "question") {
      lines.push(`  ${mermaidId}["${label}"]`);
      classAssignments.push(`  class ${mermaidId} question;`);
    } else {
      lines.push(`  ${mermaidId}(["${label}"])`);
      classAssignments.push(`  class ${mermaidId} outcome;`);
    }
  }

  const brokenIds = new Map<string, string>();
  let brokenCount = 0;

  for (const edge of graph.edges) {
    const from = mermaidIds.get(edge.from);
    if (!from) continue;

    let to = edge.broken ? undefined : mermaidIds.get(edge.to);
    if (!to) {
      let brokenId = brokenIds.get(edge.to);
      if (!brokenId) {
        brokenCount += 1;
        brokenId = `missing_${brokenCount}`;
        brokenIds.set(edge.to, brokenId);
        lines.push(`  ${brokenId}["Missing target: ${escapeMermaidLabel(edge.to)}"]`);
        classAssignments.push(`  class ${brokenId} broken;`);
      }
      to = brokenId;
    }

    lines.push(`  ${from} -->|"${escapeMermaidLabel(edge.label)}"| ${to}`);
  }

  lines.push(
    "  classDef question fill:#ffffff,stroke:#0b0c0c,stroke-width:2px,color:#0b0c0c;",
    "  classDef outcome fill:#cce2d8,stroke:#00703c,stroke-width:2px,color:#0b0c0c;",
    "  classDef broken fill:#f3f2f1,stroke:#d4351c,stroke-width:2px,color:#0b0c0c,stroke-dasharray:5 5;",
    ...classAssignments,
  );

  return lines.join("\n");
}

function safePlainLabel(value: string): string {
  return value.replace(/\s*(?:->|→|=>|⟶)\s*/g, " to ").replace(/\s+/g, " ").trim();
}

/**
 * Converts the structured Smart Answer JSON used by the citizen wizard into the
 * plain-text logic understood by the graph parser. This lets services that were
 * authored in the builder show a decision tree without retyping their logic.
 */
export function smartAnswerFlowToPlainText(flow: SmartAnswerFlow | null | undefined): string {
  if (!flow || !Array.isArray(flow.questions) || flow.questions.length === 0) return "";

  const lines: string[] = [];
  let hasEnd = false;

  for (const question of flow.questions) {
    const questionText = safePlainLabel(question.question_text || "Untitled question");
    lines.push(`Question: ${questionText}${question.id ? ` [${question.id}]` : ""}`);
    for (const option of question.options ?? []) {
      const label = safePlainLabel(option.label || "Option");
      if (option.next_question_id) {
        lines.push(`- ${label} -> ${option.next_question_id}`);
      } else if (option.result_id) {
        lines.push(`- ${label} -> ${option.result_id}`);
      } else if (option.end_flow) {
        lines.push(`- ${label} -> end-of-questionnaire`);
        hasEnd = true;
      }
    }
    lines.push("");
  }

  for (const result of flow.results ?? []) {
    const title = safePlainLabel(result.title || "Outcome");
    lines.push(`Outcome: ${title}${result.id ? ` [${result.id}]` : ""}`);
  }

  if (hasEnd) {
    lines.push("Outcome: End of questionnaire [end-of-questionnaire]");
  }

  return lines.join("\n").trim();
}

export function getServiceVisualisationText(service: SmartAnswerVisualisationSource): string {
  const text = typeof service.smart_answer_text === "string" ? service.smart_answer_text.trim() : "";
  if (text) return text;
  return smartAnswerFlowToPlainText(service.smart_answer_flow);
}

export function hasSmartAnswerVisualisation(service: SmartAnswerVisualisationSource): boolean {
  return getServiceVisualisationText(service).length > 0;
}
