"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { GlossaryTerm } from "@/lib/guides/reference-terms";
import styles from "./GlossaryBrowser.module.css";

type Props = { terms: GlossaryTerm[] };
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export default function GlossaryBrowser({ terms }: Props) {
  const [letter, setLetter] = useState("all");
  const [category, setCategory] = useState("all");
  const [language, setLanguage] = useState("all");
  const categories = useMemo(() => [...new Set(terms.map((term) => term.category).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)), [terms]);
  const languages = useMemo(() => [...new Set(terms.map((term) => term.language || "en"))].sort(), [terms]);
  const filteredTerms = useMemo(() => terms.filter((term) => {
    const initial = term.term.trim().charAt(0).toLocaleUpperCase();
    return (letter === "all" || initial === letter)
      && (category === "all" || term.category === category)
      && (language === "all" || (term.language || "en") === language);
  }).sort((a, b) => a.term.localeCompare(b.term)), [terms, letter, category, language]);

  return (
    <>
      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="glossary-category">Browse by category</label>
        <select id="glossary-category" className="govuk-select" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="all">All categories</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="glossary-language">Browse by language</label>
        <select id="glossary-language" className="govuk-select" value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="all">All languages</option>
          {languages.map((item) => <option key={item} value={item}>{item === "sw" ? "Kiswahili (Swahili)" : item === "en" ? "English" : item}</option>)}
        </select>
      </div>
      <div className="govuk-form-group">
        <fieldset className="govuk-fieldset" aria-label="Browse alphabetically">
          <legend className="govuk-label">Browse alphabetically</legend>
          <div className={`${styles.alphabetFilters} govuk-!-margin-bottom-2`}>
            <button type="button" aria-pressed={letter === "all"} className={`${styles.alphabetButton} ${letter === "all" ? "govuk-button" : "govuk-button govuk-button--secondary"}`} onClick={() => setLetter("all")}>All</button>
            {alphabet.map((character) => (
              <button key={character} type="button" aria-label={`Terms starting with ${character}`} aria-pressed={letter === character} className={`${styles.alphabetButton} ${letter === character ? "govuk-button" : "govuk-button govuk-button--secondary"}`} onClick={() => setLetter(character)}>{character}</button>
            ))}
          </div>
        </fieldset>
      </div>
      <p className="govuk-body-s" aria-live="polite">{filteredTerms.length} {filteredTerms.length === 1 ? "term" : "terms"} found</p>
      {filteredTerms.length ? (
        <dl className="govuk-summary-list">
          {filteredTerms.map((entry) => (
            <div className="govuk-summary-list__row" key={entry.id}>
              <dt className="govuk-summary-list__key">
                <Link className="govuk-link" href={`/guides/glossary-of-terms/${entry.slug}`}>{entry.term}</Link>
                <div className="govuk-!-margin-top-1">
                  <span className="govuk-tag govuk-tag--grey govuk-!-margin-right-1">{(entry.language || "en") === "sw" ? "Kiswahili" : (entry.language || "en") === "en" ? "English" : entry.language}</span>
                  {entry.category ? <span className="govuk-tag govuk-!-margin-top-1">{entry.category}</span> : null}
                </div>
              </dt>
              <dd className="govuk-summary-list__value"><p className="govuk-body govuk-!-margin-bottom-0">{entry.short_meaning}</p></dd>
            </div>
          ))}
        </dl>
      ) : <p className="govuk-body">No terms match these filters. Try another category, language, or letter.</p>}
    </>
  );
}
