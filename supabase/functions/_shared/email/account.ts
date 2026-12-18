// The two account deletion emails (ADR 0028), told as a trip, with the frame pattern:
//   33 "Your account will be deleted": sent when the deletion is asked (by the person, or scheduled by BusIn after
//      confirming with them by email). What will go, what the school keeps, and how to change their mind in time.
//   34 "Your account was deleted": sent by the nightly deletion job once the account is erased. The address is erased
//      with the account, so the job reads it first and sends this right after the erasure; nothing keeps the address
//      for later. It is the last email BusIn sends to it.

import { action, bullets, calendar, chapter, layout, steps, text } from "./layout.ts";
import { dateParts, type EmailLocale, formatDate, formatShortDate, type Part, plain, type Rendered } from "./theme.ts";

type Role = "student" | "staff" | "admin";

type Common = {
  locale: EmailLocale;
  school: string;
  role: Role;
  /** "self": they asked in an app or the portal. "busin": BusIn scheduled it after confirming with them by email. */
  askedBy: "self" | "busin";
  requestedAt: string | Date;
  /** The school's time zone, for the dates. */
  timeZone: string;
  assetBase: string;
};

export type DeletionRequestedEmail = Common & {
  /** When the nightly job erases it (profiles.deletion_due_at). */
  dueAt: string | Date;
  /**
   * Where they cancel: the student web app's or the portal's profile page. Staff cancel in the ops app, which has no
   * web address: leave it out and the email says where instead.
   */
  cancelUrl?: string | null;
};

export type AccountDeletedEmail = Common & { erasedAt: string | Date };

