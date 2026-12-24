import GovernmentFormsAdminList from "@/components/forms/admin/GovernmentFormsAdminList";

export default function AdminGovernmentFormsPage() {
  return (
    <div className="govuk-width-container">
      <h1 className="govuk-heading-xl">Government forms</h1>
      <p className="govuk-body-l">Manage HTML versions of government forms, organized by department.</p>
      <GovernmentFormsAdminList />
    </div>
  );
}
