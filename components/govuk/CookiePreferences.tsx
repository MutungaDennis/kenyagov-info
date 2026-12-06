"use client";

import { useEffect, useState } from "react";
import { ANALYTICS_CONSENT_EVENT } from "@/components/analytics/GoogleAnalytics";

type AnalyticsConsent = "accepted" | "rejected" | null;

export default function CookiePreferences() {
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const current = window.localStorage.getItem("cookie-consent");
    if (current !== "accepted" && current !== "rejected") return;

    const frame = window.requestAnimationFrame(() => setConsent(current));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const saveConsent = (choice: Exclude<AnalyticsConsent, null>) => {
    window.localStorage.setItem("cookie-consent", choice);
    window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
    setConsent(choice);
    setSaved(true);
  };

  return (
    <section
      aria-labelledby="cookie-preferences-heading"
      className="govuk-inset-text"
    >
      <h2 id="cookie-preferences-heading" className="govuk-heading-m">
        Your analytics cookie settings
      </h2>
      <p className="govuk-body">
        {consent === "accepted"
          ? "You currently allow optional analytics cookies."
          : consent === "rejected"
            ? "You currently reject optional analytics cookies."
            : "You have not chosen whether to allow optional analytics cookies."}
      </p>
      <div className="govuk-button-group">
        <button
          type="button"
          className="govuk-button"
          onClick={() => saveConsent("accepted")}
        >
          Accept analytics cookies
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary"
          onClick={() => saveConsent("rejected")}
        >
          Reject analytics cookies
        </button>
      </div>
      <p className="govuk-body-s" aria-live="polite" role="status">
        {saved ? "Your cookie choice has been saved." : ""}
      </p>
    </section>
  );
}
