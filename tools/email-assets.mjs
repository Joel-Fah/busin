// Draws the one image the emails use, the BusIn wordmark in white for the teal hero, as PNG at twice its shown size
// (88 by 56; email clients do not show SVG). Everything else in the emails is drawn with HTML.
// It is written to apps/admin_web/public/email/, which the portal serves, so an email can load it from its address.
//   node tools/email-assets.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "apps/admin_web/public/email");
const logo = readFileSync(join(root, "apps/admin_web/public/brand/white.svg"), "utf8").replace(
  /<svg([^>]*?)width="[^"]*"([^>]*?)height="[^"]*"/,
  '<svg$1width="176"$2height="112"',
);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 176, height: 112 }, deviceScaleFactor: 1 });
await page.setContent(`<html><body style="margin:0;background:transparent">${logo}</body></html>`);
await page.locator("svg").screenshot({ path: join(out, "logo-white.png"), omitBackground: true });
await browser.close();
console.log("wrote apps/admin_web/public/email/logo-white.png");
