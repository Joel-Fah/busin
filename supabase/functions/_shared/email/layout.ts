// The one layout every BusIn email uses, told as a journey: an abstract pattern in the hero (patterns.ts), then one
// dotted route down the page, a stop for each part of the email, arriving at the button. Nothing is a picture but the
// logo; the shapes are table cells. Rules for email clients: docs/guides/emails.md. Outlook on Windows draws the shapes
// with square corners and leaves out the hero's dots.

import { assetUrl, DARK, esc, FONT, LIGHT, type EmailLocale, type Part, safeUrl } from "./theme.ts";
import { HERO, pattern, type PatternKind } from "./patterns.ts";

export type { Part };

const inline = (parts: readonly Part[], strongColor: string = LIGHT.fg, strongClass = "t-fg") =>
  parts
    .map((p) => (typeof p === "string" ? esc(p) : `<strong style="font-weight:800;color:${strongColor};" class="${strongClass}">${esc(p.strong)}</strong>`))
    .join("");

/** An empty cell of a given colour and size: the pixels of the drawings. */
const cell = (w: number | null, h: number, color: string | null, radius = "0", extra = "") =>
  `<td${w ? ` width="${w}"` : ""} height="${h}"${color ? ` bgcolor="${color}"` : ""} style="${w ? `width:${w}px;` : ""}height:${h}px;${color ? `background-color:${color};` : ""}${radius !== "0" ? `border-radius:${radius};` : ""}font-size:0;line-height:0;mso-line-height-rule:exactly;${extra}">&nbsp;</td>`;

const tbl = (inner: string, attrs = "") =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"${attrs}>${inner}</table>`;

// ---------- The ticket ----------

/** The short route on the ticket, between From and To: a ring, a dotted line, a stop. */
function miniRoute(): string {
  return tbl(
    `<tr><td width="6" height="6" style="width:6px;height:6px;border:2px solid ${LIGHT.accent};border-radius:6px;font-size:0;line-height:0;">&nbsp;</td><td width="24" style="width:24px;padding:0 4px;vertical-align:middle;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cell(null, 1, null, "0", `border-top:2px dotted ${LIGHT.accent};`)}</tr></table></td>${cell(10, 10, LIGHT.accent, "6px")}</tr>`,
    ' align="center"',
  );
}

/**
 * A row of teeth for the ticket's top or bottom edge: small arches in the ticket's colour against the card. In Outlook
 * on Windows they are square, which still reads as a torn edge.
 */
function teeth(edge: "top" | "bottom"): string {
  const n = 37; // odd, so both corners end on a tooth
  const radius = edge === "top" ? "5px 5px 0 0" : "0 0 5px 5px";
  const tds = Array.from({ length: n }, (_, i) =>
    i % 2 === 0
      ? `<td class="b-surface2" bgcolor="${LIGHT.surface2}" height="6" style="height:6px;background-color:${LIGHT.surface2};border-radius:${radius};font-size:0;line-height:0;">&nbsp;</td>`
      : `<td height="6" style="height:6px;font-size:0;line-height:0;">&nbsp;</td>`,
  ).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;table-layout:fixed;" aria-hidden="true"><tr>${tds}</tr></table>`;
}

// A fixed pattern of bar widths (1 to 3 px) and gaps: decoration only, it encodes nothing.
const BARS = [2, 1, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 1, 2, 2, 3, 1, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2];

/** A pretend barcode at the foot of the ticket, so it looks like one. It carries no data. */
function barcode(voided = false): string {
  // A voided ticket keeps its barcode, faded.
  const ink = voided ? LIGHT.line : LIGHT.fg;
  const inkClass = voided ? "b-line" : "b-ink";
  const tds = BARS.map((w, i) =>
    i % 2 === 0
      ? `<td class="${inkClass}" width="${w}" height="40" bgcolor="${ink}" style="width:${w}px;height:40px;background-color:${ink};font-size:0;line-height:0;">&nbsp;</td>`
      : `<td width="${w + 1}" height="40" style="width:${w + 1}px;height:40px;font-size:0;line-height:0;">&nbsp;</td>`,
  ).join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;" aria-hidden="true"><tr>${tds}</tr></table>`;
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
<td width="2" style="width:2px;font-size:0;line-height:0;${last ? "" : `border-left:2px dotted ${LIGHT.accent};`}">&nbsp;</td>
<td style="padding:12px 0 ${last ? "0" : "30px"} 22px;">${content}</td></tr>`, ' width="100%"')}
</td></tr>`;
}

