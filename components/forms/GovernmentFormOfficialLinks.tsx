import type { GovernmentFormOfficialLink } from "@/lib/government-forms";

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
              <span className="govuk-visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
