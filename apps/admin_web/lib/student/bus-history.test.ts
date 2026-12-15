import { describe, expect, it } from "vitest";

import { mergeUpdates, tripEvents, type TripEvent } from "./bus-history";

const event = (kind: TripEvent["kind"], at: number, stopId: string | null = null, stopName: string | null = null): TripEvent => ({ kind, at, stopId, stopName });

describe("a trip's updates", () => {
  it("list what happened while the page was closed, newest first, once, at the server's time", () => {
    const merged = mergeUpdates(
      [event("started", 0), event("at_stop", 5, "s2", "Market"), event("left_stop", 6, "s2", "Market")],
      [{ kind: "stopped", at: 8, seq: 3 }, { kind: "atStop", at: 7, seq: 2, stopName: "Market" }, { kind: "following", at: 7, seq: 1 }],
      "s1",
    );
    expect(merged.map((u) => [u.kind, u.at])).toEqual([["stopped", 8], ["leftStop", 6], ["atStop", 5], ["tripStarted", 0]]);
  });

  it("read leaving my own stop as passed, and do not call driving away coming near", () => {
    const merged = mergeUpdates(
      [event("left_stop", 6, "s1", "Home")],
      [{ kind: "passedMyStop", at: 7, seq: 3, stopName: "Home" }, { kind: "nearMyStop", at: 7, seq: 2, stopName: "Home" }, { kind: "nearMyStop", at: 3, seq: 1, stopName: "Home" }],
      "s1",
    );
    expect(merged.map((u) => [u.kind, u.at])).toEqual([["passedMyStop", 6], ["nearMyStop", 3]]);
  });

  it("show the browser's own when the server says nothing", () => {
    const merged = mergeUpdates([], [{ kind: "following", at: 4, seq: 1 }, { kind: "moving", at: 2, seq: 2 }, { kind: "following", at: 1, seq: 1 }], null);
    expect(merged.map((u) => [u.kind, u.at])).toEqual([["moving", 2], ["following", 1]]);
  });

  it("leave out rows this version does not know", () => {
    expect(tripEvents([{ kind: "flat_tyre", stop_id: null, stop_name: null, at: "2026-12-15T07:00:00Z" }, { kind: "started", stop_id: null, stop_name: null, at: "2026-12-15T07:00:00Z" }])).toHaveLength(1);
    expect(tripEvents(null)).toEqual([]);
  });
});
