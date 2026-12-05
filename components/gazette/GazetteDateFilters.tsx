"use client";

import { useState } from "react";
import Link from "next/link";

const MONTHS = Array.from({ length: 12 }, (_, index) => ({
  value: index + 1,
  label: new Intl.DateTimeFormat("en-KE", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2024, index, 1)),
  ),
}));

type GazetteDateFiltersProps = {
  action: string;
  years: number[];
  availableMonthsByYear: Record<number, number[]>;
  selectedYear?: number;
  selectedMonth?: number;
  yearId: string;
  monthId: string;
  clearHref: string;
  hint?: string;
};

export default function GazetteDateFilters({
  action,
  years,
  availableMonthsByYear,
  selectedYear,
  selectedMonth,
  yearId,
  monthId,
  clearHref,
  hint = "Months without notices are unavailable.",
}: GazetteDateFiltersProps) {
  const [year, setYear] = useState(selectedYear ? String(selectedYear) : "");
  const [month, setMonth] = useState(selectedMonth ? String(selectedMonth) : "");
  const availableMonths = new Set(availableMonthsByYear[Number(year)] ?? []);

  function changeYear(nextYear: string) {
    setYear(nextYear);
    if (month && !new Set(availableMonthsByYear[Number(nextYear)] ?? []).has(Number(month))) {
      setMonth("");
    }
  }

  return (
    <form action={action} method="get">
      <div className="gazette-archive-filter-fields">
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor={yearId}>Publication year</label>
          <select
            className="govuk-select govuk-!-width-full"
            id={yearId}
            name="year"
            value={year}
            onChange={(event) => changeYear(event.target.value)}
          >
            <option value="">All years</option>
            {years.map((availableYear) => {
              const yearHasNotices = (availableMonthsByYear[availableYear]?.length ?? 0) > 0;
              return (
                <option key={availableYear} value={availableYear}>
                  {yearHasNotices ? availableYear : `${availableYear} (issues only)`}
                </option>
              );
            })}
          </select>
        </div>

        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor={monthId}>Month</label>
          <select
            className="govuk-select govuk-!-width-full"
            id={monthId}
            name="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            disabled={!year}
            aria-describedby={`${monthId}-hint`}
          >
            <option value="">All months</option>
            {MONTHS.map((option) => (
              <option key={option.value} value={option.value} disabled={!availableMonths.has(option.value)}>
                {option.label}
              </option>
            ))}
          </select>
          <p id={`${monthId}-hint`} className="govuk-hint">{hint}</p>
        </div>
      </div>
      <div className="gazette-archive-filter-actions">
        <button type="submit" className="govuk-button govuk-!-margin-bottom-0">Apply filters</button>
        {(year || month) && <Link href={clearHref} className="govuk-link">Clear filters</Link>}
      </div>
    </form>
  );
}
