// node --test supabase/functions/_shared/email/installments.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { type InstallmentDueEmail, money, type PlanPart, renderInstallmentDue, renderInstallmentReviewed } from "./installments.ts";

const plan: PlanPart[] = [
  { seq: 1, amountXaf: 60000, dueDate: "2026-11-20", status: "paid" },
  { seq: 2, amountXaf: 45000, dueDate: "2027-01-15", status: "due" },
  { seq: 3, amountXaf: 45000, dueDate: "2027-02-12", status: "due" },
];

const due: InstallmentDueEmail = {
  locale: "en",
  school: "ICT University",
  semester: "Fall 2026",
  part: 2,
  percent: 30,
  amountXaf: 45000,
  dueDate: "2027-01-15",
  plan,
  daysLeft: 3,
  timeZone: "Africa/Douala",
  subscriptionUrl: "https://example.com/app/subscription",
  assetBase: "https://example.com/email",
};

test("amounts are written as the portal writes them, on one line", () => {
  assert.equal(money(45000, "en"), "45,000 XAF");
  assert.equal(money(45000, "fr").replace(/\s/g, " "), "45 000 XAF");
  assert.equal(money(1500, "en", "EUR"), "1,500 EUR");
});

test("installment due: the amount, the day and the way to send the proof", () => {
  const soon = renderInstallmentDue(due);
  assert.equal(soon.subject, "Your bus subscription: part 2, 45,000 XAF, is due on 15 January 2027");
  assert.ok(soon.text.includes("Part 2 is due in 3 days"));
  assert.ok(soon.text.includes("is due in 3 days, on 15 January 2027."));
  assert.ok(soon.text.includes("- Part 1: 60,000 XAF, Paid"));
  assert.ok(soon.text.includes("- Part 3: 45,000 XAF, Due 12 Feb"));
  assert.ok(soon.text.includes("Send proof of payment: https://example.com/app/subscription"));
  assert.ok(!soon.text.includes("not accepted"));
  // The calendar leaf: the month, the day, and what is due.
  assert.ok(soon.html.includes(">Jan<") && soon.html.includes(">15<") && soon.html.includes(">Friday<"));
  assert.ok(soon.html.includes("XAF</strong> due in 3 days"));
  assert.ok(soon.text.includes("Part 2 of 3 of your Fall 2026 subscription, 30% of the price."));
  assert.ok(!soon.html.includes("Your ticket"));

  // On the day, after a refused receipt.
  const today = renderInstallmentDue({ ...due, daysLeft: 0, plan: plan.map((p) => (p.seq === 2 ? { ...p, status: "rejected" as const } : p)) });
  assert.ok(today.subject.endsWith("is due today"));
  assert.ok(today.text.includes("Your last receipt for this part was not accepted"));

  const fr = renderInstallmentDue({ ...due, locale: "fr", semester: "Automne 2026" });
  assert.ok(fr.subject.startsWith("Votre abonnement au bus : tranche 2,"));
  assert.ok(fr.text.includes("15 janvier 2027"));
  assert.ok(fr.html.includes("Envoyer la preuve de paiement"));
});

test("a due day is the calendar day, whatever the time zone", () => {
  const la = renderInstallmentDue({ ...due, timeZone: "America/Los_Angeles" });
  assert.ok(la.text.includes("on 15 January 2027"));
  assert.ok(la.html.includes(">15<") && la.html.includes(">Friday<"));
});

test("installment paid: with a receipt, without one, and the last part", () => {
  const decided = { ...due, decision: "paid" as const, decidedAt: "2027-01-13T14:05:00Z", plan: plan.map((p) => (p.seq === 2 ? { ...p, status: "paid" as const } : p)) };
  const withReceipt = renderInstallmentReviewed({ ...decided, sentAt: "2027-01-12T09:20:00Z" });
  assert.equal(withReceipt.subject, "Part 2 of your bus subscription is paid");
  assert.ok(withReceipt.text.includes("On 12 January 2027 you sent a photo of your receipt"));
  assert.ok(withReceipt.text.includes("Next: part 3, 45,000 XAF, due on 12 February 2027."));
  assert.equal(withReceipt.preheader, "Next: part 3, 45,000 XAF, due on 12 February 2027.");

  assert.ok(withReceipt.text.includes("Paid so far\n2 of 3 parts paid\nPart 2, 45,000 XAF, recorded on 13 Jan."));

  const office = renderInstallmentReviewed({ ...decided, sentAt: null, note: "Paid at the office" });
  assert.ok(office.text.includes("ICT University marked part 2 of your Fall 2026 bus subscription as paid."));
  assert.ok(office.text.includes("Their note: Paid at the office"));

  const last = renderInstallmentReviewed({ ...decided, part: 3, plan: plan.map((p) => ({ ...p, status: "paid" as const })) });
  assert.ok(last.text.includes("That was the last part: your Fall 2026 bus subscription is paid in full."));
  assert.ok(last.text.includes("3 of 3 parts paid"));
});

test("installment refused: the school's reason as given, and how to send a new one", () => {
  const refused = { ...due, decision: "rejected" as const, note: "Amount <short>", sentAt: "2027-01-12T09:20:00Z", decidedAt: "2027-01-13T14:05:00Z" };
  const r = renderInstallmentReviewed(refused);
  assert.equal(r.subject, "Your receipt for part 2 was not accepted");
  assert.ok(r.html.includes("Amount &lt;short&gt;"));
  assert.ok(r.text.includes("The school's reason\nAmount <short>"));
  assert.ok(r.text.includes("part 2 stays open, due on 15 January 2027"));
  assert.ok(r.html.includes(">Not accepted<"));
  assert.ok(r.html.includes("Send a new receipt for <strong") && r.html.includes(">Jan<"));
  assert.ok(r.text.includes("Part 2 of 3, due on 15 January 2027."));
  assert.throws(() => renderInstallmentReviewed({ ...refused, sentAt: null }), "a refusal answers a receipt");
  assert.throws(() => renderInstallmentReviewed({ ...refused, subscriptionUrl: "http://example.com" }));
});
