"use client";

import Turnstile, { resetTurnstileForm } from "@/components/security/Turnstile";
import Link from "next/link";
import { useState, useTransition } from "react";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";
import { createSupportIntent } from "./actions";

type Frequency = "one_time" | "monthly" | "annual";

export default function SupportPage() {
  // Default to "monthly" to encourage recurring support
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [currency, setCurrency] = useState<"KES" | "USD">("KES");
  const [selectedTier, setSelectedTier] = useState<string>("100");
  const [customAmount, setCustomAmount] = useState<string>("");

  const [isPending, startTransition] = useTransition();
  const [submissionState, setSubmissionState] = useState<{
    success?: boolean;
    error?: string;
    checkoutUrl?: string;
  } | null>(null);

  const handleCurrencySwitch = (nextCurrency: "KES" | "USD") => {
    setCurrency(nextCurrency);
    setSelectedTier(nextCurrency === "KES" ? "100" : "5");
    setCustomAmount("");
  };

  const kesTiers = [
    { value: "10", label: "KES 10" },
    { value: "50", label: "KES 50" },
    { value: "100", label: "KES 100" },
    { value: "250", label: "KES 250" },
  ];

  // Matches The Guardian screenshot ($1, $2, $5, $10)
  const usdTiers = [
    { value: "1", label: "$1" },
    { value: "2", label: "$2" },
    { value: "5", label: "$5" },
    { value: "10", label: "$10" },
  ];

  const activeTiers = currency === "KES" ? kesTiers : usdTiers;

  return (
    <>
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Support CitizenGuide.KE", href: "/support" },
        ]}
      />

      <div
        className="govuk-!-margin-top-6 govuk-!-margin-bottom-8"
        style={{
          maxWidth: "640px",
          marginLeft: "auto",
          marginRight: "auto",
          position: "relative",
          zIndex: 5,
        }}
      >
        {submissionState?.error && (
          <div className="govuk-error-summary" role="alert">
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <p className="govuk-body govuk-!-text-colour-red">
                {submissionState.error}
              </p>
            </div>
          </div>
        )}

        {/* Guardian-style Centered Hero Pitch */}
        <div style={{ textAlign: "center" }} className="govuk-!-margin-bottom-6">
          <h1 className="govuk-heading-xl govuk-!-margin-bottom-3">
            Support clear, neutral civic guides
          </h1>
          <p className="govuk-body-l govuk-!-margin-bottom-2">
            We are not funded by political parties, government ministries, or
            foreign donor agendas — our readers support us.
          </p>
          <p className="govuk-body govuk-!-margin-bottom-0">
            No Google Ads. No paywalls. Choose an option below.{" "}
            {frequency !== "one_time" && <strong>Cancel anytime.</strong>}
          </p>
        </div>

        {/* Segmented Frequency Bar (Removed role="radiogroup" so GOV.UK JS doesn't block clicks) */}
        <div
          className="govuk-!-margin-bottom-4"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            border: "2px solid #0b0c0c",
          }}
        >
          {(
            [
              { id: "one_time", label: "One-time" },
              { id: "monthly", label: "Monthly" },
              { id: "annual", label: "Annual" },
            ] as const
          ).map((item, idx) => {
            const active = frequency === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFrequency(item.id)}
                className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-0"
                style={{
                  padding: "12px 8px",
                  border: "none",
                  borderRight: idx < 2 ? "2px solid #0b0c0c" : "none",
                  backgroundColor: active ? "#1d70b8" : "#f3f2f1",
                  color: active ? "#ffffff" : "#0b0c0c",
                  cursor: "pointer",
                  appearance: "none",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        {/* Main Centered Support Card (Guardian Box + GOV.UK Surface & Borders) */}
        <form
          onSubmit={(e) => e.preventDefault()}
          noValidate
          style={{
            backgroundColor: "#ffffff",
            border: "2px solid #0b0c0c",
            padding: "24px",
          }}
        >
          {/* Sync React state cleanly into FormData */}
          <input type="hidden" name="frequency" value={frequency} />
          <input type="hidden" name="support_tier" value={selectedTier} />

          {/* Currency Switcher inside the Box */}
          <div
            className="govuk-!-margin-bottom-4 govuk-!-padding-bottom-3"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid #b1b4b6",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <span className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-0">
              Select amount ({frequency === "one_time" ? "one-time" : frequency})
            </span>

            <div className="govuk-radios govuk-radios--inline govuk-radios--small">
              <div className="govuk-radios__item">
                <input
                  className="govuk-radios__input"
                  id="currency-kes"
                  name="currency"
                  type="radio"
                  value="KES"
                  checked={currency === "KES"}
                  onChange={() => handleCurrencySwitch("KES")}
                />
                <label
                  className="govuk-label govuk-radios__label"
                  htmlFor="currency-kes"
                >
                  KES
                </label>
              </div>
              <div className="govuk-radios__item">
                <input
                  className="govuk-radios__input"
                  id="currency-usd"
                  name="currency"
                  type="radio"
                  value="USD"
                  checked={currency === "USD"}
                  onChange={() => handleCurrencySwitch("USD")}
                />
                <label
                  className="govuk-label govuk-radios__label"
                  htmlFor="currency-usd"
                >
                  USD ($)
                </label>
              </div>
            </div>
          </div>

          {/* 2x2 Amount Selection Grid */}
          <div className="govuk-form-group govuk-!-margin-bottom-4">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "12px",
              }}
            >
              {activeTiers.map((tier) => {
                const isSelected = selectedTier === tier.value;
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => {
                      setSelectedTier(tier.value);
                      setCustomAmount("");
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "16px 12px",
                      border: isSelected
                        ? "3px solid #1d70b8"
                        : "2px solid #b1b4b6",
                      backgroundColor: isSelected ? "#f3f8fc" : "#ffffff",
                      boxShadow: isSelected
                        ? "inset 0 0 0 1px #1d70b8"
                        : "none",
                      color: "#0b0c0c",
                      cursor: "pointer",
                      textAlign: "center",
                      appearance: "none",
                    }}
                  >
                    <span className="govuk-!-font-weight-bold govuk-body-l govuk-!-margin-bottom-0">
                      {tier.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Other Amount Button */}
            <div className="govuk-!-margin-top-3">
              <button
                type="button"
                onClick={() => setSelectedTier("custom")}
                style={{
                  width: "100%",
                  padding: "12px",
                  border:
                    selectedTier === "custom"
                      ? "3px solid #1d70b8"
                      : "2px solid #b1b4b6",
                  backgroundColor:
                    selectedTier === "custom" ? "#f3f8fc" : "#ffffff",
                  color: "#0b0c0c",
                  cursor: "pointer",
                  appearance: "none",
                }}
              >
                <span className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-0">
                  Other amount
                </span>
              </button>
            </div>

            {/* Digits-only Input Drawer when "Other amount" is clicked */}
            {selectedTier === "custom" && (
              <div className="govuk-!-margin-top-3 govuk-!-padding-left-3 govuk-inset-text">
                <label
                  className="govuk-label govuk-!-font-weight-bold"
                  htmlFor="custom_amount"
                >
                  Enter amount ({currency})
                </label>
                <div className="govuk-hint govuk-!-font-size-16">
                  Enter whole numbers only (minimum{" "}
                  {currency === "KES" ? "KES 10" : "$1"}).
                </div>
                <div className="govuk-!-display-flex govuk-!-align-items-center">
                  <span className="govuk-body govuk-!-margin-right-2 govuk-!-font-weight-bold govuk-!-margin-bottom-0">
                    {currency === "KES" ? "KES" : "$"}
                  </span>
                  <input
                    className="govuk-input govuk-input--width-5"
                    id="custom_amount"
                    name="custom_amount"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={customAmount}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, "");
                      setCustomAmount(digitsOnly);
                    }}
                  />
                </div>
              </div>
            )}
          </div>
          {/* Supporter Contact Details */}
          <div className="govuk-form-group govuk-!-margin-bottom-4">
            <label
              className="govuk-label govuk-!-font-weight-bold"
              htmlFor="email"
            >
              Email address
            </label>
            <div
              id="email-support-hint"
              className="govuk-hint govuk-!-font-size-16"
            >
              For your payment receipt and confirmation.
            </div>
            <input
              className="govuk-input"
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-describedby="email-support-hint"
            />
          </div>

          <div className="govuk-form-group govuk-!-margin-bottom-4">
            <label
              className="govuk-label govuk-!-font-weight-bold"
              htmlFor="full_name"
            >
              Full name (optional)
            </label>
            <input
              className="govuk-input"
              id="full_name"
              name="full_name"
              type="text"
              autoComplete="name"
            />
          </div>

          <Turnstile />

          {/* Full-Width GOV.UK Primary Action Button */}
          <button
            type="submit"
            disabled={isPending}
            className="govuk-button govuk-!-width-full govuk-!-margin-top-2 govuk-!-margin-bottom-3"
            onClick={async (e) => {
              e.preventDefault();
              setSubmissionState(null);

              const currentForm = e.currentTarget.form;
              if (!currentForm) return;

              if (selectedTier === "custom" && !customAmount) {
                setSubmissionState({
                  error: "Please enter a valid whole number amount.",
                });
                return;
              }

              if (!currentForm.checkValidity()) {
                setSubmissionState({
                  error: "Please provide a valid email address to proceed.",
                });
                return;
              }

              const formData = new FormData(currentForm);
              const turnstileToken = formData.get(
                "cf-turnstile-response"
              ) as string;

              startTransition(async () => {
                const result = await createSupportIntent(
                  formData,
                  turnstileToken || ""
                );
                resetTurnstileForm(currentForm);
                if (result.success && result.checkoutUrl) {
                  window.location.href = result.checkoutUrl;
                } else {
                  setSubmissionState({
                    error:
                      result.error ||
                      "An unexpected configuration error occurred.",
                  });
                }
              });
            }}
          >
            {isPending ? "Processing..." : "Continue to checkout"}
          </button>

          {/* Payment Methods & Private Company Transparency Notice */}
          <div
            className="govuk-!-padding-top-3"
            style={{ borderTop: "1px solid #b1b4b6" }}
          >
            <p
              className="govuk-body-s govuk-!-margin-bottom-2"
              style={{ textAlign: "center" }}
            >
              Supported methods: <strong>M-Pesa</strong> &bull;{" "}
              <strong>Visa</strong> &bull; <strong>Mastercard</strong> &bull;{" "}
              <strong>PayPal</strong>
            </p>
            <p className="govuk-body-s govuk-!-text-colour-secondary govuk-!-margin-bottom-0">
              CitizenGuide.KE is operated by an independent private company, not
              a charity or government body. Voluntary contributions fund
              editorial research and ad-free hosting, are not tax-deductible,
              and do not grant equity or voting rights.
            </p>
          </div>
        </form>

        <p
          className="govuk-body-s govuk-!-margin-top-4"
          style={{ textAlign: "center" }}
        >
          <Link href="/" className="govuk-link">
            Return to CitizenGuide.KE home
          </Link>
        </p>
      </div>
    </>
  );
}
