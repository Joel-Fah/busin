import type { BusUpdate, BusUpdateKind } from "./bus";
import { KEPT_UPDATES } from "./bus-map";

/** What the server noticed on a running trip (`trip_updates()`), as in the app (bus_history.dart). */
export type TripEvent = { kind: "started" | "left_campus" | "at_campus" | "at_stop" | "left_stop"; stopId: string | null; stopName: string | null; at: number };

const EVENT_KINDS: Record<TripEvent["kind"], BusUpdateKind> = {
  started: "tripStarted",
  left_campus: "leftCampus",
  at_campus: "atCampus",
  at_stop: "atStop",
  left_stop: "leftStop",
};

/** Reads the rows; a kind this version does not know, or a time it cannot read, is left out. */
export function tripEvents(rows: readonly { kind: string; stop_id: string | null; stop_name: string | null; at: string }[] | null): TripEvent[] {
  return (rows ?? []).flatMap((r) => {
    const at = Date.parse(r.at);
    return r.kind in EVENT_KINDS && !Number.isNaN(at) ? [{ kind: r.kind as TripEvent["kind"], stopId: r.stop_id, stopName: r.stop_name, at }] : [];
  });
}

/** Said once per trip: the first time counts. (The detector starts afresh when the page is loaded again.) */
const ONCE: readonly BusUpdateKind[] = ["following", "nearMyStop", "passedMyStop"];

const same = (u: BusUpdate) => `${u.kind}:${u.stopName ?? ""}`;

/**
 * One trip's updates, newest first: what the server noticed (also while the page was closed) and what this browser did.
 * The same thing at the same stop shows once, with the server's time; leaving the student's own stop reads as passed.
 */
export function mergeUpdates(events: TripEvent[], local: BusUpdate[], myStopId: string | null): BusUpdate[] {
  const server = events.map((e): BusUpdate => ({
    kind: e.kind === "left_stop" && myStopId !== null && e.stopId === myStopId ? "passedMyStop" : EVENT_KINDS[e.kind],
    at: e.at,
    seq: 0,
    ...(e.stopName ? { stopName: e.stopName } : {}),
  }));
  const known = new Set(server.map(same));
  const passedAt = server.find((u) => u.kind === "passedMyStop")?.at ?? null;
  const said = new Set<BusUpdateKind>();
  const mine = [...local].sort((a, b) => a.at - b.at).filter((u) => {
    if (known.has(same(u))) return false;
    // "Following" only fills an empty list.
    if (u.kind === "following" && server.length > 0) return false;
    // Driving away from the stop is not coming near it.
    if (u.kind === "nearMyStop" && ((passedAt !== null && u.at > passedAt) || said.has("passedMyStop"))) return false;
    if (!ONCE.includes(u.kind)) return true;
    if (said.has(u.kind)) return false;
    said.add(u.kind);
    return true;
  });
  return [...server, ...mine].sort((a, b) => b.at - a.at || b.seq - a.seq).slice(0, KEPT_UPDATES);
}

const KEY = "busin.bus.updates";

/** The browser's own updates saved for this student, by trip. Nothing for another's, or when storage is refused. */
export function loadUpdates(userId: string): Map<string, BusUpdate[]> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { user?: unknown; trips?: unknown } | null;
    if (!saved || saved.user !== userId || typeof saved.trips !== "object" || saved.trips === null) return new Map();
    return new Map(Object.entries(saved.trips).filter((entry): entry is [string, BusUpdate[]] => Array.isArray(entry[1])));
  } catch {
    return new Map();
  }
}

/** Keeps them, so a reload or a closed browser does not lose them while the trip runs. */
export function saveUpdates(userId: string, updates: Map<string, BusUpdate[]>): void {
  try {
    if (updates.size === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ user: userId, trips: Object.fromEntries(updates) }));
  } catch {
    // Storage refused (a private window): they last as long as the page.
  }
}

/** On sign-out, or when somebody else uses this browser. */
export function forgetUpdates(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
