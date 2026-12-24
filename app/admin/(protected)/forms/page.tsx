import GovernmentFormsAdminList from "@/components/forms/admin/GovernmentFormsAdminList";

type PageProps = {
  searchParams: Promise<{ saved?: string | string[] }>;
};

export default async function AdminGovernmentFormsPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;
  const saved = Array.isArray(params.saved) ? params.saved[0] : params.saved;

  return (
    <div className="govuk-width-container">
      <h1 className="govuk-heading-xl">Government forms</h1>
      <p className="govuk-body-l">Manage HTML versions of government forms, organized by department.</p>
      {saved === "sanitized" && (
        <p className="govuk-warning-text" role="status">
          <span className="govuk-warning-text__icon" aria-hidden="true">!</span>
          <span className="govuk-warning-text__text">
            <strong className="govuk-warning-text__assistive">Notice</strong>
            Form saved. Unsupported or unsafe markup, attributes, and CSS were removed or normalized.
          </span>
        </p>
      )}
      {saved === "ok" && (
        <p className="govuk-body" role="status">
          Government form saved. The allowed HTML formatting was preserved.
        </p>
      )}
      <GovernmentFormsAdminList />
    </div>
  );
}
