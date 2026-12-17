// The emails to a school's administrators (docs/emails.md on the payments branch), told as a trip:
//    2 "Welcome, here is how to set up": the first sign-in of an administrator. The six steps of the overview's Getting
//      started (apps/admin_web/lib/setup.ts), in the same order and words. Route pattern. Sent once.
//   17 "Requests are waiting for you": a daily summary, only on days when something waits. Each count comes from the
//      same query as the portal (overview, People, Subscriptions); a count of zero is left out. Rise pattern.
//   18 "Your month with BusIn": a monthly summary of boardings, trips, students and subscriptions. Rise pattern.
//   20 "An administrator was added or removed": a security notice to the school's other administrators. Frame pattern.
// Summaries (17, 18) can be turned off: the sender adds a List-Unsubscribe header, which the footer points to.
//
// The figures block (big number, label, optional link; two per row) lives here and is used by 17 and 18.

import { action, bullets, chapter, layout, pass, text, wayThere } from "./layout.ts";
import { esc, type EmailLocale, FONT, formatDate, LIGHT, type Part, plain, type Rendered, safeUrl } from "./theme.ts";

// ---------------------------------------------------------------- shared helpers

/** A whole number in the person's language: 1,284 in English, 1 284 in French. */
export function formatNumber(n: number, locale: EmailLocale): string {
  if (!Number.isFinite(n)) throw new Error("invalid number");
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 0 }).format(n);
}

/** An amount in XAF as the portal writes it (lib/billing.ts): 30,000 XAF, 30 000 XAF. */
export function formatXaf(n: number, locale: EmailLocale): string {
  return `${formatNumber(n, locale)} XAF`;
}

/** A date and time in the school's time zone: 17 December 2026, 09:42 or 17 décembre 2026 à 09:42. */
export function formatDateTime(value: string | Date, locale: EmailLocale, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const day = formatDate(date, locale, timeZone);
  const time = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(date);
  return locale === "fr" ? `${day} à ${time}` : `${day}, ${time}`;
}

/** The portal's address with a path, refusing anything but https. */
export function portalLink(base: string, path: string): string {
  const url = `${base.replace(/\/+$/, "")}${path}`;
  safeUrl(url);
  return url;
}

const BRAND = { en: "BusIn, campus bus subscriptions and tracking.", fr: "BusIn, abonnements et suivi des bus de campus." } as const;

export type Figure = { value: string; label: string; href?: string; linkLabel?: string };

/**
 * Figures for a summary: a big number over its label, in soft tiles, two per row (a last odd one takes the row). Table
 * cells only, so every client lays them out the same; in Outlook on Windows the tiles have square corners.
 */
export function figures(items: Figure[]): string {
  const tile = (f: Figure, colspan = 1) => {
    const size = f.value.length > 8 ? 22 : 30;
    const link = f.href
      ? `<p style="margin:10px 0 0 0;font-family:${FONT};font-size:13px;line-height:18px;font-weight:800;"><a href="${safeUrl(f.href)}" target="_blank" class="t-link" style="color:${LIGHT.link};text-decoration:none;">${esc(f.linkLabel ?? "")}</a></p>`
      : "";
    return `<td${colspan > 1 ? ` colspan="${colspan}"` : ' width="48%"'} class="b-surface2" bgcolor="${LIGHT.surface2}" style="${colspan > 1 ? "" : "width:48%;"}background-color:${LIGHT.surface2};border-radius:12px;padding:16px 16px 16px 16px;vertical-align:top;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;" aria-hidden="true"><tr><td width="22" height="4" bgcolor="${LIGHT.accent}" style="width:22px;height:4px;background-color:${LIGHT.accent};border-radius:2px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
<p class="t-fg" style="margin:12px 0 0 0;font-family:${FONT};font-size:${size}px;line-height:${size + 6}px;font-weight:800;letter-spacing:-0.5px;color:${LIGHT.fg};">${esc(f.value)}</p>
<p class="t-muted" style="margin:4px 0 0 0;font-family:${FONT};font-size:13px;line-height:18px;font-weight:600;color:${LIGHT.muted};">${esc(f.label)}</p>${link}
</td>`;
  };
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += 2) {
    const pair = items.slice(i, i + 2);
    if (rows.length) rows.push(`<tr><td colspan="3" height="12" style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>`);
    rows.push(
      pair.length === 2
        ? `<tr>${tile(pair[0])}<td width="4%" style="width:4%;font-size:0;line-height:0;">&nbsp;</td>${tile(pair[1])}</tr>`
        : `<tr>${tile(pair[0], 3)}</tr>`,
    );
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">${rows.join("")}</table>`;
}

const gap = `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>`;

// ---------------------------------------------------------------- 2: welcome

export type SetupKey = "semester" | "billing" | "stops" | "buses" | "staff" | "trip";
const SETUP: readonly SetupKey[] = ["semester", "billing", "stops", "buses", "staff", "trip"];