const T = {
  en: {
    tag: "Account",
    gone: {
      common: ["Your name, email address and phone number", "Your picture", "Your devices and notification settings", "Your requests and invitations"],
      student: ["Your student number and home area", "The receipt photos you sent"],
    },
    keptLead: (school: string) => `${school} keeps its records, without your name, so that its history and totals stay right:`,
    kept: {
      student: ["Your subscriptions and payments: amounts, dates and statuses", "Your boardings"],
      staff: ["The trips you ran", "The boardings you scanned"],
      admin: ["What you did in the portal, in the school's history"],
    },
    keptEnd: ["Where you appeared, it will read ", { strong: "Deleted account" }, "."] as Part[],
    keptEndDone: ["Where you appeared, it now reads ", { strong: "Deleted account" }, "."] as Part[],
    footer: (school: string) => [`You received this because this address has a BusIn account at ${school}.`, "BusIn, campus bus subscriptions and tracking."],
    footerDone: (school: string) => [`You received this because this address had a BusIn account at ${school}.`, "BusIn, campus bus subscriptions and tracking."],

    requested: {
      subject: (due: string) => `Your BusIn account will be deleted on ${due}`,
      preheader: (due: string) => `You can still change your mind until ${due}.`,
      headline: (due: string) => `Your account will be deleted on ${due}`,
      lead: "You have seven days to change your mind. Until then, nothing is lost.",
      happened: "What you asked",
      asked: {
        self: (asked: string, due: string) => `On ${asked} you asked to delete your BusIn account. We erase it on ${due}, seven days later.`,
        busin: (asked: string, due: string) => `On ${asked} you confirmed with BusIn, by email, that your account should be deleted. We erase it on ${due}, seven days later.`,
      },
      until: "Until then your account works as usual.",
      day: "The day",
      badge: "Scheduled",
      countdown: (days: number): Part[] =>
        days <= 0 ? ["Erased ", { strong: "today" }] : days === 1 ? ["Erased ", { strong: "tomorrow" }] : ["Erased in ", { strong: `${days} days` }],
      countdownText: (days: number) => (days <= 0 ? "Erased today" : days === 1 ? "Erased tomorrow" : `Erased in ${days} days`),
      daySub: "You can cancel it from your profile before then.",
      willGo: "What will go",
      kept: "What the school keeps",
      change: "Changed your mind?",
      cancel: {
        student: (due: string) => `Open BusIn, go to Profile and cancel the deletion before ${due}.`,
        staff: (due: string) => `Open BusIn Ops, go to Profile and cancel the deletion before ${due}.`,
        admin: (due: string) => `Open the BusIn portal, go to Profile and cancel the deletion before ${due}.`,
      },
      action: "Keep my account",
      fallback: "Button not working? Open",
      note: (school: string) => [
        `Did not ask for this? Cancel it from your profile, then contact ${school}.`,
        "After the deletion, you can sign up again with the same Google account, as a new, empty account.",
      ],
    },

    deleted: {
      subject: "Your BusIn account is deleted",
      preheader: (erased: string, school: string) => `Erased on ${erased}, as asked. ${school} keeps its records without your name.`,
      headline: "Your BusIn account is deleted",
      lead: (erased: string) => `Erased on ${erased}, at the end of the seven days to change your mind.`,
      happened: "What happened",
      asked: {
        self: (asked: string, erased: string) => `You asked to delete your BusIn account on ${asked}. The seven days to change your mind have passed, so we erased it on ${erased}.`,
        busin: (asked: string, erased: string) =>
          `On ${asked} you confirmed with BusIn, by email, that your account should be deleted. The seven days to change your mind have passed, so we erased it on ${erased}.`,
      },
      steps: "From request to deletion",
      stepAsked: "Asked",
      stepWait: "Seven days",
      stepWaitSub: "to change your mind",
      stepGone: "Deleted",
      gone: "What is gone",
      kept: "What the school keeps",
      back: "Coming back",
      backText: "You can sign up again at any time with the same Google account. It starts as a new, empty account.",
      note: (school: string) => [
        `Did not ask for this? Contact ${school} as soon as you can.`,
        "This is the last email BusIn sends to this address. It is no longer stored.",
      ],
    },
  },
  fr: {
    tag: "Compte",
    gone: {
      common: ["Votre nom, votre adresse e-mail et votre numéro de téléphone", "Votre photo", "Vos appareils et vos réglages de notifications", "Vos demandes et invitations"],
      student: ["Votre matricule et votre quartier", "Les photos de reçus envoyées"],
    },
    keptLead: (school: string) => `${school} garde ses registres, sans votre nom, pour que son historique et ses totaux restent justes :`,
    kept: {
      student: ["Vos abonnements et paiements : montants, dates et statuts", "Vos montées dans le bus"],
      staff: ["Les trajets que vous avez faits", "Les montées que vous avez scannées"],
      admin: ["Ce que vous avez fait dans le portail, dans l'historique de l'école"],
    },
    keptEnd: ["Là où vous apparaissiez, on lira ", { strong: "Compte supprimé" }, "."] as Part[],
    keptEndDone: ["Là où vous apparaissiez, on lit désormais ", { strong: "Compte supprimé" }, "."] as Part[],
    footer: (school: string) => [`Vous recevez ce message car cette adresse a un compte BusIn chez ${school}.`, "BusIn, abonnements et suivi des bus de campus."],
    footerDone: (school: string) => [`Vous recevez ce message car cette adresse avait un compte BusIn chez ${school}.`, "BusIn, abonnements et suivi des bus de campus."],

    requested: {
      subject: (due: string) => `Votre compte BusIn sera supprimé le ${due}`,
      preheader: (due: string) => `Vous pouvez encore changer d'avis jusqu'au ${due}.`,
      headline: (due: string) => `Votre compte sera supprimé le ${due}`,
      lead: "Vous avez sept jours pour changer d'avis. D'ici là, rien n'est perdu.",
      happened: "Votre demande",
      asked: {
        self: (asked: string, due: string) => `Le ${asked}, vous avez demandé la suppression de votre compte BusIn. Nous l'effaçons le ${due}, sept jours plus tard.`,
        busin: (asked: string, due: string) =>
          `Le ${asked}, vous avez confirmé à BusIn, par e-mail, que votre compte devait être supprimé. Nous l'effaçons le ${due}, sept jours plus tard.`,
      },
      until: "D'ici là, votre compte fonctionne normalement.",
      day: "Le jour J",
      badge: "Prévue",
      countdown: (days: number): Part[] =>
        days <= 0 ? ["Effacé ", { strong: "aujourd'hui" }] : days === 1 ? ["Effacé ", { strong: "demain" }] : ["Effacé dans ", { strong: `${days} jours` }],
      countdownText: (days: number) => (days <= 0 ? "Effacé aujourd'hui" : days === 1 ? "Effacé demain" : `Effacé dans ${days} jours`),
      daySub: "Vous pouvez l'annuler depuis votre profil avant cette date.",
      willGo: "Ce qui sera effacé",
      kept: "Ce que l'école garde",
      change: "Vous changez d'avis ?",
      cancel: {
        student: (due: string) => `Ouvrez BusIn, allez dans Profil et annulez la suppression avant le ${due}.`,
        staff: (due: string) => `Ouvrez BusIn Ops, allez dans Profil et annulez la suppression avant le ${due}.`,
        admin: (due: string) => `Ouvrez le portail BusIn, allez dans Profil et annulez la suppression avant le ${due}.`,
      },
      action: "Garder mon compte",
      fallback: "Le bouton ne marche pas ? Ouvrez",
      note: (school: string) => [
        `Vous n'avez rien demandé ? Annulez depuis votre profil, puis contactez ${school}.`,
        "Après la suppression, vous pourrez vous réinscrire avec le même compte Google, comme nouveau compte, vide.",
      ],
    },

    deleted: {
      subject: "Votre compte BusIn est supprimé",
      preheader: (erased: string, school: string) => `Effacé le ${erased}, comme demandé. ${school} garde ses registres sans votre nom.`,
      headline: "Votre compte BusIn est supprimé",
      lead: (erased: string) => `Effacé le ${erased}, au bout des sept jours pour changer d'avis.`,
      happened: "Ce qui s'est passé",
      asked: {
        self: (asked: string, erased: string) =>
          `Vous avez demandé la suppression de votre compte BusIn le ${asked}. Les sept jours pour changer d'avis sont passés : nous l'avons effacé le ${erased}.`,
        busin: (asked: string, erased: string) =>
          `Le ${asked}, vous avez confirmé à BusIn, par e-mail, que votre compte devait être supprimé. Les sept jours pour changer d'avis sont passés : nous l'avons effacé le ${erased}.`,
      },
      steps: "De la demande à la suppression",
      stepAsked: "Demandée",
      stepWait: "Sept jours",
      stepWaitSub: "pour changer d'avis",
      stepGone: "Supprimé",
      gone: "Ce qui est effacé",
      kept: "Ce que l'école garde",
      back: "Pour revenir",
      backText: "Vous pouvez vous réinscrire quand vous voulez avec le même compte Google. Ce sera un nouveau compte, vide.",
      note: (school: string) => [
        `Vous n'avez rien demandé ? Contactez ${school} au plus vite.`,
        "C'est le dernier e-mail que BusIn envoie à cette adresse. Elle n'est plus conservée.",
      ],
    },
  },
} as const;

