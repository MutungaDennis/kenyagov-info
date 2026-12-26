import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/admin/services/process/route";

vi.mock("@/lib/admin-api", () => ({
  requireAdminApi: async () => ({ ok: true }),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-only");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

it("structures government service guidance using Gemini Helium Interactions API", async () => {
  fetchMock.mockResolvedValue(
    new Response(
      JSON.stringify({
        status: "completed",
        steps: [
          {
            type: "model_output",
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  title: "Apply for a police clearance certificate",
                  summary: "Online application via eCitizen.",
                  steps: [],
                }),
              },
            ],
          },
        ],
      }),
      { headers: { "content-type": "application/json" } },
    ),
  );

  const req = new NextRequest("http://localhost/api/admin/services/process", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: "Official guidance for applying for a police clearance certificate through the eCitizen portal with fingerprints and ID verification.",
      title: "Police clearance certificate",
      portalUrl: "https://accounts.ecitizen.go.ke/",
    }),
  });

  const res = await POST(req);
  expect(res.status).toBe(200);
  const data = await res.json();
  expect(data.success).toBe(true);
  expect(data.model).toBe("gemini-helium");
  expect(data.structured.title).toBe("Apply for a police clearance certificate");

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1/interactions");
  expect(init.headers["Api-Revision"]).toBe("2026-05-20");
  expect(init.headers["x-goog-api-key"]).toBe("test-only");
  const sent = JSON.parse(init.body);
  expect(sent.model).toBe("gemini-helium");
  expect(sent.store).toBe(false);
  expect(sent.response_format).toEqual({
    type: "text",
    mime_type: "application/json",
  });
  expect(sent.generation_config.max_output_tokens).toBeGreaterThanOrEqual(32_768);
  expect(sent.generation_config.temperature).toBeUndefined();
});

it("returns 500 when GEMINI_API_KEY is missing", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  const req = new NextRequest("http://localhost/api/admin/services/process", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: "Official guidance for applying for a police clearance certificate through the eCitizen portal with fingerprints and ID verification.",
    }),
  });
  const res = await POST(req);
  expect(res.status).toBe(500);
  expect((await res.json()).error).toContain("GEMINI_API_KEY");
  expect(fetchMock).not.toHaveBeenCalled();
});