export function text(parts: readonly Part[] | string, opts: { size?: number; muted?: boolean; last?: boolean } = {}): string {
  const size = opts.size ?? 16;
  const color = opts.muted ? LIGHT.muted : LIGHT.fg;
  const list = typeof parts === "string" ? [parts] : parts;
  return `<p style="margin:0 0 ${opts.last ? 0 : 12}px 0;font-family:${FONT};font-size:${size}px;line-height:${Math.round(size * 1.55)}px;color:${color};" class="${opts.muted ? "t-muted" : "t-fg"}">${inline(list)}</p>`;
}

/** A labelled value on a ticket or a details card. Shown two per row; `wide` takes the full width. */
export type Field = { label: string; value: string; wide?: boolean; nowrap?: boolean };

const fieldLabel = (t: string) =>
  `<p style="margin:0;font-family:${FONT};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${LIGHT.muted};" class="t-muted">${esc(t)}</p>`;
const fieldValue = (t: string, size = 16, nowrap = false) =>
  `<p style="margin:3px 0 0 0;font-family:${FONT};font-size:${size}px;line-height:${size + 6}px;font-weight:800;color:${LIGHT.fg};${nowrap ? "white-space:nowrap;" : "overflow-wrap:break-word;"}" class="t-fg">${esc(t)}</p>`;

/** Fields two per row, as table rows (the last row has no space under it). */
function fieldRows(fields: readonly Field[]): string {
  const rows: string[] = [];
  const pending = [...fields];
  while (pending.length) {
    const first = pending.shift()!;
    if (first.wide || !pending.length || pending[0].wide) {
      rows.push(`<tr><td colspan="2" style="padding:0 0 14px 0;">${fieldLabel(first.label)}${fieldValue(first.value, 16, first.nowrap)}</td></tr>`);
    } else {
      const second = pending.shift()!;
      rows.push(
        `<tr><td width="50%" style="width:50%;padding:0 10px 14px 0;vertical-align:top;">${fieldLabel(first.label)}${fieldValue(first.value, 16, first.nowrap)}</td><td width="50%" style="width:50%;padding:0 0 14px 10px;vertical-align:top;">${fieldLabel(second.label)}${fieldValue(second.value, 16, second.nowrap)}</td></tr>`,
      );
    }
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("\n")}</table>`;
}

/**
 * The ticket: a header, a big From and To, a torn line with two notches, and the details under it. Only for what is
 * a pass or a seat on the bus (an invitation, a subscription); other emails use the widgets below.
 */
export type Pass = {
  title: string;
  badge: string;
  fromLabel: string;
  from: string;
  toLabel: string;
  to: string;
  fields: Field[];
  /** A ticket that no longer works: a grey outlined badge and a faded barcode. */
  voided?: boolean;
};

export function pass(p: Pass): string {
  // Half circles in the card's colour, cut into the ticket's sides at the tear line.
  const notch = (side: "left" | "right") =>
    `<td width="12" height="24" class="b-surface" bgcolor="${LIGHT.surface}" style="width:12px;height:24px;background-color:${LIGHT.surface};border-radius:${side === "left" ? "0 12px 12px 0" : "12px 0 0 12px"};font-size:0;line-height:0;">&nbsp;</td>`;
  const bg = `class="b-surface2" bgcolor="${LIGHT.surface2}" style="background-color:${LIGHT.surface2};`;

  return `${teeth("top")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="b-surface2" bgcolor="${LIGHT.surface2}" style="border-collapse:separate;background-color:${LIGHT.surface2};">
<tr><td colspan="3" ${bg}padding:14px 20px 0 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;">${fieldLabel(p.title)}</td>
<td align="right" style="vertical-align:middle;">${chip(p.badge, p.voided ? "off" : "go")}</td>
</tr></table>
</td></tr>
<tr><td colspan="3" ${bg}padding:16px 20px 18px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr>
<td width="39%" style="width:39%;vertical-align:bottom;padding:0 0 4px 0;">${fieldLabel(p.fromLabel)}</td>
<td width="22%" style="width:22%;"></td>
<td width="39%" align="right" style="width:39%;vertical-align:bottom;padding:0 0 4px 0;text-align:right;">${fieldLabel(p.toLabel)}</td>
</tr>
<tr>
<td style="vertical-align:middle;">${fieldValue(p.from, 20)}</td>
<td align="center" style="vertical-align:middle;padding:3px 0 0 0;">${miniRoute()}</td>
<td align="right" style="vertical-align:middle;text-align:right;">${fieldValue(p.to, 20)}</td>
</tr>
</table>
</td></tr>
<tr>${notch("left")}<td ${bg}padding:0 6px;vertical-align:middle;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" class="bd-line" style="height:1px;border-top:2px dashed ${LIGHT.line};font-size:0;line-height:0;">&nbsp;</td></tr></table></td>${notch("right")}</tr>
<tr><td colspan="3" ${bg}padding:16px 20px 4px 20px;">${fieldRows(p.fields)}</td></tr>
<tr><td colspan="3" ${bg}padding:4px 20px 18px 20px;">${barcode(p.voided)}</td></tr>
</table>
${teeth("bottom")}`;
}

