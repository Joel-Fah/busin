// Turns what claim_emails hands out into emails and sends them (ADR 0030). The database decides what goes and when
// (the budget, the limits, the suppressions); this decides how each looks and what to do with Resend's answer. The
// send-email function connects it to the database and Resend; the tests use fakes.

import type { EmailLocale, Rendered } from "./theme.ts";
import { renderInvite } from "./invite.ts";
import {
  renderSubscriptionApproved,
  renderSubscriptionChanged,
  renderSubscriptionRejected,
  type Covered,
  type SemesterName,
} from "./subscription.ts";
import { renderInstallmentDue, renderInstallmentReviewed, type PlanPart } from "./installments.ts";
import { renderAccountDeleted, renderDeletionRequested } from "./account.ts";

export const EMAIL_KINDS = [
  "invite",
  "subscription_approved",
  "subscription_rejected",
  "subscription_stopped",
  "subscription_restored",
  "installment_due",
  "installment_rejected",
  "deletion_requested",
  "account_deleted",
] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];

/** A row from claim_emails. `data` is null when what it was about no longer exists. */
export type ClaimedEmail = { id: number; kind: string; to_email: string | null; locale: string; data: Record<string, unknown> | null };

export type SendConfig = {
  /** The site (portal and student web app), https, without a trailing slash: links and the logo come from it. */
  site: string;
  /** Where staff get the ops app; the site's home page when not set. */
  opsAppUrl?: string;
  /** For example "BusIn <no-reply@busin.app>". */
  from: string;
  /**
   * Testing only (EMAIL_ALLOW_TO): when set, only these addresses receive email; the others are marked failed without
   * calling Resend, so a test sender that refuses them cannot hold up the queue.
   */
  allowTo?: string[];
};

export type OutgoingEmail = { from: string; to: string[]; subject: string; html: string; text: string; tags: Array<{ name: string; value: string }> };

const SEMESTERS: Record<EmailLocale, Record<SemesterName, string>> = {
  en: { fall: "Fall", spring: "Spring", summer: "Summer" },
  fr: { fall: "Automne", spring: "Printemps", summer: "Été" },
};

