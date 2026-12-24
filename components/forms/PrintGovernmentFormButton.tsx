"use client";

export default function PrintGovernmentFormButton() {
  return (
    <button className="govuk-button govuk-button--secondary" type="button" onClick={() => window.print()}>
      Print this form
    </button>
  );
}
