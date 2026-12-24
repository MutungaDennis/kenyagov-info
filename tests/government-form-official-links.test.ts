import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GovernmentFormOfficialLinks from "@/components/forms/GovernmentFormOfficialLinks";

describe("GovernmentFormOfficialLinks", () => {
  it("renders every official link as an external link with an icon", () => {
    const markup = renderToStaticMarkup(
      React.createElement(GovernmentFormOfficialLinks, {
        links: [
          { label: "Official source page", url: "https://immigration.go.ke/form-25" },
          { label: "Application guidance", url: "https://immigration.go.ke/guidance" },
        ],
      }),
    );

    expect(markup.match(/<li>/g)).toHaveLength(2);
    expect(markup).toContain('href="https://immigration.go.ke/form-25"');
    expect(markup).toContain('href="https://immigration.go.ke/guidance"');
    expect(markup.match(/target="_blank"/g)).toHaveLength(2);
    expect(markup.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
    expect(markup.match(/<svg/g)).toHaveLength(2);
    expect(markup.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(markup.match(/\(opens in a new tab\)/g)).toHaveLength(2);
  });
});
