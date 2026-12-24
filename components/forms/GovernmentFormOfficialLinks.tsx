import type { GovernmentFormOfficialLink } from "@/lib/government-forms";
import styles from "./GovernmentFormOfficialLinks.module.css";

type GovernmentFormOfficialLinksProps = {
  links: GovernmentFormOfficialLink[];
};

export default function GovernmentFormOfficialLinks({
  links,
}: GovernmentFormOfficialLinksProps) {
  if (links.length === 0) return null;

  return (
    <nav aria-label="Official form links">
      <ul className="govuk-list govuk-list--spaced govuk-!-margin-bottom-0">
        {links.map((link, index) => (
          <li key={`${link.url}-${index}`}>
            <a
              className="govuk-link"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.label}
              <svg
                className={styles.externalIcon}
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M7.25 1.25h3.5v3.5" />
                <path d="M10.5 1.5 5.5 6.5" />
                <path d="M6.5 2.25H2.25v7.5h7.5V5.5" />
              </svg>
              <span className="govuk-visually-hidden">
                {" "}
                (opens in a new tab)
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
