import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGovernmentFormInput } from "@/lib/government-forms-validation";
import { getGovernmentFormOfficialLinks, renderGovernmentFormContent } from "@/lib/government-forms";
import { safeHtml } from "@/lib/safe-html";

describe("government form input validation", () => {
  it("keeps accessible GOV.UK form controls while removing unsupported input types", () => {
    const html = safeHtml(
      '<label for="passport">Passport number</label><input id="passport" name="passport" type="text"><input type="file"><textarea id="details" rows="3"></textarea><script>alert(1)</script>',
    );

    expect(html).toContain('<label for="passport">Passport number</label>');
    expect(html).toContain('id="passport" name="passport" type="text"');
    expect(html).toContain('<textarea id="details" rows="3"></textarea>');
    expect(html).toContain('type="text"');
    expect(html).not.toContain("type=\"file\"");
    expect(html).not.toContain("<script");
  });

  it("generates department and form slugs and sanitizes imported HTML", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Foreign Affairs",
        department_slug: "",
        title: "Form 25: Entry Permit",
        slug: "",
        form_code: "Form 25",
        content_html: '<h1>Form 25</h1><script>alert(1)</script><table><tr><td>Entry permit</td></tr></table>',
        is_published: true,
      },
      "create",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.department_slug).toBe("foreign-affairs");
    expect(result.value.slug).toBe("form-25-entry-permit");
    expect(result.value.content_html).not.toContain("<script");
    expect(result.value.content_html).toContain("<table>");
    expect(result.value.content_html).toContain("Entry permit");
    expect(result.value).not.toHaveProperty("is_fillable");
    expect(result.contentHtmlModified).toBe(true);
  });

  it("round-trips safe formatting through storage and the shared public sanitizer", () => {
    const input = {
      department_name: "Immigration",
      title: "Form 25",
      content_html: '<h2 style="text-align: center; font-family: \'Times New Roman\', serif;">FORM 25</h2><p style="text-align: justify;">Entry permit</p>',
    };
    const adminPreview = safeHtml(input.content_html, "government-form");
    const created = parseGovernmentFormInput(input, "create");

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const storedHtml = String(created.value.content_html);
    const reopened = parseGovernmentFormInput(
      { content_html: storedHtml },
      "update",
    );

    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(reopened.value.content_html).toBe(storedHtml);
    expect(reopened.contentHtmlModified).toBe(false);
    expect(storedHtml).toBe(adminPreview);
    expect(safeHtml(storedHtml, "government-form")).toBe(adminPreview);
    const publicRendering = renderGovernmentFormContent(
      safeHtml(storedHtml, "government-form"),
      false,
    );
    expect(publicRendering).toContain("text-align:center");
    expect(publicRendering).toContain("Times New Roman");
    expect(publicRendering).toContain("text-align:justify");
    expect(storedHtml).toContain("text-align:center");
    expect(storedHtml).toContain("Times New Roman");
    expect(storedHtml).toContain("text-align:justify");
  });

  it("renders form fields as dotted lines unless fillable mode is enabled", () => {
    const html = safeHtml(
      '<label for="name">Full name</label><input id="name" type="text"><label for="details">Details</label><textarea id="details" rows="2"></textarea>',
    );
    const readOnlyHtml = renderGovernmentFormContent(html, false);
    const fillableHtml = renderGovernmentFormContent(html, true);

    expect(readOnlyHtml).not.toContain("<input");
    expect(readOnlyHtml).not.toContain("<textarea");
    expect(readOnlyHtml).toContain('<span class="govuk-label">Full name</span>');
    expect(readOnlyHtml.match(/class="answer-line"/g)).toHaveLength(3);
    expect(fillableHtml).toContain('<input id="name" type="text"');
    expect(fillableHtml).toContain("<textarea");
  });

  it("wraps tables for horizontal scrolling without changing their structure", () => {
    const html = safeHtml(
      '<table style="width: 720px"><thead><tr><th>Heading</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>',
      "government-form",
    );
    const rendered = renderGovernmentFormContent(html, false);

    expect(rendered).toContain('<div class="government-form-table-scroll"><table');
    expect(rendered).toContain("<thead><tr><th>Heading</th></tr></thead>");
    expect(rendered).toContain("<tbody><tr><td>Cell</td></tr></tbody></table></div>");
  });

  it("preserves existing P3 class hooks and multi-page structure", () => {
    const html = safeHtml(
      '<div class="p3-document"><section class="p3-page"><h1 class="p3-heading">Medical report</h1><p class="p3-line">Patient details</p></section><section class="p3-page"><p class="p3-section-heading--center">Examination</p></section></div>',
      "government-form",
    );
    const rendered = renderGovernmentFormContent(html, false);

    expect(rendered).toContain('class="p3-document"');
    expect(rendered.match(/class="p3-page"/g)).toHaveLength(2);
    expect(rendered).toContain('class="p3-heading"');
    expect(rendered).toContain('class="p3-section-heading--center"');
  });

  it("keeps the Form 25 reading copy static and preserves the photo location", () => {
    const migration = readFileSync(
      "lib/supabase/migrations/20261224_government_forms_readonly_mode.sql",
      "utf8",
    );
    const formMatch = migration.match(/content_html = \$form25\$([\s\S]*?)\$form25\$/);

    expect(formMatch).not.toBeNull();
    if (!formMatch) return;

    const readOnlyHtml = renderGovernmentFormContent(safeHtml(formMatch[1], "government-form"), false);
    expect(readOnlyHtml).toContain("Affix photo");
    expect(readOnlyHtml).toContain("5. Passport No.");
    expect(readOnlyHtml).not.toContain("<input");
    expect(readOnlyHtml).not.toContain("<textarea");
    expect(readOnlyHtml).not.toContain("<img");
    expect(readOnlyHtml.match(/class=\"form-page\"/g)).toHaveLength(6);
  });

  it("rejects client-controlled fillable mode for static government forms", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Immigration",
        title: "Form 25",
        content_html: "<p>Form</p>",
        is_fillable: true,
      },
      "create",
    );

    expect(result).toEqual({
      ok: false,
      error: "Request contains unsupported fields.",
    });
  });

  it("rejects unsupported writable fields", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Police",
        title: "Police application",
        content_html: "<p>Form</p>",
        is_admin: true,
      },
      "create",
    );

    expect(result).toEqual({ ok: false, error: "Request contains unsupported fields." });
  });

  it("accepts multiple labeled HTTPS official links", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Immigration",
        title: "Form 25",
        content_html: "<p>Entry permit</p>",
        official_links: [
          { label: "Download official PDF", url: "https://immigration.go.ke/forms/form-25.pdf" },
          { label: "Official instructions", url: "https://immigration.go.ke/forms/form-25" },
        ],
      },
      "create",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.official_links).toEqual([
      { label: "Download official PDF", url: "https://immigration.go.ke/forms/form-25.pdf" },
      { label: "Official instructions", url: "https://immigration.go.ke/forms/form-25" },
    ]);
  });

  it("rejects non-HTTPS official links and unsupported link properties", () => {
    const insecure = parseGovernmentFormInput(
      {
        department_name: "Immigration",
        title: "Form 25",
        content_html: "<p>Entry permit</p>",
        official_links: [{ label: "Download", url: "javascript:alert(1)" }],
      },
      "create",
    );
    const unsupportedProperty = parseGovernmentFormInput(
      {
        department_name: "Immigration",
        title: "Form 25",
        content_html: "<p>Entry permit</p>",
        official_links: [{ label: "Download", url: "https://immigration.go.ke/form.pdf", target: "_blank" }],
      },
      "create",
    );

    expect(insecure).toEqual({ ok: false, error: "Official link URL must be a valid HTTPS URL." });
    expect(unsupportedProperty).toEqual({ ok: false, error: "Each official link must contain only a label and URL." });
  });

  it("rejects more than ten official links", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Immigration",
        title: "Form 25",
        content_html: "<p>Entry permit</p>",
        official_links: Array.from({ length: 11 }, (_, index) => ({
          label: `Official link ${index + 1}`,
          url: `https://immigration.go.ke/forms/${index + 1}`,
        })),
      },
      "create",
    );

    expect(result).toEqual({ ok: false, error: "Official links must be a list of no more than 10 links." });
  });

  it("rejects non-HTTPS source links", () => {
    const result = parseGovernmentFormInput(
      {
        department_name: "Lands",
        title: "Land application",
        content_html: "<p>Form</p>",
        source_pdf_url: "javascript:alert(1)",
      },
      "create",
    );

    expect(result).toEqual({ ok: false, error: "PDF source URL must be a valid HTTPS URL." });
  });

  it("requires at least one editable field on updates", () => {
    const result = parseGovernmentFormInput({}, "update");
    expect(result).toEqual({ ok: false, error: "No editable fields were provided." });
  });
});

