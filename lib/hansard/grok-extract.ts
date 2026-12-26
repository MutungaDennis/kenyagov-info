import { z } from "zod";
import {
  createGeminiInteraction,
  DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  GeminiApiError,
  getGeminiModel,
  getGeminiThinkingLevel,
} from "@/lib/gemini/interactions";
import { HANSARD_SYSTEM_PROMPT } from "./grok-prompt";

export class GeminiExtractionError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "GeminiExtractionError";
  }
}

/** @deprecated Use `GeminiExtractionError`. */
export const GrokExtractionError = GeminiExtractionError;

const optionalText = z.string().nullish();
const extractedSchema = z.object({
  contributions: z.array(
    z.object({
      order: z.number().optional(),
      type: z
        .enum(["spoken", "members", "procedural", "header", "mini-header"])
        .optional(),
      speakerName: optionalText,
      speech: z.string(),
      speakerTitle: optionalText,
      constituency: optionalText,
      party: optionalText,
      role: optionalText,
      startTime: optionalText,
      sectionHeader: optionalText,
    }),
  ),
  suggestedTopics: z
    .array(z.string())
    .nullish()
    .transform((value) => value || []),
  editorialSummary: optionalText.transform((value) => value || ""),
});

const HANSARD_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    contributions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          order: { type: "number" },
          type: {
            type: "string",
            enum: ["spoken", "members", "procedural", "header", "mini-header"],
          },
          speakerName: { type: ["string", "null"] },
          speech: { type: "string" },
          speakerTitle: { type: ["string", "null"] },
          constituency: { type: ["string", "null"] },
          party: { type: ["string", "null"] },
          role: { type: ["string", "null"] },
          startTime: { type: ["string", "null"] },
          sectionHeader: { type: ["string", "null"] },
        },
        required: ["speech"],
      },
    },
    suggestedTopics: {
      type: ["array", "null"],
      items: { type: "string" },
    },
    editorialSummary: { type: ["string", "null"] },
  },
  required: ["contributions"],
};

type Contribution = {
  order: number;
  type?: "spoken" | "members" | "procedural" | "header" | "mini-header";
  speakerName: string;
  speakerTitle?: string;
  constituency?: string;
  party?: string;
  role?: string;
  speech: string;
  startTime?: string;
  sectionHeader?: string;
  supabaseLeaderId?: string;
  matchStatus?: "linked" | "ambiguous" | "unmatched" | "skip";
};

export function chunkText(text: string, maxChars = 45000): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxChars) {
    let cut = remaining.lastIndexOf("\n\n", maxChars);
    if (cut < maxChars * 0.5) {
      cut = remaining.lastIndexOf("\n", maxChars);
    }
    if (cut < maxChars * 0.4) cut = maxChars;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

function parseGeminiJson(content: string): unknown {
  const source = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(source);
  } catch {
    throw new GeminiExtractionError(
      "Gemini returned incomplete or invalid JSON. Try a shorter passage; your editor content has not been changed.",
      502,
    );
  }
}

async function structureChunkWithGemini(
  text: string,
  houseType: string,
  chunkIndex: number,
  totalChunks: number,
): Promise<{
  contributions: Contribution[];
  suggestedTopics?: string[];
  editorialSummary?: string;
  model: string;
}> {
  const model = getGeminiModel(["HANSARD_GEMINI_MODEL"]);
  const thinkingLevel = getGeminiThinkingLevel(
    ["HANSARD_GEMINI_THINKING_LEVEL"],
    "low",
  );
  const chunkNote =
    totalChunks > 1
      ? `\n\nThis is chunk ${chunkIndex + 1} of ${totalChunks}. Extract only contributions present in this chunk. Number orders from 1 within this chunk.`
      : "";

  let content: string;
  try {
    const result = await createGeminiInteraction({
      model,
      systemInstruction: HANSARD_SYSTEM_PROMPT,
      input: `House: ${houseType}${chunkNote}\n\nHansard content (pasted text — ignore disclaimers and boilerplate):\n\n${text}`,
      thinkingLevel,
      maxOutputTokens: DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
      responseFormat: {
        type: "text",
        mime_type: "application/json",
        schema: HANSARD_RESPONSE_SCHEMA,
      },
      timeoutMs: 120_000,
      store: false,
      label: "Gemini",
    });
    content = result.text;
  } catch (error) {
    if (error instanceof GeminiApiError) {
      throw new GeminiExtractionError(error.message, error.status);
    }
    throw error;
  }

  const validated = extractedSchema.safeParse(parseGeminiJson(content));
  if (!validated.success) {
    throw new GeminiExtractionError(
      "Gemini returned an unexpected extraction format. Try again with a shorter passage.",
      502,
    );
  }
  const parsed = validated.data;

  const contributions = parsed.contributions.map((c, i) => {
    let type = (c.type as Contribution["type"]) || "spoken";
    let speakerName = String(c.speakerName || "").trim();
    if (
      type === "members" ||
      /^hon\.?\s*members$/i.test(speakerName) ||
      /^members$/i.test(speakerName)
    ) {
      type = "members";
      speakerName = speakerName || "Hon. Members";
    }
    return {
      order: typeof c.order === "number" ? c.order : i + 1,
      type,
      speakerName: speakerName || "Unknown speaker",
      speakerTitle: c.speakerTitle ? String(c.speakerTitle) : undefined,
      constituency: c.constituency ? String(c.constituency) : undefined,
      party: c.party ? String(c.party) : undefined,
      role: c.role ? String(c.role) : undefined,
      speech: String(c.speech || "").trim(),
      startTime: c.startTime ? String(c.startTime) : undefined,
      sectionHeader: c.sectionHeader ? String(c.sectionHeader) : undefined,
    };
  });

  return {
    contributions,
    suggestedTopics: parsed.suggestedTopics,
    editorialSummary: parsed.editorialSummary,
    model,
  };
}

export async function structureWithGemini(
  markdownText: string,
  houseType: string,
): Promise<{
  contributions: Contribution[];
  suggestedTopics?: string[];
  editorialSummary?: string;
  chunksProcessed: number;
  model: string;
}> {
  const chunks = chunkText(markdownText.trim());
  const all: Contribution[] = [];
  const topics = new Set<string>();
  const summaryParts: string[] = [];
  let model = getGeminiModel(["HANSARD_GEMINI_MODEL"]);

  for (let i = 0; i < chunks.length; i++) {
    const part = await structureChunkWithGemini(
      chunks[i],
      houseType,
      i,
      chunks.length,
    );
    model = part.model;
    for (const c of part.contributions) {
      all.push(c);
    }
    for (const t of part.suggestedTopics || []) {
      if (t) topics.add(String(t));
    }
    if (part.editorialSummary) summaryParts.push(part.editorialSummary);
  }

  if (
    !all.some(
      (c) => c.type !== "header" && c.type !== "mini-header" && c.speech.trim(),
    )
  ) {
    throw new GeminiExtractionError(
      "Gemini returned no contributions from the pasted text",
      502,
    );
  }

  const contributions = all.map((c, i) => ({ ...c, order: i + 1 }));

  return {
    contributions,
    suggestedTopics: topics.size ? Array.from(topics) : undefined,
    editorialSummary: summaryParts.length ? summaryParts.join(" ") : undefined,
    chunksProcessed: chunks.length,
    model,
  };
}

/** @deprecated Use `structureWithGemini`. */
export const structureWithGrok = structureWithGemini;
