// Version B of the layout, for a side-by-side comparison with layout.ts (version A). Same rules for email clients
// (see layout.ts), told as a journey: a bus, drawn with table cells (no picture), pulls up to a stop; then the email
// follows one dotted route down the page, a stop for each part, and arrives at the button. Only the logo is an image.
// Outlook on Windows draws the shapes with square corners; everything else is the same there.

import { DARK, esc, FONT, LIGHT, safeUrl, type EmailLocale } from "./layout.ts";

export type Part = string | { strong: string };

const HERO = { bg: "#002a33", fg: "#ffffff", soft: "#b9d3d6", line: "#14505c" } as const;
const BUS = { body: "#f6efe3", glass: "#0c5d6d", stripe: "#087282", wheel: "#1b2326", hub: "#8d8d8d", lamp: "#ffd24d", pole: "#9dbdc1" } as const;

function assetUrl(base: string, file: string): string {
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1|http:\/\/localhost|file:\/\/)/.test(base)) throw new Error("assetBase must be https");
  return esc(`${base.replace(/\/+$/, "")}/${file}`);
}

const inline = (parts: readonly Part[], strongColor: string = LIGHT.fg, strongClass = "t-fg") =>
  parts
    .map((p) => (typeof p === "string" ? esc(p) : `<strong style="font-weight:800;color:${strongColor};" class="${strongClass}">${esc(p.strong)}</strong>`))
    .join("");

/** An empty cell of a given colour and size: the pixels of the drawings. */
const cell = (w: number | null, h: number, color: string | null, radius = "0", extra = "") =>
  `<td${w ? ` width="${w}"` : ""} height="${h}"${color ? ` bgcolor="${color}"` : ""} style="${w ? `width:${w}px;` : ""}height:${h}px;${color ? `background-color:${color};` : ""}${radius !== "0" ? `border-radius:${radius};` : ""}font-size:0;line-height:0;mso-line-height-rule:exactly;${extra}">&nbsp;</td>`;

const tbl = (inner: string, attrs = "") =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"${attrs}>${inner}</table>`;

// ---------- The drawings ----------

/** A bus seen from the side, facing right, 200 px wide: roof, windows, the orange and teal stripes, lamp, wheels. */
function bus(): string {
  const b = BUS.body;
  const windows = [
    cell(12, 30, b),
    cell(30, 30, BUS.glass, "4px"),
    cell(6, 30, b),
    cell(30, 30, BUS.glass, "4px"),
    cell(6, 30, b),
    cell(30, 30, BUS.glass, "4px"),
    cell(6, 30, b),
    cell(30, 30, BUS.glass, "4px"),
    cell(8, 30, b),
    cell(30, 30, BUS.glass, "4px 14px 4px 4px"),
    cell(12, 30, b),
  ].join("");
  const body = tbl(
    `<tr>${cell(200, 10, b, "14px 26px 0 0").replace("<td", '<td colspan="11"')}</tr>
<tr>${windows}</tr>
<tr>${cell(200, 8, b).replace("<td", '<td colspan="11"')}</tr>
<tr>${cell(200, 7, LIGHT.accent).replace("<td", '<td colspan="11"')}</tr>
<tr>${cell(200, 5, BUS.stripe).replace("<td", '<td colspan="11"')}</tr>
<tr>${cell(188, 16, b, "0 0 0 8px").replace("<td", '<td colspan="10"')}${cell(12, 16, BUS.lamp, "0 0 8px 0")}</tr>`,
    ' width="200"',
  );
  const wheel = `<td width="22" height="22" bgcolor="${BUS.wheel}" style="width:22px;height:22px;background-color:${BUS.wheel};border:4px solid ${BUS.hub};border-radius:15px;font-size:0;line-height:0;">&nbsp;</td>`;
  const wheels = tbl(`<tr>${cell(28, 30, null)}${wheel}${cell(84, 30, null)}${wheel}${cell(28, 30, null)}</tr>`, ' width="200"');
  return tbl(`<tr><td>${body}</td></tr><tr><td>${wheels}</td></tr>`);
}

/** Three speed lines behind the bus. */
function speed(): string {
  const line = (w: number, gap: number) => `<tr>${cell(null, gap, null)}</tr><tr><td align="right">${tbl(`<tr>${cell(w, 2, HERO.line, "1px")}</tr>`)}</td></tr>`;
  return tbl(`${line(26, 0)}${line(40, 10)}${line(18, 10)}`, ' width="44"');
}

