import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/hansard/process/route";
import { chunkText } from "@/lib/hansard/grok-extract";
import { documentFromGemini } from "@/lib/hansard/grok-document";
import { emptyHansardDocument } from "@/lib/hansard/document";
vi.mock("@/lib/admin-api", () => ({ requireAdminApi: async () => ({ ok: true }) }));
const fetchMock = vi.fn();
const passage = "PAPERS\nHon. Example Member (Example Place, Example Party): I table this report.\n\nIt contains the figures requested.";
beforeEach(() => { vi.stubEnv("GEMINI_API_KEY", "test-only"); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); fetchMock.mockReset(); });
function request(body: unknown) { return new NextRequest("http://localhost/api/hansard/process", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
function response(content: string, status = "completed") {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ status, steps: [{ type: "model_output", content: [{ type: "text", text: content }] }] }), { headers: { "content-type": "application/json" } }));
}
it.each(["json", "plain", "multipart"])("extracts %s pasted text and loads an unmatched editor draft", async format => {
  response(JSON.stringify({ contributions: [{ type: "spoken", speakerName: "Example Member", sectionHeader: "PAPERS", speech: "I table this report.\n\nIt contains the figures requested.", party: null }], suggestedTopics: null, editorialSummary: null }));
  const form = new FormData(); form.set("text", passage);
  const req = format === "json" ? request({ text: passage }) : new NextRequest("http://localhost/api/hansard/process", { method: "POST", ...(format === "plain" ? { headers: { "content-type": "text/plain" }, body: passage } : { body: form }) });
  const res = await POST(req);
  expect(res.status).toBe(200);
  const data = await res.json();
  expect(data.model).toBe("gemini-helium");
  const doc = documentFromGemini(emptyHansardDocument(), data.structured);
  expect(doc.sections[0].heading).toBe("PAPERS");
  expect(doc.contributions[0]).toMatchObject({ speaker_name: "Example Member", link_status: "unmatched", body_text: "I table this report.\n\nIt contains the figures requested." });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1/interactions");
  expect(init.headers["Api-Revision"]).toBe("2026-05-20");
  expect(init.headers["x-goog-api-key"]).toBe("test-only");
  const sent = JSON.parse(init.body);
  expect(sent.model).toBe("gemini-helium");
  expect(sent.store).toBe(false);
  expect(sent.system_instruction).toContain("EVERY real speech");
  expect(sent.input).toContain(passage);
  expect(sent.generation_config.max_output_tokens).toBeGreaterThanOrEqual(32_768);
  expect(sent.generation_config.temperature).toBeUndefined();
  expect(sent.temperature).toBeUndefined();
});
it("retains a short final chunk", () => {
  const text = "A".repeat(45_000) + "\nFinal words.";
  expect(chunkText(text).join("\n")).toBe(text);
});
it.each([
  ['{"contributions":[{"speech":"complete"},{"speech":"unfinished', "completed"],
  ['{"contributions":[{"speech":"partial"}]}', "incomplete"],
  ['{"contributions":[null]}', "completed"],
])("rejects incomplete or malformed extraction without partial success", async (content, status) => {
  response(content, status);
  const res = await POST(request({ text: passage }));
  expect(res.status).toBe(502);
  expect((await res.json()).success).toBe(false);
});
it.each([null, [], { text: {} }, { text: "short" }])("rejects invalid input without a paid request", async body => {
  expect((await POST(request(body))).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});
it("handles provider throttling without echoing provider response bodies", async () => {
  fetchMock.mockResolvedValue(new Response("private provider diagnostics", { status: 429 }));
  const res = await POST(request({ text: passage }));
  expect(res.status).toBe(429);
  expect(await res.text()).not.toContain("private provider diagnostics");
});
it("returns a helpful timeout error", async () => {
  fetchMock.mockRejectedValue(new DOMException("timeout", "TimeoutError"));
  const res = await POST(request({ text: passage }));
  expect(res.status).toBe(504);
  expect((await res.json()).error).toContain("shorter passage");
});
