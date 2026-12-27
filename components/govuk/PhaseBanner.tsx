import Link from "next/link";

import type { SiteBannerConfig } from "@/lib/site-banner-schema";

/**
 * Site-wide banner slot mounted in the page template under the header.
 * Content and visibility come from the admin "Site banner" setting, so the
 * same slot can carry a beta notice, an announcement or an advert.
 */
export default function GovUKPhaseBanner({
  banner,
}: {
  banner: SiteBannerConfig;
}) {
  const message = banner.message.trim();
  if (!banner.enabled || !message) return null;

  const tag = banner.tag.trim();
  const linkLabel = banner.linkLabel.trim();
  const linkUrl = banner.linkUrl.trim();

  return (
    <div className="govuk-phase-banner govuk-!-display-none-print">
      <p className="govuk-phase-banner__content">
        {tag && (
          <strong className="govuk-tag govuk-phase-banner__content__tag">
            {tag}
          </strong>
        )}
        <span className="govuk-phase-banner__text">
          {message}
          {linkLabel && linkUrl && (
            <>
              {" "}
              <Link className="govuk-link govuk-!-font-weight-bold" href={linkUrl}>
                {linkLabel}
              </Link>
            </>
          )}
        </span>
      </p>
    </div>
  );
}