/** The stop the bus pulls up to: a sign on a pole. */
function stop(label: string): string {
  return tbl(
    `<tr><td align="center" bgcolor="${LIGHT.accent}" style="background-color:${LIGHT.accent};border-radius:6px;padding:5px 7px;font-family:${FONT};font-size:10px;line-height:12px;font-weight:800;letter-spacing:0.8px;color:${LIGHT.onAccent};white-space:nowrap;">${esc(label)}</td></tr>
<tr><td align="center">${tbl(`<tr>${cell(4, 74, BUS.pole, "0")}</tr>`)}</td></tr>`,
  );
}

/** The short route on the ticket, between From and To. */
function miniRoute(): string {
  return tbl(
    `<tr>${cell(8, 8, null, "5px", `border:2px solid ${LIGHT.accent};`)}<td width="44" style="width:44px;padding:0 3px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cell(null, 1, null, "0", `border-top:2px dotted ${LIGHT.accent};`)}</tr></table></td>${cell(12, 12, LIGHT.accent, "6px")}</tr>`,
  );
}

// ---------- The journey ----------

/** One part of the story: a marker and its label, then the content beside the dotted route. */
export function chapter(label: string, content: string, last = false): string {
  const marker = last
    ? cell(22, 22, LIGHT.accent, "11px")
    : `<td width="14" height="14" class="b-surface" bgcolor="${LIGHT.surface}" style="width:14px;height:14px;background-color:${LIGHT.surface};border:4px solid ${LIGHT.accent};border-radius:11px;font-size:0;line-height:0;">&nbsp;</td>`;
  return `<tr><td>
${tbl(`<tr><td width="22" align="center" style="width:22px;vertical-align:middle;">${tbl(`<tr>${marker}</tr>`)}</td>
<td style="padding:0 0 0 14px;vertical-align:middle;font-family:${FONT};font-size:12px;line-height:16px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${LIGHT.link};" class="t-link">${esc(label)}</td></tr>`, ' width="100%"')}
${tbl(`<tr><td width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>
<td style="padding:12px 0 ${last ? "0" : "30px"} 24px;${last ? "" : `border-left:2px dotted ${LIGHT.accent};`}">${content}</td></tr>`, ' width="100%"')}
</td></tr>`;
}

export function text(parts: readonly Part[] | string, opts: { size?: number; muted?: boolean; last?: boolean } = {}): string {
  const size = opts.size ?? 16;
  const color = opts.muted ? LIGHT.muted : LIGHT.fg;
  const list = typeof parts === "string" ? [parts] : parts;
  return `<p style="margin:0 0 ${opts.last ? 0 : 12}px 0;font-family:${FONT};font-size:${size}px;line-height:${Math.round(size * 1.55)}px;color:${color};" class="${opts.muted ? "t-muted" : "t-fg"}">${inline(list)}</p>`;
}

/** The ticket: a header, a big From and To, a torn line with two notches, and the details under it. */
export type Pass = {
  title: string;
  badge: string;
  fromLabel: string;
  from: string;
  toLabel: string;
  to: string;
  /** Shown two per row; a row with `wide` takes the full width. */
  fields: Array<{ label: string; value: string; wide?: boolean }>;
};

