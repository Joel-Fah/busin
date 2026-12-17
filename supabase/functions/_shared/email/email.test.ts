// node --test supabase/functions/_shared/email/email.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { type AccountDeletedEmail, renderAccountDeleted } from "./account-deleted.ts";
import { renderInvite, type InviteEmail } from "./invite.ts";
import { pattern, PATTERN_KINDS } from "./patterns.ts";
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

const all = () =>
  (["en", "fr"] as const).flatMap((locale) => [
    ...(["staff", "admin"] as const).map((role) => ({ locale, role, ...renderInvite({ ...base, locale, role, invitedBy: role === "admin" ? null : base.invitedBy }) })),
    ...(["student", "staff", "admin"] as const).map((role) => ({ locale, role: `deleted ${role}`, ...renderAccountDeleted({ ...deleted, locale, role }) })),
  ]);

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

test("uses only what the main email clients render", () => {
  const banned = [/<svg/i, /<script/i, /<form/i, /<video/i, /\.webp/i, /display:\s*(flex|grid)/i, /var\(--/, /position:\s*(absolute|fixed)/i, /background-image/i, /@import|<link /i];
  for (const { locale, role, html, text } of all()) {
    for (const b of banned) assert.ok(!b.test(html), `${locale} ${role}: ${b}`);
    const images = html.match(/<img [^>]*>/g) ?? [];
    assert.equal(images.length, 1, "only the logo is an image");
    for (const img of images) {
      assert.match(img, /width="\d+"/);
      assert.match(img, /height="\d+"/);
      assert.match(img, /alt="BusIn"/);
    }
    // The content column is capped for desktop and wrapped for Outlook on Windows.
    assert.ok(html.includes("max-width:600px"));
    assert.ok(html.includes('<!--[if mso]><table role="presentation" width="600"'));
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html + text), "no emojis");
    // Gmail cuts an email off past 102 KB.
    assert.ok(Buffer.byteLength(html) < 80_000, `${Buffer.byteLength(html)} bytes`);
  }
});

test("every pattern draws the same grid, each with its own orange marks", () => {
  const seen = new Set<string>();
  for (const kind of PATTERN_KINDS) {
    const html = pattern(kind);
    assert.equal((html.match(/<tr>/g) ?? []).length, 6, kind);
    assert.equal((html.match(/<td /g) ?? []).length, 6 * 22, kind);
    assert.ok(/#f5951f/.test(html), `${kind} has orange`);
    assert.ok(!seen.has(html), `${kind} differs from the others`);
    seen.add(html);
  }
});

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
