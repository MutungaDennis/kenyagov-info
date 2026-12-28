import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function hangingFetch() {
  return vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(init.signal?.reason ?? new Error("aborted")),
        );
      }),
  );
}

async function loadGuard() {
  vi.resetModules();
  return import("@/lib/supabase/fetch");
}

describe("supabaseFetch build guard", () => {
  const originalPhase = process.env.NEXT_PHASE;
  const originalTimeout = process.env.SUPABASE_REQUEST_TIMEOUT_MS;

  beforeEach(() => {
    process.env.NEXT_PHASE = "phase-production-build";
    process.env.SUPABASE_REQUEST_TIMEOUT_MS = "25";
  });

  afterEach(() => {
    process.env.NEXT_PHASE = originalPhase;
    process.env.SUPABASE_REQUEST_TIMEOUT_MS = originalTimeout;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("aborts a hanging request during the build instead of stalling prerender", async () => {
    const hanging = hangingFetch();
    vi.stubGlobal("fetch", hanging);
    const { supabaseFetch } = await loadGuard();

    await expect(
      supabaseFetch("https://example.supabase.co/rest/v1/site_banners"),
    ).rejects.toThrow();
    expect(hanging).toHaveBeenCalledTimes(1);
  });

  it("pauses remote reads after repeated build failures", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return new Response("origin down", { status: 522 });
      }),
    );
    const { supabaseFetch } = await loadGuard();
    vi.spyOn(console, "error").mockImplementation(() => {});

    await supabaseFetch("https://example.supabase.co/rest/v1/a");
    await supabaseFetch("https://example.supabase.co/rest/v1/b");
    expect(calls).toBe(2);

    await expect(
      supabaseFetch("https://example.supabase.co/rest/v1/c"),
    ).rejects.toThrow(/unreachable during this build/);
    expect(calls).toBe(2);
  });

  it("passes successful responses through and keeps the circuit closed", async () => {
    const ok = new Response("[]", { status: 200 });
    const fetchMock = vi.fn(async () => ok);
    vi.stubGlobal("fetch", fetchMock);
    const { supabaseFetch } = await loadGuard();

    const response = await supabaseFetch(
      "https://example.supabase.co/rest/v1/site_banners",
    );
    expect(response).toBe(ok);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not pause reads outside the build phase", async () => {
    delete process.env.NEXT_PHASE;
    const fetchMock = vi.fn(async () => new Response("x", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const { supabaseFetch } = await loadGuard();

    await supabaseFetch("https://example.supabase.co/rest/v1/a");
    await supabaseFetch("https://example.supabase.co/rest/v1/b");
    await supabaseFetch("https://example.supabase.co/rest/v1/c");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
