// "Your account was deleted" (docs/emails.md, email 34; ADR 0028). Sent by the nightly deletion job once an account is
// erased. The address is erased with the account, so the job reads it first and sends this right after the erasure;
// nothing keeps the address for later. This is the last email BusIn sends to it.
// Told as a trip that ends: what happened, the ticket closed, what is gone, what the school keeps, coming back.

import { bullets, chapter, layout, pass, text } from "./layout.ts";
import { type EmailLocale, formatDate, formatShortDate, type Part, plain, type Rendered } from "./theme.ts";

export type AccountDeletedEmail = {
  locale: EmailLocale;
  school: string;
  role: "student" | "staff" | "admin";
  /** "self": they asked in an app or the portal. "busin": BusIn scheduled it after confirming with them by email. */
  askedBy: "self" | "busin";
  requestedAt: string | Date;
  erasedAt: string | Date;
  /** The school's time zone, for the dates. */
  timeZone: string;
  assetBase: string;
};

const T = {
  en: {
    subject: "Your BusIn account is deleted",
    preheader: (erased: string, school: string) => `Erased on ${erased}, as asked. ${school} keeps its records without your name.`,
    tag: "Account",
    headline: "Your BusIn account is deleted",
    lead: (erased: string) => `Erased on ${erased}, at the end of the seven days to change your mind.`,
    happened: "What happened",
    asked: {
      self: (asked: string, erased: string) => `You asked to delete your BusIn account on ${asked}. The seven days to change your mind have passed, so we erased it on ${erased}.`,
      busin: (asked: string, erased: string) =>
        `On ${asked} you confirmed with BusIn, by email, that your account should be deleted. The seven days to change your mind have passed, so we erased it on ${erased}.`,
    },
    ticket: "Your ticket, closed",
    pass: "BusIn account",
    badge: "Deleted",
    from: "Asked",
    to: "Erased",
    school: "School",
    role: "Role",
    roles: { student: "Student", staff: "Staff", admin: "Administrator" },
    gone: "What is gone",
    goneItems: {
      common: ["Your name, email address and phone number", "Your picture", "Your devices and notification settings", "Your requests and invitations"],
      student: ["Your student number and home area", "The receipt photos you sent"],
    },
    kept: "What the school keeps",
    keptLead: (school: string) => `${school} keeps its records, without your name, so that its history and totals stay right:`,
    keptItems: {
      student: ["Your subscriptions and payments: amounts, dates and statuses", "Your boardings"],
      staff: ["The trips you ran", "The boardings you scanned"],
      admin: ["What you did in the portal, in the school's history"],
    },
    keptEnd: [`Where you appeared, it now reads `, { strong: "Deleted account" }, `.`] as Part[],
    back: "Coming back",
    backText: "You can sign up again at any time with the same Google account. It starts as a new, empty account.",
    note: (school: string) => [
      `Did not ask for this? Contact ${school} as soon as you can.`,
      "This is the last email BusIn sends to this address. It is no longer stored.",
    ],
    footer: (school: string) => [`You received this because this address had a BusIn account at ${school}.`, "BusIn, campus bus subscriptions and tracking."],
  },
  fr: {
    subject: "Votre compte BusIn est supprimé",
    preheader: (erased: string, school: string) => `Effacé le ${erased}, comme demandé. ${school} garde ses registres sans votre nom.`,
    tag: "Compte",
    headline: "Votre compte BusIn est supprimé",
    lead: (erased: string) => `Effacé le ${erased}, au bout des sept jours pour changer d'avis.`,
    happened: "Ce qui s'est passé",
    asked: {
      self: (asked: string, erased: string) =>
        `Vous avez demandé la suppression de votre compte BusIn le ${asked}. Les sept jours pour changer d'avis sont passés : nous l'avons effacé le ${erased}.`,
      busin: (asked: string, erased: string) =>
        `Le ${asked}, vous avez confirmé à BusIn, par e-mail, que votre compte devait être supprimé. Les sept jours pour changer d'avis sont passés : nous l'avons effacé le ${erased}.`,
    },
    ticket: "Votre billet, clos",
    pass: "Compte BusIn",
    badge: "Supprimé",
    from: "Demandé",
    to: "Effacé",
    school: "École",
    role: "Rôle",
    roles: { student: "Étudiant", staff: "Personnel", admin: "Administrateur" },
    gone: "Ce qui est effacé",
    goneItems: {
      common: ["Votre nom, votre adresse e-mail et votre numéro de téléphone", "Votre photo", "Vos appareils et vos réglages de notifications", "Vos demandes et invitations"],
      student: ["Votre matricule et votre quartier", "Les photos de reçus envoyées"],
    },
    kept: "Ce que l'école garde",
    keptLead: (school: string) => `${school} garde ses registres, sans votre nom, pour que son historique et ses totaux restent justes :`,
    keptItems: {
      student: ["Vos abonnements et paiements : montants, dates et statuts", "Vos montées dans le bus"],
      staff: ["Les trajets que vous avez faits", "Les montées que vous avez scannées"],
      admin: ["Ce que vous avez fait dans le portail, dans l'historique de l'école"],
    },
    keptEnd: [`Là où vous apparaissiez, on lit désormais `, { strong: "Compte supprimé" }, `.`] as Part[],
    back: "Pour revenir",
    backText: "Vous pouvez vous réinscrire quand vous voulez avec le même compte Google. Ce sera un nouveau compte, vide.",
    note: (school: string) => [
      `Vous n'avez rien demandé ? Contactez ${school} au plus vite.`,
      "C'est le dernier e-mail que BusIn envoie à cette adresse. Elle n'est plus conservée.",
    ],
    footer: (school: string) => [`Vous recevez ce message car cette adresse avait un compte BusIn chez ${school}.`, "BusIn, abonnements et suivi des bus de campus."],
  },
} as const;

export function renderAccountDeleted(input: AccountDeletedEmail): Rendered {
  const t = T[input.locale];
  const { school, role, locale, timeZone } = input;
  const asked = formatDate(input.requestedAt, locale, timeZone);
  const erased = formatDate(input.erasedAt, locale, timeZone);
  const gone = [...t.goneItems.common, ...(role === "student" ? t.goneItems.student : [])];
  const kept = t.keptItems[role];
  const happened = t.asked[input.askedBy](asked, erased);
  const fields = [
    { label: t.school, value: school },
    { label: t.role, value: t.roles[role] },
  ];

  const html = layout({
    locale,
    title: t.subject,
    preheader: t.preheader(erased, school),
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: t.headline, lead: t.lead(erased), pattern: "frame" },
    chapters: [
      chapter(t.happened, text(happened, { last: true })),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: t.badge,
          fromLabel: t.from,
          from: formatShortDate(input.requestedAt, locale, timeZone),
          toLabel: t.to,
          to: formatShortDate(input.erasedAt, locale, timeZone),
          fields,
          voided: true,
        }),
      ),
      chapter(t.gone, bullets(gone)),
      chapter(t.kept, text(t.keptLead(school)) + bullets(kept) + `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>` + text(t.keptEnd, { last: true })),
      chapter(t.back, text(t.backText, { size: 17, last: true }), true),
    ],
    notes: t.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    t.headline,
    t.lead(erased),
    "",
    t.happened,
    happened,
    "",
    t.gone,
    ...gone.map((g) => `- ${g}`),
    "",
    t.kept,
    t.keptLead(school),
    ...kept.map((k) => `- ${k}`),
    plain(t.keptEnd),
    "",
    t.back,
    t.backText,
    "",
    ...t.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject: t.subject, preheader: t.preheader(erased, school), html, text: txt };
}
