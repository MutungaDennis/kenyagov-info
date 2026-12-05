"use client";

import { useState } from "react";

type GazetteNoticeShareProps = {
  title: string;
  url: string;
};

export default function GazetteNoticeShare({ title, url }: GazetteNoticeShareProps) {
  const [status, setStatus] = useState("");
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  async function shareNotice() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url });
        setStatus("Share options opened.");
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setStatus("Sharing is unavailable. Use a social link or copy the page address.");
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus("Notice link copied.");
    } catch {
      setStatus("Use one of the social links to share this notice.");
    }
  }

  return (
    <div className="gazette-notice-share" aria-label="Share this Gazette notice">
      <button type="button" className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0" onClick={shareNotice}>
        Share notice
      </button>
      <div className="gazette-notice-share-links" aria-label="Share on social media">
        <a className="govuk-link" href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noopener noreferrer">Facebook<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>
        <a className="govuk-link" href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`} target="_blank" rel="noopener noreferrer">X<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>
        <a className="govuk-link" href={`https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`} target="_blank" rel="noopener noreferrer">WhatsApp<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>
        <a className="govuk-link" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`} target="_blank" rel="noopener noreferrer">LinkedIn<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>
        <a className="govuk-link" href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`} target="_blank" rel="noopener noreferrer">Telegram<span className="govuk-visually-hidden"> (opens in a new tab)</span></a>
        <a className="govuk-link" href={`mailto:?subject=${encodedTitle}&body=${encodedTitle}%0A${encodedUrl}`}>Email</a>
      </div>
      <p className="govuk-visually-hidden" role="status" aria-live="polite">{status}</p>
    </div>
  );
}