/** The site's address, checked: https only, nothing after the host but a path. */
export function siteBase(value: string | undefined): string | null {
  const v = (value ?? "").trim().replace(/\/+$/, "");
  return /^https:\/\/[^/\s?#]+(\/[^\s?#]*)?$/.test(v) ? v : null;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => (typeof v === "number" ? v : Number(v));

/** Renders one claimed email. Throws when its data is missing or not as expected. */
export function buildEmail(row: ClaimedEmail, config: SendConfig): Rendered {
  const d = row.data;
  if (!d) throw new Error("what this email was about no longer exists");
  const locale: EmailLocale = row.locale === "fr" ? "fr" : "en";
  const site = config.site;
  const assetBase = `${site}/email`;
  const common = { locale, school: str(d.school), timeZone: str(d.timeZone) || "UTC", assetBase };
  const covered = (): Covered => {
    const semester = d.semester as { name: SemesterName; year: number };
    return {
      semester: { name: semester.name, year: num(semester.year) },
      billing: d.billing === "month" ? "month" : "semester",
      startsOn: str(d.startsOn),
      endsOn: str(d.endsOn),
      stop: str(d.stop),
    };
  };
  const installment = () => {
    const semester = d.semester as { name: SemesterName; year: number };
    return {
      ...common,
      semester: `${SEMESTERS[locale][semester.name] ?? semester.name} ${semester.year}`,
      part: num(d.part),
      percent: num(d.percent),
      amountXaf: num(d.amountXaf),
      currency: str(d.currency) || "XAF",
      dueDate: str(d.dueDate),
      plan: (d.plan as PlanPart[]) ?? [],
      subscriptionUrl: `${site}/app/subscription`,
    };
  };

  switch (row.kind as EmailKind) {
    case "invite": {
      const role = d.role === "admin" ? "admin" : "staff";
      return renderInvite({
        ...common,
        role,
        email: str(d.email),
        invitedBy: d.invitedBy ? str(d.invitedBy) : null,
        expiresAt: str(d.expiresAt),
        actionUrl: role === "admin" ? `${site}/login` : (config.opsAppUrl ?? `${site}/`),
      });
    }
    case "subscription_approved":
      return renderSubscriptionApproved({
        ...common,
        ...covered(),
        approvedAt: str(d.decidedAt),
        paymentMode: d.paymentMode === "installments" ? "installments" : "full",
        amount: d.amount == null ? null : num(d.amount),
        currency: str(d.currency) || "XAF",
        codeUrl: `${site}/app/code`,
      });
    case "subscription_rejected":
      return renderSubscriptionRejected({
        ...common,
        ...covered(),
        sentAt: str(d.sentAt),
        decidedAt: str(d.decidedAt),
        reason: str(d.reason),
        againUrl: `${site}/app/subscription`,
      });
    case "subscription_stopped":
    case "subscription_restored": {
      const stopped = row.kind === "subscription_stopped";
      return renderSubscriptionChanged({
        ...common,
        ...covered(),
        change: stopped ? "stopped" : "restored",
        changedAt: str(d.changedAt),
        reason: str(d.reason),
        stoppedAt: stopped || !d.stoppedAt ? null : str(d.stoppedAt),
        actionUrl: stopped ? `${site}/app/subscription` : `${site}/app/code`,
      });
    }
    case "installment_due":
      return renderInstallmentDue({ ...installment(), daysLeft: Math.max(0, num(d.daysLeft)) });
    case "installment_rejected":
      return renderInstallmentReviewed({
        ...installment(),
        decision: "rejected",
        note: d.note ? str(d.note) : null,
        sentAt: d.sentAt ? str(d.sentAt) : null,
        decidedAt: str(d.decidedAt),
      });
    case "deletion_requested":
    case "account_deleted": {
      const role = d.role === "admin" ? "admin" : d.role === "staff" ? "staff" : "student";
      const base = { ...common, role, askedBy: d.askedBy === "busin" ? "busin" : "self", requestedAt: str(d.requestedAt) } as const;
      if (row.kind === "account_deleted") return renderAccountDeleted({ ...base, erasedAt: str(d.erasedAt) });
      // Staff cancel in the ops app, which has no web page.
      const cancelUrl = role === "student" ? `${site}/app/profile` : role === "admin" ? `${site}/profile` : null;
      return renderDeletionRequested({ ...base, dueAt: str(d.dueAt), cancelUrl });
    }
    default:
      throw new Error(`unknown email kind: ${row.kind}`);
  }
}

/** The message for Resend. */
export function toMessage(row: ClaimedEmail, email: Rendered, config: SendConfig): OutgoingEmail {
  return {
    from: config.from,
    to: [row.to_email ?? ""],
    subject: email.subject,
    html: email.html,
    text: email.text,
    tags: [{ name: "kind", value: row.kind.replace(/[^A-Za-z0-9_-]/g, "_") }],
  };
}

/** EMAIL_ALLOW_TO: comma separated addresses, lower case; none means everyone. */
export function allowList(value: string | undefined): string[] | undefined {
  const list = (value ?? "").split(",").map((a) => a.trim().toLowerCase()).filter((a) => a.includes("@"));
  return list.length ? list : undefined;
}

/** The idempotency key for a row: Resend drops a second send with it (for 24 hours). */
export const idempotencyKey = (id: number) => `busin-email-${id}`;

const sendable = (to: string | null) => !!to && /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(to) && !/@deleted\.invalid$/i.test(to);

export type SendDeps = {
  send: (message: OutgoingEmail, key: string) => Promise<{ status: number; body: unknown }>;
  complete: (id: number, providerId: string | null, error: string | null, final: boolean) => Promise<void>;
};

export type SendReport = { processed: number; sent: number; retry: number; failed: number; skipped: number };

/**
 * Sends each claimed email once. Resend's answer decides: accepted is sent; a rate limit or a server error is tried
 * again later; a refused key or sender (401, 403: the setup, not the email) is tried again later and stops this run;
 * any other refusal (a bad address) fails for good, as do missing data and a missing address.
 */
export async function processEmails(deps: SendDeps, rows: ClaimedEmail[], config: SendConfig): Promise<SendReport> {
  const report: SendReport = { processed: 0, sent: 0, retry: 0, failed: 0, skipped: 0 };
  let halted: string | null = null;
  for (const row of rows) {
    report.processed += 1;
    if (halted) {
      await deps.complete(row.id, null, halted, false);
      report.retry += 1;
      continue;
    }
    if (!sendable(row.to_email)) {
      await deps.complete(row.id, null, "no address to send to", true);
      report.failed += 1;
      continue;
    }
    if (config.allowTo?.length && !config.allowTo.includes((row.to_email ?? "").toLowerCase())) {
      await deps.complete(row.id, null, "not sent: the address is not in EMAIL_ALLOW_TO (testing)", true);
      report.skipped += 1;
      continue;
    }
    let message: OutgoingEmail;
    try {
      message = toMessage(row, buildEmail(row, config), config);
    } catch (e) {
      await deps.complete(row.id, null, `could not build: ${e instanceof Error ? e.message : "unknown"}`, true);
      report.failed += 1;
      continue;
    }
    let answer: { status: number; body: unknown };
    try {
      answer = await deps.send(message, idempotencyKey(row.id));
    } catch {
      await deps.complete(row.id, null, "could not reach Resend", false);
      report.retry += 1;
      continue;
    }
    const body = (answer.body ?? {}) as { id?: string; message?: string; name?: string };
    if (answer.status >= 200 && answer.status < 300) {
      await deps.complete(row.id, typeof body.id === "string" ? body.id : null, null, false);
      report.sent += 1;
    } else {
      const setup = answer.status === 401 || answer.status === 403;
      const retry = setup || answer.status === 429 || answer.status >= 500;
      const error = `resend ${answer.status}: ${body.message ?? body.name ?? "refused"}`;
      await deps.complete(row.id, null, error, !retry);
      if (retry) report.retry += 1;
      else report.failed += 1;
      if (setup) halted = error;
    }
  }
  return report;
}
