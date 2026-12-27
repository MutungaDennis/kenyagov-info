"use client";

import { useEffect, useRef, useState } from "react";

import SiteBannerForm from "@/components/admin/SiteBannerForm";
import SiteBannerPreview from "@/components/admin/SiteBannerPreview";
import styles from "@/components/admin/SiteBannerManager.module.css";
import {
  isSafeBannerLink,
  parseSiteBannerInput,
  SITE_BANNER_LIMITS,
  type SiteBanner,
  type SiteBannerInput,
} from "@/lib/site-banner-schema";

type EditorState = {
  id: string | null;
  draft: SiteBannerInput;
};

type Status = {
  tone: "success" | "error";
  text: string;
} | null;

type ApiResult = {
  banners?: SiteBanner[];
  error?: string;
};

const API_URL = "/api/admin/site-banner";

const BLANK_DRAFT: SiteBannerInput = {
  name: "",
  enabled: false,
  tag: "",
  message: "",
  linkLabel: "",
  linkUrl: "",
};

function describeDraftError(draft: SiteBannerInput): string | null {
  const name = draft.name.trim().replace(/\s+/g, " ");
  if (!name) {
    return "Enter a name for this banner so you can recognise it in the list.";
  }
  if (name.length > SITE_BANNER_LIMITS.name) {
    return `Keep the banner name to ${SITE_BANNER_LIMITS.name} characters or fewer.`;
  }

  const message = draft.message.trim().replace(/\s+/g, " ");
  if (!message) {
    return "Enter the banner text. A banner cannot be saved or switched on without text.";
  }
  if (message.length > SITE_BANNER_LIMITS.message) {
    return `Keep the banner text to ${SITE_BANNER_LIMITS.message} characters or fewer.`;
  }
  if (draft.tag.trim().length > SITE_BANNER_LIMITS.tag) {
    return `Keep the short label to ${SITE_BANNER_LIMITS.tag} characters or fewer.`;
  }

  const linkLabel = draft.linkLabel.trim();
  const linkUrl = draft.linkUrl.trim();
  if (Boolean(linkLabel) !== Boolean(linkUrl)) {
    return "Add both a link text and a link address, or leave both empty.";
  }
  if (linkLabel && linkUrl) {
    if (linkLabel.length > SITE_BANNER_LIMITS.linkLabel) {
      return `Keep the link text to ${SITE_BANNER_LIMITS.linkLabel} characters or fewer.`;
    }
    if (linkUrl.length > SITE_BANNER_LIMITS.linkUrl) {
      return `Keep the link address to ${SITE_BANNER_LIMITS.linkUrl} characters or fewer.`;
    }
    if (!isSafeBannerLink(linkUrl)) {
      return "Enter a link address that starts with / (for example /feedback) or a full https address.";
    }
  }

  return null;
}

async function sendRequest(url: string, init: RequestInit): Promise<ApiResult> {
  try {
    const response = await fetch(url, init);
    const result = (await response.json().catch(() => ({}))) as ApiResult;

    if (!response.ok || !Array.isArray(result.banners)) {
      return {
        error:
          result.error ??
          "The banner could not be saved. Check your connection and try again.",
      };
    }

    return { banners: result.banners };
  } catch {
    return {
      error:
        "The banner could not be saved. Check your connection and try again.",
    };
  }
}

