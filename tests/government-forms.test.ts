import { describe, expect, it } from "vitest";
import { parseGovernmentFormInput } from "@/lib/government-forms-validation";

describe("government form input validation", () => {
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
