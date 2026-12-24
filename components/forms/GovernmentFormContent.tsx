
import { renderGovernmentFormContent } from "@/lib/government-forms";
import styles from "./GovernmentFormContent.module.css";

type Props = {
  sanitizedHtml: string;
  className?: string;
};

export default function GovernmentFormContent({
  sanitizedHtml,
  className,
}: Props) {
  // Always render government documents as static transcriptions.
  // No visitor-fillable fields are enabled.
  const renderedHtml = renderGovernmentFormContent(
    sanitizedHtml,
    false,
  );

  return (
    <div
      className={[styles.document, className]
        .filter(Boolean)
        .join(" ")}
      data-fillable="false"
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
