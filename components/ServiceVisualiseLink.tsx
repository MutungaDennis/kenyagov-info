import Link from "next/link";

type Props = {
  slug: string;
  hasSmartAnswers: boolean;
  isVisualizationPublic: boolean;
};

export default function ServiceVisualiseLink({
  slug,
  hasSmartAnswers,
  isVisualizationPublic,
}: Props) {
  if (!hasSmartAnswers || !isVisualizationPublic || !slug) return null;

  return (
    <p className="govuk-body-s govuk-!-margin-top-7 govuk-!-margin-bottom-0">
      Transparency:{" "}
      <Link
        href={`/services/${encodeURIComponent(slug)}/visualise`}
        className="govuk-link"
        data-module="govuk-link"
      >
        View the full decision tree for this guide
      </Link>
    </p>
  );
}
