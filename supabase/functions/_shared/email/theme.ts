// What every BusIn email shares: the language, the result type, the colours, the font and the safety helpers.
// Kept free of Deno and network calls so Node can test it. Design and email-client rules: docs/guides/emails.md.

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

/** An image address under assetBase (no trailing slash). http and file are allowed only for a local preview. */
export function assetUrl(base: string, file: string): string {
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1|http:\/\/localhost|file:\/\/)/.test(base)) throw new Error("assetBase must be https");
  return esc(`${base.replace(/\/+$/, "")}/${file}`);
}

export type Part = string | { strong: string };

/** The text of parts, without markup, for the plain text version. */
export const plain = (parts: readonly Part[]) => parts.map((p) => (typeof p === "string" ? p : p.strong)).join("");

/** A date in the school's time zone and the person's language, for example 16 January 2027. */
export function formatDate(value: string | Date, locale: EmailLocale, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("invalid date");
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone }).format(date);
}

/** A short date for tight places, for example 16 Dec (16 déc. in French). */
export function formatShortDate(value: string | Date, locale: EmailLocale, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("invalid date");
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", timeZone }).format(date);
}

/** A date split for a calendar tile: month (short), day of the month and weekday, in the school's time zone. */
export function dateParts(value: string | Date, locale: EmailLocale, timeZone: string): { month: string; day: string; weekday: string } {
  // A date without a time (2027-01-16) is that calendar day wherever the school is.
  const dateOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = dateOnly ? new Date(`${value}T12:00:00Z`) : typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("invalid date");
  const tz = dateOnly ? "UTC" : timeZone;
  const lang = locale === "fr" ? "fr-FR" : "en-GB";
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...o, timeZone: tz }).format(date);
  return { month: part({ month: "short" }).replace(/\.$/, ""), day: part({ day: "numeric" }), weekday: part({ weekday: "long" }) };
}
