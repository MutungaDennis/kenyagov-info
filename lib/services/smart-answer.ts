import type {
  SmartAnswerFlow,
  SmartAnswerNode,
  SmartAnswerOption,
  SmartAnswerResult,
} from "@/components/admin/services/types";

export type SmartAnswerHistoryEntry = {
  question: SmartAnswerNode;
  option: SmartAnswerOption;
};

export type SmartAnswerResolution =
  | { kind: "question"; question: SmartAnswerNode; history: SmartAnswerHistoryEntry[] }
  | { kind: "result"; result: SmartAnswerResult; history: SmartAnswerHistoryEntry[] }
  | { kind: "invalid" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validateSmartAnswerFlow(value: unknown): string | null {
  if (!isRecord(value)) return "Add a Smart Answer flow.";
  const questions = value.questions;
  const results = value.results;
  if (!Array.isArray(questions) || !Array.isArray(results)) return "Smart Answer needs questions and results.";
  if (questions.length === 0 || questions.length > 100) return "Add between 1 and 100 questions.";
  if (results.length === 0 || results.length > 100) return "Add at least one result.";

  const questionIds = new Set<string>();
  const questionSlugs = new Set<string>();
  const destinations: Array<{ nextQuestionId?: string; resultId?: string }> = [];
  for (const questionValue of questions as unknown[]) {
    if (!isRecord(questionValue)) return "Each question must be an object.";
    const id = questionValue.id;
    const slug = questionValue.slug;
    const questionText = questionValue.question_text;
    const options = questionValue.options;
    if (typeof id !== "string" || !id.trim() || id.length > 120 || questionIds.has(id)) return "Each question needs a unique ID.";
    questionIds.add(id);
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || questionSlugs.has(slug)) return "Each question needs a unique URL slug using lowercase letters, numbers and hyphens.";
    questionSlugs.add(slug);
    if (typeof questionText !== "string" || !questionText.trim() || questionText.length > 500) return "Each question needs text (up to 500 characters).";
    if (questionValue.type !== "radio" || !Array.isArray(options) || options.length < 2 || options.length > 15) return "Each question needs 2 to 15 radio options.";
    const optionValues = new Set<string>();
    for (const optionValue of options as unknown[]) {
      if (!isRecord(optionValue)) return "Each option must be an object.";
      const label = optionValue.label;
      const optionSlug = optionValue.value;
      const nextQuestionId = optionValue.next_question_id;
      const resultId = optionValue.result_id;
      if (typeof label !== "string" || !label.trim() || label.length > 200) return "Each option needs a label (up to 200 characters).";
      if (typeof optionSlug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(optionSlug) || optionValues.has(optionSlug)) return "Each option needs a unique URL value using lowercase letters, numbers and hyphens.";
      optionValues.add(optionSlug);
      const hasQuestion = typeof nextQuestionId === "string" && Boolean(nextQuestionId.trim());
      const hasResult = typeof resultId === "string" && Boolean(resultId.trim());
      if (hasQuestion === hasResult) return "Each option must link to exactly one next question or result.";
      if (hasQuestion && (nextQuestionId as string).length > 120) return "Question destination IDs must be 120 characters or fewer.";
      if (hasResult && (resultId as string).length > 120) return "Result destination IDs must be 120 characters or fewer.";
      destinations.push({
        ...(hasQuestion ? { nextQuestionId: nextQuestionId as string } : {}),
        ...(hasResult ? { resultId: resultId as string } : {}),
      });
    }
  }

  const resultIds = new Set<string>();
  for (const resultValue of results as unknown[]) {
    if (!isRecord(resultValue)) return "Each result must be an object.";
    const id = resultValue.id;
    const title = resultValue.title;
    const content = resultValue.content;
    const feeSummary = resultValue.fee_summary;
    const documents = resultValue.documents_required;
    const warning = resultValue.warning_text;
    const officialUrl = resultValue.official_url;
    if (typeof id !== "string" || !id.trim() || id.length > 120 || resultIds.has(id) || questionIds.has(id)) return "Each result needs a unique ID.";
    resultIds.add(id);
    if (typeof title !== "string" || !title.trim() || title.length > 200) return "Each result needs a title (up to 200 characters).";
    if (typeof content !== "string" || !content.trim() || content.length > 20000) return "Each result needs content (up to 20,000 characters).";
    if (typeof feeSummary !== "string" || feeSummary.length > 1000) return "Fee summaries must be 1,000 characters or fewer.";
    if (!Array.isArray(documents) || documents.length > 50 || documents.some((item) => typeof item !== "string" || item.length > 500)) return "Check the result document list.";
    if (warning !== undefined && (typeof warning !== "string" || warning.length > 3000)) return "Warnings must be 3,000 characters or fewer.";
    if (typeof officialUrl !== "string" || officialUrl.length > 2048) return "Each result needs a valid official URL.";
    try {
      const url = new URL(officialUrl);
      if (!["http:", "https:"].includes(url.protocol)) return "Each result needs an official HTTP or HTTPS URL.";
    } catch {
      return "Each result needs a valid official URL.";
    }
  }

  for (const destination of destinations) {
    if (destination.nextQuestionId && !questionIds.has(destination.nextQuestionId)) return "An option points to a question that no longer exists.";
    if (destination.resultId && !resultIds.has(destination.resultId)) return "An option points to a result that no longer exists.";
  }
  return null;
}

export function normalizeSmartAnswerFlow(value: unknown): SmartAnswerFlow {
  const flow = value as SmartAnswerFlow;
  return {
    questions: flow.questions.map((question) => ({
      id: question.id,
      question_text: question.question_text.trim(),
      slug: question.slug,
      type: "radio",
      options: question.options.map((option) => ({
        label: option.label.trim(),
        value: option.value,
        ...(option.next_question_id ? { next_question_id: option.next_question_id } : {}),
        ...(option.result_id ? { result_id: option.result_id } : {}),
      })),
    })),
    results: flow.results.map((result) => ({
      id: result.id,
      title: result.title.trim(),
      content: result.content.trim(),
      fee_summary: result.fee_summary.trim(),
      documents_required: result.documents_required.map((document) => document.trim()),
      ...(result.warning_text?.trim() ? { warning_text: result.warning_text.trim() } : {}),
      official_url: result.official_url.trim(),
    })),
  };
}

export function resolveSmartAnswerRoute(
  flow: SmartAnswerFlow,
  values: string[],
): SmartAnswerResolution {
  const questions = new Map(flow.questions.map((question) => [question.id, question]));
  const results = new Map(flow.results.map((result) => [result.id, result]));
  let question = flow.questions[0];
  const history: SmartAnswerHistoryEntry[] = [];

  if (!question) return { kind: "invalid" };

  for (let index = 0; index < values.length; index += 1) {
    const option = question.options.find((item) => item.value === values[index]);
    if (!option) return { kind: "invalid" };
    history.push({ question, option });

    if (option.result_id) {
      const result = results.get(option.result_id);
      return result && index === values.length - 1
        ? { kind: "result", result, history }
        : { kind: "invalid" };
    }

    const nextQuestion = option.next_question_id
      ? questions.get(option.next_question_id)
      : undefined;
    if (!nextQuestion) return { kind: "invalid" };
    question = nextQuestion;
  }

  return { kind: "question", question, history };
}
