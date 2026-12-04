"use client";

import { useState } from "react";

type CopyCitationButtonProps = {
  citation: string;
};

export default function CopyCitationButton({ citation }: CopyCitationButtonProps) {
  const [status, setStatus] = useState("");

  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(citation);
      setStatus("Citation copied.");
    } catch {
      setStatus("Copy failed. Select and copy the citation text.");
    }
  }

  return (
    <div className="govuk-!-margin-top-3">
      <button type="button" className="govuk-button govuk-button--secondary govuk-!-margin-bottom-1" onClick={copyCitation}>
        Copy citation
      </button>
      <p className="govuk-visually-hidden" role="status" aria-live="polite" aria-atomic="true">{status}</p>
    </div>
  );
}
