// node --test supabase/functions/_shared/email/admin.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { figures, formatXaf, renderAdminChanged, renderAdminWelcome, renderMonthlySummary, renderRequestsWaiting } from "./admin.ts";

const base = { school: "ICT University", timeZone: "Africa/Douala", portalUrl: "https://example.com", assetBase: "https://example.com/email" };

test("welcome: the six steps of Getting started, in order, with what is done", () => {
  const en = renderAdminWelcome({ ...base, locale: "en", name: "Beatrice Ndzi", email: "a@school.edu", signedInAt: "2026-12-16T23:30:00Z", done: ["semester"] });
  assert.equal(en.subject, "Welcome to BusIn: here is how to set up ICT University");
  assert.ok(en.text.includes("Welcome aboard, Beatrice"));
  assert.ok(en.text.includes("5 steps stand between today"));
  assert.ok(en.text.includes("1. Open a semester. Students subscribe for a semester, so open the current one first. Already done."));
  assert.ok(en.text.includes("6. Schedule a trip."));
  assert.ok(en.text.includes("1 of 6 setup steps done. Next: set up billing."));
  // 23:30 UTC is the next day in Douala.
  assert.ok(en.text.includes("as an administrator of ICT University on 17 December 2026, with a@school.edu."));
  assert.ok(!en.html.includes("Your ticket"));
  assert.ok(en.text.includes("Open BusIn: https://example.com/"));

  const fr = renderAdminWelcome({ ...base, locale: "fr", name: null, email: "a@school.edu", signedInAt: "2026-12-17T08:00:00Z" });
  assert.ok(fr.text.includes("Bienvenue sur BusIn, ICT University"));
  assert.ok(fr.text.includes("2. Configurer la facturation."));
  assert.ok(fr.text.includes("0 étape sur 6 terminée. Prochaine étape : ouvrir un semestre."));
  assert.ok(renderAdminWelcome({ ...base, locale: "en", school: "<b>S</b>", email: "a@s.edu", signedInAt: "2026-12-17" }).html.includes("&lt;b&gt;S&lt;/b&gt;"));
  assert.throws(() => renderAdminWelcome({ ...base, locale: "en", email: "a@s.edu", signedInAt: "2026-12-17", done: ["semester", "billing", "stops", "buses", "staff", "trip"] }));
  assert.throws(() => renderAdminWelcome({ ...base, locale: "en", email: "a@s.edu", signedInAt: "2026-12-17", portalUrl: "http://example.com" }));
});

test("requests waiting: only the counts above zero, each with its page", () => {
  const r = renderRequestsWaiting({ ...base, locale: "en", on: "2026-12-17T06:00:00Z", counts: { subscriptions: 3, payments: 0, students: 2, staff: 1 }, oldestSubscriptionAt: "2026-12-15T10:00:00Z" });
  assert.equal(r.subject, "6 requests are waiting at ICT University");
  assert.equal(r.preheader, "3 subscriptions to review, 2 students to verify, 1 staff access request.");
  assert.ok(!r.text.includes("Parts to check"), "a zero count is left out");
  assert.ok(r.text.includes("- Subscriptions to review: 3 (https://example.com/subscriptions)"));
  assert.ok(r.text.includes("- Students to verify: 2 (https://example.com/people?role=verify)"));
  assert.ok(r.text.includes("waited since 15 December 2026"));
  assert.ok(r.text.includes("Review requests: https://example.com/subscriptions"));

  // The button goes to the first list with something in it.
  const one = renderRequestsWaiting({ ...base, locale: "fr", on: "2026-12-17", counts: { payments: 1 } });
  assert.equal(one.subject, "1 demande attend chez ICT University");
  assert.ok(one.text.includes("Examiner les demandes: https://example.com/subscriptions?status=approved&payments=1"));
  assert.ok(!one.text.includes("attend depuis"), "no oldest line without subscriptions");

  assert.throws(() => renderRequestsWaiting({ ...base, locale: "en", on: "2026-12-17", counts: { subscriptions: 0 } }), /nothing is waiting/);
  assert.throws(() => renderRequestsWaiting({ ...base, locale: "en", on: "2026-12-17", counts: { staff: -1 } }));
});

