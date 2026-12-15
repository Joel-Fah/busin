import { describe, expect, it } from "vitest";

import { hasSubscriptionNews, subscriptionMark } from "./subscription-news";

const a = { id: "a", status: "pending", parts: [{ seq: 1, status: "submitted" }, { seq: 2, status: "due" }] };
const b = { id: "b", status: "expired", parts: [] };

describe("subscriptionMark", () => {
  it("is the same however the rows and parts are ordered", () => {
    expect(subscriptionMark([a, b])).toBe(subscriptionMark([b, { ...a, parts: [...a.parts].reverse() }]));
  });

  it("changes with a decision, a part paid and a new subscription", () => {
    const before = subscriptionMark([a]);
    expect(subscriptionMark([{ ...a, status: "approved" }])).not.toBe(before);
    expect(subscriptionMark([{ ...a, parts: [a.parts[0], { seq: 2, status: "paid" }] }])).not.toBe(before);
    expect(subscriptionMark([a, b])).not.toBe(before);
  });
});

describe("hasSubscriptionNews", () => {
  it("says nothing on a device that never looked, or when nothing changed", () => {
    expect(hasSubscriptionNews(null, "a:pending")).toBe(false);
    expect(hasSubscriptionNews("a:pending", "a:pending")).toBe(false);
    expect(hasSubscriptionNews("a:pending", "a:approved")).toBe(true);
    // Never had one, then the first appears.
    expect(hasSubscriptionNews("", "a:pending")).toBe(true);
  });
});