export type AdminWelcomeEmail = {
  locale: EmailLocale;
  school: string;
  /** The administrator's full name; the headline uses the first word. */
  name?: string | null;
  email: string;
  signedInAt: string | Date;
  timeZone: string;
  /** Steps already done, for example when BusIn opened the semester while setting the school up. */
  done?: readonly SetupKey[];
  /** The portal's address, for example https://busin-navy.vercel.app. */
  portalUrl: string;
  assetBase: string;
};

const W = {
  en: {
    subject: (school: string) => `Welcome to BusIn: here is how to set up ${school}`,
    preheader: "Six steps before students can ride: a semester, billing, stops, a bus, staff and a first trip.",
    tag: "Welcome",
    headline: (first: string | null, school: string) => (first ? `Welcome aboard, ${first}` : `Welcome to BusIn, ${school}`),
    lead: (left: number) => (left === 1 ? "One step stands between today and the first boarding." : `${left} steps stand between today and the first boarding. Here they are, in order.`),
    start: "Where it starts",
    intro: (school: string): Part[] => ["You signed in to BusIn as an administrator of ", { strong: school }, "."],
    what: "From the portal you approve subscriptions, plan the stops and buses, and manage the staff.",
    ticket: "Your ticket",
    pass: "BusIn portal",
    badge: "Administrator",
    from: "From",
    you: "You",
    to: "To",
    signedInAs: "Signed in as",
    since: "First sign-in",
    progress: "Set up",
    progressValue: (done: number) => `${done} of 6 done`,
    route: "The route",
    steps: {
      semester: { title: "Open a semester", body: "Students subscribe for a semester, so open the current one first." },
      billing: { title: "Set up billing", body: "Say what students pay and how. Requests are refused until this is done." },
      stops: { title: "Add your stops", body: "The places where the bus picks students up." },
      buses: { title: "Add a bus", body: "Each trip runs on one bus, named or known by its plate." },
      staff: { title: "Invite staff", body: "Drivers and assistants run the trips and scan boardings." },
      trip: { title: "Schedule a trip", body: "Put a bus and its crew on the road, going to school or going home." },
    },
    already: "Already done.",
    arrival: "Arrival",
    arrive: "Your overview keeps this list under Getting started, ticks each step once it is done, and takes you straight to where it is done.",
    action: "Open BusIn",
    fallback: "Button not working? Open",
    note: [
      "Students can ask for a subscription once a semester is open and billing is set.",
      "Unsure about a page? Each one has a Help button, with examples.",
    ],
    footer: (school: string) => [`You received this because you signed in to BusIn as an administrator of ${school} for the first time. It is sent once.`, BRAND.en],
  },
  fr: {
    subject: (school: string) => `Bienvenue sur BusIn : voici comment configurer ${school}`,
    preheader: "Six étapes avant que les étudiants montent à bord : un semestre, la facturation, les arrêts, un bus, le personnel et un premier trajet.",
    tag: "Bienvenue",
    headline: (first: string | null, school: string) => (first ? `Bienvenue à bord, ${first}` : `Bienvenue sur BusIn, ${school}`),
    lead: (left: number) =>
      left === 1 ? "Une seule étape vous sépare de la première montée à bord." : `${left} étapes vous séparent de la première montée à bord. Les voici, dans l'ordre.`,
    start: "Le départ",
    intro: (school: string): Part[] => ["Vous avez ouvert BusIn pour la première fois en tant qu'administrateur de ", { strong: school }, "."],
    what: "Depuis le portail, vous validez les abonnements, organisez les arrêts et les bus, et gérez le personnel.",
    ticket: "Votre billet",
    pass: "Portail BusIn",
    badge: "Administrateur",
    from: "De",
    you: "Vous",
    to: "Vers",
    signedInAs: "Connexion avec",
    since: "Première connexion",
    progress: "Configuration",
    progressValue: (done: number) => `${done} sur 6 terminées`,
    route: "Le trajet",
    steps: {
      semester: { title: "Ouvrir un semestre", body: "Les étudiants s'abonnent pour un semestre : ouvrez d'abord le semestre en cours." },
      billing: { title: "Configurer la facturation", body: "Indiquez ce que paient les étudiants et comment. Les demandes sont refusées tant que ce n'est pas fait." },
      stops: { title: "Ajouter vos arrêts", body: "Les lieux où le bus prend les étudiants." },
      buses: { title: "Ajouter un bus", body: "Chaque trajet se fait avec un bus, nommé ou identifié par sa plaque." },
      staff: { title: "Inviter du personnel", body: "Les chauffeurs et assistants font les trajets et scannent les embarquements." },
      trip: { title: "Planifier un trajet", body: "Mettez un bus et son équipe sur la route, vers l'école ou vers la maison." },
    },
    already: "Déjà fait.",
    arrival: "Arrivée",
    arrive: "Votre vue d'ensemble garde cette liste sous Pour commencer, coche chaque étape une fois faite, et vous mène directement là où elle se fait.",
    action: "Ouvrir BusIn",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: [
      "Les étudiants peuvent demander un abonnement dès qu'un semestre est ouvert et que la facturation est configurée.",
      "Un doute sur une page ? Chacune a un bouton Aide, avec des exemples.",
    ],
    footer: (school: string) => [
      `Vous recevez ce message car vous avez ouvert BusIn pour la première fois en tant qu'administrateur de ${school}. Il n'est envoyé qu'une fois.`,
      BRAND.fr,
    ],
  },
} as const;

