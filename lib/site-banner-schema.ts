export type SiteBannerConfig = {
  enabled: boolean;
  tag: string;
  message: string;
  linkLabel: string;
  linkUrl: string;
};

export type SiteBannerParseResult =
  | { success: true; data: SiteBannerConfig }
  | { success: false };

export const SITE_BANNER_LIMITS = {
  tag: 24,
  message: 300,
  linkLabel: 60,
  linkUrl: 500,
} as const;

export const DEFAULT_SITE_BANNER: SiteBannerConfig = {
  enabled: false,
  tag: "Beta",
  message:
    "This is an independent new website (not a government service) — your feedback will help us improve it.",
  linkLabel: "",
  linkUrl: "",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSafeBannerLink(value: string): boolean {
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;

  if (value.startsWith("/")) {
    return !value.startsWith("//") && !value.startsWith("/\\");
  }

  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function parseSiteBannerConfig(value: unknown): SiteBannerParseResult {
  if (!isRecord(value)) return { success: false };

  if (
    typeof value.enabled !== "boolean" ||
    typeof value.tag !== "string" ||
    typeof value.message !== "string" ||
    typeof value.linkLabel !== "string" ||
    typeof value.linkUrl !== "string"
  ) {
    return { success: false };
  }

  const tag = value.tag.trim();
  const message = value.message.trim().replace(/\s+/g, " ");
  const linkLabel = value.linkLabel.trim();
  const linkUrl = value.linkUrl.trim();

  if (tag.length > SITE_BANNER_LIMITS.tag) return { success: false };
  if (message.length === 0 || message.length > SITE_BANNER_LIMITS.message) {
    return { success: false };
  }
  if (linkLabel.length > SITE_BANNER_LIMITS.linkLabel) return { success: false };
  if (linkUrl.length > SITE_BANNER_LIMITS.linkUrl) return { success: false };
  if (Boolean(linkLabel) !== Boolean(linkUrl)) return { success: false };
  if (linkLabel && !isSafeBannerLink(linkUrl)) return { success: false };

  return {
    success: true,
    data: {
      enabled: value.enabled,
      tag,
      message,
      linkLabel,
      linkUrl,
    },
  };
}

export function parseSiteBannerRow(row: unknown): SiteBannerConfig {
  if (!isRecord(row)) return { ...DEFAULT_SITE_BANNER, enabled: false };

  const enabled = row.enabled === true;
  const tag = typeof row.tag === "string" ? row.tag.trim() : "";
  const message = typeof row.message === "string" ? row.message.trim() : "";

  if (!message || message.length > SITE_BANNER_LIMITS.message) {
    return { ...DEFAULT_SITE_BANNER, enabled: false };
  }

  const rawLabel = typeof row.link_label === "string" ? row.link_label.trim() : "";
  const rawUrl = typeof row.link_url === "string" ? row.link_url.trim() : "";
  const hasValidLink =
    Boolean(rawLabel) &&
    Boolean(rawUrl) &&
    rawLabel.length <= SITE_BANNER_LIMITS.linkLabel &&
    rawUrl.length <= SITE_BANNER_LIMITS.linkUrl &&
    isSafeBannerLink(rawUrl);

  return {
    enabled,
    tag: tag.slice(0, SITE_BANNER_LIMITS.tag),
    message,
    linkLabel: hasValidLink ? rawLabel : "",
    linkUrl: hasValidLink ? rawUrl : "",
  };
}