export function pass(p: Pass): string {
  const label = (t: string) =>
    `<p style="margin:0;font-family:${FONT};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${LIGHT.muted};" class="t-muted">${esc(t)}</p>`;
  const value = (t: string, size = 16) =>
    `<p style="margin:3px 0 0 0;font-family:${FONT};font-size:${size}px;line-height:${size + 6}px;font-weight:800;color:${LIGHT.fg};overflow-wrap:break-word;" class="t-fg">${esc(t)}</p>`;

  const fieldRows: string[] = [];
  const pending = [...p.fields];
  while (pending.length) {
    const first = pending.shift()!;
    if (first.wide || !pending.length || pending[0].wide) {
      fieldRows.push(`<tr><td colspan="2" style="padding:0 0 14px 0;">${label(first.label)}${value(first.value)}</td></tr>`);
    } else {
      const second = pending.shift()!;
      fieldRows.push(
        `<tr><td width="50%" style="width:50%;padding:0 10px 14px 0;vertical-align:top;">${label(first.label)}${value(first.value)}</td><td width="50%" style="width:50%;padding:0 0 14px 10px;vertical-align:top;">${label(second.label)}${value(second.value)}</td></tr>`,
      );
    }
  }
  // Half circles in the card's colour, cut into the ticket's sides.
  const notch = (side: "left" | "right") =>
    `<td width="12" height="24" class="b-surface" bgcolor="${LIGHT.surface}" style="width:12px;height:24px;background-color:${LIGHT.surface};border-radius:${side === "left" ? "0 12px 12px 0" : "12px 0 0 12px"};font-size:0;line-height:0;">&nbsp;</td>`;

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="b-surface2" bgcolor="${LIGHT.surface2}" style="border-collapse:separate;background-color:${LIGHT.surface2};border-radius:16px;">
<tr><td colspan="3" style="padding:16px 20px 0 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;">${label(p.title)}</td>
<td align="right" style="vertical-align:middle;"><span style="display:inline-block;padding:4px 9px;border-radius:6px;background-color:${LIGHT.accent};font-family:${FONT};font-size:11px;line-height:15px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:${LIGHT.onAccent};">${esc(p.badge)}</span></td>
</tr></table>
</td></tr>
<tr><td colspan="3" style="padding:14px 20px 16px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:bottom;">${label(p.fromLabel)}${value(p.from, 20)}</td>
<td width="80" align="center" style="width:80px;vertical-align:bottom;padding:0 6px 7px 6px;">${miniRoute()}</td>
<td style="vertical-align:bottom;text-align:right;" align="right">${label(p.toLabel)}${value(p.to, 20)}</td>
</tr></table>
</td></tr>
<tr>${notch("left")}<td style="padding:0 6px;vertical-align:middle;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" class="bd-line" style="height:1px;border-top:2px dashed ${LIGHT.line};font-size:0;line-height:0;">&nbsp;</td></tr></table></td>${notch("right")}</tr>
<tr><td colspan="3" style="padding:16px 20px 4px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${fieldRows.join("\n")}
</table>
</td></tr>
</table>`;
}

/** Numbered lines for the way there. */
export function wayThere(items: Array<readonly Part[]>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items
    .map(
      (parts, i) => `<tr>
<td width="24" style="width:24px;padding:0 0 ${i === items.length - 1 ? 0 : 10}px 0;vertical-align:top;font-family:${FONT};font-size:16px;line-height:24px;font-weight:800;color:${LIGHT.accent};">${i + 1}.</td>
<td style="padding:0 0 ${i === items.length - 1 ? 0 : 10}px 0;vertical-align:top;font-family:${FONT};font-size:16px;line-height:24px;color:${LIGHT.fg};" class="t-fg">${inline(parts)}</td>
</tr>`,
    )
    .join("")}</table>`;
}