/** 2: the first sign-in of a school administrator. */
export function renderAdminWelcome(input: AdminWelcomeEmail): Rendered {
  const t = W[input.locale];
  const { school, locale, timeZone } = input;
  const first = input.name?.trim().split(/\s+/)[0] || null;
  const done = new Set(input.done ?? []);
  const left = SETUP.filter((k) => !done.has(k)).length;
  if (left === 0) throw new Error("nothing left to set up: no welcome to send");
  const steps: Part[][] = SETUP.map((k) => [{ strong: t.steps[k].title }, `. ${t.steps[k].body}`, ...(done.has(k) ? [` ${t.already}`] : [])]);
  const url = portalLink(input.portalUrl, "/");
  const subject = t.subject(school);
  const headline = t.headline(first, school);
  const fields = [
    { label: t.signedInAs, value: input.email, wide: true },
    { label: t.since, value: formatDate(input.signedInAt, locale, timeZone), nowrap: true },
    { label: t.progress, value: t.progressValue(done.size) },
  ];

  const html = layout({
    locale,
    title: subject,
    preheader: t.preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline, lead: t.lead(left), pattern: "route" },
    chapters: [
      chapter(t.start, text(t.intro(school)) + text(t.what, { last: true })),
      chapter(t.ticket, pass({ title: t.pass, badge: t.badge, fromLabel: t.from, from: t.you, toLabel: t.to, to: school, fields })),
      chapter(t.route, wayThere(steps)),
      chapter(t.arrival, text(t.arrive, { size: 17 }) + action(t.action, url, t.fallback), true),
    ],
    notes: t.note,
    footer: [...t.footer(school)],
  });

  const txt = [
    headline,
    t.lead(left),
    "",
    t.start,
    plain(t.intro(school)),
    t.what,
    "",
    t.ticket,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    t.route,
    ...steps.map((s, i) => `${i + 1}. ${plain(s)}`),
    "",
    t.arrival,
    t.arrive,
    `${t.action}: ${url}`,
    "",
    ...t.note,
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader: t.preheader, html, text: txt };
}

// ---------------------------------------------------------------- 17: requests waiting

export type WaitingKey = "subscriptions" | "payments" | "students" | "staff";
const WAITING: readonly WaitingKey[] = ["subscriptions", "payments", "students", "staff"];
// Where each list lives in the portal, as the overview and People link to it.
const WAITING_PATH: Record<WaitingKey, string> = {
  subscriptions: "/subscriptions",
  payments: "/subscriptions?status=approved&payments=1",
  students: "/people?role=verify",
  staff: "/people?role=verify",
};

export type RequestsWaitingEmail = {
  locale: EmailLocale;
  school: string;
  /** The day of the summary. */
  on: string | Date;
  timeZone: string;
  /**
   * What waits, counted as the portal counts it. subscriptions: pending subscriptions. payments: later parts of approved
   * subscriptions with a receipt to check or past their date (only schools with installments have any). students:
   * students who asked to join without the school's email (role student, status pending, join_requested_at set).
   * staff: staff access requests (admin_staff_requests). A zero or missing count is left out.
   */
  counts: Partial<Record<WaitingKey, number>>;
  /** When the oldest pending subscription was sent, if any. */
  oldestSubscriptionAt?: string | Date | null;
  portalUrl: string;
  assetBase: string;
};

