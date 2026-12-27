export type SiteBannerConfig = {
  enabled: boolean;
  tag: string;
  message: string;
  linkLabel: string;
  linkUrl: string;
};

export type SiteBannerInput = SiteBannerConfig & {
  name: string;
};

export type SiteBanner = SiteBannerInput & {
  id: string;
  updatedAt: string | null;
};

export type SiteBannerParseResult =
  | { success: true; data: SiteBannerInput }
  | { success: false };

export const SITE_BANNER_LIMITS = {
  name: 80,
  tag: 24,
  message: 300,
  linkLabel: 60,
  linkUrl: 500,
} as const;

export const DEFAULT_SITE_BANNER: SiteBannerConfig = {
  enabled: false,
  tag: "",
  message: "",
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

export function isSiteBannerId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function normalizeMessage(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function parseSiteBannerInput(value: unknown): SiteBannerParseResult {
  if (!isRecord(value)) return { success: false };

  if (
    typeof value.name !== "string" ||
    typeof value.enabled !== "boolean" ||
    typeof value.tag !== "string" ||
    typeof value.message !== "string" ||
    typeof value.linkLabel !== "string" ||
    typeof value.linkUrl !== "string"
  ) {
    return { success: false };
  }

  const name = value.name.trim().replace(/\s+/g, " ");
  const tag = value.tag.trim();
  const message = normalizeMessage(value.message);
  const linkLabel = value.linkLabel.trim();
  const linkUrl = value.linkUrl.trim();

  if (name.length === 0 || name.length > SITE_BANNER_LIMITS.name) {
    return { success: false };
  }
  if (tag.length > SITE_BANNER_LIMITS.tag) return { success: false };
  if (message.length === 0 || message.length > SITE_BANNER_LIMITS.message) {
    return { success: false };
  }
  if (value.enabled && message.length === 0) return { success: false };
  if (linkLabel.length > SITE_BANNER_LIMITS.linkLabel) return { success: false };
  if (linkUrl.length > SITE_BANNER_LIMITS.linkUrl) return { success: false };
  if (Boolean(linkLabel) !== Boolean(linkUrl)) return { success: false };
  if (linkLabel && !isSafeBannerLink(linkUrl)) return { success: false };

  return {
    success: true,
    data: {
      name,
      enabled: value.enabled,
      tag,
      message,
      linkLabel,
      linkUrl,
    },
  };
}

function readBannerFields(row: Record<string, unknown>): SiteBannerConfig | null {
  const message = typeof row.message === "string" ? normalizeMessage(row.message) : "";
  if (!message || message.length > SITE_BANNER_LIMITS.message) return null;

  const tag = typeof row.tag === "string" ? row.tag.trim() : "";
  const rawLabel = typeof row.link_label === "string" ? row.link_label.trim() : "";
  const rawUrl = typeof row.link_url === "string" ? row.link_url.trim() : "";
  const hasValidLink =
    Boolean(rawLabel) &&
    Boolean(rawUrl) &&
    rawLabel.length <= SITE_BANNER_LIMITS.linkLabel &&
    rawUrl.length <= SITE_BANNER_LIMITS.linkUrl &&
    isSafeBannerLink(rawUrl);

  return {
    enabled: row.enabled === true,
    tag: tag.slice(0, SITE_BANNER_LIMITS.tag),
    message,
    linkLabel: hasValidLink ? rawLabel : "",
    linkUrl: hasValidLink ? rawUrl : "",
  };
}

export function parseSiteBannerRow(row: unknown): SiteBannerConfig {
  if (!isRecord(row)) return { ...DEFAULT_SITE_BANNER };

  const fields = readBannerFields(row);
  if (!fields) return { ...DEFAULT_SITE_BANNER };

  // A banner without usable text can never be shown.
  if (!fields.message || !fields.enabled) {
    return { ...fields, enabled: false };
  }

  return fields;
}

export function parseSiteBannerAdminRow(row: unknown): SiteBanner | null {
  if (!isRecord(row) || typeof row.id !== "string" || !isSiteBannerId(row.id)) {
    return null;
  }

  const fields = readBannerFields(row);
  if (!fields) return null;

  const name =
    typeof row.name === "string" && row.name.trim()
      ? row.name.trim().slice(0, SITE_BANNER_LIMITS.name)
      : "Site banner";

  return {
    ...fields,
    enabled: fields.enabled && fields.message.length > 0,
    id: row.id,
    name,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}
