"use client";

import type { FormEvent } from "react";

import SiteBannerPreview from "@/components/admin/SiteBannerPreview";
import styles from "@/components/admin/SiteBannerManager.module.css";
import {
  SITE_BANNER_LIMITS,
  type SiteBannerInput,
} from "@/lib/site-banner-schema";

type SiteBannerFormProps = {
  mode: "create" | "edit";
  draft: SiteBannerInput;
  saving: boolean;
  error: string;
  otherActiveBannerName: string | null;
  onChange: (next: SiteBannerInput) => void;
  onSubmit: () => void;
  onCancel: () => void;
};

export default function SiteBannerForm({
  mode,
  draft,
  saving,
  error,
  otherActiveBannerName,
  onChange,
  onSubmit,
  onCancel,
}: SiteBannerFormProps) {
  const canShow = draft.message.trim().length > 0;

  function update<K extends keyof SiteBannerInput>(
    field: K,
    value: SiteBannerInput[K],
  ) {
    onChange({ ...draft, [field]: value });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  let visibilityHint = "Only one banner can show at a time.";
  if (!canShow) {
    visibilityHint =
      "Add banner text first. A banner with no text cannot be switched on.";
  } else if (otherActiveBannerName) {
    visibilityHint = `Only one banner can show at a time. Switching this on will turn off “${otherActiveBannerName}”.`;
  } else if (mode === "edit" && draft.enabled) {
    visibilityHint =
      "This banner is showing on every public page, just below the header.";
  } else {
    visibilityHint =
      "When switched on, this banner appears on every public page just below the header.";
  }

  return (
    <form aria-labelledby="banner-form-heading" onSubmit={handleSubmit} noValidate>
      <h2 className="govuk-heading-l" id="banner-form-heading">
        {mode === "create" ? "Add a banner" : `Edit “${draft.name.trim() || "banner"}”`}
      </h2>

      {error && (
        <div
          className="govuk-error-summary"
          role="alert"
          aria-labelledby="banner-form-error-title"
        >
          <h3 className="govuk-error-summary__title" id="banner-form-error-title">
            There is a problem
          </h3>
          <div className="govuk-error-summary__body">
            <p className="govuk-body">{error}</p>
          </div>
        </div>
      )}

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-name">
          Banner name
        </label>
        <div className="govuk-hint" id="banner-name-hint">
          Used in this list so you can tell banners apart. It is not shown on
          the public site.
        </div>
        <input
          className="govuk-input"
          id="banner-name"
          name="name"
          maxLength={SITE_BANNER_LIMITS.name}
          value={draft.name}
          onChange={(event) => update("name", event.target.value)}
          aria-describedby="banner-name-hint"
          placeholder="For example: Beta notice"
          autoComplete="off"
          required
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-message">
          Banner text
        </label>
        <div className="govuk-hint" id="banner-message-hint">
          Plain text shown on every public page below the header. Up to{" "}
          {SITE_BANNER_LIMITS.message} characters. Required.
        </div>
        <textarea
          className="govuk-textarea"
          id="banner-message"
          name="message"
          rows={3}
          maxLength={SITE_BANNER_LIMITS.message}
          value={draft.message}
          onChange={(event) => update("message", event.target.value)}
          aria-describedby="banner-message-hint"
          required
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-tag">
          Short label{" "}
          <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint" id="banner-tag-hint">
          Shown in the coloured tag, for example Beta or Advert. Leave empty to
          show the text without a tag.
        </div>
        <input
          className="govuk-input govuk-input--width-10"
          id="banner-tag"
          name="tag"
          maxLength={SITE_BANNER_LIMITS.tag}
          value={draft.tag}
          onChange={(event) => update("tag", event.target.value)}
          aria-describedby="banner-tag-hint"
          autoComplete="off"
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-link-label">
          Link text{" "}
          <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint" id="banner-link-hint">
          Add a link after the banner text. Enter both a link text and a link
          address, or leave both empty.
        </div>
        <input
          className="govuk-input govuk-input--width-20"
          id="banner-link-label"
          name="linkLabel"
          maxLength={SITE_BANNER_LIMITS.linkLabel}
          value={draft.linkLabel}
          onChange={(event) => update("linkLabel", event.target.value)}
          aria-describedby="banner-link-hint"
          placeholder="Give feedback"
          autoComplete="off"
        />
      </div>

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="banner-link-url">
          Link address{" "}
          <span className="govuk-hint govuk-!-display-inline">(optional)</span>
        </label>
        <div className="govuk-hint" id="banner-link-url-hint">
          Use a site path such as /feedback or a full https address.
        </div>
        <input
          className="govuk-input govuk-input--width-30"
          id="banner-link-url"
          name="linkUrl"
          maxLength={SITE_BANNER_LIMITS.linkUrl}
          value={draft.linkUrl}
          onChange={(event) => update("linkUrl", event.target.value)}
          aria-describedby="banner-link-url-hint"
          placeholder="/feedback"
          autoComplete="off"
        />
      </div>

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
                checked={canShow && draft.enabled}
                disabled={!canShow || saving}
                onChange={(event) => update("enabled", event.target.checked)}
                aria-describedby="banner-enabled-hint"
              />
              <label
                className="govuk-label govuk-checkboxes__label"
                htmlFor="banner-enabled"
              >
                Show on the public site
              </label>
              <div
                className="govuk-hint govuk-checkboxes__hint"
                id="banner-enabled-hint"
              >
                {visibilityHint}
              </div>
            </div>
          </div>
        </fieldset>
      </div>

      <div className={styles.preview}>
        <h3 className="govuk-heading-s">Preview</h3>
        {canShow ? (
          <SiteBannerPreview banner={draft} />
        ) : (
          <p className="govuk-body govuk-hint">
            Add banner text to see a preview. A banner with no text will not
            show on the site.
          </p>
        )}
      </div>

      <div className={styles.actions}>
        <button
          className="govuk-button govuk-!-margin-bottom-0"
          type="submit"
          disabled={saving}
        >
          {saving
            ? "Saving…"
            : mode === "create"
              ? "Add banner"
              : "Save changes"}
        </button>
        <button
          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
          type="button"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