const R = {
  en: {
    subject: (n: number, school: string) => (n === 1 ? `1 request is waiting at ${school}` : `${n} requests are waiting at ${school}`),
    tag: "Daily summary",
    headline: (n: number) => (n === 1 ? "One request is waiting for you" : `${n} requests are waiting for you`),
    lead: (school: string, day: string) => `What waits at ${school} on ${day}.`,
    labels: { subscriptions: "Subscriptions to review", payments: "Parts to check or late", students: "Students to verify", staff: "Staff access requests" },
    short: {
      subscriptions: (n: number) => (n === 1 ? "1 subscription to review" : `${n} subscriptions to review`),
      payments: (n: number) => (n === 1 ? "1 part to check or late" : `${n} parts to check or late`),
      students: (n: number) => (n === 1 ? "1 student to verify" : `${n} students to verify`),
      staff: (n: number) => (n === 1 ? "1 staff access request" : `${n} staff access requests`),
    },
    open: "Open",
    what: {
      subscriptions: "students who sent a payment proof and wait to board.",
      payments: "later parts of subscriptions paid in installments, with a receipt to check or past their date.",
      students: "students without your school email who asked to join. Check that each one is really your student.",
      staff: "people who asked for staff access in the ops app.",
    },
    waiting: "Waiting for you",
    who: "Who is waiting",
    oldest: (day: string) => `The oldest subscription has waited since ${day}. Students can board only once you approve it.`,
    arrival: "Arrival",
    arrive: "Each list is in the portal, oldest first. A decision with a reason is shown to the person it concerns.",
    action: "Review requests",
    fallback: "Button not working? Open",
    note: ["The counts are for your school only, taken when this email was sent. Someone else may have decided since."],
    footer: (school: string) => [
      `You receive this summary as an administrator of ${school}, only on days when something is waiting.`,
      "To stop these summaries, use the unsubscribe link your email app shows next to the sender.",
      BRAND.en,
    ],
  },
  fr: {
    subject: (n: number, school: string) => (n === 1 ? `1 demande attend chez ${school}` : `${n} demandes attendent chez ${school}`),
    tag: "Résumé du jour",
    headline: (n: number) => (n === 1 ? "Une demande vous attend" : `${n} demandes vous attendent`),
    lead: (school: string, day: string) => `Ce qui attend chez ${school} le ${day}.`,
    labels: { subscriptions: "Abonnements à examiner", payments: "Tranches à vérifier ou en retard", students: "Étudiants à vérifier", staff: "Demandes d'accès du personnel" },
    short: {
      subscriptions: (n: number) => (n === 1 ? "1 abonnement à examiner" : `${n} abonnements à examiner`),
      payments: (n: number) => (n === 1 ? "1 tranche à vérifier ou en retard" : `${n} tranches à vérifier ou en retard`),
      students: (n: number) => (n === 1 ? "1 étudiant à vérifier" : `${n} étudiants à vérifier`),
      staff: (n: number) => (n === 1 ? "1 demande d'accès du personnel" : `${n} demandes d'accès du personnel`),
    },
    open: "Ouvrir",
    what: {
      subscriptions: "des étudiants qui ont envoyé une preuve de paiement et attendent de monter à bord.",
      payments: "les tranches suivantes des abonnements payés en plusieurs fois, avec un reçu à vérifier ou en retard.",
      students: "des étudiants sans e-mail de votre école qui ont demandé à rejoindre. Vérifiez que chacun est bien votre étudiant.",
      staff: "des personnes qui ont demandé l'accès du personnel dans l'app ops.",
    },
    waiting: "Ce qui vous attend",
    who: "Qui attend",
    oldest: (day: string) => `Le plus ancien abonnement attend depuis le ${day}. L'étudiant ne monte à bord qu'une fois l'abonnement approuvé.`,
    arrival: "Arrivée",
    arrive: "Chaque liste est dans le portail, la plus ancienne demande en premier. Une décision avec un motif est montrée à la personne concernée.",
    action: "Examiner les demandes",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: ["Les chiffres ne concernent que votre école, pris à l'envoi de cet e-mail. Quelqu'un d'autre a pu décider depuis."],
    footer: (school: string) => [
      `Vous recevez ce résumé en tant qu'administrateur de ${school}, seulement les jours où quelque chose attend.`,
      "Pour ne plus recevoir ces résumés, utilisez le lien de désabonnement que votre messagerie affiche près de l'expéditeur.",
      BRAND.fr,
    ],
  },
} as const;

