import { describe, expect, it } from "vitest";
import { getInternalHref } from "@/lib/services/internal-link";

describe("getInternalHref", () => {
  it("recognizes absolute CitizenGuide links as internal paths", () => {
    expect(getInternalHref("https://citizenguide.ke/register-birth-abroad")).toBe(
      "/register-birth-abroad",
    );
    expect(
      getInternalHref("https://www.citizenguide.ke/register-birth-abroad?ref=guide#next"),
    ).toBe("/register-birth-abroad?ref=guide#next");
  });

  it("keeps app-relative paths internal and external hosts external", () => {
    expect(getInternalHref("/register-birth-abroad")).toBe("/register-birth-abroad");
    expect(getInternalHref("https://example.org/register-birth-abroad")).toBeNull();
    expect(getInternalHref("//example.org/register-birth-abroad")).toBeNull();
  });
});
