// node --test supabase/functions/_shared/email/leads.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { renderLeadReceived, renderSchoolLead } from "./leads.ts";

const base = { timeZone: "Africa/Douala", receivedAt: "2026-12-17T10:24:00Z", assetBase: "https://example.com/email" };

test("request received: what they sent, never their message, and what comes next", () => {
  const school = renderLeadReceived({ ...base, locale: "en", kind: "school", name: "Clarisse Eyenga", organisation: "ICT University", email: "c@school.edu" });
  assert.equal(school.subject, "We received your request to bring BusIn to your school");
  assert.ok(school.text.includes("Thank you, Clarisse. Your request is in"));
  assert.ok(school.text.includes("School: ICT University"));
  assert.ok(school.text.includes("Received: 17 December 2026, 11:24"));
  assert.ok(school.text.includes("Name: Clarisse Eyenga"));
  assert.ok(school.text.includes("1. Received (Today)") && school.text.includes("2. We write back (To this address)"));
  assert.ok(school.html.includes("School set up") && !school.html.includes("Your ticket"));
  assert.ok(!school.html.includes('class="btn"'), "nothing to do: no button");
  assert.throws(() => renderLeadReceived({ ...base, locale: "en", kind: "school", name: "A", email: "c@school.edu" }));

  const notify = renderLeadReceived({ ...base, locale: "fr", kind: "notify", email: "a@gmail.com", siteUrl: "https://example.com" });
  assert.equal(notify.subject, "Nous vous préviendrons à la sortie de l'application BusIn");
  assert.ok(notify.text.includes("Inviter votre école: https://example.com"));
  assert.ok(notify.text.includes("1. Sur la liste (Aujourd'hui)") && notify.text.includes("Votre demande: Un e-mail à la sortie de l'application"));
  assert.ok(!renderLeadReceived({ ...base, locale: "en", kind: "notify", email: "a@gmail.com" }).html.includes('class="btn"'));

  const hostile = renderLeadReceived({ ...base, locale: "en", kind: "school", name: '<a href="x">Win</a>', organisation: "<img src=x>", email: "c@school.edu" });
  assert.ok(!hostile.html.includes("<img src=x>") && hostile.html.includes("&lt;img src=x&gt;"));
});

test("school lead: what the visitor typed, escaped, and the link to the leads", () => {
  const input = { ...base, locale: "en" as const, name: "Clarisse Eyenga", organisation: "ICT University", email: "c@school.edu", message: "Two buses.\n<b>300</b> students.", leadLocale: "fr" as const, portalUrl: "https://example.com" };
  const lead = renderSchoolLead(input);
  assert.equal(lead.subject, "New school lead: ICT University");
  assert.ok(lead.html.includes("Two buses.<br>&lt;b&gt;300&lt;/b&gt; students."));
  assert.ok(lead.text.includes("Reply to them, in French,"));
  assert.ok(lead.text.includes("Email: c@school.edu") && lead.text.includes("School: ICT University"));
  assert.ok(lead.html.includes(">CE<") && lead.html.includes(">New lead<"), "the person card: initials and chip");
  assert.ok(lead.text.includes("Open the leads: https://example.com/platform/leads?kind=school&status=new"));
  assert.ok(renderSchoolLead({ ...input, message: null }).text.includes("They left no message."));

  // A long school name is cut in the subject, so it stays readable and short.
  const long = renderSchoolLead({ ...input, locale: "fr", organisation: "Institut ".repeat(14).trim() });
  assert.ok(long.subject.length <= 90 && long.subject.endsWith("..."));
  assert.ok(long.text.includes("Leur message"));
});
