/**
 * Live data for the v2 pages: the viewer's clock, and same-origin /live/
 * reads that end in a decision within LIVE_TIMEOUT_MS. Until a read answers
 * (or times out), a source is "checking"; after it, the copy the page has is
 * judged by the usual freshness rules, so an old copy says it cannot confirm
 * and is never presented as current. A late answer never replaces a decision.
 */
import { useEffect, useState } from "react";
import type { Thresholds } from "@/data/pr/currentModel";
import { LIVE_ROUTES, isNewer, readLiveRoute } from "@/data/pr/liveData";

/** The viewer's clock, read only in the browser (server and first render agree on null). */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** How long a page waits for /live/ before judging the copy it already has. */
export const LIVE_TIMEOUT_MS = 10_000;

/**
 * Looks for a newer copy and calls `done` exactly once: with the newer copy if
 * `read` returns one in time, otherwise (failure, older copy, or no answer
 * within `timeoutMs`) with `fallback`. On timeout the request is aborted.
 * Returns a cancel function: after it, `done` is never called.
 */
export function checkLive<T extends { retrievedAt: string | null }>(
  fallback: T,
  read: (signal: AbortSignal) => Promise<T | null>,
  done: (value: T) => void,
  timeoutMs = LIVE_TIMEOUT_MS,
): () => void {
  const controller = new AbortController();
  let finished = false;
  const stop = () => {
    finished = true;
    clearTimeout(timer);
    controller.abort();
  };
  const finish = (fresh: T | null) => {
    if (finished) return;
    stop();
    done(fresh && isNewer(fresh.retrievedAt, fallback.retrievedAt) ? fresh : fallback);
  };
  const timer = setTimeout(() => finish(null), timeoutMs);
  read(controller.signal).then(finish, () => finish(null));
  return stop;
}

/** A live snapshot plus whether its check has finished. Which copy is used never goes backwards. */
export function useLiveSnapshot<T extends { retrievedAt: string | null }>(
  builtIn: T,
  path: (typeof LIVE_ROUTES)[keyof typeof LIVE_ROUTES],
  check: (v: unknown) => v is T,
): { snapshot: T; settled: boolean } {
  const [state, setState] = useState({ snapshot: builtIn, settled: false });
  useEffect(
    () =>
      checkLive(
        builtIn,
        (signal) => readLiveRoute(path, check, signal),
        (snapshot) => setState({ snapshot, settled: true }),
      ),
    [builtIn, path, check],
  );
  return state;
}

/** One source in /live/status.json: where its copy came from and how old it is. */
export type SourceState = {
  retrievedAt: string | null;
  freshness: Thresholds;
};
export type LiveStatus = {
  retrievedAt: string | null;
  sources: { nws: SourceState; earthquakes: SourceState; water: SourceState; coast: SourceState };
};

const isThresholds = (v: unknown): v is Thresholds =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Thresholds).currentMinutes === "number" &&
  typeof (v as Thresholds).staleMinutes === "number";
const isSource = (v: unknown): v is SourceState =>
  typeof v === "object" &&
  v !== null &&
  (typeof (v as SourceState).retrievedAt === "string" || (v as SourceState).retrievedAt === null) &&
  isThresholds((v as SourceState).freshness);

/** The operational status route: four small records, no data values. */
export function isLiveStatus(v: unknown): v is Omit<LiveStatus, "retrievedAt"> {
  const sources = (v as { sources?: Record<string, unknown> } | null)?.sources;
  return Boolean(sources && isSource(sources.nws) && isSource(sources.earthquakes) && isSource(sources.water) && isSource(sources.coast));
}
