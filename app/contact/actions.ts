"use server";

import { z } from "zod";
import { createPublicClient, isPublicSupabaseConfigured } from "@/lib/supabase/public";
import { verifyTurnstileToken } from "@/lib/turnstile";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(300, "Name must be 300 characters or less."),
  email: z.string().trim().email("Enter a valid email address.").max(320, "Email must be 320 characters or less."),
  subject: z.string().trim().min(1, "Enter a subject for your message.").max(500, "Subject must be 500 characters or less."),
  message: z.string().trim().min(1, "Enter your message.").max(2000, "Your message must be 2,000 characters or less."),
});

export async function handleContactMessage(formData: FormData, turnstileToken: string) {
  const isValid = await verifyTurnstileToken(turnstileToken || "");
  if (!isValid) {
    return { success: false, error: "We could not verify the security check. Please refresh the page and try again." };
  }

  const rawMessage = String(formData.get("message") || "");
  if (rawMessage.length > 2000) {
    const excess = rawMessage.length - 2000;
    return { success: false, error: `Your message must be 2,000 characters or less. Please remove ${excess} characters.` };
  }

  const parsed = contactSchema.safeParse({
    name: String(formData.get("name") || ""),
    email: String(formData.get("email") || ""),
    subject: String(formData.get("subject") || ""),
    message: rawMessage,
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check your contact form entries and try again." };
  }

  if (!isPublicSupabaseConfigured()) {
    console.error("CONFIG ERROR: Supabase credentials missing");
    return { success: false, error: "We are currently unable to save your message. Please try again later." };
  }

  try {
    // Use the public client so RLS `public_insert` constraints are always enforced.
    const supabase = createPublicClient();
    const { error } = await supabase.from("contact_messages").insert([
      {
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
        phone: null,
        contact_type: "general_inquiry",
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Database insert error:", error.code);
      return { success: false, error: "We could not save your message right now. Please try again later." };
    }

    return { success: true };
  } catch (err) {
    console.error("Unexpected error in handleContactMessage:", err instanceof Error ? err.message : err);
    return { success: false, error: "Something went wrong. Please try again later." };
  }
}
