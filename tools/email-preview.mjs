// Renders every email with sample data, to look at before anything is sent:
//   node tools/email-preview.mjs [--out DIR] [--shots] [--only PREFIX[,PREFIX]]
// Writes one HTML file per email, language and variant (open them in a browser), the subject, preview line and plain
// text in a .txt beside each, index.html to browse them all, and patterns.html with the hero in each of its patterns. With --shots it also takes
// screenshots: phone (390 px) and computer (800 px), light and dark. Images load from apps/admin_web/public/email on
// this machine. Nothing is sent.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { layout } from "../supabase/functions/_shared/email/layout.ts";
import { PATTERN_KINDS } from "../supabase/functions/_shared/email/patterns.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args[outIndex + 1] : join(tmpdir(), "busin-email-preview");
mkdirSync(out, { recursive: true });
const assetBase = pathToFileURL(join(root, "apps/admin_web/public/email")).href;

// Every group's samples (supabase/functions/_shared/email/*.samples.ts): made-up data only.
const emailDir = join(root, "supabase/functions/_shared/email");
// --only invite,deletion keeps the samples whose name starts with one of these.
const onlyIndex = args.indexOf("--only");
const only = onlyIndex >= 0 ? args[onlyIndex + 1].split(",") : null;
const emails = [];
for (const file of readdirSync(emailDir).filter((f) => f.endsWith(".samples.ts")).sort()) {
  const { samples } = await import(pathToFileURL(join(emailDir, file)).href);
  for (const sample of samples) if (!only || only.some((p) => sample.name.startsWith(p))) emails.push({ name: sample.name, email: sample.render(assetBase) });
}
for (const { name, email } of emails) {
  writeFileSync(join(out, `${name}.html`), email.html);
  writeFileSync(join(out, `${name}.txt`), `Subject: ${email.subject}\nPreview: ${email.preheader}\n\n${email.text}\n`);
}

// An index of every email, to open them one after the other.
writeFileSync(
  join(out, "index.html"),
  `<!DOCTYPE html><html><head><meta charset="utf-8"><title>BusIn emails</title><style>body{margin:0;display:flex;height:100vh;font:14px system-ui,sans-serif}nav{width:300px;overflow:auto;padding:16px;background:#e8f1f2}nav a{display:block;padding:4px 0;color:#002a33;text-decoration:none}nav a:hover{color:#087282}iframe{flex:1;border:0}</style></head><body><nav><p><a href="patterns.html" target="view"><b>Patterns</b></a></p>${emails.map((e) => `<a href="${e.name}.html" target="view">${e.name}</a>`).join("")}</nav><iframe name="view" src="${emails[0]?.name}.html"></iframe></body></html>`,
);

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
console.log(`wrote ${emails.length} emails, index.html and the pattern gallery to ${out}`);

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
