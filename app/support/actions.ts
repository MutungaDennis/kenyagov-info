"use server";

import { z } from "zod";
import { createServiceClient, hasServiceRoleKey } from "@/lib/supabase/service";
import { verifyTurnstileToken } from "@/lib/turnstile";

const supportSchema = z.object({
  tier: z.string().trim().min(1).max(32),
  customAmount: z.string().trim().max(32).optional(),
  currency: z.enum(["KES", "USD", "GBP", "EUR"]),
  email: z.string().trim().email("Enter a valid email address.").max(320),
  fullName: z.string().trim().max(300).optional(),
});

const ALLOWED_FIXED_TIERS = new Set(["100", "250", "500", "1000", "2500", "5000", "5", "10", "25", "50"]);

export async function createSupportIntent(formData: FormData, turnstileToken: string) {
  const isValid = await verifyTurnstileToken(turnstileToken || "");
  if (!isValid) {
    return { success: false, error: "We could not verify the security check. Please refresh the page and try again." };
  }

  const parsed = supportSchema.safeParse({
    tier: String(formData.get("support_tier") || ""),
    customAmount: String(formData.get("custom_amount") || ""),
    currency: String(formData.get("currency") || "KES").toUpperCase(),
    email: String(formData.get("email") || ""),
    fullName: String(formData.get("full_name") || ""),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Please check your support details and try again." };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !hasServiceRoleKey()) {
    return { success: false, error: "Support payments are not available right now. Please try again later." };
  }

  // Determine final transactional amount strictly from validated inputs.
  let finalAmountCents = 0;
  if (parsed.data.tier === "custom") {
    const amount = Number(parsed.data.customAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      return { success: false, error: "Please enter a valid support amount." };
    }
    finalAmountCents = Math.round(amount * 100);
  } else if (ALLOWED_FIXED_TIERS.has(parsed.data.tier)) {
    finalAmountCents = Number(parsed.data.tier) * 100;
  } else {
    return { success: false, error: "Please select a valid support tier." };
  }

  try {
    const supabaseAdmin = createServiceClient();

    const { data, error } = await supabaseAdmin
      .from("initiative_support_intents")
      .insert([
        {
          amount_cents: finalAmountCents,
          currency: parsed.data.currency,
          support_tier: parsed.data.tier,
          email_address: parsed.data.email,
          full_name: parsed.data.fullName || null,
          payment_status: "pending",
        },
      ])
      .select("id")
      .single();

    if (error || !data?.id) {
      console.error("createSupportIntent error:", error?.code);
      return { success: false, error: "Support payments are not available right now. Please try again later." };
    }

    const mockCheckoutUrl = `/support/checkout-mock?intentId=${encodeURIComponent(String(data.id))}`;
    return { success: true, checkoutUrl: mockCheckoutUrl };
  } catch (err) {
    console.error("createSupportIntent exception:", err instanceof Error ? err.message : err);
    return { success: false, error: "Something went wrong. Please try again later." };
  }
}
