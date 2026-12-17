// Draws the images the emails use, as PNG at twice their shown size (email clients do not show SVG or WebP):
//   logo-white.png  the BusIn wordmark in white, for the teal band at the top (shown at 88 by 56)
//   route.png       a short orange route with its stops, on the right of the band (shown at 132 by 16)
// They are written to apps/admin_web/public/email/, which the portal serves, so an email can load them from its address.
//   node tools/email-assets.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "apps/admin_web/public/email");
const logo = readFileSync(join(root, "apps/admin_web/public/brand/white.svg"), "utf8");

// A route: a line between stops, the last stop filled like the bus is heading there.
const route = `<svg xmlns="http://www.w3.org/2000/svg" width="264" height="32" viewBox="0 0 264 32">
  <line x1="10" y1="16" x2="246" y2="16" stroke="#f5951f" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 12"/>
  <circle cx="10" cy="16" r="7" fill="none" stroke="#f5951f" stroke-width="4"/>
  <circle cx="92" cy="16" r="5" fill="#f5951f"/>
  <circle cx="172" cy="16" r="5" fill="#f5951f"/>
  <circle cx="250" cy="16" r="10" fill="#f5951f"/>
  <circle cx="250" cy="16" r="4" fill="#002a33"/>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function shot(svg, file, width, height) {
  const sized = svg.replace(/<svg([^>]*?)width="[^"]*"([^>]*?)height="[^"]*"/, `<svg$1width="${width}"$2height="${height}"`);
  await page.setViewportSize({ width, height });
  await page.setContent(`<html><body style="margin:0;background:transparent">${sized}</body></html>`);
  await page.locator("svg").screenshot({ path: join(out, file), omitBackground: true });
  console.log(`wrote apps/admin_web/public/email/${file}`);
}
await shot(logo, "logo-white.png", 176, 112);
await shot(route, "route.png", 264, 32);
await browser.close();
