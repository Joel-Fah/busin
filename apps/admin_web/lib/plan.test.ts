import { describe, expect, it } from "vitest";

import { parsePlan, planNotice, trialDaysLeft, type Plan } from "./plan";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const trial = { started_at: "2026-12-14T12:00:00Z", ends_at: "2026-12-21T12:00:00Z", days: 7, students: 4, max_students: 10, max_buses: 1, max_staff: 3, over: false };
const base = { trial: null, charge_month_xaf: 1000, charge_semester_xaf: 2000, charges_from: "2026-12-01", paused: false, pause_days: 7, invoice: null };
const invoice = (days_left: number) => ({ number: "BF-2026-000001", amount_xaf: 40000, due_date: "2026-12-15", pause_date: "2026-12-22", days_left });
const read = (json: unknown) => parsePlan(json) as Plan;

describe("parsePlan", () => {
  it("reads a trial, the charges and an invoice", () => {
    const plan = read({ ...base, trial, invoice: invoice(2) });
    expect(plan.trial).toMatchObject({ students: 4, maxStudents: 10, maxBuses: 1, maxStaff: 3, over: false });
    expect(plan).toMatchObject({ chargeMonth: 1000, chargeSemester: 2000, paused: false, pauseDays: 7 });
    expect(plan.invoice).toEqual({ number: "BF-2026-000001", amount: 40000, dueDate: "2026-12-15", pauseDate: "2026-12-22", daysLeft: 2 });
  });

  it("is null for anything else, and has no trial or invoice when the answer has none", () => {
    expect(parsePlan(null)).toBeNull();
    expect(parsePlan("x")).toBeNull();
    expect(read(base)).toMatchObject({ trial: null, invoice: null });
  });
});

describe("trialDaysLeft", () => {
  it("counts the day running out, and nothing before the first approval", () => {
    expect(trialDaysLeft(read({ ...base, trial }).trial!, NOW)).toBe(6);
    expect(trialDaysLeft(read({ ...base, trial: { ...trial, ends_at: "2026-12-15T13:00:00Z" } }).trial!, NOW)).toBe(1);
    expect(trialDaysLeft(read({ ...base, trial: { ...trial, ends_at: "2026-12-14T13:00:00Z" } }).trial!, NOW)).toBe(0);
    expect(trialDaysLeft(read({ ...base, trial: { ...trial, started_at: null, ends_at: null } }).trial!, NOW)).toBeNull();
  });
});

describe("planNotice", () => {
  it("says nothing while there is nothing to do", () => {
    expect(planNotice(null, NOW)).toBeNull();
    expect(planNotice(read(base), NOW)).toBeNull();
    expect(planNotice(read({ ...base, trial }), NOW)).toBeNull();
    expect(planNotice(read({ ...base, trial: { ...trial, started_at: null, ends_at: null, students: 0 } }), NOW)).toBeNull();
    expect(planNotice(read({ ...base, invoice: invoice(4) }), NOW)).toBeNull();
  });

  it("reminds before an invoice's date, on it and after it, then says approvals are paused", () => {
    expect(planNotice(read({ ...base, invoice: invoice(3) }), NOW)).toBe("invoice_soon");
    expect(planNotice(read({ ...base, invoice: invoice(0) }), NOW)).toBe("invoice_today");
    expect(planNotice(read({ ...base, invoice: invoice(-1) }), NOW)).toBe("invoice_late");
    expect(planNotice(read({ ...base, paused: true, invoice: invoice(-7) }), NOW)).toBe("paused");
  });

  it("warns when a trial runs out of days or students, and when it is over", () => {
    expect(planNotice(read({ ...base, trial: { ...trial, ends_at: "2026-12-17T10:00:00Z" } }), NOW)).toBe("trial_ending");
    expect(planNotice(read({ ...base, trial: { ...trial, students: 8 } }), NOW)).toBe("trial_ending");
    expect(planNotice(read({ ...base, trial: { ...trial, students: 10, over: true } }), NOW)).toBe("trial_over");
  });
});
