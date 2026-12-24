import { describe, expect, it } from "vitest";
import { parseGovernmentFormInput } from "@/lib/government-forms-validation";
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
