// node --test supabase/functions/_shared/email/notices.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { renderLegalChanged, renderSchoolTermsChanged } from "./notices.ts";

const base = { school: "ICT University", timeZone: "Africa/Douala", assetBase: "https://example.com/email" };

test("school terms: the versions, the dates and where to accept", () => {
  const input = { ...base, locale: "en" as const, version: "2027-02-01", accepted: { version: "2026-11-11", on: "2026-11-20T10:00:00Z" }, effectiveOn: "2027-02-01T12:00:00Z", url: "https://example.com/school" };
  const en = renderSchoolTermsChanged(input);
  assert.equal(en.subject, "New terms for schools to accept for ICT University");
  assert.ok(en.text.includes("Version accepted: 2026-11-11"));
  assert.ok(en.text.includes("New version: 2027-02-01"));
  assert.ok(en.text.includes("Accepted on: 20 November 2026"));
  assert.ok(en.text.includes("The new version applies from 1 February 2027."));
  assert.ok(en.text.includes("The school profile shows the full text"), "no list of changes given");
  assert.ok(en.text.includes("Read and accept: https://example.com/school"));

  const fr = renderSchoolTermsChanged({ ...input, locale: "fr", accepted: null, changes: ["Une ligne"] });
  assert.ok(fr.text.includes("Version acceptée: Aucune"));
  assert.ok(fr.text.includes("- Une ligne"));
  assert.throws(() => renderSchoolTermsChanged({ ...input, url: "http://example.com/school" }));
});

test("terms of use and privacy policy: the documents named, where to read them by role", () => {
  const input = { ...base, locale: "en" as const, role: "student" as const, documents: ["privacy"] as const, updatedOn: "2027-01-05", effectiveOn: "2027-02-01T12:00:00Z", changes: ["A change."] };
  const privacy = renderLegalChanged(input);
  assert.equal(privacy.subject, "We updated BusIn's privacy policy");
  assert.ok(privacy.text.includes("What changes on 1 February 2027"));
  assert.ok(privacy.text.includes("Our privacy policy has a new version."));
  assert.ok(privacy.text.includes("The full text is in BusIn: open Profile, then Legal."));
  assert.ok(!privacy.html.includes("Read the new version"), "no button without a page");

  const both = renderLegalChanged({ ...input, documents: ["privacy", "terms"], readUrl: "https://example.com/app/legal" });
  assert.equal(both.subject, "We updated BusIn's terms of use and privacy policy");
  assert.ok(both.text.includes("Documents: Terms of use, Privacy policy"));
  assert.ok(both.text.includes("Read the new version: https://example.com/app/legal"));

  const fr = renderLegalChanged({ ...input, locale: "fr", role: "staff", documents: ["terms"] });
  assert.equal(fr.subject, "BusIn met à jour ses conditions d'utilisation");
  assert.ok(fr.text.includes("Nos conditions d'utilisation ont une nouvelle version."));
  assert.ok(fr.text.includes("BusIn Ops : ouvrez Profil, puis Mentions légales."));

  assert.throws(() => renderLegalChanged({ ...input, documents: [] }));
  assert.throws(() => renderLegalChanged({ ...input, changes: [" "] }));
  assert.ok(renderLegalChanged({ ...input, changes: ["<b>x</b>"] }).html.includes("&lt;b&gt;x&lt;/b&gt;"));
});
