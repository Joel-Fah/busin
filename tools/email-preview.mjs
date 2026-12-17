// Renders every email with sample data, to look at before anything is sent:
//   node tools/email-preview.mjs [--out DIR] [--shots]
// Writes one HTML file per email, language and variant (open them in a browser), the subject, preview line and plain
// text in a .txt beside each, and patterns.html with the hero in each of its patterns. With --shots it also takes
// screenshots: phone (390 px) and computer (800 px), light and dark. Images load from apps/admin_web/public/email on
// this machine. Nothing is sent.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { renderAccountDeleted } from "../supabase/functions/_shared/email/account-deleted.ts";
import { renderInvite } from "../supabase/functions/_shared/email/invite.ts";
import { layout } from "../supabase/functions/_shared/email/layout.ts";
import { PATTERN_KINDS } from "../supabase/functions/_shared/email/patterns.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : join(tmpdir(), "busin-email-preview");
mkdirSync(out, { recursive: true });
const assetBase = pathToFileURL(join(root, "apps/admin_web/public/email")).href;

// Sample data only: made-up people at the seeded school.
const emails = [];
for (const locale of ["en", "fr"]) {
  const common = { locale, school: "ICT University", expiresAt: "2027-01-16T10:00:00Z", timeZone: "Africa/Douala", assetBase };
  emails.push({ name: `invite-staff-${locale}`, email: renderInvite({ ...common, role: "staff", email: "amina.ngono@gmail.com", invitedBy: "Paul Mbarga", actionUrl: "https://busin-navy.vercel.app/ops" }) });
  emails.push({ name: `invite-admin-${locale}`, email: renderInvite({ ...common, role: "admin", email: "registrar@ictuniversity.edu.cm", invitedBy: null, actionUrl: "https://busin-navy.vercel.app/login" }) });
  const deleted = { locale, school: "ICT University", requestedAt: "2026-12-09T08:15:00Z", erasedAt: "2026-12-17T02:40:00Z", timeZone: "Africa/Douala", assetBase };
  emails.push({ name: `account-deleted-student-${locale}`, email: renderAccountDeleted({ ...deleted, role: "student", askedBy: "self" }) });
  emails.push({ name: `account-deleted-staff-${locale}`, email: renderAccountDeleted({ ...deleted, role: "staff", askedBy: "busin" }) });
}
for (const { name, email } of emails) {
  writeFileSync(join(out, `${name}.html`), email.html);
  writeFileSync(join(out, `${name}.txt`), `Subject: ${email.subject}\nPreview: ${email.preheader}\n\n${email.text}\n`);
}

// The gallery: the hero alone, once per pattern, with what it is for.
const uses = {
  route: "Invitations, welcome, access",
  arrival: "Paid, approved, accepted, sent",
  pulse: "Due soon, ends soon",
  break: "Late, paused, declined, failed",
  frame: "Account and security",
  rise: "Summaries",
};
const heroes = PATTERN_KINDS.map((kind) => {
  const html = layout({ locale: "en", title: kind, preheader: "", assetBase, hero: { tag: kind, headline: uses[kind], lead: `Pattern: ${kind}`, pattern: kind }, chapters: [], notes: [], footer: [] });
  writeFileSync(join(out, `pattern-${kind}.html`), html);
  return `<iframe src="pattern-${kind}.html" style="width:640px;height:330px"></iframe>`;
});
writeFileSync(
  join(out, "patterns.html"),
  `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Email patterns</title><style>body{margin:0;padding:24px;background:#cfd8da;display:flex;flex-wrap:wrap;gap:16px}iframe{border:0;border-radius:12px;background:#f4f8f8}</style></head><body>${heroes.join("")}</body></html>`,
);
console.log(`wrote ${emails.length} emails and the pattern gallery to ${out}`);

if (args.includes("--shots")) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  for (const { name } of emails) {
    for (const [device, width] of [["phone", 390], ["desktop", 800]]) {
      for (const scheme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: device === "phone" ? 2 : 1 });
        await page.goto(pathToFileURL(join(out, `${name}.html`)).href);
        await page.screenshot({ path: join(out, `${name}-${device}-${scheme}.png`), fullPage: true });
        await page.close();
      }
    }
  }
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  await page.goto(pathToFileURL(join(out, "patterns.html")).href);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, "patterns.png"), fullPage: true });
  await browser.close();
  console.log("wrote screenshots");
}
