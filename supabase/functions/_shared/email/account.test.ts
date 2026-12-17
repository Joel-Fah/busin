// node --test supabase/functions/_shared/email/account.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { type AccountDeletedEmail, renderAccountDeleted, renderDeletionRequested } from "./account.ts";

const deleted: AccountDeletedEmail = {
  locale: "en",
  school: "ICT University",
  role: "student",
  askedBy: "self",
  requestedAt: "2026-12-09T08:15:00Z",
  erasedAt: "2026-12-16T23:40:00Z",
  timeZone: "Africa/Douala",
  assetBase: "https://example.com/email",
};

test("account deleted: the dates, what goes and what the school keeps, by role", () => {
  const student = renderAccountDeleted(deleted);
  assert.equal(student.subject, "Your BusIn account is deleted");
  // 23:40 UTC on the 16th is the 17th in Douala.
  assert.ok(student.text.includes("You asked to delete your BusIn account on 9 December 2026"));
  assert.ok(student.text.includes("we erased it on 17 December 2026"));
  assert.ok(student.text.includes("- The receipt photos you sent"));
  assert.ok(student.text.includes("- Your subscriptions and payments: amounts, dates and statuses"));
  assert.ok(student.text.includes("This is the last email BusIn sends to this address."));
  assert.ok(student.html.includes("Deleted account") && student.html.includes(">Deleted<"));

  const staff = renderAccountDeleted({ ...deleted, role: "staff", askedBy: "busin" });
  assert.ok(staff.text.includes("you confirmed with BusIn, by email"));
  assert.ok(staff.text.includes("- The trips you ran"));
  assert.ok(!staff.text.includes("receipt photos"), "staff sent no receipts");

  const fr = renderAccountDeleted({ ...deleted, locale: "fr", role: "admin" });
  assert.equal(fr.subject, "Votre compte BusIn est supprimé");
  assert.ok(fr.text.includes("17 décembre 2026"));
  assert.ok(fr.html.includes("Compte supprimé"));
  assert.ok(renderAccountDeleted({ ...deleted, school: "<i>S</i>" }).html.includes("&lt;i&gt;S&lt;/i&gt;"));
  assert.throws(() => renderAccountDeleted({ ...deleted, erasedAt: "soon" }));
});

test("deletion requested: the dates, how to cancel, by role", () => {
  const request = { ...deleted, dueAt: "2026-12-16T08:15:00Z", cancelUrl: "https://example.com/app/profile" };
  const student = renderDeletionRequested(request);
  assert.equal(student.subject, "Your BusIn account will be deleted on 16 December 2026");
  assert.ok(student.text.includes("On 9 December 2026 you asked to delete your BusIn account. We erase it on 16 December 2026"));
  assert.ok(student.text.includes("Open BusIn, go to Profile and cancel the deletion before 16 December 2026."));
  assert.ok(student.text.includes("Keep my account: https://example.com/app/profile"));
  assert.ok(student.html.includes(">Scheduled<"));
  assert.ok(student.text.includes("- The receipt photos you sent"));

  // Staff cancel in the ops app, which has no web address: no button even if a link is given.
  const staff = renderDeletionRequested({ ...request, role: "staff", askedBy: "busin" });
  assert.ok(staff.text.includes("Open BusIn Ops, go to Profile"));
  assert.ok(!staff.html.includes("Keep my account"));
  assert.ok(staff.text.includes("you confirmed with BusIn, by email"));

  const admin = renderDeletionRequested({ ...request, role: "admin", locale: "fr", cancelUrl: "https://example.com/profile" });
  assert.equal(admin.subject, "Votre compte BusIn sera supprimé le 16 décembre 2026");
  assert.ok(admin.text.includes("Ouvrez le portail BusIn, allez dans Profil"));
  assert.ok(admin.html.includes("Garder mon compte"));
  assert.throws(() => renderDeletionRequested({ ...request, cancelUrl: "http://example.com" }));
});
