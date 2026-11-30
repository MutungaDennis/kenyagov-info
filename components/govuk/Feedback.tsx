"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import ExternalLinkIcon from "./ExternalLinkIcon";
import { recordPageVote } from "./actions";

const SITE_URL = "https://www.citizenguide.ke";

function PageHelpLinks({ pathname }: { pathname: string }) {
  const [copied, setCopied] = useState(false);
  const pageUrl = `${SITE_URL}${pathname}`;
  const shareText = encodeURIComponent(pageUrl);
  const shareTitle = encodeURIComponent("CitizenGuide.KE");
  const platforms = [
    { label: "WhatsApp", href: `https://wa.me/?text=${shareText}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${shareText}` },
    { label: "X", href: `https://twitter.com/intent/tweet?url=${shareText}&text=${shareTitle}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${shareText}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${shareText}&text=${shareTitle}` },
    { label: "Reddit", href: `https://www.reddit.com/submit?url=${shareText}&title=${shareTitle}` },
    { label: "Pinterest", href: `https://www.pinterest.com/pin/create/button/?url=${shareText}&description=${shareTitle}` },
    { label: "Bluesky", href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`CitizenGuide.KE ${pageUrl}`)}` },
    { label: "Email", href: `mailto:?subject=${shareTitle}&body=${shareText}` },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="page-share" aria-labelledby="page-share-heading">
      <h3 className="govuk-heading-s" id="page-share-heading">Share this page</h3>
      <ul className="govuk-list page-share__links">
        {platforms.map(({ label, href }) => (
          <li key={label}>
            <a className="govuk-link" href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}>
              {label}{href.startsWith("mailto:") ? null : <><ExternalLinkIcon /><span className="govuk-visually-hidden"> (opens in a new tab)</span></>}
            </a>
          </li>
        ))}
        <li>
          <button className="govuk-link page-share__copy" type="button" onClick={copyLink} aria-live="polite">
            {copied ? "Link copied" : "Copy link"}
          </button>
        </li>
      </ul>
      <style jsx>{`
        .page-share { margin-top: 1rem; }
        .page-share__links { align-items: center; display: flex; flex-wrap: wrap; gap: .5rem 1rem; margin-bottom: 0; }
        .page-share__copy { background: none; border: 0; cursor: pointer; font-size: inherit; padding: 0; text-decoration: underline; }
        .page-share__copy:focus-visible { outline: 3px solid #ffdd00; outline-offset: 2px; }
      `}</style>
    </section>
  );
}

/**
 * "Is this page useful?" — GOV.UK-style page feedback.
 * Mounted once in the page template (layout).
 */
export default function GovUKFeedback() {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [submissionState, setSubmissionState] = useState<{
    success?: boolean;
    error?: string;
  } | null>(null);

  // Wait until the page has finished loading so the panel is not pushed down by late content.
  useEffect(() => {
    let frame = 0;
    const show = () => { frame = requestAnimationFrame(() => setReady(true)); };
    if (document.readyState === "complete") show();
    else window.addEventListener("load", show, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("load", show);
    };
  }, [pathname]);

  function handleVote(isUseful: boolean) {
    setSubmissionState(null);

    startTransition(async () => {
      const result = await recordPageVote(pathname, isUseful);
      if (result.success) {
        setSubmissionState({ success: true });
      } else {
        setSubmissionState({
          error:
            "There was a problem sending your feedback. Please try again.",
        });
      }
    });
  }

  if (!ready) return null;

  if (submissionState?.success) {
    return (
      <div className="govuk-grid-row" role="status" aria-live="polite">
        <div className="govuk-grid-column-two-thirds">
          <div className="govuk-inset-text govuk-!-margin-top-0 govuk-!-margin-bottom-0">
            <p className="govuk-body govuk-!-font-weight-bold">
              Thank you for your feedback.
            </p>
            <PageHelpLinks pathname={pathname} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-two-thirds">
        {submissionState?.error && (
          <div
            className="govuk-error-summary govuk-!-margin-bottom-4"
            role="alert"
            data-module="govuk-error-summary"
          >
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <p className="govuk-body">{submissionState.error}</p>
            </div>
          </div>
        )}

        <h2 className="govuk-heading-m">Is this page useful?</h2>

        <div className="govuk-button-group">
          <button
            className="govuk-button govuk-button--secondary"
            type="button"
            data-module="govuk-button"
            disabled={isPending}
            onClick={() => handleVote(true)}
          >
            {isPending ? "Sending..." : "Yes"}
          </button>
          <button
            className="govuk-button govuk-button--secondary"
            type="button"
            data-module="govuk-button"
            disabled={isPending}
            onClick={() => handleVote(false)}
          >
            {isPending ? "Sending..." : "No"}
          </button>
        </div>
        <PageHelpLinks pathname={pathname} />
      </div>
    </div>
  );
}
