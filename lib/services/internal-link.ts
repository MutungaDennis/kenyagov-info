const SITE_HOSTS = new Set(["citizenguide.ke", "www.citizenguide.ke"]);

/** Returns an app-relative URL for same-site links, including absolute site URLs. */
export function getInternalHref(href: string): string | null {
  const value = href.trim();
  if (!value) return null;

  if (value.startsWith("/")) return value.startsWith("//") ? null : value;

  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.port ||
      !SITE_HOSTS.has(url.hostname.toLowerCase())
    ) {
      return null;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
