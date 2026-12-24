import { renderGovernmentFormContent } from "@/lib/government-forms";
import styles from "./GovernmentFormContent.module.css";

type Props = {
  sanitizedHtml: string;
  isFillable?: boolean;
  className?: string;
};

export default function GovernmentFormContent({ sanitizedHtml, isFillable = false, className }: Props) {
  const renderedHtml = renderGovernmentFormContent(sanitizedHtml, isFillable);

  return (
    <div
      className={[styles.document, className].filter(Boolean).join(" ")}
      data-fillable={isFillable ? "true" : "false"}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
