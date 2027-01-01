"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import GovUKBreadcrumbs from "@/components/govuk/Breadcrumbs";

type SupportIntent = {
  id: string;
  frequency: "one_time" | "monthly" | "annual";
  amount_cents: number;
  currency: string;
  email_address: string;
  full_name: string | null;
  payment_status: string;
};

type PaymentMethod = "mpesa" | "card" | "paypal";

export default function CheckoutClient({ intent }: { intent: SupportIntent }) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");
  const [mpesaPhone, setMpesaPhone] = useState<string>("");
  const [emailConfirm, setEmailConfirm] = useState<string>(intent.email_address);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const amountValue = intent.amount_cents / 100;
  const formattedAmount =
    intent.currency === "KES"
      ? `KES ${amountValue.toLocaleString()}`
      : `$${amountValue.toLocaleString()}`;

  const frequencySuffix =
    intent.frequency === "monthly"
      ? "/month"
      : intent.frequency === "annual"
      ? "/year"
      : " (one-time)";

  const payButtonLabel =
    intent.frequency === "monthly"
      ? `Pay ${formattedAmount} per month`
      : intent.frequency === "annual"
      ? `Pay ${formattedAmount} per year`
      : `Pay ${formattedAmount}`;

  return (
    <>
      <GovUKBreadcrumbs
        items={[
          { text: "Home", href: "/" },
          { text: "Support CitizenGuide.KE", href: "/support" },
          { text: "Checkout", href: "/support/checkout" },
        ]}
      />

      <div
        className="govuk-!-margin-top-4 govuk-!-margin-bottom-8"
        style={{ maxWidth: "520px", marginLeft: "auto", marginRight: "auto" }}
      >
        <p
          className="govuk-body-s govuk-!-font-weight-bold govuk-!-margin-bottom-3"
          style={{ textAlign: "center" }}
        >
          Secure checkout
        </p>

        {errorMsg && (
          <div className="govuk-error-summary govuk-!-margin-bottom-4" role="alert">
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <p className="govuk-body-s govuk-!-text-colour-red govuk-!-margin-bottom-0">
                {errorMsg}
              </p>
            </div>
          </div>
        )}

        {/* CARD 1: "Your support" Summary Box (Guardian Top Card) */}
        <div
          className="govuk-!-margin-bottom-4"
          style={{
            backgroundColor: "#ffffff",
            border: "2px solid #0b0c0c",
            padding: "20px",
          }}
        >
          <div
            className="govuk-!-margin-bottom-3"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h1 className="govuk-heading-m govuk-!-margin-bottom-0">
              Your support
            </h1>
            <Link
              href="/support"
              className="govuk-link govuk-body-s govuk-!-font-weight-bold govuk-!-margin-bottom-0"
            >
              Change
            </Link>
          </div>

          {/* Collapsed-by-default "View details" Accordion */}
          <details className="govuk-details govuk-!-margin-bottom-3">
            <summary className="govuk-details__summary">
              <span className="govuk-details__summary-text">View details</span>
            </summary>
            <div className="govuk-details__text">
              <ul className="govuk-list govuk-list--bullet govuk-body-s govuk-!-margin-bottom-0">
                <li>
                  Directly funds editorial research and plain-language parsing
                  of Kenyan laws and Gazette notices
                </li>
                <li>
                  Keeps CitizenGuide.KE 100% free of Google Ads and paywalls
                </li>
                <li>
                  Supports independent, neutral public information with zero
                  political or donor influence
                </li>
              </ul>
            </div>
          </details>

          {/* Total Row */}
          <div
            className="govuk-!-padding-top-3"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              borderTop: "1px solid #b1b4b6",
            }}
          >
            <span className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-0">
              Total
            </span>
            <span className="govuk-body-l govuk-!-font-weight-bold govuk-!-margin-bottom-0">
              {formattedAmount}
              <span className="govuk-body-s govuk-!-font-weight-regular">
                {frequencySuffix}
              </span>
            </span>
          </div>

          {intent.frequency !== "one_time" && (
            <div
              className="govuk-!-margin-top-3 govuk-!-padding-2"
              style={{
                backgroundColor: "#f3f2f1",
                borderLeft: "4px solid #1d70b8",
              }}
            >
              <p className="govuk-body-s govuk-!-margin-bottom-0">
                Auto-renews every{" "}
                {intent.frequency === "monthly" ? "month" : "year"} until you
                cancel. You can cancel or change your support anytime.
              </p>
            </div>
          )}
        </div>
        {/* CARD 2: Details & Payment Method (Guardian Bottom Card) */}
        <form
          onSubmit={(e) => e.preventDefault()}
          noValidate
          style={{
            backgroundColor: "#ffffff",
            border: "2px solid #0b0c0c",
            padding: "20px",
          }}
        >
          {/* Section 1: Your details */}
          <h2 className="govuk-heading-m govuk-!-margin-bottom-3">
            1. Your details
          </h2>

          <div className="govuk-form-group govuk-!-margin-bottom-3">
            <label
              className="govuk-label govuk-!-font-weight-bold govuk-!-font-size-16"
              htmlFor="checkout-email"
            >
              Email address
            </label>
            <input
              className="govuk-input"
              id="checkout-email"
              type="email"
              value={emailConfirm}
              onChange={(e) => setEmailConfirm(e.target.value)}
              required
            />
          </div>

          {intent.full_name && (
            <div className="govuk-form-group govuk-!-margin-bottom-4">
              <label
                className="govuk-label govuk-!-font-weight-bold govuk-!-font-size-16"
                htmlFor="checkout-name"
              >
                Full name
              </label>
              <input
                className="govuk-input"
                id="checkout-name"
                type="text"
                defaultValue={intent.full_name}
                readOnly
                style={{ backgroundColor: "#f3f2f1" }}
              />
            </div>
          )}

          <hr
            className="govuk-section-break govuk-section-break--m govuk-section-break--visible"
            style={{ marginTop: "20px", marginBottom: "20px" }}
          />

          {/* Section 2: Payment method */}
          <h2 className="govuk-heading-m govuk-!-margin-bottom-3">
            2. Payment method
          </h2>

          <div
            className="govuk-!-margin-bottom-4"
            style={{ display: "flex", flexDirection: "column", gap: "10px" }}
          >
            {(
              [
                {
                  id: "mpesa",
                  title: "M-Pesa (STK Push)",
                  badge: "Safaricom / Airtel",
                },
                {
                  id: "card",
                  title: "Credit / Debit card",
                  badge: "Visa • Mastercard",
                },
                {
                  id: "paypal",
                  title: "PayPal",
                  badge: "International & KES",
                },
              ] as const
            ).map((method) => {
              const selected = paymentMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(method.id);
                    setErrorMsg(null);
                  }}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                    padding: "12px 14px",
                    border: selected
                      ? "3px solid #1d70b8"
                      : "2px solid #b1b4b6",
                    backgroundColor: selected ? "#f3f8fc" : "#ffffff",
                    color: "#0b0c0c",
                    cursor: "pointer",
                    textAlign: "left",
                    appearance: "none",
                  }}
                >
                  <span className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-0">
                    {method.title}
                  </span>
                  <span className="govuk-body-s govuk-!-text-colour-secondary govuk-!-margin-bottom-0">
                    {method.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* M-Pesa Phone Input Drawer */}
          {paymentMethod === "mpesa" && (
            <div
              className="govuk-!-margin-bottom-4 govuk-!-padding-3"
              style={{
                backgroundColor: "#f3f2f1",
                borderLeft: "4px solid #00703c",
              }}
            >
              <label
                className="govuk-label govuk-!-font-weight-bold govuk-!-font-size-16"
                htmlFor="mpesa-phone"
              >
                M-Pesa phone number
              </label>
              <div className="govuk-hint govuk-!-font-size-14 govuk-!-margin-bottom-2">
                Enter your Safaricom number (e.g. 0712345678). You will receive
                an M-Pesa PIN prompt on your phone.
              </div>
              <input
                className="govuk-input govuk-input--width-10"
                id="mpesa-phone"
                type="tel"
                inputMode="numeric"
                placeholder="0712345678"
                maxLength={12}
                value={mpesaPhone}
                onChange={(e) =>
                  setMpesaPhone(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>
          )}

          {/* Recurring / Payment Terms Box (Guardian style) */}
          <div
            className="govuk-!-margin-bottom-4 govuk-!-padding-2"
            style={{
              backgroundColor: "#f3f2f1",
              border: "1px solid #b1b4b6",
            }}
          >
            <p
              className="govuk-body-s govuk-!-margin-bottom-0"
              style={{ fontSize: "13px", lineHeight: 1.4 }}
            >
              {intent.frequency === "one_time"
                ? `You are making a single, one-time contribution of ${formattedAmount}.`
                : `By proceeding, you authorize recurring payments of ${formattedAmount} (${intent.frequency}) until you cancel. You can cancel or adjust your support anytime via your email receipt link.`}
            </p>
          </div>

          {/* Primary Pay Button */}
          <button
            type="submit"
            disabled={isPending}
            className="govuk-button govuk-!-width-full govuk-!-margin-bottom-3"
            onClick={() => {
              setErrorMsg(null);

              if (!emailConfirm.includes("@")) {
                setErrorMsg("Please enter a valid email address.");
                return;
              }

              if (paymentMethod === "mpesa" && mpesaPhone.length < 9) {
                setErrorMsg(
                  "Please enter a valid M-Pesa phone number (at least 9 digits)."
                );
                return;
              }

              startTransition(async () => {
                // Wire your payment provider (e.g. Paystack / Pesapal / IntaSend / PayPal) here
                window.location.href = `/support/checkout/confirm?intentId=${encodeURIComponent(
                  intent.id
                )}&method=${paymentMethod}`;
              });
            }}
          >
            {isPending ? "Connecting to payment..." : payButtonLabel}
          </button>

          {/* Private Entity & Terms Footer */}
          <p
            className="govuk-body-s govuk-!-text-colour-secondary govuk-!-margin-bottom-0"
            style={{ fontSize: "12px", lineHeight: 1.4 }}
          >
            CitizenGuide.KE is owned and operated by an independent private
            company. Reader contributions fund editorial research and ad-free
            public guides, do not constitute a charitable donation, and are not
            tax-deductible.
          </p>
        </form>
      </div>
    </>
  );
}