/** 17: the daily summary of what waits. Throws when nothing waits: then nothing is sent. */
export function renderRequestsWaiting(input: RequestsWaitingEmail): Rendered {
  const t = R[input.locale];
  const { school, locale, timeZone } = input;
  const present = WAITING.filter((k) => {
    const n = input.counts[k] ?? 0;
    if (!Number.isInteger(n) || n < 0) throw new Error("invalid count");
    return n > 0;
  });
  if (!present.length) throw new Error("nothing is waiting: no summary to send");
  const n = (k: WaitingKey) => input.counts[k] ?? 0;
  const total = present.reduce((sum, k) => sum + n(k), 0);
  const day = formatDate(input.on, locale, timeZone);
  const subject = t.subject(total, school);
  const preheader = `${present.map((k) => t.short[k](n(k))).join(", ")}.`;
  const links = Object.fromEntries(present.map((k) => [k, portalLink(input.portalUrl, WAITING_PATH[k])])) as Record<WaitingKey, string>;
  const url = links[present[0]];
  const oldest = n("subscriptions") > 0 && input.oldestSubscriptionAt ? t.oldest(formatDate(input.oldestSubscriptionAt, locale, timeZone)) : null;
  const whoItems: Part[][] = present.map((k) => [{ strong: t.labels[k] }, `: ${t.what[k]}`]);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: t.headline(total), lead: t.lead(school, day), pattern: "rise" },
    chapters: [
      chapter(t.waiting, figures(present.map((k) => ({ value: formatNumber(n(k), locale), label: t.labels[k], href: links[k], linkLabel: t.open })))),
      chapter(t.who, bullets(whoItems) + (oldest ? gap + text(oldest, { last: true }) : "")),
      chapter(t.arrival, text(t.arrive, { size: 17 }) + action(t.action, url, t.fallback), true),
    ],
    notes: t.note,
    footer: [...t.footer(school)],
  });

  const txt = [
    t.headline(total),
    t.lead(school, day),
    "",
    t.waiting,
    ...present.map((k) => `- ${t.labels[k]}: ${formatNumber(n(k), locale)} (${links[k]})`),
    "",
    t.who,
    ...whoItems.map((w) => `- ${plain(w)}`),
    ...(oldest ? [oldest] : []),
    "",
    t.arrival,
    t.arrive,
    `${t.action}: ${url}`,
    "",
    ...t.note,
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------------------------------------------------------------- 18: the month

export type MonthlySummaryEmail = {
  locale: EmailLocale;
  school: string;
  /** Any moment in the month summed up; its month is read in the school's time zone. */
  month: string | Date;
  timeZone: string;
  /** Boardings scanned in the month. */
  boardings: number;
  /** Boardings of the month before, to compare; leave out when there was none. */
  boardingsBefore?: number | null;
  /** Trips that ran to the end (status completed). */
  trips: number;
  /** Students with an approved subscription that covered some of the month. */
  riders: number;
  /** Subscriptions approved in the month. */
  approved: number;
  /**
   * The amounts the school checked in the month (subscriptions approved, and later parts marked paid), in XAF. Students
   * pay the school directly; this is what the school confirmed, not money BusIn holds. Leave out to hide.
   */
  checkedXaf?: number | null;
  /** The stop with the most boardings in the month. */
  busiestStop?: { name: string; boardings: number } | null;
  /** The open semester, when it ends within the next month or so: the sender decides. */
  semester?: { name: string; endsOn: string | Date } | null;
  portalUrl: string;
  assetBase: string;
};

const M = {
  en: {
    subject: (month: string, school: string) => `Your ${month} with BusIn at ${school}`,
    preheader: (b: string, trips: string, riders: string) => `${b} boardings, ${trips} trips run and ${riders} students riding.`,
    tag: "Monthly summary",
    headline: (month: string, school: string) => `${month} at ${school}`,
    lead: {
      up: (b: string, pct: number, before: string) => `${b} boardings, ${pct}% more than in ${before}.`,
      down: (b: string, pct: number, before: string) => `${b} boardings, ${pct}% fewer than in ${before}.`,
      same: (b: string, before: string) => `${b} boardings, as many as in ${before}.`,
      plain: (b: string) => `${b} boardings over the month.`,
    },
    figures: "The month in figures",
    labels: { boardings: "Boardings", trips: "Trips run", riders: "Students riding", approved: "Subscriptions approved", checked: "Payments checked" },
    checkedHint: "Payments checked: the subscriptions approved and the parts marked paid this month, as your school confirmed them.",
    stop: "Where they boarded",
    busiest: (stop: string, n: string): Part[] => [{ strong: stop }, ` was the busiest stop, with ${n} boardings.`],
    insights: "Insights shows how full the bus gets at each stop and each departure.",
    ahead: "Coming up",
    ends: (semester: string, day: string): Part[] => [{ strong: semester }, ` ends on ${day}, and its subscriptions expire with it. Open the next semester in time, so students can subscribe again.`],
    arrival: "Arrival",
    arrive: "The detail, stop by stop, is in Insights.",
    action: "Open Insights",
    fallback: "Button not working? Open",
    note: (month: string) => [`The figures are for your school only, for ${month}, in your school's time zone.`],
    footer: (school: string) => [
      `You receive this summary once a month as an administrator of ${school}.`,
      "To stop these summaries, use the unsubscribe link your email app shows next to the sender.",
      BRAND.en,
    ],
  },
  fr: {
    subject: (month: string, school: string) => `Votre mois de ${month} avec BusIn chez ${school}`,
    preheader: (b: string, trips: string, riders: string) => `${b} embarquements, ${trips} trajets effectués et ${riders} étudiants abonnés.`,
    tag: "Résumé du mois",
    headline: (month: string, school: string) => `${month.charAt(0).toUpperCase()}${month.slice(1)} chez ${school}`,
    lead: {
      up: (b: string, pct: number, before: string) => `${b} embarquements, ${pct} % de plus qu'en ${before}.`,
      down: (b: string, pct: number, before: string) => `${b} embarquements, ${pct} % de moins qu'en ${before}.`,
      same: (b: string, before: string) => `${b} embarquements, autant qu'en ${before}.`,
      plain: (b: string) => `${b} embarquements sur le mois.`,
    },
    figures: "Le mois en chiffres",
    labels: { boardings: "Embarquements", trips: "Trajets effectués", riders: "Étudiants abonnés", approved: "Abonnements approuvés", checked: "Paiements vérifiés" },
    checkedHint: "Paiements vérifiés : les abonnements approuvés et les tranches marquées payées ce mois-ci, tels que votre école les a confirmés.",
    stop: "Où ils sont montés",
    busiest: (stop: string, n: string): Part[] => [{ strong: stop }, ` a été l'arrêt le plus fréquenté, avec ${n} embarquements.`],
    insights: "Les analyses montrent le remplissage du bus à chaque arrêt et à chaque départ.",
    ahead: "À venir",
    ends: (semester: string, day: string): Part[] => [
      { strong: semester },
      ` se termine le ${day}, et ses abonnements expirent avec lui. Ouvrez le semestre suivant à temps pour que les étudiants puissent se réabonner.`,
    ],
    arrival: "Arrivée",
    arrive: "Le détail, arrêt par arrêt, est dans les analyses.",
    action: "Ouvrir les analyses",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: (month: string) => [`Les chiffres ne concernent que votre école, pour ${month}, dans le fuseau horaire de votre école.`],
    footer: (school: string) => [
      `Vous recevez ce résumé une fois par mois en tant qu'administrateur de ${school}.`,
      "Pour ne plus recevoir ces résumés, utilisez le lien de désabonnement que votre messagerie affiche près de l'expéditeur.",
      BRAND.fr,
    ],
  },
} as const;

function monthName(value: string | Date, locale: EmailLocale, timeZone: string, offset = 0): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("invalid date");
  // The month in the school's time zone, then moved by whole months from its middle so no day overflows.
  const [y, m] = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone }).format(date).split("-").map(Number);
  const mid = new Date(Date.UTC(y, m - 1 + offset, 15, 12));
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(mid);
}

