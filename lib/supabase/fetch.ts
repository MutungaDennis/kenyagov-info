/**
 * Network guards for Supabase requests made while rendering.
 *
 * Static prerendering runs inside the build, so a single slow or unreachable
 * Supabase host stalls every page and eventually aborts the whole build
 * ("Failed to build … because it took more than 60 seconds"). Bound each
 * request, and when the host keeps failing mid-build, pause remote reads so the
 * remaining pages prerender their fallback state instead of hanging.
 */

const BUILD_PHASE = "phase-production-build";
const BUILD_REQUEST_TIMEOUT_MS = 5_000;
const RUNTIME_REQUEST_TIMEOUT_MS = 20_000;
const BUILD_FAILURE_THRESHOLD = 2;
// Long enough that a single page issuing many sequential reads (the sitemap)
// finishes on its fallbacks instead of paying a timeout per query.
const BUILD_PAUSE_MS = 60_000;

let buildFailureCount = 0;
let buildPausedUntil = 0;

export function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === BUILD_PHASE;
}

function requestTimeoutMs(): number {
  const configured = Number(process.env.SUPABASE_REQUEST_TIMEOUT_MS);

  if (Number.isFinite(configured) && configured > 0) {
    return configured;
  }

  return isBuildPhase()
    ? BUILD_REQUEST_TIMEOUT_MS
    : RUNTIME_REQUEST_TIMEOUT_MS;
}

function recordBuildFailure(cause: unknown): void {
  if (!isBuildPhase()) {
    return;
  }

  buildFailureCount += 1;

  if (buildFailureCount < BUILD_FAILURE_THRESHOLD) {
    return;
  }

  buildPausedUntil = Date.now() + BUILD_PAUSE_MS;

  const reason = cause instanceof Error ? cause.message : String(cause);

  console.error(
    `[supabase] Supabase requests are failing during prerender (${reason}). Pausing remote reads for ${BUILD_PAUSE_MS / 1000}s so the build can finish with fallback content.`,
  );
}

export const supabaseFetch: typeof fetch = async (input, init) => {
  if (isBuildPhase() && Date.now() < buildPausedUntil) {
    throw new TypeError(
      "Supabase is unreachable during this build. Skipping remote read.",
    );
  }

  const timeoutSignal = AbortSignal.timeout(requestTimeoutMs());
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  try {
    const response = await fetch(input, { ...init, signal });

    if (response.status >= 500) {
      recordBuildFailure(`HTTP ${response.status}`);
    } else {
      buildFailureCount = 0;
    }

    return response;
  } catch (error) {
    recordBuildFailure(error);
    throw error;
  }
};
