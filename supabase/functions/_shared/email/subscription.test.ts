// node --test supabase/functions/_shared/email/subscription.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  type Covered,
  renderStudentWelcome,
  renderSubscriptionApproved,
  renderSubscriptionChanged,
  renderSubscriptionEnding,
  renderSubscriptionRejected,
} from "./subscription.ts";

const base = { locale: "en" as const, school: "ICT University", timeZone: "Africa/Douala", assetBase: "https://example.com/email" };
const fall: Covered = { semester: { name: "fall", year: 2026 }, billing: "semester", startsOn: "2026-09-07", endsOn: "2027-01-15", stop: "Mvan" };
const december: Covered = { semester: { name: "fall", year: 2026 }, billing: "month", startsOn: "2026-12-01", endsOn: "2026-12-31", stop: "Poste Centrale" };

test("welcome: the name, the address, the price when set, and the way to subscribe", () => {
  const input = { ...base, firstName: " Amina ", email: "amina@example.com", signedUpAt: "2026-12-16T23:30:00Z", actionUrl: "https://example.com/app/subscription" };
  const en = renderStudentWelcome({ ...input, price: { amount: 30000, period: "semester" } });
  assert.equal(en.subject, "Welcome to BusIn, Amina");
  assert.ok(en.text.includes("Price: 30,000 XAF a semester"));
  // 23:30 UTC on the 16th is the 17th in Douala.
  assert.ok(en.text.includes("Member since: 17 December 2026"));
  assert.ok(en.text.includes("Subscribe: https://example.com/app/subscription"));
  assert.ok(en.html.includes("amina@example.com"));
  assert.ok(en.html.includes(">Opened 17 Dec<"), "the road starts at the account");
  assert.ok(en.html.includes(">30,000 XAF a semester<"));

  const plain = renderStudentWelcome({ ...input, firstName: null });
  assert.equal(plain.subject, "Welcome to BusIn");
  assert.ok(!plain.text.includes("Price:"), "no price while billing is not set");

  const fr = renderStudentWelcome({ ...input, locale: "fr", price: { amount: 6000, period: "month" } });
  assert.equal(fr.subject, "Bienvenue sur BusIn, Amina");
  assert.ok(fr.text.includes("Prix: 6\u202f000 XAF par mois"));
  assert.throws(() => renderStudentWelcome({ ...input, actionUrl: "http://example.com" }));
});

test("approved: the period, the days as written, the stop, how they pay", () => {
  const input = { ...base, ...fall, approvedAt: "2026-09-01T08:00:00Z", paymentMode: "installments" as const, amount: 30000, codeUrl: "https://example.com/app/code" };
  const en = renderSubscriptionApproved(input);
  assert.equal(en.subject, "Your bus subscription for Fall 2026 is approved");
  assert.ok(en.text.includes("Your boarding code works from 7 September 2026 to 15 January 2027."));
  assert.ok(en.text.includes("You pay in installments"));
  assert.ok(en.text.includes("Stop: Mvan"));
  assert.ok(en.html.includes(">Approved<"));
  assert.ok(en.text.includes("Show boarding code: https://example.com/app/code"));

  // A day stays the same day whatever the time zone.
  const far = renderSubscriptionApproved({ ...input, timeZone: "America/Los_Angeles", paymentMode: "full" });
  assert.ok(far.text.includes("from 7 September 2026 to 15 January 2027"));
  assert.ok(!far.text.includes("installments:"));

  const month = renderSubscriptionApproved({ ...input, ...december, locale: "fr" });
  assert.equal(month.subject, "Votre abonnement au bus pour décembre 2026 est approuvé");
  assert.ok(month.text.includes("Mois: Décembre 2026"));
  assert.ok(month.text.includes("Semestre: Automne 2026"));
  assert.throws(() => renderSubscriptionApproved({ ...input, endsOn: "15/01/2027" }));
});

