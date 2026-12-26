/**
 * Minimal, dependency-free client for the Gemini Interactions API (`v1`).
 *
 * Uses standard Web `fetch` + `AbortSignal.timeout` so it runs identically on
 * Cloudflare Workers (OpenNext) and Node.js without inflating the Worker bundle.
 */

export const GEMINI_INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1/interactions";
export const GEMINI_API_REVISION = "2026-05-20";
export const DEFAULT_GEMINI_MODEL = "gemini-helium";
/** Minimum recommended `max_output_tokens` for `gemini-helium` (shares 1M window with input & thinking). */
export const DEFAULT_GEMINI_MAX_OUTPUT_TOKENS = 32_768;

export const GEMINI_THINKING_LEVELS = [
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
] as const;
export type GeminiThinkingLevel = (typeof GEMINI_THINKING_LEVELS)[number];

export class GeminiApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "GeminiApiError";
  }
}

export function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || undefined;
}

export function getGeminiModel(
  overrideEnvNames: string[] = [],
  fallback: string = DEFAULT_GEMINI_MODEL,
): string {
  for (const name of [...overrideEnvNames, "GEMINI_MODEL"]) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return fallback;
}

export function getGeminiThinkingLevel(
  overrideEnvNames: string[] = [],
  fallback: GeminiThinkingLevel = "low",
): GeminiThinkingLevel {
  for (const name of [...overrideEnvNames, "GEMINI_THINKING_LEVEL"]) {
    const value = process.env[name]?.trim().toLowerCase();
    if (
      value &&
      (GEMINI_THINKING_LEVELS as readonly string[]).includes(value)
    ) {
      return value as GeminiThinkingLevel;
    }
  }
  return fallback;
}

type InteractionContentPart = {
  type?: string;
  text?: string;
};

type InteractionStep = {
  type?: string;
  content?: InteractionContentPart[];
};

export type GeminiInteractionResponse = {
  id?: string;
  status?: string;
  output_text?: string | null;
  steps?: InteractionStep[];
  error?: { message?: string; code?: string | number };
};

/**
 * Mirrors the SDK `interaction.output_text` helper: returns the concatenated
 * text from the trailing `model_output` step(s), falling back to `output_text`
 * if provided directly.
 */
export function extractInteractionOutputText(
  data: GeminiInteractionResponse,
): string {
  if (Array.isArray(data.steps) && data.steps.length > 0) {
    const trailingText: string[] = [];
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step?.type !== "model_output") {
        if (trailingText.length > 0) break;
        continue;
      }
      if (!Array.isArray(step.content)) continue;
      for (let j = step.content.length - 1; j >= 0; j--) {
        const part = step.content[j];
        if (part?.type === "text" && typeof part.text === "string") {
          trailingText.push(part.text);
        }
      }
    }
    if (trailingText.length > 0) {
      return trailingText.reverse().join("");
    }
  }
  return typeof data.output_text === "string" ? data.output_text : "";
}

export type CreateGeminiInteractionOptions = {
  input: string;
  systemInstruction?: string;
  model?: string;
  thinkingLevel?: GeminiThinkingLevel;
  maxOutputTokens?: number;
  responseFormat?: {
    type: "text";
    mime_type: "application/json" | "text/plain";
    schema?: Record<string, unknown>;
  };
  timeoutMs?: number;
  store?: boolean;
  /** Safe feature label used in error messages (e.g. "Gemini"). */
  label?: string;
};

export async function createGeminiInteraction(
  options: CreateGeminiInteractionOptions,
): Promise<{
  text: string;
  model: string;
  status: string;
  raw: GeminiInteractionResponse;
}> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new GeminiApiError(
      "GEMINI_API_KEY is not configured on the server.",
      500,
    );
  }

  const model = options.model || getGeminiModel();
  const maxOutputTokens = Math.max(
    options.maxOutputTokens ?? DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
    DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  );
  const label = options.label || "Gemini";

  // Note: Do NOT send deprecated sampling params (temperature, top_p, top_k)
  // — `top_k` returns HTTP 400 on the Interactions API and `temperature`/`top_p` are ignored.
  const body: Record<string, unknown> = {
    model,
    input: options.input,
    store: options.store ?? false,
    generation_config: {
      max_output_tokens: maxOutputTokens,
      ...(options.thinkingLevel
        ? { thinking_level: options.thinkingLevel }
        : {}),
    },
  };

  if (options.systemInstruction) {
    body.system_instruction = options.systemInstruction;
  }
  if (options.responseFormat) {
    body.response_format = options.responseFormat;
  }

  const res = await fetch(GEMINI_INTERACTIONS_ENDPOINT, {
    method: "POST",
    signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": GEMINI_API_REVISION,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const message =
      res.status === 429
        ? `${label} is rate-limited or out of API quota. Check your Google AI Studio account and try again.`
        : res.status === 401 || res.status === 403
          ? `${label} authentication failed. Check the server GEMINI_API_KEY and API permissions.`
          : `${label} could not process this passage. Check the configured model or try again shortly.`;
    throw new GeminiApiError(message, res.status === 429 ? 429 : 502);
  }

  const data = (await res.json()) as GeminiInteractionResponse;
  const status = data.status || "completed";

  if (status === "incomplete") {
    throw new GeminiApiError(
      `${label} reached its output limit. Paste a shorter passage; no partial extraction was loaded.`,
      502,
    );
  }
  if (status === "failed" || status === "cancelled") {
    throw new GeminiApiError(
      `${label} failed to complete this request. Try again shortly.`,
      502,
    );
  }

  const text = extractInteractionOutputText(data);
  if (!text) {
    throw new GeminiApiError(`${label} returned empty content.`, 502);
  }

  return { text, model, status, raw: data };
}
