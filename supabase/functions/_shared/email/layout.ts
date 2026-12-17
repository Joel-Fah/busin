// The one layout every BusIn email uses, kept free of Deno and network calls so Node can test it.
// Design: docs/guides/emails.md. Built for the clients people actually use (Gmail on the web and on phones, Apple Mail,
// Outlook on Windows, the web and phones, Yahoo), so it sticks to what all of them render:
//   - tables for layout, a single column at most 600 px wide that shrinks on a phone;
//   - every style inline (some clients drop <style>); <style> only adds dark mode and phone padding where supported;
//   - no SVG, no WebP, no flex or grid, no CSS variables, no background images, no web font to download;
//   - images are PNG with width, height and alt, served from a public address (assetBase).

export type EmailLocale = "en" | "fr";

export type Rendered = {
  subject: string;
  /** The line most inboxes show after the subject. */
  preheader: string;
  html: string;
  /** The plain text part, for clients and people that read text only. */
  text: string;
};

// The portal's tokens (apps/admin_web/app/globals.css), written out because email has no CSS variables.
export const LIGHT = {
  bg: "#f4f8f8",
  surface: "#ffffff",
  surface2: "#e8f1f2",
  fg: "#002a33",
  muted: "#4d6a70",
  line: "#d2e1e3",
  brand: "#002a33",
  accent: "#f5951f",
  onAccent: "#002a33",
  link: "#087282",
} as const;

export const DARK = {
  bg: "#00181d",
  surface: "#002a33",
  surface2: "#06404b",
  fg: "#e6f4f4",
  muted: "#9dbdc1",
  line: "#14505c",
  /** The top band: a step lighter than the page, so the card keeps its shape. */
  brand: "#06404b",
  link: "#54d8e8",
} as const;

// Plus Jakarta Sans is the portal's font. It is named first for the few who have it; nothing is downloaded, so
// everyone else gets their system's sans serif, which keeps the email light and private.
export const FONT = "'Plus Jakarta Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML. Every value that is not written here goes through it. */
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Only https links (and mailto) go into an email; anything else is refused before it is sent. */
export function safeUrl(url: string): string {
  if (!/^(https:\/\/|mailto:)/i.test(url)) throw new Error("email links must be https");
  return esc(url);
}

/** Base address of the email images, without a trailing slash. http is allowed only for a local preview. */
function assetUrl(base: string, file: string): string {
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1|http:\/\/localhost|file:\/\/)/.test(base)) throw new Error("assetBase must be https");
  return esc(`${base.replace(/\/+$/, "")}/${file}`);
}

// ---------- Blocks, each one a table row of the content column ----------

const row = (inner: string, padding = "0 0 24px 0") =>
  `<tr><td class="px" style="padding:${padding};">${inner}</td></tr>`;

/** A small label above the title, in the accent colour (orange on dark is still readable). */
export function eyebrow(text: string): string {
  return row(
    `<p style="margin:0;font-family:${FONT};font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${LIGHT.link};" class="t-link">${esc(text)}</p>`,
    "0 0 8px 0",
  );
}

export function heading(text: string): string {
  return row(
    `<h1 style="margin:0;font-family:${FONT};font-size:26px;line-height:32px;font-weight:800;letter-spacing:-0.3px;color:${LIGHT.fg};" class="t-fg">${esc(text)}</h1>`,
    "0 0 16px 0",
  );
}

/** A paragraph. Parts given as { strong } are bold; everything is escaped. */
export function paragraph(parts: string | Array<string | { strong: string }>, last = false): string {
  const list = typeof parts === "string" ? [parts] : parts;
  const html = list
    .map((p) => (typeof p === "string" ? esc(p) : `<strong style="font-weight:700;color:${LIGHT.fg};" class="t-fg">${esc(p.strong)}</strong>`))
    .join("");
  return row(
    `<p style="margin:0;font-family:${FONT};font-size:16px;line-height:25px;color:${LIGHT.fg};" class="t-fg">${html}</p>`,
    last ? "0 0 28px 0" : "0 0 14px 0",
  );
}