describe("government form official links", () => {
  it("drops the legacy PDF default when an official source page link remains", () => {
    const links = getGovernmentFormOfficialLinks({
      official_links: [
        { label: "Download official PDF", url: "https://immigration.go.ke/form-25.pdf" },
        { label: "Official source page", url: "https://immigration.go.ke/form-25" },
      ],
      source_pdf_url: "https://immigration.go.ke/form-25.pdf",
      source_url: "https://immigration.go.ke/form-25",
    });

    expect(links).toEqual([
      { label: "Official source page", url: "https://immigration.go.ke/form-25" },
    ]);
  });

  it("drops the legacy PDF default generated from source URLs", () => {
    const links = getGovernmentFormOfficialLinks({
      official_links: [],
      source_pdf_url: "https://immigration.go.ke/form-25.pdf",
      source_url: "https://immigration.go.ke/form-25",
    });

    expect(links).toEqual([
      { label: "Official source page", url: "https://immigration.go.ke/form-25" },
    ]);
  });

  it("keeps the legacy PDF link when it is the only link available", () => {
    const links = getGovernmentFormOfficialLinks({
      official_links: [],
      source_pdf_url: "https://immigration.go.ke/form-25.pdf",
      source_url: null,
    });

    expect(links).toEqual([
      { label: "Download official PDF", url: "https://immigration.go.ke/form-25.pdf" },
    ]);
  });

  it("returns every link added by an administrator", () => {
    const links = getGovernmentFormOfficialLinks({
      official_links: [
        { label: "Download official Form 25 PDF", url: "https://immigration.go.ke/form-25.pdf" },
        { label: "Official source page", url: "https://immigration.go.ke/form-25" },
        { label: "Application guidance", url: "https://immigration.go.ke/guidance" },
      ],
      source_pdf_url: null,
      source_url: null,
    });

    expect(links).toEqual([
      { label: "Download official Form 25 PDF", url: "https://immigration.go.ke/form-25.pdf" },
      { label: "Official source page", url: "https://immigration.go.ke/form-25" },
      { label: "Application guidance", url: "https://immigration.go.ke/guidance" },
    ]);
  });
});
