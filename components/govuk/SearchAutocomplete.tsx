"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buildCanonicalSearchUrl, normalizeSearchQuery } from "@/lib/search/cache-key";

declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
  }
}

interface Props {
  initialQuery?: string;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  autoFocus?: boolean;
  inputId?: string;
  filterType?: string;
}

const MIN_CHARS = 3;
const MAX_SUGGESTIONS = 5;

/**
 * Renders a GOV.UK-style query completion where the typed prefix is normal weight
 * and the suggested completion words are bolded.
 */
function CompletionText({ suggestion, typed }: { suggestion: string; typed: string }) {
  const normalizedTyped = typed.trim().toLowerCase();
  const normalizedSuggestion = suggestion.toLowerCase();
  if (normalizedTyped && normalizedSuggestion.startsWith(normalizedTyped)) {
    const prefix = suggestion.slice(0, normalizedTyped.length);
    const completion = suggestion.slice(normalizedTyped.length);
    return (
      <>
        <span>{prefix}</span>
        <strong>{completion}</strong>
      </>
    );
  }
  return <strong>{suggestion}</strong>;
}

export default function SearchAutocomplete({
  initialQuery = "",
  placeholder = "Search CitizenGuide.KE",
  className = "",
  compact = false,
  autoFocus = false,
  inputId,
  filterType = "",
}: Props) {
  const router = useRouter();
  const uniqueId = useId();
  const id = inputId || `site-search-${uniqueId}`;
  const listId = `${id}-suggestions`;
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const cache = useRef(new Map<string, { suggestions: string[]; expiresAt: number }>());

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const generation = ++request.current;

    const timer = window.setTimeout(async () => {
      const term = normalizeSearchQuery(query);
      if (term.length < MIN_CHARS) {
        setSuggestions([]);
        setLoading(false);
        return;
      }

      const cached = cache.current.get(term);
      if (cached && cached.expiresAt > Date.now()) {
        setSuggestions(cached.suggestions);
        setLoading(false);
        return;
      }
      if (cached) cache.current.delete(term);

      setLoading(true);
      try {
        const url = buildCanonicalSearchUrl("/api/search/autocomplete", { q: term });
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Autocomplete unavailable");
        const payload = (await response.json()) as { suggestions?: string[] };
        const nextSuggestions = Array.isArray(payload.suggestions)
          ? payload.suggestions.slice(0, MAX_SUGGESTIONS)
          : [];
        if (cancelled || generation !== request.current) return;
        if (cache.current.size >= 40) {
          cache.current.delete(cache.current.keys().next().value!);
        }
        cache.current.set(term, {
          suggestions: nextSuggestions,
          expiresAt: Date.now() + 60_000,
        });
        setSuggestions(nextSuggestions);
      } catch {
        if (!cancelled && generation === request.current) setSuggestions([]);
      } finally {
        if (!cancelled && generation === request.current) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      cancelled = true;
    };
  }, [query]);

  function submitQuery(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setOpen(false);
    setActive(-1);
    setQuery(clean);
    const params = new URLSearchParams();
    params.set("q", clean);
    if (filterType) params.set("type", filterType);
    router.push(`/search?${params.toString()}`);
  }

  const show = open && query.trim().length >= MIN_CHARS && suggestions.length > 0;

  return (
    <div
      className={`${className} autocomplete-wrapper`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <form
        action="/search"
        method="get"
        role="search"
        aria-label="Search the whole website"
        className="autocomplete-form"
        data-clarity-submit="site_search_submitted"
        data-clarity-tag-key="journey_area"
        data-clarity-tag-value="site_search"
        toolname="search_citizenguide"
        tooldescription="Search CitizenGuide.KE for Kenyan government institutions, services, leaders, laws, elections and civic information."
        style={{ display: "flex" }}
        onSubmit={(event) => {
          if (show && active >= 0 && suggestions[active]) {
            event.preventDefault();
            submitQuery(suggestions[active]);
          } else if (!query.trim()) {
            event.preventDefault();
          }
        }}
      >
        {filterType && <input type="hidden" name="type" value={filterType} />}
        <input
          id={id}
          className={`govuk-input autocomplete-input ${compact ? "autocomplete-input-compact" : ""}`}
          type="search"
          name="q"
          role="combobox"
          aria-label="Search the whole website"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={listId}
          aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          maxLength={120}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => {
            request.current++;
            setQuery(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") && suggestions.length > 0) {
              event.preventDefault();
              setOpen(true);
              setActive((index) =>
                event.key === "ArrowDown"
                  ? (index + 1) % suggestions.length
                  : (index - 1 + suggestions.length) % suggestions.length,
              );
            }
          }}
          style={{
            minWidth: 0,
            flex: 1,
            height: compact ? 36 : 44,
            fontSize: compact ? 16 : 19,
            background: "#fff",
            color: "#0b0c0c",
            border: "2px solid #0b0c0c",
            borderRadius: 0,
          }}
        />
        <button
          type="submit"
          className="govuk-button autocomplete-button"
          aria-label="Search the whole website"
          style={{
            margin: 0,
            height: compact ? 36 : 44,
            minWidth: 44,
            padding: "6px 12px",
            background: "#00703c",
            color: "#fff",
          }}
        >
          <svg width="22" height="22" viewBox="0 0 27 27" aria-hidden="true">
            <circle cx="11" cy="11" r="8" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="m17 17 8 8" stroke="currentColor" strokeWidth="3" />
          </svg>
        </button>
      </form>

      <span className="govuk-visually-hidden" role="status" aria-live="polite">
        {open
          ? loading
            ? "Loading search suggestions"
            : show
              ? `${suggestions.length} search suggestion${suggestions.length === 1 ? "" : "s"} available. Use up and down arrows to navigate, then press Enter to search.`
              : ""
          : ""}
      </span>

      {/* Normal document flow (pushes content down instead of overlaying) for screen reader & mobile keyboard accessibility */}
      {show && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Search suggestions"
          className="autocomplete-suggestions"
          style={{
            background: "#ffffff",
            color: "#0b0c0c",
            border: "2px solid #0b0c0c",
            borderTop: 0,
            margin: 0,
            padding: 0,
            listStyle: "none",
            width: "100%",
          }}
        >
          {suggestions.map((suggestion, index) => (
            <li
              id={`${listId}-${index}`}
              key={suggestion}
              role="option"
              aria-selected={active === index}
              data-clarity-click="search_suggestion_selected"
              data-clarity-tag-key="journey_area"
              data-clarity-tag-value="site_search"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => submitQuery(suggestion)}
              style={{
                padding: "10px 12px",
                borderBottom: index === suggestions.length - 1 ? 0 : "1px solid #b1b4b6",
                cursor: "pointer",
                fontSize: compact ? 16 : 19,
                lineHeight: 1.35,
                background: active === index ? "#ffdd00" : "#ffffff",
                color: "#0b0c0c",
              }}
            >
              <CompletionText suggestion={suggestion} typed={query} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