const gap = `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>`;

function lists(input: Common) {
  const t = T[input.locale];
  const gone = [...t.gone.common, ...(input.role === "student" ? t.gone.student : [])];
  const kept = t.kept[input.role];
  return { gone, kept };
}

/** 33: the deletion is asked and will run in seven days. */
export function renderDeletionRequested(input: DeletionRequestedEmail): Rendered {
  const t = T[input.locale];
  const r = t.requested;
  const { school, role, locale, timeZone } = input;
  const asked = formatDate(input.requestedAt, locale, timeZone);
  const due = formatDate(input.dueAt, locale, timeZone);
  const { gone, kept } = lists(input);
  // Whole days from the request to the erasure (seven, unless BusIn scheduled it otherwise).
  const days = Math.max(0, Math.round((new Date(input.dueAt).getTime() - new Date(input.requestedAt).getTime()) / 86_400_000));
  const happened = r.asked[input.askedBy](asked, due);
  const cancel = r.cancel[role](due);
  const url = role === "staff" ? null : input.cancelUrl ?? null;

  const html = layout({
    locale,
    title: r.subject(due),
    preheader: r.preheader(due),
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: r.headline(due), lead: r.lead, pattern: "frame" },
    chapters: [
      chapter(r.happened, text(happened) + text(r.until, { last: true })),
      chapter(r.day, calendar({ ...dateParts(input.dueAt, locale, timeZone), title: r.countdown(days), sub: r.daySub, chip: { label: r.badge } })),
      chapter(r.willGo, bullets(gone)),
      chapter(r.kept, text(t.keptLead(school)) + bullets(kept) + gap + text(t.keptEnd, { last: true })),
      chapter(r.change, text(cancel, { size: 17, last: !url }) + (url ? action(r.action, url, r.fallback) : ""), true),
    ],
    notes: r.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    r.headline(due),
    r.lead,
    "",
    r.happened,
    happened,
    r.until,
    "",
    r.day,
    `${r.countdownText(days)}: ${due}.`,
    "",
    r.willGo,
    ...gone.map((g) => `- ${g}`),
    "",
    r.kept,
    t.keptLead(school),
    ...kept.map((k) => `- ${k}`),
    plain(t.keptEnd),
    "",
    r.change,
    cancel,
    ...(url ? [`${r.action}: ${url}`] : []),
    "",
    ...r.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject: r.subject(due), preheader: r.preheader(due), html, text: txt };
}