/** The bulletproof button (see layout.ts). Full width on a phone. */
export function action(label: string, href: string, lead: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-wrap">
<tr><td align="center" bgcolor="${LIGHT.accent}" style="border-radius:8px;background-color:${LIGHT.accent};">
<a href="${safeUrl(href)}" target="_blank" class="btn" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:800;color:${LIGHT.onAccent};text-decoration:none;border-radius:8px;mso-padding-alt:0;">
<!--[if mso]><i style="mso-font-width:150%;mso-text-raise:22pt;">&#8202;</i><![endif]--><span style="mso-text-raise:11pt;">${esc(label)}</span><!--[if mso]><i style="mso-font-width:150%;">&#8202;</i><![endif]-->
</a>
</td></tr>
</table>
<p style="margin:14px 0 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${LIGHT.muted};" class="t-muted">${esc(lead)} <a href="${safeUrl(href)}" target="_blank" class="t-link" style="color:${LIGHT.link};text-decoration:none;overflow-wrap:break-word;">${esc(href.replace(/^https:\/\//, ""))}</a></p>`;
}

export type BoldInput = {
  locale: EmailLocale;
  title: string;
  preheader: string;
  hero: { tag: string; stop: string; headline: string; lead: string };
  /** Rows made with chapter(). */
  chapters: string[];
  /** The quiet lines under the journey. */
  notes: readonly string[];
  footer: string[];
  assetBase: string;
};

export function layoutBold({ locale, title, preheader, hero, chapters, notes, footer, assetBase }: BoldInput): string {
  const filler = "&#847;&zwnj;&nbsp;".repeat(60);
  const foot = footer
    .map((f, i) => `<p style="margin:${i === 0 ? "0" : "6px"} 0 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:${LIGHT.muted};" class="t-muted">${esc(f)}</p>`)
    .join("");
  const noteHtml = notes
    .map((n, i) => `<p style="margin:${i === 0 ? 0 : 8}px 0 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${LIGHT.muted};" class="t-muted">${esc(n)}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
:root { color-scheme: light dark; supported-color-schemes: light dark; }
body { margin: 0 !important; padding: 0 !important; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
u + #body a { color: inherit; text-decoration: none; }
@media only screen and (max-width: 620px) {
  .shell { padding: 12px 10px 24px 10px !important; }
  .card-pad { padding: 30px 20px 26px 20px !important; }
  .hero-pad { padding: 22px 20px 30px 20px !important; }
  .hero-title { font-size: 27px !important; line-height: 33px !important; }
  .scene-gap { width: 4px !important; }
  .btn-wrap { width: 100% !important; }
  .btn { display: block !important; }
}
@media (prefers-color-scheme: dark) {
  .b-bg { background-color: ${DARK.bg} !important; }
  .b-surface { background-color: ${DARK.surface} !important; }
  .b-surface2 { background-color: ${DARK.surface2} !important; }
  .b-hero { background-color: ${DARK.brand} !important; }
  .t-fg { color: ${DARK.fg} !important; }
  .t-muted { color: ${DARK.muted} !important; }
  .t-link { color: ${DARK.link} !important; }
  .bd-line { border-color: ${DARK.line} !important; }
}
[data-ogsc] .b-bg { background-color: ${DARK.bg} !important; }
[data-ogsc] .b-surface { background-color: ${DARK.surface} !important; }
[data-ogsc] .b-surface2 { background-color: ${DARK.surface2} !important; }
[data-ogsc] .b-hero { background-color: ${DARK.brand} !important; }
[data-ogsc] .t-fg { color: ${DARK.fg} !important; }
[data-ogsc] .t-muted { color: ${DARK.muted} !important; }
[data-ogsc] .t-link { color: ${DARK.link} !important; }
</style>
</head>
<body id="body" class="b-bg" style="margin:0;padding:0;background-color:${LIGHT.bg};word-spacing:normal;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${LIGHT.bg};opacity:0;">${esc(preheader)}${filler}</div>
<div role="article" aria-roledescription="email" aria-label="${esc(title)}" lang="${locale}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="b-bg" style="background-color:${LIGHT.bg};">
<tr><td align="center" class="shell" style="padding:32px 16px 40px 16px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;">
<tr><td class="b-hero hero-pad" bgcolor="${HERO.bg}" style="background-color:${HERO.bg};border-radius:18px 18px 0 0;padding:26px 40px 34px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="vertical-align:middle;"><img src="${assetUrl(assetBase, "logo-white.png")}" width="72" height="46" alt="BusIn" style="display:block;width:72px;height:46px;border:0;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff;"></td>
<td align="right" style="vertical-align:middle;font-family:${FONT};font-size:12px;line-height:16px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${LIGHT.accent};">${esc(hero.tag)}</td></tr>
<tr><td colspan="2" style="padding:30px 0 0 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="44" style="width:44px;vertical-align:middle;padding:0 0 40px 0;">${speed()}</td>
<td class="scene-gap" width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>
<td width="200" style="width:200px;vertical-align:bottom;" aria-hidden="true">${bus()}</td>
<td style="font-size:0;line-height:0;">&nbsp;</td>
<td width="56" align="center" style="width:56px;vertical-align:bottom;" aria-hidden="true">${stop(hero.stop)}</td>
</tr></table>
</td></tr>
<tr><td colspan="2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" style="height:1px;border-top:3px dashed ${LIGHT.accent};font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
<tr><td colspan="2" style="padding:30px 0 0 0;"><h1 class="hero-title" style="margin:0;font-family:${FONT};font-size:32px;line-height:38px;font-weight:800;letter-spacing:-0.5px;color:${HERO.fg};">${esc(hero.headline)}</h1></td></tr>
<tr><td colspan="2" style="padding:12px 0 0 0;"><p style="margin:0;font-family:${FONT};font-size:17px;line-height:26px;color:${HERO.soft};">${esc(hero.lead)}</p></td></tr>
</table>
</td></tr>
<tr><td class="b-surface card-pad" bgcolor="${LIGHT.surface}" style="background-color:${LIGHT.surface};border-radius:0 0 18px 18px;padding:34px 40px 30px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${chapters.join("\n")}
<tr><td style="padding:30px 0 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="bd-line" style="padding:18px 0 0 0;border-top:1px solid ${LIGHT.line};">${noteHtml}</td></tr></table></td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:22px 24px 0 24px;">${foot}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</div>
</body>
</html>`;
}
