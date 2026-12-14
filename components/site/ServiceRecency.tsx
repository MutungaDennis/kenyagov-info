type Props = {
  createdAt?: string;
  updatedAt?: string;
  reviewedAt?: string;
};

function formatDate(value?: string) {
  if (!value) return null;
  const normalized = value
    .trim()
    .replace(" ", "T")
    .replace(/(\.\d{3})\d+(?=Z|[+-]|$)/, "$1")
    .replace(/([+-]\d{2})$/, "$1:00");
  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) return null;

  return {
    dateTime: date.toISOString(),
    label: new Intl.DateTimeFormat("en-KE", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date),
  };
}

export default function ServiceRecency({ createdAt, updatedAt, reviewedAt }: Props) {
  const created = formatDate(createdAt);
  const updated = formatDate(updatedAt);
  const reviewed = formatDate(reviewedAt);

  return (
    <p className="govuk-body-s govuk-!-color-grey govuk-!-margin-bottom-4">
      {created ? <>Page created: <time dateTime={created.dateTime}>{created.label}</time></> : null}
      {created && (reviewed || updated) ? " · " : null}
      {reviewed ? <>Last reviewed: <time dateTime={reviewed.dateTime}>{reviewed.label}</time></> : null}
      {reviewed && updated ? " · " : null}
      {updated ? <>Last updated: <time dateTime={updated.dateTime}>{updated.label}</time></> : null}
    </p>
  );
}
