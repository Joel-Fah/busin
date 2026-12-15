/**
 * A school's plan with BusIn (ADR 0029, point 13): the free trial and its limits, BusIn's charges, and an invoice still
 * to pay. Read from `admin_plan` (and `platform_school_payments` in the console); the database enforces every rule.
 */

export type Trial = {
  startedAt: string | null;
  endsAt: string | null;
  days: number;
  students: number;
  maxStudents: number;
  maxBuses: number;
  maxStaff: number;
  /** No student can be approved any more until billing is accepted. */
  over: boolean;
};

export type PlanInvoice = { number: string; amount: number; dueDate: string; pauseDate: string; daysLeft: number };

export type Plan = {
  trial: Trial | null;
  chargeMonth: number;
  chargeSemester: number;
  chargesFrom: string | null;
  /** Approving receipts is stopped by a late invoice. */
  paused: boolean;
  /** Days after an invoice's date before that happens. */
  pauseDays: number;
  invoice: PlanInvoice | null;
};

const obj = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const int = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
};
const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

/** Reads the database's answer; null when it is not one (the pages then say nothing about the plan). */
export function parsePlan(json: unknown): Plan | null {
  const root = obj(json);
  if (!root) return null;
  const trial = obj(root.trial);
  const invoice = obj(root.invoice);
  const dueDate = str(invoice?.due_date);
  const pauseDate = str(invoice?.pause_date);
  return {
    trial: trial
      ? {
          startedAt: str(trial.started_at),
          endsAt: str(trial.ends_at),
          days: int(trial.days),
          students: int(trial.students),
          maxStudents: int(trial.max_students),
          maxBuses: int(trial.max_buses),
          maxStaff: int(trial.max_staff),
          over: trial.over === true,
        }
      : null,
    chargeMonth: int(root.charge_month_xaf),
    chargeSemester: int(root.charge_semester_xaf),
    chargesFrom: str(root.charges_from),
    paused: root.paused === true,
    pauseDays: int(root.pause_days),
    invoice: invoice && dueDate && pauseDate ? { number: str(invoice.number) ?? "", amount: int(invoice.amount_xaf), dueDate, pauseDate, daysLeft: int(invoice.days_left) } : null,
  };
}

const DAY = 86_400_000;

/** Whole days left in a trial that has started, the one running out included; null before it starts. */
export function trialDaysLeft(trial: Trial, now: number): number | null {
  if (!trial.endsAt) return null;
  return Math.max(0, Math.ceil((Date.parse(trial.endsAt) - now) / DAY));
}

/** Reminders start this many days before an invoice's date, and before a trial's last day. */
export const REMIND_DAYS = 3;
const FEW_DAYS = 2;
const FEW_STUDENTS = 2;

export type PlanNotice = "paused" | "invoice_late" | "invoice_today" | "invoice_soon" | "trial_over" | "trial_ending";

/** What every page should say about the plan, the most pressing first; null when there is nothing to do about it. */
export function planNotice(plan: Plan | null, now: number): PlanNotice | null {
  if (!plan) return null;
  if (plan.paused) return "paused";
  if (plan.invoice) {
    if (plan.invoice.daysLeft < 0) return "invoice_late";
    if (plan.invoice.daysLeft === 0) return "invoice_today";
    if (plan.invoice.daysLeft <= REMIND_DAYS) return "invoice_soon";
  }
  if (plan.trial) {
    if (plan.trial.over) return "trial_over";
    const left = trialDaysLeft(plan.trial, now);
    if ((left !== null && left <= FEW_DAYS) || plan.trial.maxStudents - plan.trial.students <= FEW_STUDENTS) return "trial_ending";
  }
  return null;
}
