"use server";

import { z } from "zod";
import { createServiceClient, hasServiceRoleKey } from "@/lib/supabase/service";
import { verifyTurnstileToken } from "@/lib/turnstile";

const supportSchema = z.object({
  frequency: z.enum(["one_time", "monthly", "annual"]).default("monthly"),
  tier: z.string().trim().min(1).max(32),
  customAmount: z.string().trim().max(32).optional(),
  currency: z.enum(["KES", "USD", "GBP", "EUR"]),
  email: z.string().trim().email("Enter a valid email address.").max(320),
  fullName: z.string().trim().max(300).optional(),
});

const ALLOWED_TIERS_BY_CURRENCY: Record<string, Set<string>> = {
  KES: new Set(["10", "50", "100", "250", "500", "1000", "2500", "5000"]),
  USD: new Set(["1", "2", "5", "10", "25", "50"]),
  GBP: new Set(["1", "2", "5", "10", "25", "50"]),
  EUR: new Set(["1", "2", "5", "10", "25", "50"]),
};

export async function createSupportIntent(
  formData: FormData,
  turnstileToken: string
) {
  const isValid = await verifyTurnstileToken(turnstileToken || "");
  if (!isValid) {
    return {
      success: false,
      error:
        "We could not verify the security check. Please refresh the page and try again.",
    };
  }

  const parsed = supportSchema.safeParse({
    frequency: String(formData.get("frequency") || "monthly"),
    tier: String(formData.get("support_tier") || ""),
    customAmount: String(formData.get("custom_amount") || ""),
    currency: String(formData.get("currency") || "KES").toUpperCase(),
    email: String(formData.get("email") || ""),
    fullName: String(formData.get("full_name") || ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Please check your support details and try again.",
    };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !hasServiceRoleKey()) {
    return {
      success: false,
      error:
        "Support payments are not available right now. Please try again later.",
    };
  }

  let finalAmountCents = 0;
  const allowedForCurrency = ALLOWED_TIERS_BY_CURRENCY[parsed.data.currency];

  if (parsed.data.tier === "custom") {
    const amount = Number(parsed.data.customAmount);
    const minAmount = parsed.data.currency === "KES" ? 10 : 1;

    if (!Number.isFinite(amount) || amount < minAmount || amount > 1_000_000) {
      return {
        success: false,
        error: `Please enter a valid amount (minimum ${parsed.data.currency} ${minAmount}).`,
      };
    }
    finalAmountCents = Math.round(amount * 100);
  } else if (allowedForCurrency?.has(parsed.data.tier)) {
    finalAmountCents = Number(parsed.data.tier) * 100;
  } else {
    return {
      success: false,
      error: "Please select a valid support tier for your chosen currency.",
    };
  }

  try {
    const supabaseAdmin = createServiceClient();

    const { data, error } = await supabaseAdmin
      .from("initiative_support_intents")
      .insert([
        {
          frequency: parsed.data.frequency,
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
      return {
        success: false,
        error:
          "Support payments are not available right now. Please try again later.",
      };
    }

    const checkoutUrl = `/support/checkout?intentId=${encodeURIComponent(
      String(data.id)
    )}`;
    return { success: true, checkoutUrl };
  } catch (err) {
    console.error(
      "createSupportIntent exception:",
      err instanceof Error ? err.message : err
    );
    return {
      success: false,
      error: "Something went wrong. Please try again later.",
    };
  }
}

export async function getSupportIntent(intentId: string) {
  const cleanId = String(intentId || "").trim();
  if (
    !cleanId ||
    cleanId.length > 100 ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !hasServiceRoleKey()
  ) {
    return null;
  }

  try {
    const supabaseAdmin = createServiceClient();
    const { data, error } = await supabaseAdmin
      .from("initiative_support_intents")
      .select(
        "id, frequency, amount_cents, currency, email_address, full_name, payment_status"
      )
      .eq("id", cleanId)
      .single();

    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}
