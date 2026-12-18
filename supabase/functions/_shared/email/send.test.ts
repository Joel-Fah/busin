// node --test supabase/functions/_shared/email/send.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { allowList, buildEmail, EMAIL_KINDS, idempotencyKey, processEmails, siteBase, type ClaimedEmail, type OutgoingEmail, type SendConfig } from "./send.ts";

const config: SendConfig = { site: "https://busin.example", from: "BusIn <no-reply@busin.example>" };

// What email_data returns for each kind (supabase/migrations/20261218100000_email_outbox.sql).
const school = { school: "ICT University", timeZone: "Africa/Douala", currency: "XAF" };
const subscription = {
  ...school,
  semester: { name: "fall", year: 2026 },
  billing: "semester",
  startsOn: "2026-09-01",
  endsOn: "2027-01-31",
  stop: "Mile 4",
  paymentMode: "full",
  amount: 60000,
  sentAt: "2026-12-14T09:00:00Z",
  decidedAt: "2026-12-15T10:00:00Z",
  reason: "The receipt does not show the amount.",
  changedAt: "2026-12-16T10:00:00Z",
  stoppedAt: "2026-12-10T10:00:00Z",
};
const plan = [
  { seq: 1, amountXaf: 30000, dueDate: "2026-12-01", status: "paid" },
  { seq: 2, amountXaf: 30000, dueDate: "2026-12-21", status: "due" },
];
const installment = { ...subscription, part: 2, percent: 50, amountXaf: 30000, dueDate: "2026-12-21", daysLeft: 3, note: "Blurred.", plan };
const DATA: Record<string, Record<string, unknown>> = {
  invite: { ...school, role: "staff", email: "driver@ictu.edu.cm", expiresAt: "2027-01-17T10:00:00Z", invitedBy: "Ada Head" },
  subscription_approved: subscription,
  subscription_rejected: subscription,
  subscription_stopped: subscription,
  subscription_restored: subscription,
  installment_due: installment,
  installment_rejected: installment,
  deletion_requested: { ...school, role: "student", askedBy: "self", requestedAt: "2026-12-15T10:00:00Z", dueAt: "2026-12-22T10:00:00Z" },
  account_deleted: { ...school, role: "staff", askedBy: "busin", requestedAt: "2026-12-08T10:00:00Z", erasedAt: "2026-12-15T02:40:00Z" },
};
const row = (kind: string, extra: Partial<ClaimedEmail> = {}): ClaimedEmail => ({ id: 7, kind, to_email: "s1@ictu.edu.cm", locale: "en", data: DATA[kind] ?? null, ...extra });

test("every kind the database queues renders, in both languages, with links on the site", () => {
  for (const kind of EMAIL_KINDS) {
    for (const locale of ["en", "fr"]) {
      const email = buildEmail(row(kind, { locale }), config);
      assert.ok(email.subject.length > 0, `${kind} ${locale}`);
      assert.ok(email.html.includes(`<html lang="${locale}"`), `${kind} ${locale}`);
      assert.ok(email.html.includes("https://busin.example/email/logo-white.png"), `${kind}: the logo from the site`);
      for (const [, href] of email.html.matchAll(/href="([^"]*)"/g)) assert.match(href, /^(https:\/\/busin\.example|mailto:)/, `${kind}: ${href}`);
    }
  }
});

test("links go where each person acts", () => {
  assert.ok(buildEmail(row("subscription_approved"), config).html.includes("https://busin.example/app/code"));
  assert.ok(buildEmail(row("subscription_rejected"), config).html.includes("https://busin.example/app/subscription"));
  assert.ok(buildEmail(row("invite", { data: { ...DATA.invite, role: "admin" } }), config).html.includes("https://busin.example/login"));
  assert.ok(buildEmail(row("invite"), { ...config, opsAppUrl: "https://play.google.com/store/apps/details?id=x" }).html.includes("play.google.com"));
  assert.ok(buildEmail(row("deletion_requested"), config).html.includes("https://busin.example/app/profile"));
  assert.ok(!buildEmail(row("deletion_requested", { data: { ...DATA.deletion_requested, role: "staff" } }), config).html.includes("/profile"),
    "staff cancel in the ops app");
});

test("the semester of an installment reads in the person's language", () => {
  assert.ok(buildEmail(row("installment_due", { locale: "fr" }), config).text.includes("Automne 2026"));
  assert.ok(buildEmail(row("installment_due"), config).text.includes("Fall 2026"));
});

