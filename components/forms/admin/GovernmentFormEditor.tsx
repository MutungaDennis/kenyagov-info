
"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { adminPath } from "@/lib/admin-path";
import {
  GOVERNMENT_FORM_MAX_HTML_LENGTH,
  getGovernmentFormOfficialLinks,
  slugifyGovernmentForm,
  type GovernmentForm,
  type GovernmentFormOfficialLink,
} from "@/lib/government-forms";
import GovernmentFormContent from "@/components/forms/GovernmentFormContent";

type FormState = {
  department_name: string;
  department_slug: string;
  slug: string;
  title: string;
  summary: string;
  form_code: string;
  content_html: string;
  official_links: GovernmentFormOfficialLink[];
  is_published: boolean;
  sort_order: string;
};

type FormResponse = {
  data: GovernmentForm & {
    preview_html?: string;
    sanitization_changed?: boolean;
  };
  error?: string;
};

const EMPTY_FORM: FormState = {
  department_name: "",
  department_slug: "",
  slug: "",
  title: "",
  summary: "",
  form_code: "",
  content_html: "",
  official_links: [],
  is_published: false,
  sort_order: "0",
};

async function fetchForm(url: string): Promise<FormResponse> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
  });

  const result = (await response.json()) as FormResponse;

  if (!response.ok) {
    throw new Error(result.error || "Could not load this form.");
  }

  return result;
}

function toFormState(form: GovernmentForm): FormState {
  return {
    department_name: form.department_name,
    department_slug: form.department_slug,
    slug: form.slug,
    title: form.title,
    summary: form.summary || "",
    form_code: form.form_code || "",
    content_html: form.content_html,
    official_links: getGovernmentFormOfficialLinks(form),
    is_published: form.is_published,
    sort_order: String(form.sort_order),
  };
}