// ---------- Widgets that tell what the email is about ----------

/** A small label: orange for what is on or good, a grey outline for what stopped or ended. */
export function chip(label: string, tone: "go" | "off" = "go"): string {
  return tone === "off"
    ? `<span class="t-muted" style="display:inline-block;padding:3px 8px;border-radius:6px;border:1px solid ${LIGHT.muted};font-family:${FONT};font-size:11px;line-height:15px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:${LIGHT.muted};white-space:nowrap;">${esc(label)}</span>`
    : `<span style="display:inline-block;padding:4px 9px;border-radius:6px;background-color:${LIGHT.accent};font-family:${FONT};font-size:11px;line-height:15px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:${LIGHT.onAccent};white-space:nowrap;">${esc(label)}</span>`;
}

const soft = (inner: string, padding = "18px 20px") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td class="b-surface2" bgcolor="${LIGHT.surface2}" style="background-color:${LIGHT.surface2};border-radius:14px;padding:${padding};">${inner}</td></tr></table>`;

/**
 * A day that matters (a deadline, the last day, when something takes effect): a tear-off calendar leaf with the month
 * on an orange band, beside a line that says what happens then.
 */
export function calendar(c: { month: string; day: string; weekday: string; title: readonly Part[] | string; sub?: string; chip?: { label: string; tone?: "go" | "off" } }): string {
  const title = typeof c.title === "string" ? [c.title] : c.title;
  const leaf = `<table role="presentation" width="84" cellpadding="0" cellspacing="0" border="0" style="width:84px;border-collapse:separate;" aria-hidden="true">
<tr><td align="center" bgcolor="${LIGHT.accent}" style="background-color:${LIGHT.accent};border-radius:12px 12px 0 0;padding:5px 0 4px 0;font-family:${FONT};font-size:12px;line-height:16px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${LIGHT.onAccent};">${esc(c.month)}</td></tr>
<tr><td align="center" class="b-surface" bgcolor="${LIGHT.surface}" style="background-color:${LIGHT.surface};border-radius:0 0 12px 12px;padding:6px 0 9px 0;"><p class="t-fg" style="margin:0;font-family:${FONT};font-size:34px;line-height:38px;font-weight:800;letter-spacing:-1px;color:${LIGHT.fg};">${esc(c.day)}</p><p class="t-muted" style="margin:0;font-family:${FONT};font-size:11px;line-height:14px;font-weight:700;color:${LIGHT.muted};">${esc(c.weekday)}</p></td></tr>
</table>`;
  const side = `${c.chip ? `<p style="margin:0 0 8px 0;">${chip(c.chip.label, c.chip.tone)}</p>` : ""}<p class="t-fg" style="margin:0;font-family:${FONT};font-size:19px;line-height:26px;font-weight:800;color:${LIGHT.fg};">${inline(title)}</p>${
    c.sub ? `<p class="t-muted" style="margin:4px 0 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${LIGHT.muted};">${esc(c.sub)}</p>` : ""
  }`;
  return soft(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="84" style="width:84px;vertical-align:middle;">${leaf}</td><td style="padding:0 0 0 18px;vertical-align:middle;">${side}</td></tr></table>`,
    "16px",
  );
}

