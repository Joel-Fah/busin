import { describe, expect, it } from "vitest";

import { toWaitingCounts } from "./nav-counts";

const ok = { error: null };

describe("toWaitingCounts", () => {
  it("adds staff access requests to the students waiting to join", () => {
    expect(
      toWaitingCounts({ ...ok, count: 3 }, { ...ok, count: 1 }, { ...ok, data: [{}, {}] }, { ...ok, data: [{}] }),
    ).toEqual({ subscriptions: 3, people: 3, trips: 1 });
  });

  it("lights People for a staff request alone", () => {
    expect(toWaitingCounts({ ...ok, count: 0 }, { ...ok, count: 0 }, { ...ok, data: [{}] }, { ...ok, data: [] })?.people).toBe(1);
  });

  it("reads missing counts and lists as zero", () => {
    expect(toWaitingCounts({ ...ok, count: null }, { ...ok, count: null }, { ...ok, data: null }, { ...ok, data: null })).toEqual({
      subscriptions: 0,
      people: 0,
      trips: 0,
    });
  });

  it("gives nothing when any read failed, so the nav keeps what it shows", () => {
    const failed = { error: new Error("offline") };
    expect(toWaitingCounts({ ...ok, count: 1 }, { ...ok, count: 0 }, { ...failed, data: null }, { ...ok, data: [] })).toBeNull();
    expect(toWaitingCounts({ ...failed, count: null }, { ...ok, count: 0 }, { ...ok, data: [] }, { ...ok, data: [] })).toBeNull();
  });
});