export default function GovernmentFormEditor({ id }: { id?: string }) {
  const router = useRouter();

  const key = id
    ? `/api/admin/forms/${encodeURIComponent(id)}`
    : null;

  const {
    data,
    error: loadError,
    isLoading,
  } = useSWR(key, fetchForm, {
    revalidateOnFocus: false,
  });

  const [formOverride, setFormOverride] = useState<FormState | null>(null);
  const [previewHtmlOverride, setPreviewHtmlOverride] = useState<string | null>(null);
  const [previewSourceOverride, setPreviewSourceOverride] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const record = id && data?.data?.id === id ? data.data : null;
  const form = formOverride ?? (record ? toFormState(record) : EMPTY_FORM);

  const previewHtml = previewHtmlOverride ?? record?.preview_html ?? "";
  const previewSource = previewSourceOverride ?? record?.content_html ?? "";

  const ready = !id || Boolean(record);

  const update = <K extends keyof FormState>(
    field: K,
    value: FormState[K],
  ) => {
    setFormOverride((current) => ({
      ...(current ?? form),
      [field]: value,
    }));
  };

  const updateOfficialLink = (
    index: number,
    field: keyof GovernmentFormOfficialLink,
    value: string,
  ) => {
    update(
      "official_links",
      form.official_links.map((link, linkIndex) =>
        linkIndex === index
          ? { ...link, [field]: value }
          : link,
      ),
    );
  };

  const addOfficialLink = () => {
    if (form.official_links.length < 10) {
      update("official_links", [
        ...form.official_links,
        { label: "", url: "" },
      ]);
    }
  };

  const removeOfficialLink = (index: number) => {
    update(
      "official_links",
      form.official_links.filter(
        (_, linkIndex) => linkIndex !== index,
      ),
    );
  };

  const importHtml = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError(null);
    setMessage(null);

    if (!/\.html?$/i.test(file.name)) {
      setError("Choose an .html or .htm file.");
      event.target.value = "";
      return;
    }

    if (file.size > GOVERNMENT_FORM_MAX_HTML_LENGTH) {
      setError("The HTML file must be no larger than 2 MB.");
      event.target.value = "";
      return;
    }

    try {
      const content = await file.text();

      if (!content.trim()) {
        throw new Error("The selected HTML file is empty.");
      }

      setFormOverride((current) => ({
        ...(current ?? form),
        content_html: content,
      }));

      setPreviewHtmlOverride("");
      setMessage(
        `${file.name} loaded. Review the HTML preview before publishing.`,
      );
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? fileError.message
          : "Could not read the selected file.",
      );
    }

    event.target.value = "";
  };

  const preview = async () => {
    setPreviewing(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/admin/forms/preview", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content_html: form.content_html,
        }),
      });

      const result = (await response.json()) as {
        preview_html?: string;
        sanitization_changed?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          result.error || "Could not preview this HTML.",
        );
      }

      setPreviewHtmlOverride(result.preview_html || "");
      setPreviewSourceOverride(form.content_html);

      setMessage(
        result.sanitization_changed
          ? "Preview updated. Unsupported or unsafe markup, attributes, and CSS were removed or normalized. Review the preview before saving."
          : "Preview updated. The submitted markup and formatting passed the safety rules unchanged.",
      );
    } catch (previewError) {
      setError(
        previewError instanceof Error
          ? previewError.message
          : "Could not preview this HTML.",
      );
    } finally {
      setPreviewing(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaving(true);
    setMessage(null);
    setError(null);

    const sortOrder = Number(form.sort_order);

    if (
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0 ||
      sortOrder > 100_000
    ) {
      setError(
        "Sort order must be a whole number from 0 to 100,000.",
      );
      setSaving(false);
      return;
    }

    const body = {
      ...form,

      // CitizenGuide provides static HTML transcriptions,
      // not interactive government form submissions.
      is_fillable: false,

      department_slug:
        form.department_slug ||
        slugifyGovernmentForm(form.department_name),

      slug:
        form.slug ||
        slugifyGovernmentForm(form.title),

      sort_order: sortOrder,
      summary: form.summary || null,
      form_code: form.form_code || null,

      official_links: form.official_links.filter(
        (link) => link.label.trim() || link.url.trim(),
      ),

      source_pdf_url: null,
      source_url: null,
    };

    try {
      const response = await fetch(
        id
          ? `/api/admin/forms/${encodeURIComponent(id)}`
          : "/api/admin/forms",
        {
          method: id ? "PATCH" : "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );

      const result = (await response.json()) as FormResponse;

      if (!response.ok) {
        throw new Error(
          result.error || "Could not save this form.",
        );
      }

      setMessage(
        result.data.sanitization_changed
          ? "Government form saved. Unsupported or unsafe markup, attributes, and CSS were removed or normalized; review the sanitized preview."
          : "Government form saved. The allowed HTML formatting was preserved.",
      );

      if (id && result.data) {
        setFormOverride(toFormState(result.data));
        setPreviewHtmlOverride(result.data.preview_html || "");
        setPreviewSourceOverride(result.data.content_html);
      } else {
        const saveNotice = result.data.sanitization_changed
          ? "sanitized"
          : "ok";
        router.push(`${adminPath("forms")}?saved=${saveNotice}`);
        router.refresh();
      }
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save this form.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (
      !id ||
      !window.confirm(
        "Permanently delete this government form? This cannot be undone.",
      )
    ) {
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/admin/forms/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );

      const result = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          result.error || "Could not delete this form.",
        );
      }

      router.push(adminPath("forms"));
      router.refresh();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this form.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const previewOutdated = previewSource !== form.content_html;

  return (
    <div className="govuk-width-container">
      <Link
        href={adminPath("forms")}
        className="govuk-back-link"
      >
        Back to government forms
      </Link>

      <section
        className="govuk-!-margin-top-5"
        aria-labelledby="form-editor-heading"
      >
        <span className="govuk-caption-xl">
          Government forms
        </span>

        <h1
          id="form-editor-heading"
          className="govuk-heading-xl"
        >
          {id ? "Edit form" : "Add a form"}
        </h1>

        <p className="govuk-body-l">
          Store the accessible HTML transcription with its
          department and source links. Slugs create the public
          form address.
        </p>

        {(loadError || error) && (
          <div
            className="govuk-error-summary"
            role="alert"
            aria-labelledby="form-editor-error-heading"
          >
            <h2
              id="form-editor-error-heading"
              className="govuk-error-summary__title"
            >
              There is a problem
            </h2>

            <p className="govuk-body">
              {error || loadError?.message}
            </p>
          </div>
        )}

        {message && (
          <div
            className="govuk-notification-banner govuk-notification-banner--success"
            role="status"
          >
            <div className="govuk-notification-banner__content">
              <p className="govuk-body">{message}</p>
            </div>
          </div>
        )}

        {!message && !formOverride && record?.sanitization_changed && (
          <p className="govuk-warning-text" role="status">
            <span className="govuk-warning-text__icon" aria-hidden="true">!</span>
            <span className="govuk-warning-text__text">
              <strong className="govuk-warning-text__assistive">Notice</strong>
              Unsupported or unsafe markup, attributes, or CSS in this stored form were removed or normalized for the preview.
            </span>
          </p>
        )}

        {id && isLoading && (
          <p className="govuk-body" role="status">
            Loading form…
          </p>
        )}

        {ready && !loadError && (
          <form onSubmit={save}>
            <div className="govuk-grid-row">
              <div className="govuk-grid-column-one-half">
                <div className="govuk-form-group">
                  <label
                    className="govuk-label"
                    htmlFor="government-form-department"
                  >
                    Department or area
                  </label>

                  <div
                    className="govuk-hint"
                    id="government-form-department-hint"
                  >
                    For example, Lands, Police, Foreign Affairs
                    or Immigration.
                  </div>

                  <input
                    className="govuk-input"
                    id="government-form-department"
                    aria-describedby="government-form-department-hint"
                    value={form.department_name}
                    onChange={(event) =>
                      update("department_name", event.target.value)
                    }
                    required
                    maxLength={160}
                  />
                </div>
              </div>

              <div className="govuk-grid-column-one-half">
                <div className="govuk-form-group">
                  <label
                    className="govuk-label"
                    htmlFor="government-form-department-slug"
                  >
                    Department URL slug
                  </label>

                  <input
                    className="govuk-input"
                    id="government-form-department-slug"
                    value={form.department_slug}
                    onChange={(event) =>
                      update("department_slug", event.target.value)
                    }
                    placeholder="foreign-affairs"
                    maxLength={160}
                  />

                  <div className="govuk-hint">
                    Leave blank to generate it from the department name.
                  </div>
                </div>
              </div>
            </div>

            <div className="govuk-form-group">
              <label
                className="govuk-label"
                htmlFor="government-form-title"
              >
                Form title
              </label>

              <input
                className="govuk-input"
                id="government-form-title"
                value={form.title}
                onChange={(event) =>
                  update("title", event.target.value)
                }
                required
                maxLength={300}
              />
            </div>

            <div className="govuk-grid-row">
              <div className="govuk-grid-column-two-thirds">
                <div className="govuk-form-group">
                  <label
                    className="govuk-label"
                    htmlFor="government-form-slug"
                  >
                    Form URL slug
                  </label>

                  <input
                    className="govuk-input"
                    id="government-form-slug"
                    value={form.slug}
                    onChange={(event) =>
                      update("slug", event.target.value)
                    }
                    placeholder="application-for-entry-permit"
                    maxLength={160}
                  />

                  <div className="govuk-hint">
                    Leave blank to generate it from the title.
                    Existing links stay stable unless you change
                    this value.
                  </div>
                </div>
              </div>

              <div className="govuk-grid-column-one-third">
                <div className="govuk-form-group">
                  <label
                    className="govuk-label"
                    htmlFor="government-form-code"
                  >
                    Form number
                  </label>

                  <input
                    className="govuk-input govuk-input--width-5"
                    id="government-form-code"
                    value={form.form_code}
                    onChange={(event) =>
                      update("form_code", event.target.value)
                    }
                    maxLength={80}
                    placeholder="Form 25"
                  />
                </div>
              </div>
            </div>

            <div className="govuk-form-group">
              <label
                className="govuk-label"
                htmlFor="government-form-summary"
              >
                Short description
              </label>

              <textarea
                className="govuk-textarea"
                id="government-form-summary"
                rows={3}
                value={form.summary}
                onChange={(event) =>
                  update("summary", event.target.value)
                }
                maxLength={3000}
              />
            </div>

            <fieldset
              className="govuk-fieldset govuk-!-margin-bottom-6"
              aria-describedby="government-form-links-hint"
            >
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
                Official form links
              </legend>

              <p
                className="govuk-hint"
                id="government-form-links-hint"
              >
                Add the official PDF or source page. The link
                appears above the public HTML transcription. Use
                HTTPS URLs.
              </p>

              {form.official_links.map((link, index) => (
                <div
                  className="govuk-form-group govuk-!-margin-bottom-4"
                  key={`official-link-${index}`}
                >
                  <div className="govuk-grid-row">
                    <div className="govuk-grid-column-one-half">
                      <label
                        className="govuk-label"
                        htmlFor={`government-form-link-label-${index}`}
                      >
                        Link label
                      </label>

                      <input
                        className="govuk-input"
                        id={`government-form-link-label-${index}`}
                        value={link.label}
                        onChange={(event) =>
                          updateOfficialLink(
                            index,
                            "label",
                            event.target.value,
                          )
                        }
                        maxLength={120}
                        placeholder="Download official PDF"
                      />
                    </div>

                    <div className="govuk-grid-column-one-half">
                      <label
                        className="govuk-label"
                        htmlFor={`government-form-link-url-${index}`}
                      >
                        Official URL
                      </label>

                      <input
                        className="govuk-input"
                        id={`government-form-link-url-${index}`}
                        type="url"
                        inputMode="url"
                        value={link.url}
                        onChange={(event) =>
                          updateOfficialLink(
                            index,
                            "url",
                            event.target.value,
                          )
                        }
                        maxLength={2048}
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <button
                    className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                    type="button"
                    onClick={() => removeOfficialLink(index)}
                    aria-label={`Remove official link ${index + 1}`}
                  >
                    Remove link
                  </button>
                </div>
              ))}

              {form.official_links.length < 10 ? (
                <button
                  className="govuk-button govuk-button--secondary"
                  type="button"
                  onClick={addOfficialLink}
                >
                  Add another official link
                </button>
              ) : (
                <p className="govuk-hint">
                  A form can have up to 10 official links.
                </p>
              )}
            </fieldset>

            <div className="govuk-form-group">
              <label
                className="govuk-label govuk-label--m"
                htmlFor="government-form-html-file"
              >
                Upload converted HTML
              </label>

              <div
                id="government-form-html-file-hint"
                className="govuk-hint"
              >
                Choose an .html or .htm file, up to 2 MB.
                The file is read as text and stored in Supabase
                with the form record.
              </div>

              <input
                className="govuk-file-upload"
                id="government-form-html-file"
                type="file"
                accept=".html,.htm,text/html"
                aria-describedby="government-form-html-file-hint"
                onChange={importHtml}
              />
            </div>

            <div className="govuk-form-group">
              <label
                className="govuk-label govuk-label--m"
                htmlFor="government-form-content"
              >
                HTML form content
              </label>

              <div
                className="govuk-hint"
                id="government-form-content-hint"
              >
                Safe inline styles are preserved for alignment,
                typography, borders, tables and spacing. For example:{" "}
                <code>{'<h2 style="text-align: center;">REPUBLIC OF KENYA</h2>'}</code>.{" "}
                Unsafe tags, attributes and CSS are removed; the preview
                uses the same sanitizer and renderer as the public page.
              </div>

              <textarea
                className="govuk-textarea"
                id="government-form-content"
                rows={24}
                spellCheck={false}
                aria-describedby="government-form-content-hint government-form-content-size"
                value={form.content_html}
                onChange={(event) =>
                  update("content_html", event.target.value)
                }
                required
              />

              <p
                className="govuk-hint"
                id="government-form-content-size"
                aria-live="polite"
              >
                {form.content_html.length.toLocaleString("en-KE")} /{" "}
                {GOVERNMENT_FORM_MAX_HTML_LENGTH.toLocaleString("en-KE")}{" "}
                characters
              </p>
            </div>

            <div className="govuk-grid-row">
              <div className="govuk-grid-column-one-half">
                <div className="govuk-form-group">
                  <label
                    className="govuk-label"
                    htmlFor="government-form-sort-order"
                  >
                    Display order
                  </label>

                  <input
                    className="govuk-input govuk-input--width-5"
                    id="government-form-sort-order"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={form.sort_order}
                    onChange={(event) =>
                      update("sort_order", event.target.value)
                    }
                  />

                  <div className="govuk-hint">
                    Lower numbers appear first within a department.
                  </div>
                </div>
              </div>

              <div className="govuk-grid-column-one-half">
                <div className="govuk-checkboxes govuk-!-margin-top-5">
                  <div className="govuk-checkboxes__item">
                    <input
                      className="govuk-checkboxes__input"
                      id="government-form-published"
                      name="is_published"
                      type="checkbox"
                      checked={form.is_published}
                      onChange={(event) =>
                        update("is_published", event.target.checked)
                      }
                    />

                    <label
                      className="govuk-label govuk-checkboxes__label"
                      htmlFor="government-form-published"
                    >
                      Publish this form
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="govuk-button-group">
              <button
                className="govuk-button govuk-button--secondary"
                type="button"
                onClick={preview}
                disabled={
                  previewing ||
                  saving ||
                  !form.content_html.trim()
                }
              >
                {previewing
                  ? "Preparing preview…"
                  : "Preview formatted HTML"}
              </button>

              <button
                className="govuk-button"
                type="submit"
                disabled={saving || previewing}
              >
                {saving ? "Saving…" : "Save form"}
              </button>

              {id && (
                <button
                  className="govuk-button govuk-button--warning"
                  type="button"
                  onClick={remove}
                  disabled={deleting || saving}
                >
                  {deleting ? "Deleting…" : "Delete form"}
                </button>
              )}
            </div>
          </form>
        )}

        {previewHtml && (
          <details
            className="govuk-details govuk-!-margin-top-6"
            open
          >
            <summary className="govuk-details__summary">
              <span className="govuk-details__summary-text">
                {previewOutdated
                  ? "Preview is out of date — show last safe preview"
                  : "Show safe formatted preview"}
              </span>
            </summary>

            <div className="govuk-details__text">
              <p className="govuk-hint">
                This preview uses the same sanitizer and static form renderer as the public page. Update it after editing the HTML source.
              </p>

              <GovernmentFormContent
                sanitizedHtml={previewHtml}
              />
            </div>
          </details>
        )}

        {id && !isLoading && loadError && (
          <Link
            className="govuk-link"
            href={adminPath("forms")}
          >
            Return to forms list
          </Link>
        )}
      </section>
    </div>
  );
}
