"use client";

import { useState } from "react";

import {
  SITE_BANNER_LIMITS,
  parseSiteBannerConfig,
  type SiteBannerConfig,
} from "@/lib/site-banner-schema";

type SaveResult = {
  config?: SiteBannerConfig;
  error?: string;
};

export default function SiteBannerEditor({
  initialConfig,
}: {
  initialConfig: SiteBannerConfig;
}) {
  const [config, setConfig] = useState<SiteBannerConfig>(() => ({
    ...initialConfig,
  }));
  const [savedConfig, setSavedConfig] = useState<SiteBannerConfig>(() => ({
    ...initialConfig,
  }));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const hasChanges = JSON.stringify(config) !== JSON.stringify(savedConfig);
  const showsPreview = config.enabled && config.message.trim().length > 0;

  function update<K extends keyof SiteBannerConfig>(
    field: K,
    value: SiteBannerConfig[K],
  ) {
    setConfig((current) => ({ ...current, [field]: value }));
    setMessage("");
  }

  async function saveChanges() {
    const parsed = parseSiteBannerConfig(config);
    if (!parsed.success) {
      setMessage(
        "Check the banner text and link. Enter text, add both a link label and a valid site path or https address (or leave both empty), and keep within the character limits.",
      );
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/site-banner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = (await response.json().catch(() => ({}))) as SaveResult;

      if (!response.ok || !result.config) {
        setMessage(result.error ?? "The banner could not be saved. Try again.");
        return;
      }

      const nextConfig = { ...result.config };
      setConfig(nextConfig);
      setSavedConfig(nextConfig);
      setMessage(
        nextConfig.enabled
          ? "Changes saved. The banner is now shown on the site."
          : "Changes saved. The banner is now turned off and hidden on the site.",
      );
    } catch {
      setMessage("The banner could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="site-banner-settings-heading">
      <h2 className="govuk-heading-m" id="site-banner-settings-heading">
        Banner settings
      </h2>

      <div className="govuk-form-group">
        <fieldset className="govuk-fieldset">
          <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
            Visibility
          </legend>
          <div className="govuk-checkboxes" data-module="govuk-checkboxes">
            <div className="govuk-checkboxes__item">
              <input
                className="govuk-checkboxes__input"
                id="banner-enabled"
                name="enabled"
                type="checkbox"
                checked={config.enabled}
                onChange={(event) => update("enabled", event.target.checked)}
              />
              <label
                className="govuk-label govuk-checkboxes__label"
                htmlFor="banner-enabled"
              >
                Show the banner on the site
              </label>
              <div className="govuk-hint govuk-checkboxes__hint">
                When unticked, the banner is hidden on every public page and no
                space is left for it.
              </div>
            </div>
          </div>
        </fieldset>
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-tag">
          Short label <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint">
          Shown in the coloured tag, for example Beta or Advert. Leave empty to
          show the text without a tag.
        </div>
        <input
          className="govuk-input govuk-input--width-10"
          id="banner-tag"
          maxLength={SITE_BANNER_LIMITS.tag}
          value={config.tag}
          onChange={(event) => update("tag", event.target.value)}
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-message">
          Banner text
        </label>
        <div className="govuk-hint">
          Plain text shown on every public page below the header. Up to{" "}
          {SITE_BANNER_LIMITS.message} characters.
        </div>
        <textarea
          className="govuk-textarea"
          id="banner-message"
          rows={3}
          maxLength={SITE_BANNER_LIMITS.message}
          value={config.message}
          onChange={(event) => update("message", event.target.value)}
          required
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-link-label">
          Link text <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint">
          Add a link after the banner text. Enter both a link text and a link
          address, or leave both empty.
        </div>
        <input
          className="govuk-input govuk-input--width-20"
          id="banner-link-label"
          maxLength={SITE_BANNER_LIMITS.linkLabel}
          value={config.linkLabel}
          onChange={(event) => update("linkLabel", event.target.value)}
          placeholder="Give feedback"
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-link-url">
          Link address <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint">
          Use a site path such as /feedback or a full https address.
        </div>
        <input
          className="govuk-input govuk-input--width-30"
          id="banner-link-url"
          maxLength={SITE_BANNER_LIMITS.linkUrl}
          value={config.linkUrl}
          onChange={(event) => update("linkUrl", event.target.value)}
          placeholder="/feedback"
        />
      </div>

      <div className="govuk-!-margin-top-6 govuk-!-margin-bottom-6">
        <h2 className="govuk-heading-m">Preview</h2>
        {showsPreview ? (
          <div className="govuk-phase-banner">
            <p className="govuk-phase-banner__content">
              {config.tag.trim() && (
                <strong className="govuk-tag govuk-phase-banner__content__tag">
                  {config.tag.trim()}
                </strong>
              )}
              <span className="govuk-phase-banner__text">
                {config.message.trim().replace(/\s+/g, " ")}
                {config.linkLabel.trim() && config.linkUrl.trim() && (
                  <>
                    {" "}
                    <span className="govuk-link govuk-!-font-weight-bold">
                      {config.linkLabel.trim()}
                    </span>
                  </>
                )}
              </span>
            </p>
          </div>
        ) : (
          <p className="govuk-body govuk-hint">
            The banner is turned off. Nothing will show on the site.
          </p>
        )}
      </div>

      {message && (
        <p
          className="govuk-body"
          role={message.startsWith("Changes saved") ? "status" : "alert"}
        >
          {message}
        </p>
      )}

      <button
        className="govuk-button"
        type="button"
        onClick={saveChanges}
        disabled={saving || !hasChanges}
      >
        {saving ? "Saving…" : "Save banner settings"}
      </button>
    </section>
  );
}