/** One stop on a progress line. `end` is where it stopped (refused, deleted): a dark stop. */
export type Step = { label: string; sub?: string; state: "done" | "now" | "next" | "end" };

/** Where something stands, left to right: filled stops behind, a ring for now, grey rings ahead. Up to four stops. */
export function steps(items: readonly Step[]): string {
  const reached = (s: Step | undefined) => !!s && s.state !== "next";
  const w = Math.floor(100 / items.length);
  const line = (color: string | null, cls: string) =>
    `<td style="vertical-align:middle;font-size:0;line-height:0;">${color ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cell(null, 2, color).replace("<td ", `<td class="${cls}" `)}</tr></table>` : "&nbsp;"}</td>`;
  const marker = (s: Step) => {
    if (s.state === "done") return cell(16, 16, LIGHT.accent, "9px");
    if (s.state === "end") return cell(16, 16, LIGHT.fg, "9px").replace("<td ", '<td class="b-ink" ');
    const ring = s.state === "now" ? LIGHT.accent : LIGHT.line;
    return `<td width="10" height="10" class="b-surface${s.state === "now" ? "" : " bd-line"}" bgcolor="${LIGHT.surface}" style="width:10px;height:10px;background-color:${LIGHT.surface};border:3px solid ${ring};border-radius:9px;font-size:0;line-height:0;">&nbsp;</td>`;
  };
  const cols = items
    .map((s, i) => {
      const left = i === 0 ? null : reached(s) ? LIGHT.accent : LIGHT.line;
      const right = i === items.length - 1 ? null : reached(items[i + 1]) ? LIGHT.accent : LIGHT.line;
      const cls = (c: string | null) => (c === LIGHT.line ? "b-line" : "");
      const weight = s.state === "now" ? 800 : 700;
      const color = s.state === "next" ? LIGHT.muted : LIGHT.fg;
      return `<td width="${w}%" align="center" style="width:${w}%;vertical-align:top;padding:0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;table-layout:fixed;"><tr>${line(left, cls(left))}<td width="16" align="center" style="width:16px;vertical-align:middle;">${tbl(`<tr>${marker(s)}</tr>`)}</td>${line(right, cls(right))}</tr></table>
<p class="${s.state === "next" ? "t-muted" : "t-fg"}" style="margin:10px 4px 0 4px;font-family:${FONT};font-size:13px;line-height:17px;font-weight:${weight};color:${color};text-align:center;">${esc(s.label)}</p>${
        s.sub ? `<p class="t-muted" style="margin:3px 4px 0 4px;font-family:${FONT};font-size:12px;line-height:16px;color:${LIGHT.muted};text-align:center;">${esc(s.sub)}</p>` : ""
      }
</td>`;
    })
    .join("");
  return soft(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;"><tr>${cols}</tr></table>`, "20px 8px 18px 8px");
}

/**
 * A change of state, before and after: the old state on the left, the new one on the right, joined by the small route.
 * `go` fills the new state in orange (access given, restored), `off` outlines it in grey (suspended, declined).
 */
export function shift(s: { fromLabel: string; from: string; toLabel: string; to: string; tone: "go" | "off"; sub?: string }): string {
  const box = (label: string, value: string, kind: "before" | "go" | "off") => {
    const fill = kind === "go" ? LIGHT.accent : kind === "before" ? LIGHT.surface2 : LIGHT.surface;
    const fillClass = kind === "go" ? "" : kind === "before" ? "b-surface2" : "b-surface bd-line";
    const ink = kind === "go" ? LIGHT.onAccent : kind === "off" ? LIGHT.muted : LIGHT.fg;
    const inkClass = kind === "go" ? "" : kind === "off" ? "t-muted" : "t-fg";
    const border = kind === "off" ? `border:2px dashed ${LIGHT.line};` : "";
    return `<td width="42%"${fillClass ? ` class="${fillClass}"` : ""} bgcolor="${fill}" style="width:42%;background-color:${fill};${border}border-radius:12px;padding:14px 14px 15px 14px;vertical-align:top;">
<p${kind === "go" ? "" : ' class="t-muted"'} style="margin:0;font-family:${FONT};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${kind === "go" ? LIGHT.onAccent : LIGHT.muted};">${esc(label)}</p>
<p${inkClass ? ` class="${inkClass}"` : ""} style="margin:4px 0 0 0;font-family:${FONT};font-size:18px;line-height:24px;font-weight:800;color:${ink};overflow-wrap:break-word;">${esc(value)}</p></td>`;
  };
  const sub = s.sub ? `<p class="t-muted" style="margin:12px 0 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${LIGHT.muted};">${esc(s.sub)}</p>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>${box(s.fromLabel, s.from, "before")}<td width="16%" align="center" style="width:16%;vertical-align:middle;">${miniRoute()}</td>${box(s.toLabel, s.to, s.tone)}</tr></table>${sub}`;
}