/**
 * The details that matter, as a card with label and value rows, like the portal's metadata section. The title sits
 * above a dashed line, the way a bus ticket tears.
 */
export function details(title: string, rows: Array<{ label: string; value: string }>): string {
  const lines = rows
    .map(
      (r, i) => `<tr>
<td class="t-muted stack" style="padding:${i === 0 ? "14px" : "10px"} 0 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${LIGHT.muted};width:38%;vertical-align:top;">${esc(r.label)}</td>
<td class="t-fg stack stack-value" style="padding:${i === 0 ? "14px" : "10px"} 0 0 12px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:${LIGHT.fg};vertical-align:top;overflow-wrap:break-word;">${esc(r.value)}</td>
</tr>`,
    )
    .join("\n");
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${LIGHT.surface2};border-radius:16px;" class="b-surface2">
<tr><td style="padding:18px 20px 20px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td colspan="2" style="padding:0 0 12px 0;border-bottom:2px dashed ${LIGHT.line};font-family:${FONT};font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${LIGHT.muted};" class="t-muted bd-line">${esc(title)}</td></tr>
${lines}
</table>
</td></tr>
</table>`, "0 0 28px 0");
}

/** Numbered steps. The numbers sit in teal discs (square in Outlook on Windows, which ignores rounded corners). */
export function steps(title: string, items: Array<string | Array<string | { strong: string }>>): string {
  const body = items
    .map((item, i) => {
      const parts = typeof item === "string" ? [item] : item;
      const text = parts
        .map((p) => (typeof p === "string" ? esc(p) : `<strong style="font-weight:700;">${esc(p.strong)}</strong>`))
        .join("");
      return `<tr>
<td width="28" style="width:28px;padding:0 14px ${i === items.length - 1 ? "0" : "14px"} 0;vertical-align:top;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28" height="28" align="center" style="width:28px;height:28px;border-radius:14px;background-color:${LIGHT.brand};font-family:${FONT};font-size:14px;line-height:28px;font-weight:800;color:#ffffff;" class="b-step">${i + 1}</td></tr></table>
</td>
<td style="padding:3px 0 ${i === items.length - 1 ? "0" : "14px"} 0;vertical-align:top;font-family:${FONT};font-size:16px;line-height:23px;color:${LIGHT.fg};" class="t-fg">${text}</td>
</tr>`;
    })
    .join("\n");
  return row(`<p style="margin:0 0 14px 0;font-family:${FONT};font-size:17px;line-height:24px;font-weight:800;color:${LIGHT.fg};" class="t-fg">${esc(title)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${body}
</table>`, "0 0 28px 0");
}

/**
 * The one action, as a "bulletproof" button: a coloured cell with a padded link, so it is a button in every client,
 * including Outlook on Windows (where only the label is clickable). Full width on a phone.
 */
export function button(label: string, href: string): string {
  return row(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-wrap">
<tr><td align="center" bgcolor="${LIGHT.accent}" style="border-radius:8px;background-color:${LIGHT.accent};">
<a href="${safeUrl(href)}" target="_blank" class="btn" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:800;color:${LIGHT.onAccent};text-decoration:none;border-radius:8px;mso-padding-alt:0;">
<!--[if mso]><i style="mso-font-width:150%;mso-text-raise:22pt;">&#8202;</i><![endif]--><span style="mso-text-raise:11pt;">${esc(label)}</span><!--[if mso]><i style="mso-font-width:150%;">&#8202;</i><![endif]-->
</a>
</td></tr>
</table>`, "0 0 16px 0");
}

