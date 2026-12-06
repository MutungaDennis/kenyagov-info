"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { ANALYTICS_CONSENT_EVENT } from "@/components/analytics/GoogleAnalytics";

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
  }
}

function hasAnalyticsConsent() {
  return window.localStorage.getItem("cookie-consent") === "accepted";
}

function signalConsent(granted: boolean) {
  window.clarity?.("consentv2", {
    analytics_Storage: granted ? "granted" : "denied",
    ad_Storage: "denied",
  });
}

function trackEvent(eventName: string, source?: HTMLElement) {
  if (!hasAnalyticsConsent() || !window.clarity) return;

  const tagKey = source?.dataset.clarityTagKey;
  const tagValue = source?.dataset.clarityTagValue;
  if (tagKey && tagValue) window.clarity("set", tagKey, tagValue);
  window.clarity("event", eventName);
}

export default function ClarityAnalytics() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const syncConsent = () => {
      const granted = hasAnalyticsConsent();
      setEnabled(granted);
      signalConsent(granted);
    };

    const handleClick = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const marker = target.closest<HTMLElement>("[data-clarity-click]");
      if (marker?.dataset.clarityClick) trackEvent(marker.dataset.clarityClick, marker);
    };

    const handleChange = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const marker = target.closest<HTMLElement>("[data-clarity-change]");
      if (marker?.dataset.clarityChange) trackEvent(marker.dataset.clarityChange, marker);
    };

    const handleSubmit = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const marker = target.closest<HTMLElement>("[data-clarity-submit]");
      if (marker?.dataset.claritySubmit) trackEvent(marker.dataset.claritySubmit, marker);
    };

    const handleToggle = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLDetailsElement) || !target.open) return;
      const eventName = target.dataset.clarityToggle;
      if (eventName) trackEvent(eventName, target);
    };

    syncConsent();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, syncConsent);
    document.addEventListener("click", handleClick);
    document.addEventListener("change", handleChange);
    document.addEventListener("submit", handleSubmit);
    document.addEventListener("toggle", handleToggle, true);

    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, syncConsent);
      document.removeEventListener("click", handleClick);
      document.removeEventListener("change", handleChange);
      document.removeEventListener("submit", handleSubmit);
      document.removeEventListener("toggle", handleToggle, true);
    };
  }, []);

  if (!enabled) return null;

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","xmq9nc50cu");window.clarity("consentv2",{analytics_Storage:"granted",ad_Storage:"denied"});`,
      }}
    />
  );
}
