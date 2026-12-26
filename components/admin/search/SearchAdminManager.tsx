"use client";

import { useEffect, useState } from "react";

type Tab = "expansions" | "denylist" | "bets" | "external_links";

type Expansion = { id: string; original: string; expansion: string; boost: number; notes?: string };
type Denylist = { id: string; term: string; match_mode: string; reason?: string };
type Bet = { id: string; query: string; match_type: string; bet_type: string; title: string; url: string; position: number };
type ExternalLink = { id: string; title: string; url: string; organisation?: string; topic?: string; keywords?: string[]; popularity_boost?: number };

export default function SearchAdminManager() {
  const [tab, setTab] = useState<Tab>("expansions");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [expansions, setExpansions] = useState<Expansion[]>([]);
  const [denylist, setDenylist] = useState<Denylist[]>([]);
  const [bets, setBets] = useState<Bet[]>([]);
  const [externalLinks, setExternalLinks] = useState<ExternalLink[]>([]);

  // Forms
  const [orig, setOrig] = useState("");
  const [exp, setExp] = useState("");
  const [boost, setBoost] = useState("2");
  const [denyTerm, setDenyTerm] = useState("");
  const [denyMode, setDenyMode] = useState("contains");
  const [denyReason, setDenyReason] = useState("");
  const [betQuery, setBetQuery] = useState("");
  const [betMatch, setBetMatch] = useState("exact");
  const [betType, setBetType] = useState("best");
  const [betTitle, setBetTitle] = useState("");
  const [betUrl, setBetUrl] = useState("");
  const [betSnippet, setBetSnippet] = useState("");
  const [extTitle, setExtTitle] = useState("");
  const [extUrl, setExtUrl] = useState("");
  const [extOrg, setExtOrg] = useState("");
  const [extTopic, setExtTopic] = useState("");
  const [extKeywords, setExtKeywords] = useState("");
  const [extDesc, setExtDesc] = useState("");

  async function reload() {
    const res = await fetch("/api/admin/search?resource=all", { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load search settings.");
      return;
    }
    const data = await res.json();
    setExpansions(data.expansions || []);
    setDenylist(data.denylist || []);
    setBets(data.bets || []);
    setExternalLinks(data.external_links || []);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function create(resource: Tab, data: Record<string, unknown>, onDone: () => void) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource, data }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not save entry.");
        return;
      }
      onDone();
      setNotice("Saved and search cache purged.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function remove(resource: Tab, id: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/search?resource=${resource}&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("Could not delete entry.");
        return;
      }
      setNotice("Deleted and search cache purged.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="govuk-caption-l">Site management</span>
      <h1 className="govuk-heading-xl">Site search</h1>
      <p className="govuk-body">
        Manage GOV.UK-style synonyms &amp; acronyms, autocomplete denylist, Best/Worst Bets, and indexed external government portals. Changes automatically purge cached search results.
      </p>

      {notice && (
        <div className="govuk-notification-banner govuk-notification-banner--success" role="status">
          <div className="govuk-notification-banner__content">
            <p className="govuk-notification-banner__heading">{notice}</p>
          </div>
        </div>
      )}
      {error && (
        <div className="govuk-error-summary" role="alert">
          <h2 className="govuk-error-summary__title">There is a problem</h2>
          <p className="govuk-body">{error}</p>
        </div>
      )}

      <nav className="govuk-!-margin-bottom-6" aria-label="Search settings sections">
        <ul className="govuk-list" style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap" }}>
          {(
            [
              ["expansions", `Synonyms & acronyms (${expansions.length})`],
              ["denylist", `Autocomplete denylist (${denylist.length})`],
              ["bets", `Best & Worst Bets (${bets.length})`],
              ["external_links", `External portals (${externalLinks.length})`],
            ] as const
          ).map(([id, label]) => (
            <li key={id}>
              <button
                type="button"
                className={tab === id ? "govuk-button govuk-!-margin-bottom-0" : "govuk-button govuk-button--secondary govuk-!-margin-bottom-0"}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "expansions" && (
        <section>
          <h2 className="govuk-heading-m">Add synonym or acronym</h2>
          <form
            className="govuk-!-margin-bottom-6"
            onSubmit={(e) => {
              e.preventDefault();
              void create("expansions", { original: orig, expansion: exp, boost: Number(boost) || 2 }, () => {
                setOrig("");
                setExp("");
              });
            }}
          >
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="syn-orig">User phrase / acronym</label>
              <input className="govuk-input govuk-!-width-one-half" id="syn-orig" required value={orig} onChange={(e) => setOrig(e.target.value)} placeholder="e.g. good conduct" />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="syn-exp">Official expansion</label>
              <input className="govuk-input govuk-!-width-two-thirds" id="syn-exp" required value={exp} onChange={(e) => setExp(e.target.value)} placeholder="e.g. police clearance certificate DCI" />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="syn-boost">Boost weight</label>
              <input className="govuk-input govuk-input--width-4" id="syn-boost" type="number" step="0.1" min="0.1" max="10" value={boost} onChange={(e) => setBoost(e.target.value)} />
            </div>
            <button className="govuk-button" disabled={busy} type="submit">Add synonym</button>
          </form>
          <table className="govuk-table">
            <thead className="govuk-table__head"><tr className="govuk-table__row"><th className="govuk-table__header">Term</th><th className="govuk-table__header">Expansion</th><th className="govuk-table__header">Boost</th><th className="govuk-table__header">Action</th></tr></thead>
            <tbody className="govuk-table__body">
              {expansions.map((row) => (
                <tr key={row.id} className="govuk-table__row">
                  <td className="govuk-table__cell">{row.original}</td>
                  <td className="govuk-table__cell">{row.expansion}</td>
                  <td className="govuk-table__cell">{row.boost}</td>
                  <td className="govuk-table__cell"><button type="button" className="govuk-link" disabled={busy} onClick={() => void remove("expansions", row.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "denylist" && (
        <section>
          <h2 className="govuk-heading-m">Block term from autocomplete</h2>
          <form
            className="govuk-!-margin-bottom-6"
            onSubmit={(e) => {
              e.preventDefault();
              void create("denylist", { term: denyTerm, match_mode: denyMode, reason: denyReason }, () => {
                setDenyTerm("");
                setDenyReason("");
              });
            }}
          >
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="deny-term">Term</label>
              <input className="govuk-input govuk-!-width-one-half" id="deny-term" required value={denyTerm} onChange={(e) => setDenyTerm(e.target.value)} />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="deny-mode">Match mode</label>
              <select className="govuk-select" id="deny-mode" value={denyMode} onChange={(e) => setDenyMode(e.target.value)}>
                <option value="contains">Contains</option>
                <option value="prefix">Starts with</option>
                <option value="exact">Exact match</option>
              </select>
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="deny-reason">Reason (optional)</label>
              <input className="govuk-input govuk-!-width-two-thirds" id="deny-reason" value={denyReason} onChange={(e) => setDenyReason(e.target.value)} />
            </div>
            <button className="govuk-button" disabled={busy} type="submit">Add blocked term</button>
          </form>
          <table className="govuk-table">
            <thead className="govuk-table__head"><tr className="govuk-table__row"><th className="govuk-table__header">Term</th><th className="govuk-table__header">Match</th><th className="govuk-table__header">Reason</th><th className="govuk-table__header">Action</th></tr></thead>
            <tbody className="govuk-table__body">
              {denylist.map((row) => (
                <tr key={row.id} className="govuk-table__row">
                  <td className="govuk-table__cell">{row.term}</td>
                  <td className="govuk-table__cell">{row.match_mode}</td>
                  <td className="govuk-table__cell">{row.reason || "—"}</td>
                  <td className="govuk-table__cell"><button type="button" className="govuk-link" disabled={busy} onClick={() => void remove("denylist", row.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "bets" && (
        <section>
          <h2 className="govuk-heading-m">Add Best Bet or Worst Bet</h2>
          <form
            className="govuk-!-margin-bottom-6"
            onSubmit={(e) => {
              e.preventDefault();
              void create(
                "bets",
                {
                  query: betQuery,
                  match_type: betMatch,
                  bet_type: betType,
                  title: betTitle,
                  url: betUrl,
                  snippet: betSnippet,
                  position: 1,
                  is_active: true,
                },
                () => {
                  setBetQuery("");
                  setBetTitle("");
                  setBetUrl("");
                  setBetSnippet("");
                },
              );
            }}
          >
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-query">Query</label><input className="govuk-input govuk-!-width-one-half" id="bet-query" required value={betQuery} onChange={(e) => setBetQuery(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-type">Override type</label><select className="govuk-select" id="bet-type" value={betType} onChange={(e) => setBetType(e.target.value)}><option value="best">Best Bet (pin to top)</option><option value="worst">Worst Bet (hide URL)</option></select></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-match">Match type</label><select className="govuk-select" id="bet-match" value={betMatch} onChange={(e) => setBetMatch(e.target.value)}><option value="exact">Exact</option><option value="stemmed">Stemmed</option></select></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-title">Title</label><input className="govuk-input govuk-!-width-two-thirds" id="bet-title" required value={betTitle} onChange={(e) => setBetTitle(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-url">URL (/path or https://…)</label><input className="govuk-input govuk-!-width-two-thirds" id="bet-url" required value={betUrl} onChange={(e) => setBetUrl(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="bet-snippet">Summary (optional)</label><input className="govuk-input govuk-!-width-two-thirds" id="bet-snippet" value={betSnippet} onChange={(e) => setBetSnippet(e.target.value)} /></div>
            <button className="govuk-button" disabled={busy} type="submit">Save bet</button>
          </form>
          <table className="govuk-table">
            <thead className="govuk-table__head"><tr className="govuk-table__row"><th className="govuk-table__header">Query</th><th className="govuk-table__header">Type</th><th className="govuk-table__header">Title</th><th className="govuk-table__header">URL</th><th className="govuk-table__header">Action</th></tr></thead>
            <tbody className="govuk-table__body">
              {bets.map((row) => (
                <tr key={row.id} className="govuk-table__row">
                  <td className="govuk-table__cell">{row.query} ({row.match_type})</td>
                  <td className="govuk-table__cell">{row.bet_type === "best" ? "Best Bet" : "Worst Bet"}</td>
                  <td className="govuk-table__cell">{row.title}</td>
                  <td className="govuk-table__cell">{row.url}</td>
                  <td className="govuk-table__cell"><button type="button" className="govuk-link" disabled={busy} onClick={() => void remove("bets", row.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "external_links" && (
        <section>
          <h2 className="govuk-heading-m">Index external government portal</h2>
          <form
            className="govuk-!-margin-bottom-6"
            onSubmit={(e) => {
              e.preventDefault();
              void create(
                "external_links",
                {
                  title: extTitle,
                  url: extUrl,
                  organisation: extOrg,
                  topic: extTopic,
                  keywords: extKeywords,
                  description: extDesc,
                },
                () => {
                  setExtTitle("");
                  setExtUrl("");
                  setExtOrg("");
                  setExtTopic("");
                  setExtKeywords("");
                  setExtDesc("");
                },
              );
            }}
          >
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-title">Portal title</label><input className="govuk-input govuk-!-width-two-thirds" id="ext-title" required value={extTitle} onChange={(e) => setExtTitle(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-url">HTTPS URL</label><input className="govuk-input govuk-!-width-two-thirds" id="ext-url" type="url" required value={extUrl} onChange={(e) => setExtUrl(e.target.value)} placeholder="https://..." /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-org">Organisation</label><input className="govuk-input govuk-!-width-one-half" id="ext-org" value={extOrg} onChange={(e) => setExtOrg(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-topic">Topic</label><input className="govuk-input govuk-!-width-one-half" id="ext-topic" value={extTopic} onChange={(e) => setExtTopic(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-keywords">Keywords (comma-separated)</label><input className="govuk-input govuk-!-width-two-thirds" id="ext-keywords" value={extKeywords} onChange={(e) => setExtKeywords(e.target.value)} /></div>
            <div className="govuk-form-group"><label className="govuk-label" htmlFor="ext-desc">Description</label><textarea className="govuk-textarea govuk-!-width-two-thirds" id="ext-desc" rows={3} value={extDesc} onChange={(e) => setExtDesc(e.target.value)} /></div>
            <button className="govuk-button" disabled={busy} type="submit">Add portal</button>
          </form>
          <table className="govuk-table">
            <thead className="govuk-table__head"><tr className="govuk-table__row"><th className="govuk-table__header">Title</th><th className="govuk-table__header">Organisation</th><th className="govuk-table__header">URL</th><th className="govuk-table__header">Action</th></tr></thead>
            <tbody className="govuk-table__body">
              {externalLinks.map((row) => (
                <tr key={row.id} className="govuk-table__row">
                  <td className="govuk-table__cell">{row.title}</td>
                  <td className="govuk-table__cell">{row.organisation || "—"}</td>
                  <td className="govuk-table__cell">{row.url}</td>
                  <td className="govuk-table__cell"><button type="button" className="govuk-link" disabled={busy} onClick={() => void remove("external_links", row.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