/** The link written out under the button, for when the button does not work. */
export function linkFallback(lead: string, href: string): string {
  return row(
    `<p style="margin:0;font-family:${FONT};font-size:13px;line-height:19px;color:${LIGHT.muted};" class="t-muted">${esc(lead)} <a href="${safeUrl(href)}" target="_blank" style="color:${LIGHT.link};text-decoration:none;overflow-wrap:break-word;" class="t-link">${esc(href.replace(/^https:\/\//, ""))}</a></p>`,
    "0 0 28px 0",
  );
}

/** A quieter closing note, above a thin line. */
export function note(paragraphs: string[]): string {
  const ps = paragraphs
    .map(
      (p, i) =>
        `<p style="margin:${i === 0 ? "0" : "10px"} 0 0 0;font-family:${FONT};font-size:14px;line-height:21px;color:${LIGHT.muted};" class="t-muted">${esc(p)}</p>`,
    )
    .join("");
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:20px 0 0 0;border-top:1px solid ${LIGHT.line};" class="bd-line">${ps}</td></tr></table>`, "0");
}

// ---------- The page ----------

export type LayoutInput = {
  locale: EmailLocale;
  title: string;
  preheader: string;
  /** Rows made with the blocks above. */
  blocks: string[];
  /** Short lines under the card: why they got it, who sent it. */
  footer: string[];
  assetBase: string;
};

export function layout({ locale, title, preheader, blocks, footer, assetBase }: LayoutInput): string {
  const logoAlt = "BusIn";
  // Spaces after the preheader keep inboxes from pulling the email's first words into the preview line.
  const filler = "&#847;&zwnj;&nbsp;".repeat(60);
  const foot = footer
    .map(
      (f, i) =>
        `<p style="margin:${i === 0 ? "0" : "6px"} 0 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:${LIGHT.muted};" class="t-muted">${esc(f)}</p>`,
    )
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
  .card-pad { padding: 28px 22px 26px 22px !important; }
  .head-pad { padding: 22px 22px !important; }
  .btn-wrap { width: 100% !important; }
  .btn { display: block !important; }
  .stack { display: block !important; width: 100% !important; }
  .stack-value { padding: 2px 0 0 0 !important; }
}
@media (prefers-color-scheme: dark) {
  .b-bg { background-color: ${DARK.bg} !important; }
  .b-surface { background-color: ${DARK.surface} !important; }
  .b-surface2 { background-color: ${DARK.surface2} !important; }
  .b-head { background-color: ${DARK.brand} !important; }
  .b-step { background-color: ${LIGHT.accent} !important; color: ${LIGHT.onAccent} !important; }
  .t-fg { color: ${DARK.fg} !important; }
  .t-muted { color: ${DARK.muted} !important; }
  .t-link { color: ${DARK.link} !important; }
  .bd-line { border-color: ${DARK.line} !important; }
}
[data-ogsc] .b-bg { background-color: ${DARK.bg} !important; }
[data-ogsc] .b-surface { background-color: ${DARK.surface} !important; }
[data-ogsc] .b-surface2 { background-color: ${DARK.surface2} !important; }
[data-ogsc] .b-head { background-color: ${DARK.brand} !important; }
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
<tr><td class="b-head head-pad" bgcolor="${LIGHT.brand}" style="background-color:${LIGHT.brand};border-radius:16px 16px 0 0;padding:24px 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;"><img src="${assetUrl(assetBase, "logo-white.png")}" width="88" height="56" alt="${logoAlt}" style="display:block;width:88px;height:56px;border:0;font-family:${FONT};font-size:22px;font-weight:800;color:#ffffff;"></td>
<td align="right" style="vertical-align:middle;"><img src="${assetUrl(assetBase, "route.png")}" width="132" height="16" alt="" style="display:block;width:132px;height:16px;border:0;"></td>
</tr></table>
</td></tr>
<tr><td class="b-surface card-pad" bgcolor="${LIGHT.surface}" style="background-color:${LIGHT.surface};border-radius:0 0 16px 16px;padding:36px 36px 32px 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${blocks.join("\n")}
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
