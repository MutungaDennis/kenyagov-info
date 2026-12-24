import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  safeHtml,
  sanitizeHtmlWithReport,
} from "@/lib/safe-html";

describe("editorial HTML", () => {
  it("removes active content, event handlers and encoded script URLs", () => {
    const result = safeHtml('<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="jav&#x61;script:alert(1)">link</a><svg onload="alert(1)"></svg>');
    expect(result).not.toMatch(/script|onerror|onload|svg/i);
    expect(result).toContain("link");
  });

  it("preserves legal tables and editorial link markers", () => {
    const result = safeHtml('<table><tr><th scope="col">Law</th><td colspan="2"><span data-constitution-inline-link="reference">Text</span></td></tr></table>');
    expect(result).toContain('colspan="2"');
    expect(result).toContain('data-constitution-inline-link="reference"');
  });

  it("does not enable inline styles for unrelated editorial content", () => {
    const result = safeHtml('<p style="text-align:center;color:red">Text</p>');
    expect(result).toBe("<p>Text</p>");
  });

  it("renders fallback text as text, not markup", () => {
    expect(safeHtml(`<p>${escapeHtml('<img src=x onerror=alert(1)>')}</p>`)).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  });
});

describe("government form HTML", () => {
  it("preserves allowlisted document alignment, typography, spacing and table styles", () => {
    const result = safeHtml(
      '<h2 style="text-align: center; font-family: \'Times New Roman\', serif; font-size: 14pt; font-weight: bold; line-height: 1.2; color: #111; margin: 0 auto; padding: 2mm; border: 1px solid #333; display: block; box-sizing: border-box;">REPUBLIC OF KENYA</h2><p style="text-align: justify; text-indent: 1em; white-space: normal;">Application text</p><table style="width: 720px; border-collapse: collapse; table-layout: fixed;"><tr style="height: 40px"><th style="text-align: center; vertical-align: middle; width: 40%; border: 1px solid #333; padding: 4px">Heading</th></tr></table>',
      "government-form",
    );

    expect(result).toContain("text-align:center");
    expect(result).toContain("font-family");
    expect(result).toContain("Times New Roman");
    expect(result).toContain("font-size:14pt");
    expect(result).toContain("text-align:justify");
    expect(result).toContain("text-indent:1em");
    expect(result).toContain("border-collapse:collapse");
    expect(result).toContain("table-layout:fixed");
    expect(result).toContain("vertical-align:middle");
    expect(result).toContain("width:40%");
    expect(result).toContain("padding:4px");
  });

  it("preserves right-aligned dates and signature blocks", () => {
    const result = safeHtml(
      '<p class="signature-block" style="text-align: right; margin-top: 18pt; font-family: Arial, sans-serif;">Date: __________<br>Signature: __________</p>',
      "government-form",
    );

    expect(result).toContain('class="signature-block"');
    expect(result).toContain("text-align:right");
    expect(result).toContain("margin-top:18pt");
    expect(result).toContain("Signature:");
  });

  it("removes dangerous elements, unsafe URLs, event handlers and unapproved CSS", () => {
    const result = safeHtml(
      '<script>alert(1)</script><img src="https://example.com/x" onerror="alert(1)"><p style="text-align:right; background-image:url(https://evil.example/x); position:fixed; display:none; width:expression(alert(1)); font-family:url(javascript:alert(1)); text-align:right!important; --gov-form-cell-padding:url(https://evil.example/x);">Visible</p><p align="center" style="text-align:right!important">Mixed</p><style>@import url(https://evil.example/x);</style>',
      "government-form",
    );

    expect(result).toContain("text-align:right");
    expect(result).toContain("Visible");
    expect(result).not.toMatch(/<script|<style|onerror|background-image|position:|display:none|expression|evil\.example/i);
  });

  it("keeps safe legacy table attributes and normalizes them to effective styles", () => {
    const result = safeHtml(
      '<table align="center" width="640" border="1" cellpadding="8" cellspacing="2"><tr><th align="center" valign="middle" width="120">Column</th><td colspan="2" height="44">Entry</td></tr></table>',
      "government-form",
    );

    expect(result).toContain('align="center"');
    expect(result).toContain('width="640"');
    expect(result).toContain('border="1"');
    expect(result).toContain('cellpadding="8"');
    expect(result).toContain('cellspacing="2"');
    expect(result).toContain("margin-left:auto");
    expect(result).toContain("border-spacing:2px");
    expect(result).toContain("--gov-form-cell-padding:8px");
    expect(result).toContain("vertical-align:middle");
    expect(result).toContain('colspan="2"');
  });

  it("is idempotent for safe inline styles and legacy layout attributes", () => {
    const input = '<h2 align="center" style="font-size: 14pt; margin: 0 auto">Heading</h2><p align="justify" style="line-height: 1.5">Body</p><p style="text-align: right">Signature</p><table align="center" width="640" border="1" cellpadding="8" cellspacing="2"><tr><td width="120" valign="middle" style="padding: 4px">Cell</td></tr></table>';
    const sanitized = safeHtml(input, "government-form");

    expect(safeHtml(sanitized, "government-form")).toBe(sanitized);
    expect(sanitized).toContain("text-align:center");
    expect(sanitized).toContain("text-align:justify");
    expect(sanitized).toContain("text-align:right");
    expect(sanitized).toContain("font-size:14pt");
    expect(sanitized).toContain("line-height:1.5");
    expect(sanitized).toContain("margin-left:auto");
    expect(sanitized.match(/margin-left:auto/g)).toHaveLength(1);
    expect(sanitized).toContain("border-spacing:2px");
    expect(sanitized).toContain("--gov-form-cell-padding:8px");
    expect(sanitized).toContain("vertical-align:middle");
  });

  it("reports when the sanitizer changes supplied HTML", () => {
    expect(sanitizeHtmlWithReport("<p>Plain text</p>", "government-form")).toEqual({
      html: "<p>Plain text</p>",
      modified: false,
    });
    expect(
      sanitizeHtmlWithReport('<p style="color: red; position: fixed">Text</p>', "government-form").modified,
    ).toBe(true);
  });
});