/** How far along something is, in parts: a big count, then a bar of segments, filled for what is done. */
export function meter(m: { done: number; total: number; title: readonly Part[] | string; sub?: string }): string {
  const total = Math.max(1, Math.min(12, Math.round(m.total)));
  const done = Math.max(0, Math.min(total, Math.round(m.done)));
  const title = typeof m.title === "string" ? [m.title] : m.title;
  const segs = Array.from({ length: total }, (_, i) => {
    const seg = i < done ? cell(null, 8, LIGHT.accent, "4px") : cell(null, 8, LIGHT.line, "4px").replace("<td ", '<td class="b-line" ');
    return i === 0 ? seg : `<td width="6" style="width:6px;font-size:0;line-height:0;">&nbsp;</td>${seg}`;
  }).join("");
  return soft(
    `<p class="t-fg" style="margin:0;font-family:${FONT};font-size:19px;line-height:26px;font-weight:800;color:${LIGHT.fg};">${inline(title)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:12px 0 0 0;" aria-hidden="true"><tr>${segs}</tr></table>${
      m.sub ? `<p class="t-muted" style="margin:10px 0 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${LIGHT.muted};">${esc(m.sub)}</p>` : ""
    }`,
  );
}

/** Initials for a person's disc: the first letters of the first two words. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map((w) => [...w][0] ?? "").join("") || "?").toUpperCase();
}

/** A person: a disc with their initials, their name and email, and a chip for their part (or what changed). */
export function person(p: { name: string; email?: string; chip: string; tone?: "go" | "off"; sub?: string }): string {
  const off = p.tone === "off";
  const disc = `<td width="52" height="52" align="center"${off ? ' class="b-line"' : ""} bgcolor="${off ? LIGHT.line : LIGHT.accent}" style="width:52px;height:52px;background-color:${off ? LIGHT.line : LIGHT.accent};border-radius:26px;font-family:${FONT};font-size:18px;line-height:52px;font-weight:800;color:${off ? LIGHT.muted : LIGHT.onAccent};text-align:center;">${esc(initials(p.name))}</td>`;
  const side = `<p class="t-fg" style="margin:0;font-family:${FONT};font-size:18px;line-height:24px;font-weight:800;color:${LIGHT.fg};overflow-wrap:break-word;">${esc(p.name)}</p>${
    p.email ? `<p class="t-muted" style="margin:2px 0 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${LIGHT.muted};overflow-wrap:break-word;word-break:break-word;">${esc(p.email).replace(/([@.])/g, "$1<wbr>")}</p>` : ""
  }<p style="margin:8px 0 0 0;">${chip(p.chip, p.tone ?? "go")}</p>${
    p.sub ? `<p class="t-muted" style="margin:8px 0 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${LIGHT.muted};">${esc(p.sub)}</p>` : ""
  }`;
  return soft(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;"><tr><td width="52" style="width:52px;vertical-align:top;">${tbl(`<tr>${disc}</tr>`)}</td><td style="padding:0 0 0 16px;vertical-align:middle;">${side}</td></tr></table>`);
}

/** Plain facts in a soft card (who wrote in, what they asked), two per row. */
export function details(fields: readonly Field[]): string {
  return soft(fieldRows(fields), "18px 20px 4px 20px");
}

/** A short list with small orange squares (cells, so Outlook shows them too). */
export function bullets(items: ReadonlyArray<readonly Part[] | string>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items
    .map((item, i) => {
      const parts = typeof item === "string" ? [item] : item;
      const pad = i === items.length - 1 ? 0 : 8;
      return `<tr>
<td width="18" style="width:18px;padding:9px 0 ${pad}px 0;vertical-align:top;">${tbl(`<tr>${cell(6, 6, LIGHT.accent, "2px")}</tr>`)}</td>
<td style="padding:0 0 ${pad}px 0;vertical-align:top;font-family:${FONT};font-size:16px;line-height:24px;color:${LIGHT.fg};" class="t-fg">${inline(parts)}</td>
</tr>`;
    })
    .join("")}</table>`;
}

/**
 * Someone's own words (a school's reason, a note, a visitor's message): a soft card opened by a large orange quote
 * mark, escaped, with its line breaks kept. `lead` is a small label above, `by` a line under.
 */
export function quote(words: string, opts: { lead?: string; by?: string } = {}): string {
  const body = words.trim().split(/\r?\n/).map((line) => esc(line)).join("<br>");
  const lead = opts.lead
    ? `<p class="t-muted" style="margin:0 0 6px 0;font-family:${FONT};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${LIGHT.muted};">${esc(opts.lead)}</p>`
    : "";
  const by = opts.by
    ? `<p class="t-muted" style="margin:10px 0 0 0;font-family:${FONT};font-size:13px;line-height:19px;font-weight:700;color:${LIGHT.muted};">${esc(opts.by)}</p>`
    : "";
  const mark = `<p aria-hidden="true" style="margin:0;height:26px;font-family:Georgia,'Times New Roman',serif;font-size:52px;line-height:52px;font-weight:700;color:${LIGHT.accent};mso-line-height-rule:exactly;overflow:hidden;">&#8220;</p>`;
  return soft(`${mark}${lead}<p class="t-fg" style="margin:0;font-family:${FONT};font-size:16px;line-height:25px;color:${LIGHT.fg};overflow-wrap:break-word;word-wrap:break-word;">${body}</p>${by}`, "16px 20px 18px 20px");
}

