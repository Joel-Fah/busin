// node --test supabase/functions/_shared/email/access.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { type AccountStatusEmail, renderAccountStatus, renderStaffRequestDecided, type StaffRequestDecidedEmail } from "./access.ts";

const request: StaffRequestDecidedEmail = {
  locale: "en",
  school: "ICT University",
  email: "amina@example.com",
  decision: "approved",
  requestedAt: "2026-12-14T07:40:00Z",
  decidedAt: "2026-12-15T23:30:00Z",
  timeZone: "Africa/Douala",
  assetBase: "https://example.com/email",
};

test("staff request approved: where to go, and no link to the ops app", () => {
  const r = renderStaffRequestDecided(request);
  assert.equal(r.subject, "Your staff access to ICT University is approved");
  // 23:30 UTC on the 15th is the 16th in Douala.
  assert.ok(r.text.includes("On 14 December 2026 you asked ICT University for staff access in BusIn Ops. Its administrators approved it on 16 December 2026."));
  assert.ok(r.text.includes("signed in as amina@example.com"));
  assert.ok(!/<a /.test(r.html), "no button: the ops app has no web address");

  const noDate = renderStaffRequestDecided({ ...request, requestedAt: null });
  assert.ok(noDate.text.startsWith("Welcome to the team"));
  assert.ok(noDate.text.includes("You asked ICT University for staff access"));
});

test("staff request declined: the note as given, and the requests left", () => {
  const declined = { ...request, decision: "declined" as const, note: "Come to the <office>", requestsLeft: 2 };
  const r = renderStaffRequestDecided(declined);
  assert.equal(r.subject, "Your staff access request to ICT University was declined");
  assert.ok(r.html.includes("Come to the &lt;office&gt;"));
  assert.ok(r.text.includes("You can ask 2 more times."));
  assert.ok(r.text.includes("Requests left: 2 of 3"));

  const one = renderStaffRequestDecided({ ...declined, requestsLeft: 1 });
  assert.ok(one.text.includes("You can ask 1 more time."));

  const last = renderStaffRequestDecided({ ...declined, note: null, requestsLeft: 0 });
  assert.ok(last.text.includes("They left no note."));
  assert.ok(last.text.includes("Ask ICT University's administrator to invite you"));

  const fr = renderStaffRequestDecided({ ...declined, locale: "fr" });
  assert.ok(fr.text.includes("Vous pouvez encore demander 2 fois."));
});

const status: AccountStatusEmail = {
  locale: "en",
  school: "ICT University",
  role: "student",
  change: "suspended",
  changedAt: "2026-12-16T08:30:00Z",
  timeZone: "Africa/Douala",
  assetBase: "https://example.com/email",
};

test("account suspended: what stops, by role, and who to ask", () => {
  const student = renderAccountStatus(status);
  assert.equal(student.subject, "Your BusIn account is suspended");
  assert.ok(student.text.includes("your boarding code is refused at the bus"));
  assert.ok(student.text.includes("Contact ICT University's transport office to find out why."));
  assert.ok(!/<a /.test(student.html));

  const staff = renderAccountStatus({ ...status, role: "staff" });
  assert.ok(staff.text.includes("BusIn Ops does not open"));
  assert.ok(!staff.text.includes("boarding code"));

  const fr = renderAccountStatus({ ...status, locale: "fr", role: "admin" });
  assert.equal(fr.subject, "Votre compte BusIn est suspendu");
  assert.ok(fr.text.includes("Le portail BusIn ne s'ouvre pas pour vous."));
});

test("account restored: a link for students and administrators, none for staff", () => {
  const restored = { ...status, change: "restored" as const, suspendedAt: "2026-12-16T08:30:00Z", changedAt: "2026-12-18T11:00:00Z", appUrl: "https://example.com/app" };
  const student = renderAccountStatus(restored);
  assert.equal(student.subject, "Your BusIn account is active again");
  assert.ok(student.text.includes("ICT University suspended your BusIn account on 16 December 2026 and restored it on 18 December 2026."));
  assert.ok(student.text.includes("Open BusIn: https://example.com/app"));

  const staff = renderAccountStatus({ ...restored, role: "staff" });
  assert.ok(!staff.html.includes("https://example.com/app"));
  assert.ok(staff.text.includes("Open BusIn Ops on your Android phone"));

  assert.ok(renderAccountStatus({ ...restored, suspendedAt: null }).text.includes("On 18 December 2026, ICT University restored your BusIn account."));
  assert.ok(renderAccountStatus({ ...restored, school: "<b>S</b>" }).html.includes("&lt;b&gt;S&lt;/b&gt;"));
  assert.throws(() => renderAccountStatus({ ...restored, appUrl: "http://example.com" }));
});
