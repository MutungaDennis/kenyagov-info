import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-api";
import {
  createGeminiInteraction,
  DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  GeminiApiError,
  getGeminiModel,
  getGeminiThinkingLevel,
} from "@/lib/gemini/interactions";

let SYSTEM_PROMPT_CACHE: string | null = null;

async function getSystemPrompt(): Promise<string> {
  if (SYSTEM_PROMPT_CACHE) return SYSTEM_PROMPT_CACHE;
  try {
    const fs = await import(/* webpackIgnore: true */ "node:fs/promises");
    const path = await import(/* webpackIgnore: true */ "node:path");
    SYSTEM_PROMPT_CACHE = await fs.readFile(
      path.join(process.cwd(), "public/data/services-system-prompt.txt"),
      "utf8",
    );
    return SYSTEM_PROMPT_CACHE;
  } catch {
    /* CF */
  }
  try {
    const origin = (
      process.env.NEXT_PUBLIC_SITE_URL || "https://www.citizenguide.ke"
    ).replace(/\/$/, "");
    const res = await fetch(`${origin}/data/services-system-prompt.txt`);
    if (res.ok) {
      SYSTEM_PROMPT_CACHE = await res.text();
      return SYSTEM_PROMPT_CACHE;
    }
  } catch {
    /* ignore */
  }
  SYSTEM_PROMPT_CACHE =
    "Return JSON for a Kenyan GOV.UK-style service guide with title, summary, steps, portals, etc.";
  return SYSTEM_PROMPT_CACHE;
}

function repairJson(content: string): unknown {
  let s = content.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  try {
    return JSON.parse(s);
  } catch {
    /* slice */
  }
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1));
  throw new Error("Gemini response was not valid JSON");
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const text = String(body.text || "").trim();
    const hintTitle = String(body.title || "").trim();
    const hintPortalUrl = String(body.portalUrl || "").trim();

    if (text.length < 80) {
      return NextResponse.json(
        {
          success: false,
          error: "Paste more of the official guidance (min ~80 characters)",
        },
        { status: 400 },
      );
    }

    const model = getGeminiModel([
      "SERVICES_GEMINI_MODEL",
      "LEGISLATION_GEMINI_MODEL",
      "CONSTITUTION_GEMINI_MODEL",
      "HANSARD_GEMINI_MODEL",
    ]);
    const thinkingLevel = getGeminiThinkingLevel(
      ["SERVICES_GEMINI_THINKING_LEVEL"],
      "low",
    );

    const userParts = [
      "Structure this Kenyan government service guidance into the JSON schema.",
      hintTitle ? `Preferred title hint: ${hintTitle}` : "",
      hintPortalUrl ? `Known transaction portal URL: ${hintPortalUrl}` : "",
      "",
      "--- PASTED TEXT ---",
      text.slice(0, 120000),
    ]
      .filter(Boolean)
      .join("\n");

    const { text: content } = await createGeminiInteraction({
      model,
      systemInstruction: await getSystemPrompt(),
      input: userParts,
      thinkingLevel,
      maxOutputTokens: DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
      responseFormat: {
        type: "text",
        mime_type: "application/json",
      },
      timeoutMs: 120_000,
      store: false,
      label: "Gemini",
    });

    const structured = repairJson(content) as Record<string, unknown>;
    return NextResponse.json({ success: true, structured, model });
  } catch (err) {
    console.error("[services process]", err);
    if (err instanceof GeminiApiError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.status },
      );
    }
    const isTimeout =
      err instanceof Error && ["TimeoutError", "AbortError"].includes(err.name);
    return NextResponse.json(
      {
        success: false,
        error: isTimeout
          ? "Gemini took too long. Try a shorter passage."
          : err instanceof Error
            ? err.message
            : "Process failed",
      },
      { status: isTimeout ? 504 : 500 },
    );
  }
}
