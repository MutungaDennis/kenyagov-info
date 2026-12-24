import styles from "./GovernmentFormContent.module.css";

type Props = {
  sanitizedHtml: string;
  className?: string;
};

export default function GovernmentFormContent({ sanitizedHtml, className }: Props) {
  return (
    <div
      className={[styles.document, className].filter(Boolean).join(" ")}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
}
