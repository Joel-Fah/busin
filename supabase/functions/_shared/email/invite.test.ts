// node --test supabase/functions/_shared/email/invite.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { renderInvite, type InviteEmail } from "./invite.ts";
import { esc, safeUrl } from "./theme.ts";

const base: InviteEmail = {
  locale: "en",
  school: "ICT University",
  role: "staff",
  email: "amina@example.com",
  invitedBy: "Paul Mbarga",
  expiresAt: "2027-01-16T23:30:00Z",
  timeZone: "Africa/Douala",
  actionUrl: "https://example.com/ops",
  assetBase: "https://example.com/email",
};

test("escapes every value written into the email", () => {
  const { html, subject, text } = renderInvite({ ...base, school: `<script>alert("x")</script>`, invitedBy: "A & B" });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
  assert.ok(html.includes("A &amp; B"));
  assert.equal(subject, `Join <script>alert("x")</script> on BusIn`, "the subject is plain text, escaped by the sender");
  assert.ok(text.includes(`Next stop: <script>alert("x")</script>`), "the plain text is not HTML");
  assert.equal(esc(`'"<>&`), "&#39;&quot;&lt;&gt;&amp;");
});


test("refuses links that are not https", () => {
  assert.throws(() => renderInvite({ ...base, actionUrl: "javascript:alert(1)" }));
  assert.throws(() => renderInvite({ ...base, actionUrl: "http://example.com" }));
  assert.throws(() => renderInvite({ ...base, assetBase: "http://example.com/email" }));
  assert.equal(safeUrl("https://a.b/c?d=1&e=2"), "https://a.b/c?d=1&amp;e=2");
});


test("the date is the school's day, in the person's language", () => {
  // 23:30 UTC on the 16th is already the 17th in Douala (UTC+1).
  assert.ok(renderInvite(base).text.includes("17 January 2027"));
  assert.ok(renderInvite({ ...base, locale: "fr" }).text.includes("17 janvier 2027"));
  assert.throws(() => renderInvite({ ...base, expiresAt: "not a date" }));
});


test("staff and administrators get their own story and action", () => {
  const staff = renderInvite(base);
  assert.ok(staff.html.includes("Get BusIn Ops"));
  assert.ok(staff.text.includes("Paul Mbarga added you to the staff of ICT University"));
  assert.ok(staff.text.includes("Invited by: Paul Mbarga"));
  const admin = renderInvite({ ...base, role: "admin", invitedBy: null, actionUrl: "https://example.com/login" });
  assert.ok(admin.html.includes("Open BusIn"));
  assert.ok(admin.text.includes("BusIn set up ICT University"));
  assert.ok(admin.text.includes("Invited by: BusIn"));
  assert.ok(admin.text.includes("Open BusIn: https://example.com/login"));
  const fr = renderInvite({ ...base, locale: "fr", role: "admin" });
  assert.equal(fr.subject, "Rejoignez ICT University sur BusIn");
  assert.ok(fr.html.includes("Prochain arrêt : ICT University"));
  assert.ok(fr.html.startsWith("<!DOCTYPE html>") && fr.html.includes('<html lang="fr"'));
});

