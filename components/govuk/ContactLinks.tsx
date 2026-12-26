import React from "react";
import Link from "next/link";
import ExternalLinkIcon from "@/components/govuk/ExternalLinkIcon";

type ContactItem = {
  label: string;
  url?: string;
  phone?: string;
  email?: string;
};

export default function GovUKContactLinks({ items }: { items: ContactItem[] }) {
  if (!items || items.length === 0) return null;

  return (
    <ul className="govuk-list govuk-!-margin-top-3">
      {items.map((item, index) => (
        <li key={index} className="govuk-body-s">
          {/* Render Label */}
          <span>{item.label}: </span>

          {/* Render URL (Internal or External) */}
          {item.url && (
            item.url.startsWith("/") ? (
              <Link href={item.url} className="govuk-link">
                {item.url.replace("https://", "").replace("http://", "")}
              </Link>
            ) : (
              <a 
                href={item.url} 
                className="govuk-link" 
                target="_blank" 
                rel="noopener noreferrer"
              >
                {item.url.replace("https://", "").replace("http://", "")}
                <ExternalLinkIcon />
                <span className="govuk-visually-hidden"> (opens in a new tab)</span>
              </a>
            )
          )}

          {/* Render Phone */}
          {item.phone && (
            <a href={`tel:${item.phone.replace(/\s+/g, '')}`} className="govuk-link">
              {item.phone}
            </a>
          )}

          {/* Render Email */}
          {item.email && (
            <a href={`mailto:${item.email}`} className="govuk-link">
              {item.email}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}