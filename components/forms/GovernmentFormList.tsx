import Link from "next/link";
import type { GovernmentFormListItem } from "@/lib/government-forms";
import { governmentFormPath } from "@/lib/government-forms";
import styles from "./GovernmentFormList.module.css";

type Props = {
  forms: GovernmentFormListItem[];
  showDepartment?: boolean;
};

export default function GovernmentFormList({ forms, showDepartment = false }: Props) {
  if (!forms.length) return null;

  return (
    <ul className={styles.list}>
      {forms.map((form) => (
        <li className={styles.item} key={form.id}>
          {showDepartment && (
            <p className="govuk-caption-m govuk-!-margin-bottom-1">
              <Link className="govuk-link" href={`/forms/${encodeURIComponent(form.department_slug)}`}>
                {form.department_name}
              </Link>
            </p>
          )}
          <h2 className="govuk-heading-s govuk-!-margin-bottom-1">
            <Link className="govuk-link" href={governmentFormPath(form)}>
              {form.title}
            </Link>
          </h2>
          {form.form_code && <p className="govuk-body-s govuk-!-margin-bottom-1">Form number: {form.form_code}</p>}
          {form.summary && <p className="govuk-body govuk-!-margin-bottom-0">{form.summary}</p>}
        </li>
      ))}
    </ul>
  );
}
