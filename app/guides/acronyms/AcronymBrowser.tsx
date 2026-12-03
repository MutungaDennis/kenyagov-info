"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { GuideAcronym } from "@/lib/guides/reference-terms";
import styles from "../glossary-of-terms/GlossaryBrowser.module.css";

type Props = { acronyms: GuideAcronym[] };
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export default function AcronymBrowser({ acronyms }: Props) {
  const [letter, setLetter] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const categories = useMemo(
    () => [...new Set(acronyms.map((entry) => entry.category).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)),
    [acronyms],
  );
  const filteredAcronyms = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return acronyms
      .filter((entry) => {
        const initial = entry.acronym.trim().charAt(0).toLocaleUpperCase();
        const searchableText = `${entry.acronym} ${entry.full_form} ${entry.short_meaning}`.toLocaleLowerCase();
        return (letter === "all" || initial === letter)
          && (category === "all" || entry.category === category)
          && (!query || searchableText.includes(query));
      })
      .sort((a, b) => a.acronym.localeCompare(b.acronym));
  }, [acronyms, letter, category, search]);

  return (
    <>
      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="acronym-search">Search acronyms</label>
        <input
          className="govuk-input"
          id="acronym-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by acronym, full form or meaning"
        />
      </div>
      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="acronym-category">Browse by category</label>
        <select id="acronym-category" className="govuk-select" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="all">All categories</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="govuk-form-group">
        <fieldset className="govuk-fieldset" aria-label="Browse alphabetically">
          <legend className="govuk-label">Browse alphabetically</legend>
          <div className={`${styles.alphabetFilters} govuk-!-margin-bottom-2`}>
            <button type="button" aria-pressed={letter === "all"} className={`${styles.alphabetButton} ${letter === "all" ? "govuk-button" : "govuk-button govuk-button--secondary"}`} onClick={() => setLetter("all")}>All</button>
            {alphabet.map((character) => (
              <button key={character} type="button" aria-label={`Acronyms starting with ${character}`} aria-pressed={letter === character} className={`${styles.alphabetButton} ${letter === character ? "govuk-button" : "govuk-button govuk-button--secondary"}`} onClick={() => setLetter(character)}>{character}</button>
            ))}
          </div>
        </fieldset>
      </div>
      <p className="govuk-body-s" aria-live="polite">{filteredAcronyms.length} {filteredAcronyms.length === 1 ? "acronym" : "acronyms"} found</p>
      {filteredAcronyms.length ? (
        <dl className="govuk-summary-list">
          {filteredAcronyms.map((entry) => (
            <div className="govuk-summary-list__row" key={entry.id}>
              <dt className="govuk-summary-list__key">
                <Link className="govuk-link" href={`/guides/acronyms/${entry.slug}`} aria-label={`${entry.acronym}: ${entry.full_form}`}>
                  {entry.acronym.toUpperCase()}
                </Link>
              </dt>
              <dd className="govuk-summary-list__value">
                <p className="govuk-body govuk-!-font-weight-bold">{entry.full_form}</p>
                <p className="govuk-body govuk-!-margin-bottom-0">{entry.short_meaning}</p>
              </dd>
            </div>
          ))}
        </dl>
      ) : <p className="govuk-body">No acronyms match these filters. Try another search, category or letter.</p>}
    </>
  );
}
