"use server";

import { z } from "zod";
import { createPublicClient, isPublicSupabaseConfigured } from "@/lib/supabase/public";
import { verifyTurnstileToken } from "@/lib/turnstile";

function sanitizePagePath(raw: string): string {
  const value = raw.trim();
  if (value.startsWith("/") && !value.startsWith("//") && value.length <= 2048) {
    return value;
  }
  return "/unknown";
}

const reportProblemSchema = z.object({
  doing: z.string().trim().min(1, "Enter what you were doing.").max(4000, "Description must be 4,000 characters or less."),
  wrong: z.string().trim().min(1, "Enter what went wrong.").max(4000, "Description must be 4,000 characters or less."),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.").max(320)]),
  pagePath: z.string().min(1).max(2048),
});

const generalFeedbackSchema = z.object({
  feedbackText: z.string().trim().min(1, "Enter your feedback on how we can improve this website.").max(1200, "Feedback must be 1,200 characters or less."),
  fullName: z.string().trim().max(300, "Name must be 300 characters or less."),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.").max(320)]),
});

/**
 * ACTION 1: Report a problem on a specific page
 * Used by: components/govuk/ReportProblem.tsx
 */
export async function handleFeedbackSubmission(formData: FormData, turnstileToken: string) {
  const isValid = await verifyTurnstileToken(turnstileToken || "");
  if (!isValid) {
    return { success: false, error: "We could not verify the security check. Please refresh the page and try again." };
  }

  const parsed = reportProblemSchema.safeParse({
    doing: String(formData.get("doing") || ""),
    wrong: String(formData.get("wrong") || ""),
    email: String(formData.get("email") || "").trim(),
    pagePath: sanitizePagePath(String(formData.get("page_path") || "/unknown")),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check your feedback entries and try again." };
  }

  if (!isPublicSupabaseConfigured()) {
    console.error("CONFIG ERROR: Supabase credentials missing");
    return { success: false, error: "We are currently unable to save feedback. Please try again later." };
  }

  try {
    // Generate ID server-side so we never need SELECT privileges after INSERT under RLS.
    const recordId = crypto.randomUUID();
    const supabase = createPublicClient();

    const { error } = await supabase.from("citizen_feedback").insert([
      {
        id: recordId,
        what_were_you_doing: parsed.data.doing,
        what_went_wrong: parsed.data.wrong,
        email_address: parsed.data.email || null,
        page_path: parsed.data.pagePath,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Database error (citizen_feedback):", error.code);
      return { success: false, error: "We could not save your feedback right now. Please try again later." };
    }

    return { success: true, recordId };
  } catch (err) {
    console.error("Unexpected error in handleFeedbackSubmission:", err instanceof Error ? err.message : err);
    return { success: false, error: "Something went wrong. Please try again later." };
  }
}

/**
 * ACTION 2: General feedback from /feedback page
 * Used by: app/feedback/page.tsx
 */
export async function handleGeneralFeedback(formData: FormData, turnstileToken: string) {
  const isValid = await verifyTurnstileToken(turnstileToken || "");
  if (!isValid) {
    return { success: false, error: "We could not verify the security check. Please refresh the page and try again." };
  }

  const rawText = String(formData.get("feedback_text") || "");
  if (rawText.length > 1200) {
    const excess = rawText.length - 1200;
    return { success: false, error: `Feedback must be 1,200 characters or less. Please remove ${excess} characters.` };
  }

  const parsed = generalFeedbackSchema.safeParse({
    feedbackText: rawText,
    fullName: String(formData.get("full_name") || ""),
    email: String(formData.get("email") || "").trim(),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check your feedback entries and try again." };
  }

  if (!isPublicSupabaseConfigured()) {
    console.error("CONFIG ERROR: Supabase credentials missing");
    return { success: false, error: "We are currently unable to save feedback. Please try again later." };
  }

  try {
    const recordId = crypto.randomUUID();
    const supabase = createPublicClient();

    const { error } = await supabase.from("general_feedback").insert([
      {
        id: recordId,
        feedback_text: parsed.data.feedbackText,
        full_name: parsed.data.fullName || null,
        email_address: parsed.data.email || null,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Database error (general_feedback):", error.code);
      return { success: false, error: "We could not save your feedback right now. Please try again later." };
    }

    return { success: true, recordId };
  } catch (err) {
    console.error("Unexpected error in handleGeneralFeedback:", err instanceof Error ? err.message : err);
    return { success: false, error: "Something went wrong. Please try again later." };
  }
}