/** Numbered lines for the way there. */
export function wayThere(items: ReadonlyArray<readonly Part[]>): string {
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

export type LayoutInput = {
  locale: EmailLocale;
  title: string;
  preheader: string;
  hero: { tag: string; headline: string; lead: string; pattern: PatternKind };
  /** Rows made with chapter(). */
  chapters: string[];
  /** The quiet lines under the journey. */
  notes: readonly string[];
  footer: string[];
  assetBase: string;
};

export function layout({ locale, title, preheader, hero, chapters, notes, footer, assetBase }: LayoutInput): string {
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
  .b-ink { background-color: ${DARK.fg} !important; }
  .b-line { background-color: ${DARK.line} !important; }
}
[data-ogsc] .b-bg { background-color: ${DARK.bg} !important; }
[data-ogsc] .b-surface { background-color: ${DARK.surface} !important; }
[data-ogsc] .b-surface2 { background-color: ${DARK.surface2} !important; }
[data-ogsc] .b-hero { background-color: ${DARK.brand} !important; }
[data-ogsc] .t-fg { color: ${DARK.fg} !important; }
[data-ogsc] .t-muted { color: ${DARK.muted} !important; }
[data-ogsc] .t-link { color: ${DARK.link} !important; }
[data-ogsc] .b-ink { background-color: ${DARK.fg} !important; }
[data-ogsc] .b-line { background-color: ${DARK.line} !important; }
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
<tr><td colspan="2" style="padding:26px 0 0 0;">${pattern(hero.pattern)}</td></tr>
<tr><td colspan="2" style="padding:30px 0 0 0;"><h1 class="hero-title" style="margin:0;font-family:${FONT};font-size:32px;line-height:38px;font-weight:800;letter-spacing:-0.5px;color:${HERO.fg};">${esc(hero.headline)}</h1></td></tr>
<tr><td colspan="2" style="padding:12px 0 0 0;"><p style="margin:0;font-family:${FONT};font-size:17px;line-height:26px;color:${HERO.soft};">${esc(hero.lead)}</p></td></tr>
</table>
</td></tr>
<tr><td class="b-surface card-pad" bgcolor="${LIGHT.surface}" style="background-color:${LIGHT.surface};border-radius:0 0 18px 18px;padding:34px 40px 30px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${chapters.join("\n")}
<tr><td style="padding:30px 0 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cell(null, 1, LIGHT.line, "0").replace("<td ", '<td class="b-line" ')}</tr><tr><td style="padding:18px 0 0 0;">${noteHtml}</td></tr></table></td></tr>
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
