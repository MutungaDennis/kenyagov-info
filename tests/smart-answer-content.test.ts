import { describe, expect, it } from "vitest";
import { smartAnswerContentToSafeHtml } from "@/lib/services/smart-answer-content";

describe("smartAnswerContentToSafeHtml", () => {
  it("puts bold numbered steps in separate paragraphs while retaining the introduction", () => {
    const html = smartAnswerContentToSafeHtml(
      "Local adoption is managed by an NCCS-licensed Adoption Society and finalised by the High Court. **Step 1:** Contact one of Kenya's adoption societies. **Step 2:** Undergo a home study, financial assessment, medical exam, and police clearance.",
    );

    expect(html).toBe(
      "<p>Local adoption is managed by an NCCS-licensed Adoption Society and finalised by the High Court.</p><p><strong>Step 1:</strong> Contact one of Kenya's adoption societies.</p><p><strong>Step 2:</strong> Undergo a home study, financial assessment, medical exam, and police clearance.</p>",
    );
  });

  it("splits bold step labels in HTML and preserves the label emphasis", () => {
    const html = smartAnswerContentToSafeHtml(
      "<p>Introduction. <b>Step 1:</b> First action. <strong>Step 2:</strong> Second action.</p>",
    );

    expect(html).toBe(
      "<p>Introduction.</p><p><b>Step 1:</b> First action.</p><p><strong>Step 2:</strong> Second action.</p>",
    );
  });

  it("splits steps in inline HTML fragments without paragraph wrappers", () => {
    const html = smartAnswerContentToSafeHtml(
      "Introduction. <strong>Step 1:</strong> First action. <strong>Step 2:</strong> Second action.",
    );

    expect(html).toBe(
      "<p>Introduction.</p><p><strong>Step 1:</strong> First action.</p><p><strong>Step 2:</strong> Second action.</p>",
    );
  });

  it("leaves content without numbered step labels unchanged", () => {
    expect(smartAnswerContentToSafeHtml("Follow the guidance and contact the relevant office.")).toBe(
      "<p>Follow the guidance and contact the relevant office.</p>",
    );
  });
});
