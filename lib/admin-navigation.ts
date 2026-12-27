export const ADMIN_NAVIGATION = [
  { title: "Overview", items: [{ path: "", label: "Dashboard" }] },
  { title: "Government directory", items: [
    { path: "institutions", label: "Institutions" }, { path: "diplomatic-missions", label: "Diplomatic missions" }, { path: "schools", label: "Schools" },
    { path: "officials", label: "National officials" }, { path: "mcas", label: "County MCAs" },
  ] },
  { title: "Presidency", items: [
    { path: "presidential-speeches", label: "Presidential speeches" },
  ] },
  { title: "Parliament and Hansard", items: [
    { path: "parliamentary-committees", label: "Parliamentary committees" },
    { path: "hansard", label: "Parliamentary Hansard" },
  ] },
  { title: "Law and publications", items: [
    { path: "constitution", label: "Constitution" }, { path: "legislation", label: "Acts and county laws" },
    { path: "gazette", label: "Kenya Gazette" }, { path: "forms", label: "Government forms" }, { path: "documents", label: "Documents" },
  ] },
  { title: "Services and elections", items: [
    { path: "services", label: "Public services" }, { path: "guides", label: "Guides glossary and acronyms" }, { path: "polling-stations/upload", label: "Polling stations" },
    { path: "elections/political-parties", label: "Political parties" }, { path: "elections/coalitions", label: "Coalitions" },
  ] },
  { title: "Citizen responses", items: [
    { path: "contact", label: "Contact messages" }, { path: "feedback", label: "General feedback" },
    { path: "page-feedback", label: "Page feedback" }, { path: "bug-reports", label: "Bug reports" },
  ] },
  { title: "Open data", items: [
    { path: "open-data-corrections", label: "Open-data corrections" },
    { path: "open-data-publication", label: "Open-data publishing" },
    { path: "open-data-downloads", label: "Open-data downloads" },
  ] },
  { title: "Site management", items: [
    { path: "search", label: "Site search" },
    { path: "homepage-highlights", label: "Homepage highlights" },
    { path: "site-banner", label: "Site banner" },
    { path: "analytics", label: "Analytics" }, { path: "site-status", label: "Site status" },
  ] },
] as const;