test("rejected: the reason quoted and escaped, where the request stands, the way to send it again", () => {
  const input = { ...base, ...fall, sentAt: "2026-12-14T18:20:00Z", decidedAt: "2026-12-15T08:05:00Z", reason: "Blurred <b>receipt</b>, send it again.", againUrl: "https://example.com/app/subscription" };
  const en = renderSubscriptionRejected(input);
  assert.equal(en.subject, "Your bus subscription for Fall 2026 was not approved");
  assert.ok(en.html.includes("Blurred &lt;b&gt;receipt&lt;/b&gt;"));
  assert.ok(en.html.includes(">Not approved<"));
  assert.ok(!en.html.includes("Your ticket"), "no ticket: nothing to board with");
  assert.ok(en.text.includes("- Request sent, 14 Dec"));
  assert.ok(en.text.includes("- Send again, Until 15 Jan"));
  assert.ok(en.text.includes("You can send it again until 15 January 2027"));
  assert.ok(en.text.includes("Request again: https://example.com/app/subscription"));
  assert.throws(() => renderSubscriptionRejected({ ...input, reason: "  " }));

  const fr = renderSubscriptionRejected({ ...input, locale: "fr", reason: "Reçu illisible, renvoyez-le." });
  assert.ok(fr.text.includes("« Reçu illisible, renvoyez-le. »"));
  assert.ok(fr.html.includes("Refaire une demande"));
});

test("stopped and restored: the reason, the ticket, where to go", () => {
  const input = { ...base, ...fall, changedAt: "2026-12-10T11:00:00Z", reason: "Payment cancelled by the bank.", actionUrl: "https://example.com/app/subscription" };
  const stopped = renderSubscriptionChanged({ ...input, change: "stopped" });
  assert.equal(stopped.subject, "ICT University stopped your bus subscription");
  assert.ok(stopped.text.includes("It was to run until 15 January 2027."));
  assert.ok(stopped.html.includes(">Revoked<"));
  assert.ok(stopped.text.includes("Open my subscription: https://example.com/app/subscription"));

  const back = renderSubscriptionChanged({ ...input, change: "restored", stoppedAt: "2026-12-08T09:00:00Z", actionUrl: "https://example.com/app/code" });
  assert.equal(back.subject, "Your bus subscription for Fall 2026 is back");
  assert.ok(back.text.includes("It had been stopped on 8 December 2026."));
  assert.ok(back.html.includes(">Approved<"));
  assert.ok(back.text.includes("Board at Mvan as before, until 15 January 2027."));
  const noDate = renderSubscriptionChanged({ ...input, change: "restored", actionUrl: "https://example.com/app/code" });
  assert.ok(!noDate.text.includes("had been stopped"));

  const fr = renderSubscriptionChanged({ ...input, locale: "fr", change: "stopped" });
  assert.equal(fr.subject, "ICT University a mis fin à votre abonnement au bus");
  assert.ok(fr.html.includes(">Révoqué<"));
});

test("ending: a month with a next one gets a button; a semester's end does not", () => {
  const month = renderSubscriptionEnding({ ...base, ...december, nextMonth: "2027-01-01", actionUrl: "https://example.com/app/subscription" });
  assert.equal(month.subject, "Your bus subscription ends on 31 December 2026");
  assert.ok(month.preheader.includes("Ask for January 2027"));
  assert.ok(month.text.includes("From 1 January 2027, your boarding code no longer lets you board"));
  assert.ok(month.text.includes("Ask for January 2027: https://example.com/app/subscription"));

  const semester = renderSubscriptionEnding({ ...base, ...fall });
  assert.equal(semester.subject, "Your bus subscription ends on 15 January 2027");
  assert.ok(semester.text.includes("From 16 January 2027"));
  assert.ok(semester.text.includes("When ICT University opens the next semester"));
  assert.ok(!semester.html.includes('class="btn"'), "nothing to do yet: no button");
  assert.ok(semester.html.includes(">Your last day on the bus<"), "no count without daysLeft");
  assert.ok(semester.html.includes(">Jan<") && semester.html.includes(">15<"), "the calendar leaf shows the last day");
  const soon = renderSubscriptionEnding({ ...base, ...fall, daysLeft: 7 });
  assert.ok(soon.html.includes("7 days") && soon.text.includes("15 January 2027: Your pass ends in 7 days"));

  // A month with no next month in the semester reads like a semester's end.
  const lastMonth = renderSubscriptionEnding({ ...base, ...december, nextMonth: null, actionUrl: "https://example.com/app/subscription" });
  assert.ok(!lastMonth.html.includes('class="btn"'));

  const fr = renderSubscriptionEnding({ ...base, ...december, locale: "fr", nextMonth: "2027-01-01", actionUrl: "https://example.com/app/subscription" });
  assert.equal(fr.subject, "Votre abonnement au bus se termine le 31 décembre 2026");
  assert.ok(fr.html.includes("Demander janvier 2027"));
});
