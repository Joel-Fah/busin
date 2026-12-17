// Checks every email against the rules for email clients, using every sample of every group (*.samples.ts).
// node --test supabase/functions/_shared/email/email.test.ts
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { pattern, PATTERN_KINDS } from "./patterns.ts";
import type { Sample } from "./samples.ts";

const here = dirname(fileURLToPath(import.meta.url));
const samples: Sample[] = [];
for (const file of readdirSync(here).filter((f) => f.endsWith(".samples.ts")).sort()) {
  const mod = (await import(pathToFileURL(join(here, file)).href)) as { samples: Sample[] };
  samples.push(...mod.samples);
}

test("there are samples, with unique names, in both languages", () => {
  assert.ok(samples.length > 0);
  assert.equal(new Set(samples.map((s) => s.name)).size, samples.length);
  assert.ok(samples.some((s) => s.name.endsWith("-en")) && samples.some((s) => s.name.endsWith("-fr")));
});

test("every email uses only what the main email clients render", () => {
  const banned = [/<svg/i, /<script/i, /<form/i, /<video/i, /\.webp/i, /display:\s*(flex|grid)/i, /var\(--/, /position:\s*(absolute|fixed)/i, /background-image/i, /@import|<link /i];
  for (const sample of samples) {
    const { html, text, subject, preheader } = sample.render("https://example.com/email");
    for (const b of banned) assert.ok(!b.test(html), `${sample.name}: ${b}`);
    const images = html.match(/<img [^>]*>/g) ?? [];
    assert.equal(images.length, 1, `${sample.name}: only the logo is an image`);
    assert.match(images[0], /width="\d+"/);
    assert.match(images[0], /height="\d+"/);
    assert.match(images[0], /alt="BusIn"/);
    // The content column is capped for desktop and wrapped for Outlook on Windows.
    assert.ok(html.includes("max-width:600px"), sample.name);
    assert.ok(html.includes('<!--[if mso]><table role="presentation" width="600"'), sample.name);
    assert.ok(html.includes(`<html lang="${sample.name.endsWith("-fr") ? "fr" : "en"}"`), `${sample.name}: language`);
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html + text + subject), `${sample.name}: no emojis`);
    // Every link is https.
    for (const [, href] of html.matchAll(/href="([^"]*)"/g)) assert.match(href, /^(https:\/\/|mailto:)/, `${sample.name}: ${href}`);
    // Gmail cuts an email off past 102 KB.
    assert.ok(Buffer.byteLength(html) < 80_000, `${sample.name}: ${Buffer.byteLength(html)} bytes`);
    assert.ok(subject.length > 0 && subject.length <= 90, `${sample.name}: subject length ${subject.length}`);
    assert.ok(preheader.length > 0 && preheader.length <= 140, `${sample.name}: preview length ${preheader.length}`);
    assert.ok(text.length > 0 && !/<[a-z]/i.test(text), `${sample.name}: the plain text has no HTML`);
  }
});

test("no box has a border on one side only; a one-sided border only draws a line on an empty cell", () => {
  for (const sample of samples) {
    const { html } = sample.render("https://example.com/email");
    for (const [tag] of html.matchAll(/<[a-z]+ [^>]*border-(?:left|right|top|bottom)[^>]*>/g)) {
      const at = html.indexOf(tag);
      assert.ok(tag.startsWith("<td ") && html.slice(at + tag.length).startsWith("&nbsp;</td>"), `${sample.name}: ${tag.slice(0, 120)}`);
    }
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
