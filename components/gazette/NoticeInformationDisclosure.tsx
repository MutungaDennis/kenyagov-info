"use client";

import { useEffect, useState, type ReactNode } from "react";

type NoticeInformationDisclosureProps = {
  children: ReactNode;
  summary?: string;
};

export default function NoticeInformationDisclosure({
  children,
  summary = "Notice information",
}: NoticeInformationDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 40.0625em)");
    const syncDisclosure = () => {
      setIsOpen(!mediaQuery.matches);
    };

    syncDisclosure();
    mediaQuery.addEventListener("change", syncDisclosure);
    return () => mediaQuery.removeEventListener("change", syncDisclosure);
  }, []);

  return (
    <details
      className="gazette-notice-information"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="govuk-details__summary">
        <span className="govuk-details__summary-text">{summary}</span>
      </summary>
      <div className="gazette-notice-information-content">{children}</div>
    </details>
  );
}