test("only an https site is accepted", () => {
  assert.equal(siteBase("https://busin.example/"), "https://busin.example");
  assert.equal(siteBase("http://busin.example"), null);
  assert.equal(siteBase("https://busin.example?x=1"), null);
  assert.equal(siteBase(undefined), null);
});

type Done = { id: number; providerId: string | null; error: string | null; final: boolean };
function fakes(answers: Array<{ status: number; body?: unknown } | "throw">) {
  const sent: Array<{ message: OutgoingEmail; key: string }> = [];
  const done: Done[] = [];
  let i = 0;
  return {
    sent,
    done,
    deps: {
      send: async (message: OutgoingEmail, key: string) => {
        sent.push({ message, key });
        const a = answers[i++] ?? { status: 200, body: { id: `re_${i}` } };
        if (a === "throw") throw new Error("network");
        return { status: a.status, body: a.body ?? {} };
      },
      complete: async (id: number, providerId: string | null, error: string | null, final: boolean) => {
        done.push({ id, providerId, error, final });
      },
    },
  };
}

test("an accepted email is recorded with Resend's id and sent with the row's idempotency key", async () => {
  const f = fakes([{ status: 200, body: { id: "re_abc" } }]);
  const report = await processEmails(f.deps, [row("subscription_approved", { id: 41 })], config);
  assert.deepEqual(report, { processed: 1, sent: 1, retry: 0, failed: 0, skipped: 0 });
  assert.equal(f.sent[0].key, idempotencyKey(41));
  assert.deepEqual(f.sent[0].message.to, ["s1@ictu.edu.cm"]);
  assert.equal(f.sent[0].message.from, config.from);
  assert.deepEqual(f.done[0], { id: 41, providerId: "re_abc", error: null, final: false });
});

test("a rate limit, a server error or no answer is tried again; a refused address fails for good", async () => {
  const f = fakes([{ status: 429 }, { status: 502 }, "throw", { status: 422, body: { message: "Invalid `to` field" } }]);
  const rows = [1, 2, 3, 4].map((id) => row("subscription_rejected", { id }));
  const report = await processEmails(f.deps, rows, config);
  assert.deepEqual(report, { processed: 4, sent: 0, retry: 3, failed: 1, skipped: 0 });
  assert.deepEqual(f.done.map((d) => d.final), [false, false, false, true]);
  assert.match(f.done[3].error ?? "", /422: Invalid/);
});

test("a refused key or sender stops the run and leaves the rest for later", async () => {
  const f = fakes([{ status: 403, body: { message: "You can only send testing emails to your own email address" } }]);
  const report = await processEmails(f.deps, [1, 2, 3].map((id) => row("invite", { id })), config);
  assert.equal(f.sent.length, 1, "nothing more is sent after a 403");
  assert.deepEqual(report, { processed: 3, sent: 0, retry: 3, failed: 0, skipped: 0 });
  assert.ok(f.done.every((d) => !d.final));
});

test("no data, no address or an erased address fail without calling Resend", async () => {
  const f = fakes([]);
  const report = await processEmails(
    f.deps,
    [row("subscription_approved", { id: 1, data: null }), row("invite", { id: 2, to_email: null }), row("invite", { id: 3, to_email: "deleted-x@deleted.invalid" }), row("nope", { id: 4 })],
    config,
  );
  assert.equal(f.sent.length, 0);
  assert.deepEqual(report, { processed: 4, sent: 0, retry: 0, failed: 4, skipped: 0 });
  assert.ok(f.done.every((d) => d.final));
});

test("with an allow list (testing), other addresses are not sent and do not hold up the queue", async () => {
  const f = fakes([]);
  const allowTo = allowList(" Me@Example.com , nonsense ");
  assert.deepEqual(allowTo, ["me@example.com"]);
  assert.equal(allowList(""), undefined);
  const report = await processEmails(f.deps, [row("invite", { id: 1, to_email: "someone@school.cm" }), row("invite", { id: 2, to_email: "me@example.com" })], { ...config, allowTo });
  assert.deepEqual(report, { processed: 2, sent: 1, retry: 0, failed: 0, skipped: 1 });
  assert.deepEqual(f.sent.map((s) => s.message.to), [["me@example.com"]]);
  assert.ok(f.done[0].final && /EMAIL_ALLOW_TO/.test(f.done[0].error ?? ""));
});