function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export default function SiteBannerManager({
  initialBanners,
}: {
  initialBanners: SiteBanner[];
}) {
  const [banners, setBanners] = useState<SiteBanner[]>(() => initialBanners);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(null);

  const statusRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const busy = saving || pendingId !== null;
  const activeBanner = banners.find(
    (banner) => banner.enabled && banner.message.trim().length > 0,
  );

  const otherActiveBanner = editor
    ? banners.find(
        (banner) =>
          banner.enabled &&
          banner.id !== editor.id &&
          banner.message.trim().length > 0,
      )
    : undefined;

  useEffect(() => {
    if (status) statusRef.current?.focus();
  }, [status]);

  function scrollEditorIntoView() {
    window.setTimeout(() => {
      editorRef.current?.scrollIntoView?.({ block: "nearest" });
    }, 0);
  }

  function openCreate() {
    setEditor({ id: null, draft: { ...BLANK_DRAFT } });
    setEditorError("");
    setStatus(null);
    setDeleteId(null);
    scrollEditorIntoView();
  }

  function openEdit(banner: SiteBanner) {
    setEditor({
      id: banner.id,
      draft: {
        name: banner.name,
        enabled: banner.enabled,
        tag: banner.tag,
        message: banner.message,
        linkLabel: banner.linkLabel,
        linkUrl: banner.linkUrl,
      },
    });
    setEditorError("");
    setStatus(null);
    setDeleteId(null);
    scrollEditorIntoView();
  }

  function updateDraft(next: SiteBannerInput) {
    setEditor((current) => {
      if (!current) return current;
      const canShow = next.message.trim().length > 0;
      return {
        ...current,
        draft: { ...next, enabled: canShow ? next.enabled : false },
      };
    });
    setEditorError("");
  }

  async function saveEditor() {
    if (!editor || busy) return;

    const draftError = describeDraftError(editor.draft);
    if (draftError) {
      setEditorError(draftError);
      return;
    }

    const parsed = parseSiteBannerInput(editor.draft);
    if (!parsed.success) {
      setEditorError(
        "Check the banner details. A banner needs a name and text, link fields must be paired, and all fields must stay within their limits.",
      );
      return;
    }

    const isCreate = editor.id === null;
    const switchedFromName = otherActiveBanner?.name ?? null;

    setSaving(true);
    setEditorError("");
    setStatus(null);

    const result = await sendRequest(
      API_URL,
      isCreate
        ? jsonRequest("POST", parsed.data)
        : jsonRequest("PUT", { id: editor.id, ...parsed.data }),
    );

    setSaving(false);

    if (!result.banners) {
      setEditorError(result.error ?? "The banner could not be saved.");
      return;
    }

    setBanners(result.banners);
    setEditor(null);
    setDeleteId(null);

    const switchedOthers =
      parsed.data.enabled && switchedFromName
        ? ` “${switchedFromName}” was switched off.`
        : "";

    setStatus({
      tone: "success",
      text: parsed.data.enabled
        ? isCreate
          ? `“${parsed.data.name}” was added and is now showing on the site.${switchedOthers}`
          : `Changes saved. “${parsed.data.name}” is showing on the site.${switchedOthers}`
        : isCreate
          ? `“${parsed.data.name}” was added. It is hidden until you switch it on.`
          : `Changes saved. “${parsed.data.name}” is hidden on the site.`,
    });
  }

  async function toggleBanner(banner: SiteBanner, enable: boolean) {
    if (busy) return;

    if (enable && banner.message.trim().length === 0) {
      setStatus({
        tone: "error",
        text: `Add banner text before switching “${banner.name}” on.`,
      });
      return;
    }

    const hadOtherActive =
      enable &&
      banners.some(
        (item) => item.enabled && item.id !== banner.id && item.message.trim(),
      );

    setPendingId(banner.id);
    setStatus(null);
    setDeleteId(null);

    const result = await sendRequest(
      API_URL,
      jsonRequest("PATCH", { id: banner.id, enabled: enable }),
    );

    setPendingId(null);

    if (!result.banners) {
      setStatus({
        tone: "error",
        text: result.error ?? "The banner could not be updated.",
      });
      return;
    }

    setBanners(result.banners);
    const activeNow = result.banners.find(
      (item) => item.enabled && item.message.trim().length > 0,
    );

    if (enable) {
      setStatus({
        tone: "success",
        text: `“${banner.name}” is now showing on the site.${
          hadOtherActive ? " The banner that was showing has been switched off." : ""
        }`,
      });
    } else {
      setStatus({
        tone: "success",
        text: activeNow
          ? `“${banner.name}” is now hidden. “${activeNow.name}” is showing on the site.`
          : `“${banner.name}” is now hidden. No banner is showing on the site.`,
      });
    }
  }

  async function deleteBanner(banner: SiteBanner) {
    if (busy) return;

    setPendingId(banner.id);
    setStatus(null);

    const result = await sendRequest(
      `${API_URL}?id=${encodeURIComponent(banner.id)}`,
      { method: "DELETE" },
    );

    setPendingId(null);

    if (!result.banners) {
      setStatus({
        tone: "error",
        text: result.error ?? "The banner could not be deleted.",
      });
      return;
    }

    setBanners(result.banners);
    setDeleteId(null);
    if (editor?.id === banner.id) setEditor(null);

    const anotherActive = result.banners.some(
      (item) => item.enabled && item.message.trim().length > 0,
    );

    setStatus({
      tone: "success",
      text: `“${banner.name}” was deleted.${
        anotherActive ? "" : " No banner is showing on the site."
      }`,
    });
  }

  return (
    <div>
      <section className={styles.summary} aria-labelledby="current-banner-heading">
        <div className={styles.summaryHeader}>
          <h2 className="govuk-heading-m" id="current-banner-heading">
            Banner on the public site
          </h2>
          <strong
            className={`govuk-tag ${
              activeBanner ? "govuk-tag--green" : "govuk-tag--grey"
            }`}
          >
            {activeBanner ? "Showing" : "None showing"}
          </strong>
        </div>

        {activeBanner ? (
          <>
            <p className="govuk-body">
              {`“${activeBanner.name}” is showing on every public page, just below the header.`}
            </p>
            <SiteBannerPreview banner={activeBanner} />
            <p className={styles.note}>
              Only one banner can show at a time. Switching on another banner
              turns this one off.
            </p>
          </>
        ) : (
          <p className="govuk-body govuk-!-margin-bottom-0">
            No banner is showing. Public pages have no empty space above the
            page content, so the page starts directly under the header.
          </p>
        )}
      </section>

      {status &&
        (status.tone === "success" ? (
          <div
            className={styles.success}
            role="status"
            tabIndex={-1}
            ref={statusRef}
          >
            <p className="govuk-body govuk-!-margin-bottom-0">{status.text}</p>
          </div>
        ) : (
          <div
            className="govuk-error-summary"
            role="alert"
            tabIndex={-1}
            ref={statusRef}
          >
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <p className="govuk-body">{status.text}</p>
            </div>
          </div>
        ))}

      <div className={styles.toolbar}>
        <button
          type="button"
          className="govuk-button govuk-!-margin-bottom-0"
          onClick={openCreate}
          disabled={busy || editor?.id === null}
        >
          Add a banner
        </button>
        <p className={`govuk-body govuk-!-margin-bottom-0 ${styles.toolbarHint}`}>
          Create as many banners as you need, then choose which one is switched
          on.
        </p>
      </div>

      {editor && (
        <div className={styles.editor} ref={editorRef}>
          <SiteBannerForm
            mode={editor.id === null ? "create" : "edit"}
            draft={editor.draft}
            saving={saving}
            error={editorError}
            otherActiveBannerName={otherActiveBanner?.name ?? null}
            onChange={updateDraft}
            onSubmit={saveEditor}
            onCancel={() => {
              setEditor(null);
              setEditorError("");
            }}
          />
        </div>
      )}

      <section aria-labelledby="saved-banners-heading">
        <h2 className="govuk-heading-m" id="saved-banners-heading">
          Saved banners
        </h2>

        {banners.length === 0 ? (
          <p className="govuk-body">
            No banners have been created yet. Use “Add a banner” to create your
            first one.
          </p>
        ) : (
          <ul className={styles.list}>
            {banners.map((banner) => {
              const canShow = banner.message.trim().length > 0;
              const isActive = banner.enabled && canShow;
              const confirmingDelete = deleteId === banner.id;
              const isPending = pendingId === banner.id;

              return (
                <li
                  key={banner.id}
                  className={`${styles.card} ${isActive ? styles.cardActive : ""}`}
                >
                  <div className={styles.cardHeader}>
                    <h3 className={`govuk-heading-s ${styles.cardTitle}`}>
                      {banner.name}
                    </h3>
                    <strong
                      className={`govuk-tag ${
                        isActive ? "govuk-tag--green" : "govuk-tag--grey"
                      }`}
                    >
                      {isActive ? "Showing on site" : "Hidden"}
                    </strong>
                  </div>

                  {canShow ? (
                    <SiteBannerPreview banner={banner} />
                  ) : (
                    <p className="govuk-body govuk-!-margin-bottom-0">
                      No banner text yet. Add text before this banner can be
                      switched on.
                    </p>
                  )}

                  <div className={styles.cardActions}>
                    {isActive ? (
                      <button
                        type="button"
                        className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                        onClick={() => toggleBanner(banner, false)}
                        disabled={busy}
                        aria-label={`Turn off ${banner.name}`}
                      >
                        {isPending ? "Saving…" : "Turn off"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="govuk-button govuk-!-margin-bottom-0"
                        onClick={() => toggleBanner(banner, true)}
                        disabled={busy || !canShow}
                        aria-label={`Switch on ${banner.name}`}
                        aria-describedby={
                          !canShow ? `banner-no-text-${banner.id}` : undefined
                        }
                      >
                        {isPending ? "Saving…" : "Switch on"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                      onClick={() => openEdit(banner)}
                      disabled={busy}
                      aria-label={`Edit ${banner.name}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                      onClick={() =>
                        setDeleteId(confirmingDelete ? null : banner.id)
                      }
                      disabled={busy}
                      aria-label={`Delete ${banner.name}`}
                    >
                      Delete
                    </button>
                  </div>

                  {!canShow && (
                    <p
                      className={styles.smallNote}
                      id={`banner-no-text-${banner.id}`}
                    >
                      Add banner text before you can switch this banner on.
                    </p>
                  )}

                  {confirmingDelete && (
                    <div
                      className={styles.confirm}
                      role="group"
                      aria-label={`Confirm deleting ${banner.name}`}
                    >
                      <p className="govuk-body">
                        {`Delete “${banner.name}”? This cannot be undone.`}
                      </p>
                      <div className={styles.cardActions}>
                        <button
                          type="button"
                          className="govuk-button govuk-button--warning govuk-!-margin-bottom-0"
                          onClick={() => deleteBanner(banner)}
                          disabled={busy}
                          aria-label={`Confirm deleting ${banner.name}`}
                        >
                          {isPending ? "Deleting…" : "Delete banner"}
                        </button>
                        <button
                          type="button"
                          className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                          onClick={() => setDeleteId(null)}
                          disabled={busy}
                          aria-label={`Cancel deleting ${banner.name}`}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
