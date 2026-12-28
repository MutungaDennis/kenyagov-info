"use client";

import { useId, useMemo, useState } from "react";
import {
  type CategoryOption,
  type MinistryOption,
  type ServiceFormState,
  type ServiceListRow,
  formSnapshot,
  formToPayload,
} from "./types";
import { CheckboxMultiSelect, ExpandableTextarea } from "./form-controls";
import InstitutionMultiPicker from "./InstitutionMultiPicker";
import SmartAnswerBuilder from "./SmartAnswerBuilder";
import SmartAnswerVisualEditor from "./SmartAnswerVisualEditor";
import { validateSmartAnswerFlow } from "@/lib/services/smart-answer";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

type Props = {
  initial: ServiceFormState;
  ministries: MinistryOption[];
  categories: CategoryOption[];
  allServices: ServiceListRow[];
  onSaved: () => void;
  onCancel: () => void;
  onMinistriesChange?: (items: MinistryOption[]) => void;
  onCategoriesChange?: (items: CategoryOption[]) => void;
};

export default function ServiceEditor({
  initial,
  categories,
  allServices,
  onSaved,
  onCancel,
}: Props) {
  const [form, setForm] = useState<ServiceFormState>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    formSnapshot(initial),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const relatedOptions = useMemo(
    () => allServices.filter((s) => s._id !== form._id),
    [allServices, form._id],
  );

  const isDirty = formSnapshot(form) !== savedSnapshot;

  const set = <K extends keyof ServiceFormState>(
    key: K,
    value: ServiceFormState[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const onTitleBlur = () => {
    if (!form.slug.trim() && form.title.trim()) {
      set("slug", slugify(form.title));
    }
  };

  const showPhysicalVisits =
    form.executionMode === "hybrid" || form.executionMode === "manual";

  const save = async () => {
    const title = form.title.trim();
    const summary = form.summary.trim();
    if (!title || !summary) {
      setError("Add a clear title and a short summary before saving.");
      return;
    }
    if (form.template_type === "smart_answer") {
      const flowError = validateSmartAnswerFlow(form.smart_answer_flow);
      if (flowError) {
        setError(flowError);
        return;
      }
    }
    if (form.template_type === "default" && form.steps.length > 7) {
      setError("Keep the main journey to 7 steps or fewer. Put alternatives in Service pathways.");
      return;
    }
    if (form.template_type === "default" && form.executionMode === "online" && form.physicalVisits.length > 0) {
      setError("This service is marked online only. Remove physical visits or change the application channel.");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/services/save", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formToPayload(form)),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Save failed");
      }
      setMessage(`Saved. Public URL: /${json.slug}`);
      const nextForm = json.id ? { ...form, _id: String(json.id) } : form;
      if (json.id) setForm(nextForm);
      setSavedSnapshot(formSnapshot(nextForm));
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="govuk-!-margin-bottom-8">
      <h2 className="govuk-heading-l">
        {form._id ? "Edit service guide" : "New service guide"}
      </h2>
      <p className="govuk-body">
        Write for citizens. Keep the main journey short and linear; put genuine alternatives in pathways or county requirements. The primary button takes people to an official portal (eCitizen or an agency site) — this site provides information, not applications.
      </p>
      <div className="govuk-inset-text">
        <p className="govuk-body govuk-!-margin-bottom-2"><strong>Keep the guide focused</strong></p>
        <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-0">
          <li>Use one clear task per page and keep the main journey to 5–7 steps.</li>
          <li>Use pathways when someone&apos;s situation changes the route; use special situations for exceptions to the usual route.</li>
          <li>For each exception, explain the next action and link to an official source. If requirements are unclear, say who to contact instead of guessing.</li>
          <li>Only add details that are confirmed and useful. Empty optional fields stay off the public page.</li>
        </ul>
      </div>

      {error && (
        <div className="govuk-error-summary" role="alert">
          <h2 className="govuk-error-summary__title">There is a problem</h2>
          <div className="govuk-error-summary__body">
            <p className="govuk-body">{error}</p>
          </div>
        </div>
      )}
      {message && (
        <div className="govuk-notification-banner govuk-notification-banner--success" role="status">
          <div className="govuk-notification-banner__content">
            <p className="govuk-notification-banner__heading">{message}</p>
          </div>
        </div>
      )}

      <div className="govuk-form-group">
        <label className="govuk-label" htmlFor="svc-template-type">Template type</label>
        <select className="govuk-select" id="svc-template-type" value={form.template_type} onChange={(event) => set("template_type", event.target.value as ServiceFormState["template_type"])}>
          <option value="default">Default</option>
          <option value="smart_answer">Smart Answer</option>
        </select>
        <div className="govuk-hint">Smart Answer guides ask branching questions and show a tailored result. Existing guides stay on Default unless changed here.</div>
      </div>

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Identity
        </legend>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-title">
            Title (start with a verb)
          </label>
          <input
            className="govuk-input"
            id="svc-title"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            onBlur={onTitleBlur}
          />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-slug">
            Slug (public URL /{form.slug || "…"})
          </label>
          <input
            className="govuk-input govuk-input--width-20"
            id="svc-slug"
            value={form.slug}
            onChange={(e) => set("slug", e.target.value)}
          />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-summary">
            Summary
          </label>
          <div className="govuk-hint">2–3 sentences. Text box grows as you type.</div>
          <ExpandableTextarea
            id="svc-summary"
            minRows={3}
            maxRows={12}
            value={form.summary}
            onChange={(e) => set("summary", e.target.value)}
          />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-body">
            Additional guidance
          </label>
          <div className="govuk-hint">
            Optional paragraphs. Leave a blank line between paragraphs.
          </div>
          <ExpandableTextarea
            id="svc-body"
            minRows={5}
            maxRows={30}
            value={form.bodyText}
            onChange={(e) => set("bodyText", e.target.value)}
          />
        </div>
        <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
          <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">Public warnings</legend>
          <div className="govuk-hint govuk-!-margin-bottom-4">
            Optional notices shown prominently on the public service page, before people continue. Add a title and clear, factual text for each notice.
          </div>
          <ArrayObjectEditor
            title=""
            items={form.publicWarnings}
            empty={{ title: "", text: "" }}
            fields={[
              { key: "title", label: "Warning title (for example, Fee Policy Notice)" },
              { key: "text", label: "Warning text", textarea: true },
            ]}
            onChange={(items) => set("publicWarnings", items)}
          />
        </fieldset>
        <div className="govuk-grid-row">

          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-status">
                Status
              </label>
              <select
                className="govuk-select"
                id="svc-status"
                value={form.status}
                onChange={(e) =>
                  set("status", e.target.value as "published" | "draft")
                }
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-reviewed">
                Last reviewed
              </label>
              <input
                className="govuk-input"
                id="svc-reviewed"
                type="date"
                value={form.reviewedAt}
                onChange={(e) => set("reviewedAt", e.target.value)}
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-priority">
                Service priority
              </label>
              <div className="govuk-hint">Optional. 1 appears first within its subcategory, then 2, 3 and so on.</div>
              <input
                className="govuk-input govuk-input--width-5"
                id="svc-priority"
                type="number"
                min={0}
                step={1}
                value={form.servicePriority}
                onChange={(e) => set("servicePriority", Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-third">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-weight">
                Popularity weight
              </label>
              <input
                className="govuk-input"
                id="svc-weight"
                type="number"
                min={0}
                value={form.popularityWeight}
                onChange={(e) =>
                  set("popularityWeight", Number(e.target.value) || 0)
                }
              />
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">Service category</legend>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-cat">Category</label>
          <select
            className="govuk-select"
            id="svc-cat"
            value={form.categoryId}
            onChange={(event) => {
              set("categoryId", event.target.value);
              set("subTopicHeading", "");
              set("subSubTopicHeading", "");
            }}
          >
            <option value="">— Not assigned —</option>
            {categories.map((category) => <option key={category._id} value={category._id}>{category.title}</option>)}
          </select>
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-sub">Subcategory</label>
          <select
            className="govuk-select"
            id="svc-sub"
            value={form.subTopicHeading}
            disabled={!form.categoryId}
            onChange={(event) => {
              set("subTopicHeading", event.target.value);
              set("subSubTopicHeading", "");
            }}
          >
            <option value="">— No subcategory —</option>
            {categories.find((category) => category._id === form.categoryId)?.subTopics?.filter((topic) => !topic.parentHeading).map((topic) => (
              <option key={topic.heading} value={topic.heading}>{topic.heading}</option>
            ))}
          </select>
          {form.categoryId && !categories.find((category) => category._id === form.categoryId)?.subTopics?.length && (
            <p className="govuk-hint">No subcategories have been added to this category yet.</p>
          )}
        </div>
        {form.categoryId && form.subTopicHeading && (
          <div className="govuk-form-group">
            <label className="govuk-label" htmlFor="svc-subsub">Sub-subcategory (optional)</label>
            <select className="govuk-select" id="svc-subsub" value={form.subSubTopicHeading} onChange={(event) => set("subSubTopicHeading", event.target.value)}>
              <option value="">— No sub-subcategory —</option>
              {categories.find((category) => category._id === form.categoryId)?.subTopics?.filter((topic) => topic.parentHeading === form.subTopicHeading).map((topic) => (
                <option key={topic.heading} value={topic.heading}>{topic.heading}</option>
              ))}
            </select>
          </div>
        )}
      </fieldset>

      {form.template_type === "default" ? (
        <>
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          How people use this service
        </legend>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-mode">
            Application channel
          </label>
          <div className="govuk-hint">
            Choose online only, physical only, or both (hybrid).
          </div>
          <div className="govuk-radios" data-module="govuk-radios">
            {(
              [
                {
                  value: "online",
                  label: "Online only",
                  hint: "Fully digital — no office visit required",
                },
                {
                  value: "manual",
                  label: "Physical / in person only",
                  hint: "Forms or attendance at an office or Huduma Centre",
                },
                {
                  value: "hybrid",
                  label: "Online and physical",
                  hint: "Apply online, then attend for biometrics or verification",
                },
              ] as const
            ).map((opt) => (
              <div className="govuk-radios__item" key={opt.value}>
                <input
                  className="govuk-radios__input"
                  id={`svc-mode-${opt.value}`}
                  name="svc-mode"
                  type="radio"
                  value={opt.value}
                  checked={form.executionMode === opt.value}
                  onChange={() => set("executionMode", opt.value)}
                />
                <label
                  className="govuk-label govuk-radios__label"
                  htmlFor={`svc-mode-${opt.value}`}
                >
                  {opt.label}
                </label>
                <div className="govuk-hint govuk-radios__hint">{opt.hint}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-one-half">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-time">
                Processing time
              </label>
              <input
                className="govuk-input"
                id="svc-time"
                value={form.processingTime}
                onChange={(e) => set("processingTime", e.target.value)}
                placeholder="e.g. 2 working days"
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-half">
            <div className="govuk-form-group">
              <label className="govuk-label" htmlFor="svc-cost">
                Cost label
              </label>
              <input
                className="govuk-input"
                id="svc-cost"
                value={form.baseCostLabel}
                onChange={(e) => set("baseCostLabel", e.target.value)}
                placeholder="e.g. From Ksh 1,050"
              />
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Providing institution
        </legend>
        <InstitutionMultiPicker
          selected={form.providingInstitutions}
          onChange={(next) => set("providingInstitutions", next)}
        />
        {form.providingInstitutions.length === 0 && form.providingBodyIds.length > 0 ? (
          <div className="govuk-inset-text">
            <p className="govuk-body govuk-!-margin-0">
              This guide still has legacy Sanity ministry links. Search and add
              the matching institutions above so “From:” uses the live
              institutions directory.
            </p>
          </div>
        ) : null}
      </fieldset>

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          General overview & documents
        </legend>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-bys">
            General overview (one item per line)
          </label>
          <div className="govuk-hint">Optional context, not a requirement to continue to the service.</div>
          <ExpandableTextarea
            id="svc-bys"
            minRows={4}
            maxRows={20}
            value={form.beforeYouStart}
            onChange={(e) => set("beforeYouStart", e.target.value)}
          />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-docs">
            Required documents (one per line)
          </label>
          <ExpandableTextarea
            id="svc-docs"
            minRows={4}
            maxRows={20}
            value={form.requiredDocuments}
            onChange={(e) => set("requiredDocuments", e.target.value)}
          />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-timeline">
            Timeline guidance (one per line)
          </label>
          <ExpandableTextarea
            id="svc-timeline"
            minRows={3}
            maxRows={16}
            value={form.timelineGuidancePoints}
            onChange={(e) => set("timelineGuidancePoints", e.target.value)}
          />
        </div>
      </fieldset>

      {/* --- NEW: CRITICAL BLOCKERS --- */}
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Critical blockers
        </legend>
        <div className="govuk-hint govuk-!-margin-bottom-4">
          High-visibility warnings that stop users from proceeding if they don&apos;t meet criteria (e.g., Rule of 6 Months, Online vs In-Person restrictions).
        </div>
        <ArrayObjectEditor
          title=""
          items={form.criticalBlockers}
          empty={{ title: "", message: "" }}
          fields={[
            { key: "title", label: "Blocker title (e.g., Rule of 6 Months)" },
            { key: "message", label: "Clear explanation", textarea: true },
          ]}
          onChange={(items) => set("criticalBlockers", items)}
        />
      </fieldset>

      {/* --- NEW: WARNINGS --- */}
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Additional warnings
        </legend>
        <div className="govuk-hint govuk-!-margin-bottom-4">
          Add other relevant warnings that appear in the service guide. Keep each warning short and factual.
        </div>
        <ArrayObjectEditor
          title=""
          items={form.warnings}
          empty={{ title: "", message: "" }}
          fields={[
            { key: "title", label: "Warning title (for example, Do not pay bribes)" },
            { key: "message", label: "What users need to know", textarea: true },
          ]}
          onChange={(items) => set("warnings", items)}
        />
      </fieldset>

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Steps
        </legend>
        {form.steps.map((step, idx) => (
          <div
            key={idx}
            className="govuk-!-margin-bottom-4 p-3 border border-gray-300"
          >
            <div className="govuk-form-group">
              <label className="govuk-label">Step {idx + 1} title</label>
              <input
                className="govuk-input"
                value={step.stepTitle}
                onChange={(e) => {
                  const steps = [...form.steps];
                  steps[idx] = {
                    ...step,
                    stepNumber: idx + 1,
                    stepTitle: e.target.value,
                  };
                  set("steps", steps);
                }}
              />
            </div>
            <div className="govuk-form-group">
              <label className="govuk-label">Description</label>
              <ExpandableTextarea
                minRows={2}
                maxRows={12}
                value={step.stepDescription}
                onChange={(e) => {
                  const steps = [...form.steps];
                  steps[idx] = { ...step, stepDescription: e.target.value };
                  set("steps", steps);
                }}
              />
            </div>
            <button
              type="button"
              className="govuk-link"
              onClick={() =>
                set(
                  "steps",
                  form.steps.filter((_, i) => i !== idx),
                )
              }
            >
              Remove step
            </button>
          </div>
        ))}
        <button
          type="button"
          className="govuk-button govuk-button--secondary"
          onClick={() =>
            set("steps", [
              ...form.steps,
              {
                stepNumber: form.steps.length + 1,
                stepTitle: "",
                stepDescription: "",
              },
            ])
          }
        >
          Add step
        </button>
      </fieldset>

      <details className="govuk-details govuk-!-margin-bottom-6">
        <summary className="govuk-details__summary">
          <span className="govuk-details__summary-text">Optional supporting details</span>
        </summary>
        <div className="govuk-details__text">
      {/* --- UPDATED: FEES TABLE WITH CONDITION --- */}
      <ArrayObjectEditor
        title="Fees and charges"
        hint="Break down costs clearly. Use the 'Condition' column to explain exactly when a fee applies (e.g., eCitizen access fee, late penalty)."
        items={form.feesTable}
        empty={{ itemName: "", amount: "", condition: "" }}
        fields={[
          { key: "itemName", label: "Service / Item" },
          { key: "amount", label: "Amount (Ksh)" },
          { key: "condition", label: "When this applies (Condition)", textarea: true },
        ]}
        onChange={(items) => set("feesTable", items)}
      />

      {showPhysicalVisits ? (
        <ArrayObjectEditor
          title="Physical visits"
          hint={
            form.executionMode === "hybrid"
              ? "Describe what people must do in person after or alongside the online steps."
              : "Describe where people go and why."
          }
          items={form.physicalVisits}
          empty={{ purpose: "", locations: "" }}
          fields={[
            { key: "purpose", label: "Purpose" },
            { key: "locations", label: "Locations", textarea: true },
          ]}
          onChange={(items) => set("physicalVisits", items)}
        />
      ) : (
        <div className="govuk-inset-text govuk-!-margin-bottom-6">
          <p className="govuk-body govuk-!-margin-0">
            Physical visits are hidden because this service is{" "}
            <strong>online only</strong>. Switch to “Physical / in person” or
            “Online and physical” if an office visit is required.
          </p>
        </div>
      )}

      <ArrayObjectEditor
        title="Common mistakes"
        items={form.commonMistakes}
        empty={{ errorTitle: "", errorFix: "" }}
        fields={[
          { key: "errorTitle", label: "Mistake" },
          { key: "errorFix", label: "How to avoid", textarea: true },
        ]}
        onChange={(items) => set("commonMistakes", items)}
      />
      
      <ArrayObjectEditor
        title="FAQs"
        items={form.faqs}
        empty={{ question: "", answer: "" }}
        fields={[
          { key: "question", label: "Question" },
          { key: "answer", label: "Answer", textarea: true },
        ]}
        onChange={(items) => set("faqs", items)}
      />
        </div>
      </details>

      {/* --- NEW: EDGE CASES --- */}
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Special & edge-case scenarios
        </legend>
        <div className="govuk-hint govuk-!-margin-bottom-4">
          Add a short, specific situation such as a home birth or a missing parent document. Explain what the person can do next; never infer requirements. Add a verified official source when available.
        </div>
        <ArrayObjectEditor
          title=""
          items={form.edgeCases}
          empty={{ scenario: "", guidance: "", sourceUrl: "" }}
          fields={[
            { key: "scenario", label: "Situation (for example, born at home)" },
            { key: "guidance", label: "What to do next", textarea: true },
            { key: "sourceUrl", label: "Official source URL", type: "url" },
          ]}
          onChange={(items) => set("edgeCases", items)}
        />
      </fieldset>

      <ArrayObjectEditor
        title="Downloadable resources"
        hint="The label becomes the clickable link on the public page. Put the file or page URL in Source URL."
        items={form.downloadableResources}
        empty={{ label: "", sourceUrl: "" }}
        fields={[
          { key: "label", label: "Link title (shown to users)" },
          { key: "sourceUrl", label: "Source URL" },
        ]}
        onChange={(items) => set("downloadableResources", items)}
      />

      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Start now portals (official transaction sites)
        </legend>
        <ArrayObjectEditor
          title=""
          items={form.transactionPortals}
          empty={{ portalLabel: "", portalUrl: "" }}
          fields={[
            { key: "portalLabel", label: "Button label" },
            { key: "portalUrl", label: "Portal URL" },
          ]}
          onChange={(items) => set("transactionPortals", items)}
        />
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-more">More information URL (optional, non-transactional)</label>
          <input className="govuk-input" id="svc-more" value={form.moreInformationUrl} onChange={(e) => set("moreInformationUrl", e.target.value)} />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-copyright">Copyright and attribution notice</label>
          <div className="govuk-hint">Example: Information from eProcedures, licensed under CC BY-SA 4.0 International.</div>
          <input className="govuk-input" id="svc-copyright" value={form.copyrightNotice} onChange={(e) => set("copyrightNotice", e.target.value)} />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-license">License URL (optional)</label>
          <input className="govuk-input" id="svc-license" type="url" value={form.licenseUrl} onChange={(e) => set("licenseUrl", e.target.value)} />
        </div>
      </fieldset>

      <ArrayObjectEditor title="Information sources" hint="List every website or document used to prepare this guide." items={form.sourceLinks} empty={{ label: "", href: "" }} fields={[{ key: "label", label: "Source label" }, { key: "href", label: "Source URL" }]} onChange={(items) => set("sourceLinks", items)} />
      
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Service pathways / subprocedures
        </legend>
        <p className="govuk-hint">
          Use this only when people need genuinely different routes. Include the usual route and the main alternatives, using plain-language choices. Each choice reveals only its own next steps and official link.
        </p>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-pathway-question">
            Question shown above the options
          </label>
          <div className="govuk-hint" id="svc-pathway-question-hint">
            For example: Which situation best describes you? Leave blank to use that question.
          </div>
          <input
            className="govuk-input"
            id="svc-pathway-question"
            value={form.pathwayQuestion}
            aria-describedby="svc-pathway-question-hint"
            onChange={(event) => set("pathwayQuestion", event.target.value)}
          />
        </div>
        <ArrayObjectEditor
          title="Pathway options"
          hint="Use a short option title, explain who it applies to, add any further instructions, and provide the relevant official URL when available."
          items={form.pathways}
          empty={{ title: "", summary: "", details: "", portalUrl: "" }}
          fields={[
            { key: "title", label: "Radio option title" },
            { key: "summary", label: "Who this option is for" },
            { key: "details", label: "What to do next", textarea: true },
            { key: "portalUrl", label: "Official application URL" },
          ]}
          onChange={(items) => set("pathways", items)}
        />
      </fieldset>
      
      <ArrayObjectEditor title="County-specific requirements" hint="Only add counties where the requirements or process differ." items={form.countyRequirements} empty={{ county: "", requirements: "", sourceUrl: "" }} fields={[{ key: "county", label: "County" }, { key: "requirements", label: "Requirements and local guidance", textarea: true }, { key: "sourceUrl", label: "County source URL" }]} onChange={(items) => set("countyRequirements", items)} />

      {/* --- NEW: TRUST MARKERS --- */}
      <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          Trust markers & international use
        </legend>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-gazette">Official Gazette Reference</label>
          <div className="govuk-hint">e.g., &quot;Fees verified against Gazette Notice No. 17422&quot;</div>
          <input className="govuk-input" id="svc-gazette" value={form.gazetteReference} onChange={(e) => set("gazetteReference", e.target.value)} />
        </div>
        <div className="govuk-form-group">
          <label className="govuk-label" htmlFor="svc-international">Authentication & International Use Guidance</label>
          <div className="govuk-hint">Explain if this document needs an apostille or CRS authentication for visas/scholarships abroad.</div>
          <ExpandableTextarea
            id="svc-international"
            minRows={3}
            maxRows={10}
            value={form.internationalUseGuidance}
            onChange={(e) => set("internationalUseGuidance", e.target.value)}
          />
        </div>
      </fieldset>

      <ArrayObjectEditor
        title="Related links"
        items={form.relatedLinks}
        empty={{ label: "", href: "" }}
        fields={[
          { key: "label", label: "Label" },
          { key: "href", label: "URL or /path" },
        ]}
        onChange={(items) => set("relatedLinks", items)}
      />

      <div className="govuk-!-margin-bottom-6">
        <CheckboxMultiSelect
          legend="Related service guides"
          hint="Tick other guides that sit next to this one (e.g. renewing after applying)."
          filterPlaceholder="Search service guides…"
          options={relatedOptions.map((s) => ({
            id: s._id,
            label: s.title || s.slug || s._id,
            hint: s.slug ? `/${s.slug}` : undefined,
          }))}
          selectedIds={form.relatedServiceIds}
          onChange={(ids) => set("relatedServiceIds", ids)}
        />
      </div>

        </>
      ) : (
        <>
          <SmartAnswerVisualEditor
            text={form.smart_answer_text}
            onTextChange={(value) => set("smart_answer_text", value)}
            flow={form.smart_answer_flow}
            isPublic={form.is_visualization_public}
            onPublicChange={(value) => set("is_visualization_public", value)}
          />
          <SmartAnswerBuilder
            flow={form.smart_answer_flow}
            onChange={(smart_answer_flow) => set("smart_answer_flow", smart_answer_flow)}
          />
        </>
      )}

      <div className="govuk-button-group">
        <button
          type="button"
          className="govuk-button"
          disabled={saving || !isDirty}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : isDirty ? "Save service" : "Saved"}
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary"
          onClick={onCancel}
        >
          Back to list
        </button>
      </div>
      {!isDirty ? (
        <p className="govuk-hint">No unsaved changes.</p>
      ) : (
        <p className="govuk-hint">You have unsaved changes.</p>
      )}
    </div>
  );
}

function ArrayObjectEditor<T extends object>({
  title,
  hint,
  items,
  empty,
  fields,
  onChange,
}: {
  title: string;
  hint?: string;
  items: T[];
  empty: T;
      fields: Array<{ key: keyof T & string; label: string; textarea?: boolean; type?: string }>;

  onChange: (items: T[]) => void;
}) {
  const editorId = useId();

  return (
    <fieldset className="govuk-fieldset govuk-!-margin-bottom-6">
      {title ? (
        <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
          {title}
        </legend>
      ) : null}
      {hint ? <div className="govuk-hint">{hint}</div> : null}
      {items.map((item, idx) => (
        <div
          key={idx}
          className="govuk-!-margin-bottom-3 p-3 border border-gray-200"
        >
          {fields.map((f) => {
            const fieldId = `${editorId}-${idx}-${f.key}`;
            return (
            <div className="govuk-form-group" key={f.key}>
              <label className="govuk-label" htmlFor={fieldId}>{f.label}</label>
              {f.textarea ? (
                <ExpandableTextarea
                  id={fieldId}
                  minRows={2}
                  maxRows={12}
                  value={String(item[f.key] ?? "")}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, [f.key]: e.target.value };
                    onChange(next);
                  }}
                />
              ) : (
                <input
                  className="govuk-input"
                  id={fieldId}
                  type={f.type || "text"}
                  value={String(item[f.key] ?? "")}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, [f.key]: e.target.value };
                    onChange(next);
                  }}
                />
              )}
            </div>
            );
          })}
          <button
            type="button"
            className="govuk-link"
            onClick={() => onChange(items.filter((_, i) => i !== idx))}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        className="govuk-button govuk-button--secondary"
        onClick={() => onChange([...items, { ...empty }])}
      >
        Add row
      </button>
    </fieldset>
  );
}
