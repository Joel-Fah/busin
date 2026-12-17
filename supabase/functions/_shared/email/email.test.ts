// node --test supabase/functions/_shared/email/email.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { renderInvite, type InviteEmail } from "./invite.ts";
import { renderInviteBold } from "./invite-bold.ts";
import { esc, safeUrl } from "./layout.ts";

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
  const { html, subject } = renderInvite({ ...base, school: `<script>alert("x")</script>`, invitedBy: "A & B" });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
  assert.ok(html.includes("A &amp; B"));
  assert.equal(subject, `Join <script>alert("x")</script> on BusIn`, "the subject is plain text, escaped by the sender");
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

test("staff and administrators get their own action and steps", () => {
  const staff = renderInvite(base);
  assert.ok(staff.html.includes("Get BusIn Ops"));
  assert.ok(staff.text.includes("Paul Mbarga added you to the staff of ICT University"));
  const admin = renderInvite({ ...base, role: "admin", invitedBy: null, actionUrl: "https://example.com/login" });
  assert.ok(admin.html.includes("Open BusIn"));
  assert.ok(admin.text.includes("BusIn set up ICT University"));
  assert.ok(admin.text.includes("Open BusIn: https://example.com/login"));
  const fr = renderInvite({ ...base, locale: "fr" });
  assert.equal(fr.subject, "Rejoignez ICT University sur BusIn");
  assert.ok(fr.html.startsWith("<!DOCTYPE html>") && fr.html.includes('<html lang="fr"'));
});

test("uses only what the main email clients render", () => {
  for (const locale of ["en", "fr"] as const) {
    for (const role of ["staff", "admin"] as const) {
      for (const render of [renderInvite, renderInviteBold]) {
      const { html, text } = render({ ...base, locale, role });
      for (const banned of [/<svg/i, /<script/i, /<form/i, /<video/i, /\.webp/i, /display:\s*(flex|grid)/i, /var\(--/, /position:\s*(absolute|fixed)/i, /background-image/i, /@import|<link /i]) {
        assert.ok(!banned.test(html), `${locale} ${role}: ${banned}`);
      }
      // Every image has a size and alt text.
      for (const img of html.match(/<img [^>]*>/g) ?? []) {
        assert.match(img, /width="\d+"/);
        assert.match(img, /height="\d+"/);
        assert.match(img, /alt="[^"]*"/);
      }
      // The content column is capped for desktop and wrapped for Outlook on Windows.
      assert.ok(html.includes("max-width:600px"));
      assert.ok(html.includes('<!--[if mso]><table role="presentation" width="600"'));
      assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html + text), "no emojis");
      }
    }
  }
});

test("design B escapes too and keeps the same facts", () => {
  const { html, text, subject } = renderInviteBold({ ...base, school: "<b>X</b>" });
  assert.ok(!html.includes("<b>X</b>") && html.includes("&lt;b&gt;X&lt;/b&gt;"));
  assert.equal(subject, renderInvite({ ...base, school: "<b>X</b>" }).subject);
  assert.ok(text.includes("Next stop: <b>X</b>"));
  assert.ok(renderInviteBold({ ...base, locale: "fr", role: "admin" }).html.includes("Prochain arrêt : ICT University"));
});

test("stays under Gmail's 102 KB limit, past which it cuts the email off", () => {
  for (const render of [renderInvite, renderInviteBold]) {
    const { html } = render({ ...base, locale: "fr", role: "admin" });
    assert.ok(Buffer.byteLength(html) < 80_000, `${Buffer.byteLength(html)} bytes`);
  }
});
