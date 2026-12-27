import type { SiteBannerConfig } from "@/lib/site-banner-schema";

/**
 * Renders the same markup as the public phase banner, used for admin previews.
 * Admin previews are not interactive links; the public component renders the link.
 */
export default function SiteBannerPreview({
  banner,
}: {
  banner: SiteBannerConfig;
}) {
  const message = banner.message.trim().replace(/\s+/g, " ");
  if (!message) return null;

  const tag = banner.tag.trim();
  const linkLabel = banner.linkLabel.trim();
  const linkUrl = banner.linkUrl.trim();

  return (
    <div className="govuk-phase-banner">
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
              <span className="govuk-link govuk-!-font-weight-bold">
                {linkLabel}
              </span>
            </>
          )}
        </span>
      </p>
    </div>
  );
}
