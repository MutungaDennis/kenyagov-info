import SiteBannerManager from "@/components/admin/SiteBannerManager";
import { getSiteBannersForAdmin } from "@/lib/site-banner-admin";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Site banners | Admin",
};

export default async function SiteBannerPage() {
  const { banners, error } = await getSiteBannersForAdmin();

  return (
    <>
      <span className="govuk-caption-l">Site management</span>
      <h1 className="govuk-heading-xl">Site banners</h1>
      <p className="govuk-body">
        Create banners for beta notices, service updates or adverts, and choose
        which one is showing. Only one banner can show on the public site at a
        time. When none is switched on, no space is left above the page
        content.
      </p>

      {error && (
        <div className="govuk-error-summary" role="alert">
          <h2 className="govuk-error-summary__title">
            Could not load the banners
          </h2>
          <div className="govuk-error-summary__body">
            <p className="govuk-body">{error}</p>
          </div>
        </div>
      )}

      <SiteBannerManager initialBanners={banners} />
    </>
  );
}
