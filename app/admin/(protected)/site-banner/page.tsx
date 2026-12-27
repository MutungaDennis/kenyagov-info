import SiteBannerEditor from "@/components/admin/SiteBannerEditor";
import { getSiteBannerForAdmin } from "@/lib/site-banner-admin";

export const dynamic = "force-dynamic";

export default async function SiteBannerPage() {
  const { config, error } = await getSiteBannerForAdmin();

  return (
    <>
      <span className="govuk-caption-l">Site management</span>
      <h1 className="govuk-heading-xl">Site banner</h1>
      <p className="govuk-body">
        Turn the site-wide banner below the header on or off, and choose the
        text. Use it for a beta notice, a service update or an advert. When it
        is turned off, it is hidden on every public page and leaves no empty
        space behind.
      </p>

      {error && (
        <div className="govuk-error-summary" role="alert">
          <h2 className="govuk-error-summary__title">Could not load the banner</h2>
          <div className="govuk-error-summary__body">
            <p className="govuk-body">{error}</p>
          </div>
        </div>
      )}

      <SiteBannerEditor initialConfig={config} />
    </>
  );
}