/** 18: the month's summary for a school's administrators. */
export function renderMonthlySummary(input: MonthlySummaryEmail): Rendered {
  const t = M[input.locale];
  const { school, locale, timeZone } = input;
  for (const n of [input.boardings, input.trips, input.riders, input.approved]) if (!Number.isInteger(n) || n < 0) throw new Error("invalid count");
  const month = monthName(input.month, locale, timeZone);
  const before = monthName(input.month, locale, timeZone, -1);
  const num = (n: number) => formatNumber(n, locale);
  const b = num(input.boardings);
  const prev = input.boardingsBefore ?? 0;
  let lead: string;
  if (prev > 0) {
    const pct = Math.round((Math.abs(input.boardings - prev) / prev) * 100);
    lead = pct === 0 ? t.lead.same(b, before) : input.boardings > prev ? t.lead.up(b, pct, before) : t.lead.down(b, pct, before);
  } else lead = t.lead.plain(b);
  const subject = t.subject(month, school);
  const preheader = t.preheader(b, num(input.trips), num(input.riders));
  const url = portalLink(input.portalUrl, "/insights");
  const figs: Figure[] = [
    { value: b, label: t.labels.boardings },
    { value: num(input.trips), label: t.labels.trips },
    { value: num(input.riders), label: t.labels.riders },
    { value: num(input.approved), label: t.labels.approved },
  ];
  const checked = input.checkedXaf != null && input.checkedXaf > 0 ? formatXaf(input.checkedXaf, locale) : null;
  if (checked) figs.push({ value: checked, label: t.labels.checked });
  const stop = input.busiestStop && input.busiestStop.boardings > 0 ? t.busiest(input.busiestStop.name, num(input.busiestStop.boardings)) : null;
  const ends = input.semester ? t.ends(input.semester.name, formatDate(input.semester.endsOn, locale, timeZone)) : null;
  const headline = t.headline(month, school);

  const chapters = [
    chapter(t.figures, figures(figs) + (checked ? gap + text(t.checkedHint, { size: 13, muted: true, last: true }) : "")),
    ...(stop ? [chapter(t.stop, text(stop) + text(t.insights, { muted: true, last: true }))] : []),
    ...(ends ? [chapter(t.ahead, text(ends, { last: true }))] : []),
    chapter(t.arrival, text(t.arrive, { size: 17 }) + action(t.action, url, t.fallback), true),
  ];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline, lead, pattern: "rise" },
    chapters,
    notes: t.note(month),
    footer: [...t.footer(school)],
  });

  const txt = [
    headline,
    lead,
    "",
    t.figures,
    ...figs.map((f) => `- ${f.label}: ${f.value}`),
    ...(checked ? [t.checkedHint] : []),
    ...(stop ? ["", t.stop, plain(stop), t.insights] : []),
    ...(ends ? ["", t.ahead, plain(ends)] : []),
    "",
    t.arrival,
    t.arrive,
    `${t.action}: ${url}`,
    "",
    ...t.note(month),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------------------------------------------------------------- 20: an administrator added or removed

/**
 * added: an invitation as administrator was accepted (invite.applied or invite.accepted), or a staff member was made an
 * administrator (user.role_changed). removed: made staff (user.role_changed), suspended, or the account deleted.
 */
export type AdminChange =
  | { kind: "added"; how: "invite" | "role" }
  | { kind: "removed"; how: "role" | "suspended" | "deleted" };

export type AdminChangedEmail = {
  locale: EmailLocale;
  school: string;
  change: AdminChange;
  /** The administrator who was added or removed. */
  person: { name: string; email: string };
  /** Who made the change: the administrator's name; null when BusIn did (a new school) or for a deleted account. */
  by?: string | null;
  at: string | Date;
  timeZone: string;
  portalUrl: string;
  assetBase: string;
};

const A = {
  en: {
    subject: { added: (p: string, s: string) => `${p} is now an administrator of ${s}`, removed: (p: string, s: string) => `${p} is no longer an administrator of ${s}` },
    preheader: (s: string) => `A security notice to the administrators of ${s}. Nothing to do if you expected it.`,
    tag: "Security",
    headline: { added: "New administrator access", removed: "Administrator access removed" },
    lead: { added: (s: string) => `Someone can now run ${s} in the portal.`, removed: (s: string) => `Someone can no longer run ${s} in the portal.` },
    happened: "What happened",
    story: {
      invite: (p: string, by: string | null, s: string, when: string): Part[] => [{ strong: p }, ` accepted an invitation from ${by ?? "BusIn"} and became an administrator of ${s} on ${when}.`],
      roleAdded: (p: string, by: string | null, s: string, when: string): Part[] => [{ strong: by ?? "An administrator" }, " made ", { strong: p }, `, a member of the staff, an administrator of ${s} on ${when}.`],
      roleRemoved: (p: string, by: string | null, _s: string, when: string): Part[] => [{ strong: by ?? "An administrator" }, " changed the role of ", { strong: p }, ` from administrator to staff on ${when}.`],
      suspended: (p: string, by: string | null, _s: string, when: string): Part[] => [{ strong: by ?? "An administrator" }, " suspended the account of ", { strong: p }, ` on ${when}. It can no longer sign in.`],
      deleted: (p: string, _by: string | null, _s: string, when: string): Part[] => ["The account of ", { strong: p }, ` was deleted on ${when}, as they asked.`],
    },
    ticket: "The access",
    pass: "Administrator access",
    badge: { added: "Added", removed: "Removed" },
    before: "Before",
    now: "Now",
    roles: { invited: "Invited", staff: "Staff", admin: "Administrator", suspended: "Suspended", deleted: "Deleted account" },
    person: "Person",
    school: "School",
    email: "Email",
    by: "Changed by",
    when: "When",
    meaning: "What it means",
    means: {
      added: [
        "They review subscriptions and manage people, stops, buses, trips and billing.",
        "They can change the role of other administrators, or suspend them.",
      ],
      removed: ["They can no longer open the portal of your school.", "What they did stays in the school's history."],
    },
    selfDeleted: "Themselves",
    arrival: "Expected it?",
    arrive: "If you did, there is nothing to do. If not, check who administers your school, then change the role or suspend the account in People.",
    action: "Check the administrators",
    fallback: "Button not working? Open",
    note: (s: string) => [
      `Every administrator of ${s} is told when one is added or removed, apart from the one who made the change.`,
      "BusIn never asks for a password: you sign in with Google.",
    ],
    footer: (s: string) => [`You received this because you are an administrator of ${s}.`, BRAND.en],
  },
  fr: {
    subject: { added: (p: string, s: string) => `${p} administre désormais ${s}`, removed: (p: string, s: string) => `${p} n'administre plus ${s}` },
    preheader: (s: string) => `Un avis de sécurité aux administrateurs de ${s}. Rien à faire si vous étiez au courant.`,
    tag: "Sécurité",
    headline: { added: "Nouvel accès administrateur", removed: "Accès administrateur retiré" },
    lead: {
      added: (s: string) => `Une personne de plus peut gérer ${s} dans le portail.`,
      removed: (s: string) => `Une personne ne peut plus gérer ${s} dans le portail.`,
    },
    happened: "Ce qui s'est passé",
    story: {
      invite: (p: string, by: string | null, s: string, when: string): Part[] => [{ strong: p }, ` a accepté une invitation de ${by ?? "BusIn"} et administre ${s} depuis le ${when}.`],
      roleAdded: (p: string, by: string | null, s: string, when: string): Part[] => [{ strong: by ?? "Un administrateur" }, " a fait de ", { strong: p }, `, membre du personnel, un administrateur de ${s} le ${when}.`],
      roleRemoved: (p: string, by: string | null, _s: string, when: string): Part[] => [{ strong: by ?? "Un administrateur" }, " a changé le rôle de ", { strong: p }, ` d'administrateur à personnel le ${when}.`],
      suspended: (p: string, by: string | null, _s: string, when: string): Part[] => [{ strong: by ?? "Un administrateur" }, " a suspendu le compte de ", { strong: p }, ` le ${when}. Il ne peut plus se connecter.`],
      deleted: (p: string, _by: string | null, _s: string, when: string): Part[] => ["Le compte de ", { strong: p }, ` a été supprimé le ${when}, à sa demande.`],
    },
    ticket: "L'accès",
    pass: "Accès administrateur",
    badge: { added: "Ajouté", removed: "Retiré" },
    before: "Avant",
    now: "Maintenant",
    roles: { invited: "Invitation", staff: "Personnel", admin: "Administrateur", suspended: "Suspendu", deleted: "Compte supprimé" },
    person: "Personne",
    school: "École",
    email: "E-mail",
    by: "Modifié par",
    when: "Quand",
    meaning: "Ce que cela change",
    means: {
      added: [
        "Cette personne examine les abonnements et gère les personnes, les arrêts, les bus, les trajets et la facturation.",
        "Elle peut changer le rôle des autres administrateurs, ou les suspendre.",
      ],
      removed: ["Cette personne ne peut plus ouvrir le portail de votre école.", "Ce qu'elle a fait reste dans l'historique de l'école."],
    },
    selfDeleted: "Elle-même",
    arrival: "Vous étiez au courant ?",
    arrive: "Si oui, il n'y a rien à faire. Sinon, vérifiez qui administre votre école, puis changez le rôle ou suspendez le compte dans Personnes.",
    action: "Vérifier les administrateurs",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: (s: string) => [
      `Chaque administrateur de ${s} est prévenu quand un administrateur est ajouté ou retiré, sauf celui qui a fait le changement.`,
      "BusIn ne demande jamais de mot de passe : vous vous connectez avec Google.",
    ],
    footer: (s: string) => [`Vous recevez ce message car vous êtes administrateur de ${s}.`, BRAND.fr],
  },
} as const;

/** 20: a security notice when an administrator is added or removed. */
export function renderAdminChanged(input: AdminChangedEmail): Rendered {
  const t = A[input.locale];
  const { school, locale, timeZone, change } = input;
  const name = input.person.name.trim() || input.person.email;
  const by = input.by?.trim() || null;
  const when = formatDateTime(input.at, locale, timeZone);
  const day = formatDate(input.at, locale, timeZone);
  const story =
    change.kind === "added"
      ? (change.how === "invite" ? t.story.invite : t.story.roleAdded)(name, by, school, day)
      : (change.how === "role" ? t.story.roleRemoved : change.how === "suspended" ? t.story.suspended : t.story.deleted)(name, by, school, day);
  const from = change.kind === "added" ? (change.how === "invite" ? t.roles.invited : t.roles.staff) : t.roles.admin;
  const to = change.kind === "added" ? t.roles.admin : change.how === "role" ? t.roles.staff : change.how === "suspended" ? t.roles.suspended : t.roles.deleted;
  const changedBy = change.kind === "removed" && change.how === "deleted" ? t.selfDeleted : by ?? "BusIn";
  const subject = t.subject[change.kind](name, school);
  const preheader = t.preheader(school);
  const url = portalLink(input.portalUrl, "/people?role=admin");
  // Roles go in the fields: a long single word (Administrator, Administrateur) does not fit the big From and To.
  const fields = [
    { label: t.before, value: from },
    { label: t.now, value: to },
    { label: t.email, value: input.person.email, wide: true },
    { label: t.by, value: changedBy },
    { label: t.when, value: when },
  ];
  const means = t.means[change.kind];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: t.headline[change.kind], lead: t.lead[change.kind](school), pattern: "frame" },
    chapters: [
      chapter(t.happened, text(story, { last: true })),
      chapter(t.ticket, pass({ title: t.pass, badge: t.badge[change.kind], fromLabel: t.person, from: name, toLabel: t.school, to: school, fields, voided: change.kind === "removed" })),
      chapter(t.meaning, bullets([...means])),
      chapter(t.arrival, text(t.arrive, { size: 17 }) + action(t.action, url, t.fallback), true),
    ],
    notes: t.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    t.headline[change.kind],
    t.lead[change.kind](school),
    "",
    t.happened,
    plain(story),
    "",
    t.ticket,
    `${t.person}: ${name}`,
    `${t.school}: ${school}`,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    t.meaning,
    ...means.map((m) => `- ${m}`),
    "",
    t.arrival,
    t.arrive,
    `${t.action}: ${url}`,
    "",
    ...t.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

