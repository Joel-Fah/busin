// Renders every email with sample data, to look at before anything is sent:
//   node tools/email-preview.mjs [--out DIR] [--shots]
// Writes one HTML file per email, language and variant (open them in a browser), the subject, preview line and plain
// text in a .txt beside each, and compare-*.html pages that show design A and design B side by side, on a phone and a
// computer. With --shots it also takes screenshots: phone (390 px) and computer (800 px), light and dark.
// Images load from apps/admin_web/public/email on this machine. Nothing is sent.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { renderInvite } from "../supabase/functions/_shared/email/invite.ts";
import { renderInviteBold } from "../supabase/functions/_shared/email/invite-bold.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : join(tmpdir(), "busin-email-preview");
mkdirSync(out, { recursive: true });
const assetBase = pathToFileURL(join(root, "apps/admin_web/public/email")).href;

// Sample data only: made-up people at the seeded school.
const inputs = [];
for (const locale of ["en", "fr"]) {
  inputs.push({
    name: `invite-staff-${locale}`,
    data: { locale, school: "ICT University", role: "staff", email: "amina.ngono@gmail.com", invitedBy: "Paul Mbarga", expiresAt: "2027-01-16T10:00:00Z", timeZone: "Africa/Douala", actionUrl: "https://busin-navy.vercel.app/ops", assetBase },
  });
  inputs.push({
    name: `invite-admin-${locale}`,
    data: { locale, school: "ICT University", role: "admin", email: "registrar@ictuniversity.edu.cm", invitedBy: null, expiresAt: "2027-01-16T10:00:00Z", timeZone: "Africa/Douala", actionUrl: "https://busin-navy.vercel.app/login", assetBase },
  });
}
const designs = { a: renderInvite, b: renderInviteBold };

const files = [];
for (const { name, data } of inputs) {
  for (const [design, render] of Object.entries(designs)) {
    const email = render(data);
    const file = `${name}-${design}`;
    writeFileSync(join(out, `${file}.html`), email.html);
    writeFileSync(join(out, `${file}.txt`), `Subject: ${email.subject}\nPreview: ${email.preheader}\n\n${email.text}\n`);
    files.push(file);
  }
  const frame = (design, width) =>
    `<figure><figcaption>${design.toUpperCase()}</figcaption><iframe src="${name}-${design}.html" style="width:${width}px;height:2900px"></iframe></figure>`;
  writeFileSync(
    join(out, `compare-${name}.html`),
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Compare ${name}</title><style>
body{margin:0;padding:24px;background:#cfd8da;font:14px system-ui,sans-serif;color:#002a33}
h2{margin:8px 0 12px}.row{display:flex;gap:24px;align-items:flex-start;overflow-x:auto;margin-bottom:32px}
figure{margin:0}figcaption{font-weight:800;margin-bottom:6px}iframe{border:0;background:#fff;border-radius:12px;box-shadow:0 2px 12px rgb(0 0 0/15%)}
</style></head><body>
<h2>${name}: phone</h2><div class="row">${frame("a", 390)}${frame("b", 390)}</div>
<h2>${name}: computer</h2><div class="row">${frame("a", 760)}${frame("b", 760)}</div>
<p>Switch your system to dark mode to see the dark version.</p></body></html>`,
  );
}
console.log(`wrote ${files.length} emails and ${inputs.length} comparison pages to ${out}`);

if (args.includes("--shots")) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  for (const file of files) {
    for (const [device, width] of [["phone", 390], ["desktop", 800]]) {
      for (const scheme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: device === "phone" ? 2 : 1 });
        await page.goto(pathToFileURL(join(out, `${file}.html`)).href);
        await page.screenshot({ path: join(out, `${file}-${device}-${scheme}.png`), fullPage: true });
        await page.close();
      }
    }
  }
  await browser.close();
  console.log("wrote screenshots");
}
