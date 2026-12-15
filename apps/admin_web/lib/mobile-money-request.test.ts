import { describe, expect, it } from "vitest";

import { mobileMoneyErrorKey, parseMobileMoney } from "./mobile-money-request";

describe("parseMobileMoney", () => {
  it("puts on, then the trial, before any request", () => {
    expect(parseMobileMoney({ enabled: true, trial: false, request: { status: "approved" } })?.state).toBe("on");
    expect(parseMobileMoney({ enabled: false, trial: true, request: null })?.state).toBe("trial");
  });

  it("reads a request waiting or declined, with its reason", () => {
    expect(parseMobileMoney({ enabled: false, request: { status: "open", requested_at: "2026-12-15T10:00:00Z", reason: null } })).toEqual({ state: "open", askedAt: "2026-12-15T10:00:00Z", reason: null });
    expect(parseMobileMoney({ enabled: false, request: { status: "declined", requested_at: "2026-12-15T10:00:00Z", reason: "Not yet" } })).toEqual({ state: "declined", askedAt: "2026-12-15T10:00:00Z", reason: "Not yet" });
  });

  it("lets a school ask again after a cancelled request, or once switched off", () => {
    expect(parseMobileMoney({ enabled: false, request: { status: "cancelled" } })?.state).toBe("none");
    expect(parseMobileMoney({ enabled: false, request: { status: "approved" } })?.state).toBe("none");
    expect(parseMobileMoney(null)).toBeNull();
  });
});

describe("mobileMoneyErrorKey", () => {
  it("names the refusals", () => {
    expect(mobileMoneyErrorKey("55000", "already_asked")).toBe("already_asked");
    expect(mobileMoneyErrorKey("42501", "Admin access required")).toBe("not_allowed");
    expect(mobileMoneyErrorKey("XX000", "boom")).toBe("generic");
  });
});