/** 34: the account is erased. */
export function renderAccountDeleted(input: AccountDeletedEmail): Rendered {
  const t = T[input.locale];
  const d = t.deleted;
  const { school, locale, timeZone } = input;
  const asked = formatDate(input.requestedAt, locale, timeZone);
  const erased = formatDate(input.erasedAt, locale, timeZone);
  const { gone, kept } = lists(input);
  const happened = d.asked[input.askedBy](asked, erased);

  const html = layout({
    locale,
    title: d.subject,
    preheader: d.preheader(erased, school),
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: d.headline, lead: d.lead(erased), pattern: "frame" },
    chapters: [
      chapter(d.happened, text(happened, { last: true })),
      chapter(
        d.steps,
        steps([
          { label: d.stepAsked, sub: formatShortDate(input.requestedAt, locale, timeZone), state: "done" },
          { label: d.stepWait, sub: d.stepWaitSub, state: "done" },
          { label: d.stepGone, sub: formatShortDate(input.erasedAt, locale, timeZone), state: "end" },
        ]),
      ),
      chapter(d.gone, bullets(gone)),
      chapter(d.kept, text(t.keptLead(school)) + bullets(kept) + gap + text(t.keptEndDone, { last: true })),
      chapter(d.back, text(d.backText, { size: 17, last: true }), true),
    ],
    notes: d.note(school),
    footer: [...t.footerDone(school)],
  });

  const txt = [
    d.headline,
    d.lead(erased),
    "",
    d.happened,
    happened,
    "",
    d.gone,
    ...gone.map((g) => `- ${g}`),
    "",
    d.kept,
    t.keptLead(school),
    ...kept.map((k) => `- ${k}`),
    plain(t.keptEndDone),
    "",
    d.back,
    d.backText,
    "",
    ...d.note(school),
    "",
    "--",
    ...t.footerDone(school),
  ].join("\n");

  return { subject: d.subject, preheader: d.preheader(erased, school), html, text: txt };
}