test("monthly summary: the month in the school's zone, the comparison and the optional parts", () => {
  const m = { ...base, locale: "en" as const, month: "2026-11-30T23:30:00Z", boardings: 1100, boardingsBefore: 1000, trips: 40, riders: 90, approved: 12 };
  const en = renderMonthlySummary(m);
  // 23:30 UTC on 30 November is 1 December in Douala.
  assert.equal(en.subject, "Your December 2026 with BusIn at ICT University");
  assert.ok(en.text.includes("1,100 boardings, 10% more than in November 2026."));
  assert.ok(!en.text.includes("Payments checked"), "hidden without an amount");
  assert.ok(!en.text.includes("Where they boarded") && !en.text.includes("Coming up"));
  assert.ok(en.text.includes("Open Insights: https://example.com/insights"));

  const full = renderMonthlySummary({ ...m, locale: "fr", month: "2026-11-15", boardingsBefore: 1250, checkedXaf: 30000, busiestStop: { name: "Obili", boardings: 300 }, semester: { name: "Automne 2026", endsOn: "2027-01-22" } });
  assert.ok(full.text.includes("Novembre 2026 chez ICT University"));
  assert.ok(full.text.includes("12 % de moins qu'en octobre 2026"));
  assert.ok(full.text.replace(/\s/g, " ").includes("Paiements vérifiés: 30 000 XAF"));
  assert.ok(full.text.includes("Obili a été l'arrêt le plus fréquenté"));
  assert.ok(full.text.includes("Automne 2026 se termine le 22 janvier 2027"));
  assert.ok(renderMonthlySummary({ ...m, boardingsBefore: 0 }).text.includes("1,100 boardings over the month."));
  assert.throws(() => renderMonthlySummary({ ...m, trips: 1.5 }));
});

test("administrator added or removed: the story, the roles and the link to People", () => {
  const c = { ...base, locale: "en" as const, person: { name: "Paul Mbarga", email: "paul@school.edu" }, by: "Beatrice Ndzi", at: "2026-12-17T08:42:00Z" };
  const added = renderAdminChanged({ ...c, change: { kind: "added", how: "role" } });
  assert.equal(added.subject, "Paul Mbarga is now an administrator of ICT University");
  assert.ok(added.text.includes("Beatrice Ndzi made Paul Mbarga, a member of the staff, an administrator of ICT University on 17 December 2026."));
  assert.ok(added.text.includes("Before: Staff") && added.text.includes("Now: Administrator"));
  assert.ok(added.text.includes("When: 17 December 2026, 09:42"));
  assert.ok(added.text.includes("Check the administrators: https://example.com/people?role=admin"));

  const invited = renderAdminChanged({ ...c, by: null, change: { kind: "added", how: "invite" } });
  assert.ok(invited.text.includes("accepted an invitation from BusIn"));
  assert.ok(invited.text.includes("Changed by: BusIn"));

  const deleted = renderAdminChanged({ ...c, by: null, locale: "fr", change: { kind: "removed", how: "deleted" } });
  assert.equal(deleted.subject, "Paul Mbarga n'administre plus ICT University");
  assert.ok(deleted.text.includes("a été supprimé le 17 décembre 2026, à sa demande"));
  assert.ok(deleted.text.includes("Maintenant: Compte supprimé"));
  assert.ok(deleted.text.includes("Quand: 17 décembre 2026 à 09:42"));
  assert.ok(deleted.html.includes(">Compte supprimé<"), "the person card shows the new state");
  assert.ok(deleted.html.includes(">PM<"), "the person's initials");
  assert.ok(added.html.includes("Before: Staff. Changed by Beatrice Ndzi, 17 December 2026, 09:42."));
  assert.ok(renderAdminChanged({ ...c, person: { name: "<i>x</i>", email: "x@s.edu" }, change: { kind: "removed", how: "role" } }).html.includes("&lt;i&gt;x&lt;/i&gt;"));
});

test("figures: two per row, a lone last one across, links checked", () => {
  const html = figures([{ value: "1", label: "A" }, { value: "2", label: "B" }, { value: "3", label: "C", href: "https://example.com/x", linkLabel: "Open" }]);
  assert.equal((html.match(/colspan="3"/g) ?? []).length, 2, "the spacer row and the lone last tile");
  assert.ok(html.includes('href="https://example.com/x"'));
  assert.throws(() => figures([{ value: "1", label: "A", href: "javascript:alert(1)" }]));
  assert.equal(formatXaf(30000, "en"), "30,000 XAF");
});
