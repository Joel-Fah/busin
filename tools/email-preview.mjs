// Renders every email with sample data, to look at before anything is sent:
//   node tools/email-preview.mjs [--out DIR] [--shots]
// Writes one HTML file per email, language and variant (open them in a browser), plus the subject, preview line and
// plain text in a .txt beside each. With --shots it also takes screenshots: phone (390 px) and computer (800 px), light
// and dark. Images load from apps/admin_web/public/email on this machine. Nothing is sent.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { renderInvite } from "../supabase/functions/_shared/email/invite.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : join(tmpdir(), "busin-email-preview");
mkdirSync(out, { recursive: true });
const assetBase = pathToFileURL(join(root, "apps/admin_web/public/email")).href;

// Sample data only: a made-up person at the seeded school.
const samples = [];
for (const locale of ["en", "fr"]) {
  samples.push({
    name: `invite-staff-${locale}`,
    email: renderInvite({
      locale,
      school: "ICT University",
      role: "staff",
      email: "amina.ngono@gmail.com",
      invitedBy: "Paul Mbarga",
      expiresAt: "2027-01-16T10:00:00Z",
      timeZone: "Africa/Douala",
      actionUrl: "https://busin-navy.vercel.app/ops",
      assetBase,
    }),
  });
  samples.push({
    name: `invite-admin-${locale}`,
    email: renderInvite({
      locale,
      school: "ICT University",
      role: "admin",
      email: "registrar@ictuniversity.edu.cm",
      invitedBy: null,
      expiresAt: "2027-01-16T10:00:00Z",
      timeZone: "Africa/Douala",
      actionUrl: "https://busin-navy.vercel.app/login",
      assetBase,
    }),
  });
}

for (const { name, email } of samples) {
  writeFileSync(join(out, `${name}.html`), email.html);
  writeFileSync(join(out, `${name}.txt`), `Subject: ${email.subject}\nPreview: ${email.preheader}\n\n${email.text}\n`);
}
console.log(`wrote ${samples.length} emails to ${out}`);

if (args.includes("--shots")) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  for (const { name } of samples) {
    for (const [device, width] of [["phone", 390], ["desktop", 800]]) {
      for (const scheme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: device === "phone" ? 2 : 1 });
        await page.goto(pathToFileURL(join(out, `${name}.html`)).href);
        await page.screenshot({ path: join(out, `${name}-${device}-${scheme}.png`), fullPage: true });
        await page.close();
      }
    }
  }
  await browser.close();
  console.log("wrote screenshots");
}
