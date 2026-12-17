// The student's subscription emails (docs/emails.md), told as a trip:
//   21 "Welcome to BusIn": a student's first sign-in. Pattern route.
//   23 "Your subscription is approved": with its dates and how to board. Pattern arrival.
//   24 "Your subscription was rejected": with the school's reason and how to send it again. Pattern break.
//   25 "Your subscription was stopped" (revoked) or "is back" (restored): by the school, with its reason. Break, arrival.
//   28 "Your subscription ends soon": before the semester or the month ends. Pattern pulse.
// The words follow the student app (apps/admin_web/lib/i18n/student.ts): Subscription, Request again, boarding code.
// The ticket is kept for what is a pass to board (23, 25). The welcome and the rejection show where the student stands
// on a short line of stops; the reminder shows the last day on a calendar leaf.

import { action, calendar, chapter, layout, pass, quote, steps, text, wayThere } from "./layout.ts";
import { dateParts, type EmailLocale, formatDate, formatShortDate, type Part, plain, type Rendered } from "./theme.ts";

export type SemesterName = "fall" | "spring" | "summer";

type Common = {
  locale: EmailLocale;
  school: string;
  /** The school's time zone, for the moments (sign-in, decisions). Days (YYYY-MM-DD) are shown as they are. */
  timeZone: string;
  assetBase: string;
};

/** What a subscription covers, read from subscriptions, semesters and stops. */
export type Covered = {
  semester: { name: SemesterName; year: number };
  /** subscriptions.billing_period: "month" covers one month of the semester. */
  billing: "semester" | "month";
  /** First and last day covered, YYYY-MM-DD: coalesce(period_start, semester.start_date), same for the end. */
  startsOn: string;
  endsOn: string;
  /** The stop's name. */
  stop: string;
};

export type StudentWelcomeEmail = Common & {
  firstName?: string | null;
  /** The address they signed in with. */
  email: string;
  signedUpAt: string | Date;
  /** The school's price (schools.price_xaf, billing_period, currency); left out while billing is not set. */
  price?: { amount: number; period: "semester" | "month"; currency?: string } | null;
  /** The student app's Subscription page. */
  actionUrl: string;
};

export type SubscriptionApprovedEmail = Common &
  Covered & {
    approvedAt: string | Date;
    paymentMode: "full" | "installments";
    /** subscriptions.amount_xaf, the price of the whole subscription. */
    amount?: number | null;
    currency?: string;
    /** The student app's boarding code page. */
    codeUrl: string;
  };

export type SubscriptionRejectedEmail = Common &
  Covered & {
    sentAt: string | Date;
    decidedAt: string | Date;
    /** subscriptions.review_note: required to reject, 10 to 500 characters. */
    reason: string;
    /** The student app's Subscription page, where Request again is. */
    againUrl: string;
  };

export type SubscriptionChangedEmail = Common &
  Covered & {
    /** "stopped": approved to revoked. "restored": revoked to approved again. */
    change: "stopped" | "restored";
    changedAt: string | Date;
    /** subscriptions.review_note: both need a reason, 10 to 500 characters. */
    reason: string;
    /** Restored only: when it had been stopped (the revoked event), if known. */
    stoppedAt?: string | Date | null;
    /** Stopped: the Subscription page. Restored: the boarding code page. */
    actionUrl: string;
  };

export type SubscriptionEndingEmail = Common &
  Covered & {
    /** Monthly billing: the next month they can ask for (YYYY-MM-01), or null when the semester ends with this month. */
    nextMonth?: string | null;
    /** Days from the email to the last day (0 on the day), when the sender knows it. */
    daysLeft?: number | null;
    /** The Subscription page, for the button to ask for the next month. */
    actionUrl?: string | null;
  };

const T = {
  en: {
    semesters: { fall: "Fall", spring: "Spring", summer: "Summer" },
    tag: "Subscription",
    pass: "Bus subscription",
    semester: "Semester",
    month: "Month",
    stop: "Stop",
    from: "From",
    until: "Until",
    payment: "Payment",
    paymentModes: { full: "In full", installments: "In installments" },
    price: "Price",
    status: { approved: "Approved", revoked: "Revoked" },
    happened: "What happened",
    reasonLabel: "Your school's reason",
    noteLabel: "Your school's note",
    ticket: "Your ticket",
    ticketClosed: "Your ticket, closed",
    fallback: "Button not working? Open",
    quote: (s: string) => `“${s}”`,
    footer: (school: string) => [`You received this because you asked ${school} for a bus subscription on BusIn.`, "BusIn, campus bus subscriptions and tracking."],

    welcome: {
      tag: "Welcome",
      subject: (name: string | null) => (name ? `Welcome to BusIn, ${name}` : "Welcome to BusIn"),
      preheader: (school: string) => `Subscribe, get approved by ${school}, then board with the code on your phone.`,
      headline: (name: string | null) => (name ? `Welcome aboard, ${name}` : "Welcome aboard"),
      lead: (school: string) => `You are three steps from your first ride with ${school}.`,
      start: "Where it starts",
      intro: (email: string, school: string): Part[] => ["You signed in to BusIn as ", { strong: email }, `, a student of ${school}.`],
      what: "With BusIn you subscribe to the school bus, board with a code on your phone and follow your bus live.",
      road: "Your road to the first ride",
      stops: { account: "Account", subscribe: "Subscribe", approval: "Approval", board: "Board" },
      opened: (date: string) => `Opened ${date}`,
      approvalSub: "By your school",
      boardSub: "With your code",
      prices: { semester: (p: string) => `${p} a semester`, month: (p: string) => `${p} a month` },
      since: "Member since",
      steps: (school: string): Part[][] => [
        [{ strong: "Subscribe" }, ": choose the stop where you board and add a photo of your payment receipt."],
        [`${school} checks your proof and approves your request. BusIn tells you as soon as it does.`],
        [{ strong: "Show your boarding code" }, " when you board. It changes every 30 seconds and only works for you."],
      ],
      arrival: "Arrival",
      arrive: "Then follow your bus live, and get a word when it is a few minutes from your stop.",
      action: "Subscribe",
      note: (school: string) => [`Prices, stops and approvals are up to ${school}. For a question about them, contact its transport office.`],
      footer: (school: string) => [`You received this because this address just opened a BusIn account at ${school}.`, "BusIn, campus bus subscriptions and tracking."],
    },

    approved: {
      subject: (period: string) => `Your bus subscription for ${period} is approved`,
      preheader: (stop: string, start: string, end: string) => `Board at ${stop} from ${start} to ${end}, with your boarding code.`,
      headline: (period: string) => `You are subscribed for ${period}`,
      lead: (school: string, stop: string) => `${school} approved your request. Your stop: ${stop}.`,
      start: "Where it starts",
      intro: (date: string, school: string, period: string) => `On ${date}, ${school} approved your bus subscription for ${period}.`,
      works: (start: string, end: string): Part[] => ["Your boarding code works from ", { strong: start }, " to ", { strong: end }, "."],
      installments: "You pay in installments: send the proof for each part by its date, from Subscription in BusIn.",
      way: "How to board",
      steps: [
        [{ strong: "Open BusIn" }, " and show your boarding code when you reach the door."],
        ["Hold your phone to the scanner until it confirms."],
        ["Take any seat. Your ride is saved in History."],
      ] as Part[][],
      arrival: "First stop",
      arrive: (stop: string) => `Your code is ready in BusIn for ${stop}. Keep it to yourself: it changes every 30 seconds and only works for you.`,
      action: "Show boarding code",
      note: (school: string) => [`Not expecting this? Contact ${school}'s transport office.`],
    },

    rejected: {
      subject: (period: string) => `Your bus subscription for ${period} was not approved`,
      preheader: (school: string, end: string) => `${school} gave a reason. You can send your request again until ${end}.`,
      headline: "Your request was not approved",
      lead: (school: string) => `${school} gave a reason. You can fix it and send the request again.`,
      intro: (sent: string, school: string, period: string, stop: string, decided: string) =>
        `On ${sent} you asked ${school} for a bus subscription for ${period}, at ${stop}. On ${decided}, it did not approve it.`,
      stands: "Where your request stands",
      stops: { sent: "Request sent", reviewed: "Reviewed", no: "Not approved", again: "Send again" },
      until: (date: string) => `Until ${date}`,
      way: "Sending it again",
      steps: [
        ["Open ", { strong: "Subscription" }, " in BusIn and choose ", { strong: "Request again" }, "."],
        ["Fix what the reason points to, then choose your stop and add a clear photo of your payment receipt."],
        ["Send the request. Your school checks it again."],
      ] as Part[][],
      arrival: "Next stop",
      arrive: (end: string) => `You can send it again until ${end}, the last day of this subscription.`,
      action: "Request again",
      note: (school: string) => [`Not sure what the reason means? Contact ${school}'s transport office.`],
    },

    stopped: {
      subject: (school: string) => `${school} stopped your bus subscription`,
      preheader: (period: string) => `Your subscription for ${period} no longer lets you board. Here is why.`,
      headline: "Your subscription was stopped",
      lead: "Your boarding code no longer works. Here is why, and what you can do.",
      intro: (date: string, school: string, period: string, stop: string, end: string) =>
        `On ${date}, ${school} stopped your bus subscription for ${period}, at ${stop}. It was to run until ${end}.`,
      after: "From now on your boarding code no longer lets you board, and you can no longer follow the bus live.",
      stoppedLabel: "Stopped",
      arrival: "What you can do",
      arrive: (school: string) => `If something can be fixed, send a new request from Subscription in BusIn. If you think it is a mistake, contact ${school}.`,
      action: "Open my subscription",
      note: (school: string) => [`${school} can also give the subscription back. If it does, BusIn tells you.`],
    },

    restored: {
      subject: (period: string) => `Your bus subscription for ${period} is back`,
      preheader: (stop: string, end: string) => `Your boarding code works again. Board at ${stop} until ${end}.`,
      headline: "Your subscription is back",
      lead: (school: string) => `${school} gave it back. Your boarding code works again.`,
      intro: (date: string, school: string, period: string) => `On ${date}, ${school} gave your bus subscription for ${period} back.`,
      before: (date: string) => `It had been stopped on ${date}.`,
      arrival: "Arrival",
      arrive: (stop: string, end: string) => `Board at ${stop} as before, until ${end}.`,
      action: "Show boarding code",
      note: (school: string) => [`Not expecting this? Contact ${school}'s transport office.`],
    },

    ending: {
      subject: (end: string) => `Your bus subscription ends on ${end}`,
      preheader: {
        next: (month: string, end: string) => `Ask for ${month} in BusIn to keep boarding after ${end}.`,
        last: "Board as usual until then. After it, your boarding code stops working.",
      },
      headline: (end: string) => `Your subscription ends on ${end}`,
      lead: {
        next: (month: string) => `Ask for ${month} now to keep riding without a gap.`,
        last: "Until then, nothing changes. Here is what happens after.",
      },
      where: "Where you are",
      lastDay: "The last day",
      endsIn: (days: number | null): Part[] =>
        days === null ? ["Your last day on the bus"] : days <= 0 ? ["Your pass ends ", { strong: "today" }] : days === 1 ? ["Your pass ends ", { strong: "tomorrow" }] : ["Your pass ends in ", { strong: `${days} days` }],
      chip: "Last day",
      intro: (period: string, start: string, end: string, stop: string): Part[] => [
        `Your bus subscription for ${period} covers `,
        { strong: start },
        " to ",
        { strong: end },
        `. Until the last day, board at ${stop} as usual.`,
      ],
      after: (day: string) => `After ${day}`,
      afterText: (day: string) => `From ${day}, your boarding code no longer lets you board, and you can no longer follow the bus live.`,
      next: {
        label: "Keep riding",
        text: (month: string, school: string) => `Ask for ${month} from Subscription in BusIn: add a photo of your payment receipt, and ${school} approves it.`,
        action: (month: string) => `Ask for ${month}`,
      },
      last: {
        label: "The next semester",
        text: (school: string) => `When ${school} opens the next semester, subscribe to it from Subscription in BusIn.`,
      },
      note: {
        next: (school: string) => [`Each month is a request of its own, checked by ${school}.`],
        last: (school: string) => [`If ${school} changes the semester's dates, BusIn lets you know.`],
      },
    },
  },

  fr: {
    semesters: { fall: "Automne", spring: "Printemps", summer: "Été" },
    tag: "Abonnement",
    pass: "Abonnement au bus",
    semester: "Semestre",
    month: "Mois",
    stop: "Arrêt",
    from: "Du",
    until: "Au",
    payment: "Paiement",
    paymentModes: { full: "En une fois", installments: "En plusieurs fois" },
    price: "Prix",
    status: { approved: "Approuvé", revoked: "Révoqué" },
    happened: "Ce qui s'est passé",
    reasonLabel: "Motif de votre école",
    noteLabel: "Le mot de votre école",
    ticket: "Votre billet",
    ticketClosed: "Votre billet, clos",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    quote: (s: string) => `« ${s} »`,
    footer: (school: string) => [`Vous recevez ce message car vous avez demandé un abonnement au bus à ${school} sur BusIn.`, "BusIn, abonnements et suivi des bus de campus."],

    welcome: {
      tag: "Bienvenue",
      subject: (name: string | null) => (name ? `Bienvenue sur BusIn, ${name}` : "Bienvenue sur BusIn"),
      preheader: (school: string) => `Abonnez-vous, faites-vous approuver par ${school}, puis montez avec le code sur votre téléphone.`,
      headline: (name: string | null) => (name ? `Bienvenue à bord, ${name}` : "Bienvenue à bord"),
      lead: (school: string) => `Trois étapes vous séparent de votre premier trajet avec ${school}.`,
      start: "Le départ",
      intro: (email: string, school: string): Part[] => ["Votre compte BusIn est ouvert avec ", { strong: email }, `, chez ${school}.`],
      what: "Avec BusIn, vous vous abonnez au bus de l'école, montez avec un code sur votre téléphone et suivez votre bus en direct.",
      road: "Votre chemin vers le premier trajet",
      stops: { account: "Compte", subscribe: "S'abonner", approval: "Validation", board: "À bord" },
      opened: (date: string) => `Ouvert le ${date}`,
      approvalSub: "Par votre école",
      boardSub: "Avec votre code",
      prices: { semester: (p: string) => `${p} par semestre`, month: (p: string) => `${p} par mois` },
      since: "Membre depuis",
      steps: (school: string): Part[][] => [
        [{ strong: "Abonnez-vous" }, " : choisissez l'arrêt où vous montez et ajoutez une photo de votre reçu de paiement."],
        [`${school} vérifie votre preuve et approuve votre demande. BusIn vous prévient dès que c'est fait.`],
        [{ strong: "Montrez votre code d'embarquement" }, " à la montée. Il change toutes les 30 secondes et ne fonctionne que pour vous."],
      ],
      arrival: "Arrivée",
      arrive: "Suivez ensuite votre bus en direct, et recevez une alerte quand il est à quelques minutes de votre arrêt.",
      action: "S'abonner",
      note: (school: string) => [`Les prix, les arrêts et les validations dépendent de ${school}. Pour toute question, contactez son service de transport.`],
      footer: (school: string) => [`Vous recevez ce message car cette adresse vient d'ouvrir un compte BusIn chez ${school}.`, "BusIn, abonnements et suivi des bus de campus."],
    },

    approved: {
      subject: (period: string) => `Votre abonnement au bus pour ${period} est approuvé`,
      preheader: (stop: string, start: string, end: string) => `Montez à l'arrêt ${stop} du ${start} au ${end}, avec votre code d'embarquement.`,
      headline: (period: string) => `Votre abonnement pour ${period} est approuvé`,
      lead: (school: string, stop: string) => `${school} a approuvé votre demande. Votre arrêt : ${stop}.`,
      start: "Le départ",
      intro: (date: string, school: string, period: string) => `Le ${date}, ${school} a approuvé votre abonnement au bus pour ${period}.`,
      works: (start: string, end: string): Part[] => ["Votre code d'embarquement fonctionne du ", { strong: start }, " au ", { strong: end }, "."],
      installments: "Vous payez en plusieurs fois : envoyez la preuve de chaque tranche avant sa date, depuis Abonnement dans BusIn.",
      way: "Pour monter",
      steps: [
        [{ strong: "Ouvrez BusIn" }, " et montrez votre code d'embarquement en arrivant à la porte."],
        ["Tenez votre téléphone devant le scanner jusqu'à la confirmation."],
        ["Installez-vous. Votre trajet est enregistré dans l'historique."],
      ] as Part[][],
      arrival: "Premier arrêt",
      arrive: (stop: string) => `Votre code est prêt dans BusIn pour l'arrêt ${stop}. Gardez-le pour vous : il change toutes les 30 secondes et ne fonctionne que pour vous.`,
      action: "Afficher le code d'embarquement",
      note: (school: string) => [`Vous ne vous y attendiez pas ? Contactez le service de transport de ${school}.`],
    },

    rejected: {
      subject: (period: string) => `Votre abonnement au bus pour ${period} n'a pas été approuvé`,
      preheader: (school: string, end: string) => `${school} a donné un motif. Vous pouvez renvoyer votre demande jusqu'au ${end}.`,
      headline: "Votre demande n'a pas été approuvée",
      lead: (school: string) => `${school} a donné un motif. Vous pouvez corriger et renvoyer la demande.`,
      intro: (sent: string, school: string, period: string, stop: string, decided: string) =>
        `Le ${sent}, vous avez demandé à ${school} un abonnement au bus pour ${period}, à l'arrêt ${stop}. Le ${decided}, l'école ne l'a pas approuvé.`,
      stands: "Où en est votre demande",
      stops: { sent: "Demande envoyée", reviewed: "Examinée", no: "Non approuvée", again: "À renvoyer" },
      until: (date: string) => `Jusqu'au ${date}`,
      way: "Pour la renvoyer",
      steps: [
        ["Ouvrez ", { strong: "Abonnement" }, " dans BusIn et choisissez ", { strong: "Refaire une demande" }, "."],
        ["Corrigez ce que le motif signale, puis choisissez votre arrêt et ajoutez une photo nette de votre reçu de paiement."],
        ["Envoyez la demande. Votre école la vérifie à nouveau."],
      ] as Part[][],
      arrival: "Prochain arrêt",
      arrive: (end: string) => `Vous pouvez la renvoyer jusqu'au ${end}, dernier jour de cet abonnement.`,
      action: "Refaire une demande",
      note: (school: string) => [`Le motif n'est pas clair ? Contactez le service de transport de ${school}.`],
    },

    stopped: {
      subject: (school: string) => `${school} a mis fin à votre abonnement au bus`,
      preheader: (period: string) => `Votre abonnement pour ${period} ne permet plus de monter. Voici pourquoi.`,
      headline: "Votre abonnement a été arrêté",
      lead: "Votre code d'embarquement ne fonctionne plus. Voici pourquoi, et ce que vous pouvez faire.",
      intro: (date: string, school: string, period: string, stop: string, end: string) =>
        `Le ${date}, ${school} a mis fin à votre abonnement au bus pour ${period}, à l'arrêt ${stop}. Il devait durer jusqu'au ${end}.`,
      after: "Désormais, votre code d'embarquement ne permet plus de monter, et vous ne pouvez plus suivre le bus en direct.",
      stoppedLabel: "Arrêté le",
      arrival: "Ce que vous pouvez faire",
      arrive: (school: string) =>
        `Si quelque chose peut être corrigé, envoyez une nouvelle demande depuis Abonnement dans BusIn. Si vous pensez à une erreur, contactez ${school}.`,
      action: "Ouvrir mon abonnement",
      note: (school: string) => [`${school} peut aussi vous rendre l'abonnement. Dans ce cas, BusIn vous prévient.`],
    },

    restored: {
      subject: (period: string) => `Votre abonnement au bus pour ${period} est rétabli`,
      preheader: (stop: string, end: string) => `Votre code d'embarquement fonctionne à nouveau. Montez à l'arrêt ${stop} jusqu'au ${end}.`,
      headline: "Votre abonnement est rétabli",
      lead: (school: string) => `${school} vous l'a rendu. Votre code d'embarquement fonctionne à nouveau.`,
      intro: (date: string, school: string, period: string) => `Le ${date}, ${school} vous a rendu votre abonnement au bus pour ${period}.`,
      before: (date: string) => `Il avait été arrêté le ${date}.`,
      arrival: "Arrivée",
      arrive: (stop: string, end: string) => `Montez à l'arrêt ${stop} comme avant, jusqu'au ${end}.`,
      action: "Afficher le code d'embarquement",
      note: (school: string) => [`Vous ne vous y attendiez pas ? Contactez le service de transport de ${school}.`],
    },

    ending: {
      subject: (end: string) => `Votre abonnement au bus se termine le ${end}`,
      preheader: {
        next: (month: string, end: string) => `Demandez ${month} dans BusIn pour continuer à monter après le ${end}.`,
        last: "Montez comme d'habitude jusque-là. Ensuite, votre code d'embarquement ne fonctionnera plus.",
      },
      headline: (end: string) => `Votre abonnement se termine le ${end}`,
      lead: {
        next: (month: string) => `Demandez ${month} dès maintenant pour continuer sans interruption.`,
        last: "D'ici là, rien ne change. Voici ce qui se passe ensuite.",
      },
      where: "Où vous en êtes",
      lastDay: "Le dernier jour",
      endsIn: (days: number | null): Part[] =>
        days === null
          ? ["Votre dernier jour dans le bus"]
          : days <= 0
            ? ["Votre abonnement se termine ", { strong: "aujourd'hui" }]
            : days === 1
              ? ["Votre abonnement se termine ", { strong: "demain" }]
              : ["Votre abonnement se termine dans ", { strong: `${days} jours` }],
      chip: "Dernier jour",
      intro: (period: string, start: string, end: string, stop: string): Part[] => [
        `Votre abonnement au bus pour ${period} couvre du `,
        { strong: start },
        " au ",
        { strong: end },
        `. Jusqu'au dernier jour, montez à l'arrêt ${stop} comme d'habitude.`,
      ],
      after: (day: string) => `Après le ${day}`,
      afterText: (day: string) => `À partir du ${day}, votre code d'embarquement ne permet plus de monter, et vous ne pouvez plus suivre le bus en direct.`,
      next: {
        label: "Pour continuer",
        text: (month: string, school: string) => `Demandez ${month} depuis Abonnement dans BusIn : ajoutez une photo de votre reçu de paiement, et ${school} l'approuve.`,
        action: (month: string) => `Demander ${month}`,
      },
      last: {
        label: "Le semestre suivant",
        text: (school: string) => `Quand ${school} ouvrira le semestre suivant, abonnez-vous depuis Abonnement dans BusIn.`,
      },
      note: {
        next: (school: string) => [`Chaque mois est une demande à part, vérifiée par ${school}.`],
        last: (school: string) => [`Si ${school} change les dates du semestre, BusIn vous prévient.`],
      },
    },
  },
} as const;

// ---------- Helpers ----------

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar day (YYYY-MM-DD) as written, whatever the time zone: semesters and months are days, not moments. */
function day(value: string, locale: EmailLocale, short = false): string {
  if (!DAY.test(value)) throw new Error("invalid day");
  const noon = `${value}T12:00:00Z`;
  return short ? formatShortDate(noon, locale, "UTC") : formatDate(noon, locale, "UTC");
}

/** The day after a calendar day, as YYYY-MM-DD. */
function nextDay(value: string): string {
  if (!DAY.test(value)) throw new Error("invalid day");
  const d = new Date(`${value}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** A month by its first day, for example December 2026 (décembre 2026). */
function monthName(value: string, locale: EmailLocale): string {
  if (!DAY.test(value)) throw new Error("invalid day");
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** An amount as the student app writes it: 30,000 XAF (30 000 XAF in French). */
function amount(value: number, locale: EmailLocale, currency = "XAF"): string {
  return `${new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 0 }).format(value)} ${currency}`;
}

/** What the subscription is for, in a sentence: Fall 2026, or December 2026 for a monthly one. */
function periodOf(c: Covered, locale: EmailLocale): string {
  return c.billing === "month" ? monthName(c.startsOn, locale) : `${T[locale].semesters[c.semester.name]} ${c.semester.year}`;
}

/** The ticket's fields about what it covers: the semester (and the month), then the stop on its own row. */
function coveredFields(c: Covered, locale: EmailLocale) {
  const t = T[locale];
  const semester = `${t.semesters[c.semester.name]} ${c.semester.year}`;
  return [
    ...(c.billing === "month" ? [{ label: t.month, value: capital(monthName(c.startsOn, locale)), nowrap: true }] : []),
    { label: t.semester, value: semester, nowrap: true },
    { label: t.stop, value: c.stop, wide: true },
  ];
}

const gap = `<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>`;

const fieldLines = (fields: Array<{ label: string; value: string }>) => fields.map((f) => `${f.label}: ${f.value}`);
const numbered = (items: readonly (readonly Part[])[]) => items.map((s, i) => `${i + 1}. ${plain(s)}`);

// ---------- 21: Welcome ----------

export function renderStudentWelcome(input: StudentWelcomeEmail): Rendered {
  const t = T[input.locale];
  const w = t.welcome;
  const { school, locale } = input;
  const name = input.firstName?.trim() || null;
  const subject = w.subject(name);
  const preheader = w.preheader(school);
  const since = formatDate(input.signedUpAt, locale, input.timeZone);
  const intro = w.intro(input.email, school);
  const way = w.steps(school);
  const price = input.price ? w.prices[input.price.period](amount(input.price.amount, locale, input.price.currency)) : null;
  const road = [
    { label: w.stops.account, sub: w.opened(formatShortDate(input.signedUpAt, locale, input.timeZone)), state: "done" as const },
    { label: w.stops.subscribe, sub: price ?? undefined, state: "now" as const },
    { label: w.stops.approval, sub: w.approvalSub, state: "next" as const },
    { label: w.stops.board, sub: w.boardSub, state: "next" as const },
  ];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: w.tag, headline: w.headline(name), lead: w.lead(school), pattern: "route" },
    chapters: [
      chapter(w.start, text(intro) + text(w.what, { last: true })),
      chapter(w.road, steps(road) + gap + wayThere(way)),
      chapter(w.arrival, text(w.arrive, { size: 17 }) + action(w.action, input.actionUrl, t.fallback), true),
    ],
    notes: w.note(school),
    footer: [...w.footer(school)],
  });

  const txt = [
    w.headline(name),
    w.lead(school),
    "",
    w.start,
    plain(intro),
    w.what,
    "",
    w.road,
    ...(price ? [`${t.price}: ${price}`] : []),
    `${w.since}: ${since}`,
    ...numbered(way),
    "",
    w.arrival,
    w.arrive,
    `${w.action}: ${input.actionUrl}`,
    "",
    ...w.note(school),
    "",
    "--",
    ...w.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------- 23: Approved ----------

export function renderSubscriptionApproved(input: SubscriptionApprovedEmail): Rendered {
  const t = T[input.locale];
  const a = t.approved;
  const { school, locale, stop } = input;
  const period = periodOf(input, locale);
  const start = day(input.startsOn, locale);
  const end = day(input.endsOn, locale);
  const subject = a.subject(period);
  const preheader = a.preheader(stop, start, end);
  const intro = a.intro(formatDate(input.approvedAt, locale, input.timeZone), school, period);
  const works = a.works(start, end);
  const installments = input.paymentMode === "installments";
  const fields = [
    ...coveredFields(input, locale),
    { label: t.payment, value: t.paymentModes[input.paymentMode], nowrap: true },
    ...(input.amount ? [{ label: t.price, value: amount(input.amount, locale, input.currency), nowrap: true }] : []),
  ];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: a.headline(period), lead: a.lead(school, stop), pattern: "arrival" },
    chapters: [
      chapter(a.start, text(intro) + text(works, { last: !installments }) + (installments ? text(a.installments, { last: true }) : "")),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: t.status.approved,
          fromLabel: t.from,
          from: day(input.startsOn, locale, true),
          toLabel: t.until,
          to: day(input.endsOn, locale, true),
          fields,
        }),
      ),
      chapter(a.way, wayThere(a.steps)),
      chapter(a.arrival, text(a.arrive(stop), { size: 17 }) + action(a.action, input.codeUrl, t.fallback), true),
    ],
    notes: a.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    a.headline(period),
    a.lead(school, stop),
    "",
    a.start,
    intro,
    plain(works),
    ...(installments ? [a.installments] : []),
    "",
    t.ticket,
    `${t.from}: ${start}`,
    `${t.until}: ${end}`,
    ...fieldLines(fields),
    "",
    a.way,
    ...numbered(a.steps),
    "",
    a.arrival,
    a.arrive(stop),
    `${a.action}: ${input.codeUrl}`,
    "",
    ...a.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------- 24: Rejected ----------

export function renderSubscriptionRejected(input: SubscriptionRejectedEmail): Rendered {
  const t = T[input.locale];
  const r = t.rejected;
  const { school, locale, stop } = input;
  const period = periodOf(input, locale);
  const end = day(input.endsOn, locale);
  const sent = formatDate(input.sentAt, locale, input.timeZone);
  const decided = formatDate(input.decidedAt, locale, input.timeZone);
  const reason = input.reason.trim();
  if (!reason) throw new Error("a rejection has a reason");
  const subject = r.subject(period);
  const preheader = r.preheader(school, end);
  const intro = r.intro(sent, school, period, stop, decided);
  const by = `${school}, ${decided}`;
  const stands = [
    { label: r.stops.sent, sub: formatShortDate(input.sentAt, locale, input.timeZone), state: "done" as const },
    { label: r.stops.reviewed, sub: formatShortDate(input.decidedAt, locale, input.timeZone), state: "done" as const },
    { label: r.stops.no, state: "end" as const },
    { label: r.stops.again, sub: r.until(day(input.endsOn, locale, true)), state: "next" as const },
  ];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: r.headline, lead: r.lead(school), pattern: "break" },
    chapters: [
      chapter(t.happened, text(intro, { last: true })),
      chapter(t.reasonLabel, quote(t.quote(reason), { by })),
      chapter(r.stands, steps(stands)),
      chapter(r.way, wayThere(r.steps)),
      chapter(r.arrival, text(r.arrive(end), { size: 17 }) + action(r.action, input.againUrl, t.fallback), true),
    ],
    notes: r.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    r.headline,
    r.lead(school),
    "",
    t.happened,
    intro,
    "",
    t.reasonLabel,
    t.quote(reason),
    `- ${by}`,
    "",
    r.stands,
    ...stands.map((x) => `- ${x.label}${x.sub ? `, ${x.sub}` : ""}`),
    "",
    r.way,
    ...numbered(r.steps),
    "",
    r.arrival,
    r.arrive(end),
    `${r.action}: ${input.againUrl}`,
    "",
    ...r.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------- 25: Stopped or restored ----------

export function renderSubscriptionChanged(input: SubscriptionChangedEmail): Rendered {
  return input.change === "stopped" ? stopped(input) : restored(input);
}

function stopped(input: SubscriptionChangedEmail): Rendered {
  const t = T[input.locale];
  const s = t.stopped;
  const { school, locale, stop } = input;
  const period = periodOf(input, locale);
  const end = day(input.endsOn, locale);
  const date = formatDate(input.changedAt, locale, input.timeZone);
  const reason = input.reason.trim();
  if (!reason) throw new Error("stopping a subscription has a reason");
  const subject = s.subject(school);
  const preheader = s.preheader(period);
  const intro = s.intro(date, school, period, stop, end);
  const by = `${school}, ${date}`;
  const fields = coveredFields(input, locale);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: s.headline, lead: s.lead, pattern: "break" },
    chapters: [
      chapter(t.happened, text(intro) + text(s.after, { last: true })),
      chapter(t.reasonLabel, quote(t.quote(reason), { by })),
      chapter(
        t.ticketClosed,
        pass({
          title: t.pass,
          badge: t.status.revoked,
          fromLabel: t.from,
          from: day(input.startsOn, locale, true),
          toLabel: s.stoppedLabel,
          to: formatShortDate(input.changedAt, locale, input.timeZone),
          fields,
          voided: true,
        }),
      ),
      chapter(s.arrival, text(s.arrive(school), { size: 17 }) + action(s.action, input.actionUrl, t.fallback), true),
    ],
    notes: s.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    s.headline,
    s.lead,
    "",
    t.happened,
    intro,
    s.after,
    "",
    t.reasonLabel,
    t.quote(reason),
    `- ${by}`,
    "",
    t.ticketClosed,
    t.status.revoked,
    ...fieldLines(fields),
    "",
    s.arrival,
    s.arrive(school),
    `${s.action}: ${input.actionUrl}`,
    "",
    ...s.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

function restored(input: SubscriptionChangedEmail): Rendered {
  const t = T[input.locale];
  const r = t.restored;
  const { school, locale, stop } = input;
  const period = periodOf(input, locale);
  const end = day(input.endsOn, locale);
  const date = formatDate(input.changedAt, locale, input.timeZone);
  const reason = input.reason.trim();
  if (!reason) throw new Error("restoring a subscription has a reason");
  const subject = r.subject(period);
  const preheader = r.preheader(stop, end);
  const intro = r.intro(date, school, period);
  const before = input.stoppedAt ? r.before(formatDate(input.stoppedAt, locale, input.timeZone)) : null;
  const by = `${school}, ${date}`;
  const fields = coveredFields(input, locale);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: r.headline, lead: r.lead(school), pattern: "arrival" },
    chapters: [
      chapter(t.happened, text(intro, { last: !before }) + (before ? text(before, { last: true }) : "")),
      chapter(t.noteLabel, quote(t.quote(reason), { by })),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: t.status.approved,
          fromLabel: t.from,
          from: day(input.startsOn, locale, true),
          toLabel: t.until,
          to: day(input.endsOn, locale, true),
          fields,
        }),
      ),
      chapter(r.arrival, text(r.arrive(stop, end), { size: 17 }) + action(r.action, input.actionUrl, t.fallback), true),
    ],
    notes: r.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    r.headline,
    r.lead(school),
    "",
    t.happened,
    intro,
    ...(before ? [before] : []),
    "",
    t.noteLabel,
    t.quote(reason),
    `- ${by}`,
    "",
    t.ticket,
    `${t.from}: ${day(input.startsOn, locale)}`,
    `${t.until}: ${end}`,
    ...fieldLines(fields),
    "",
    r.arrival,
    r.arrive(stop, end),
    `${r.action}: ${input.actionUrl}`,
    "",
    ...r.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------- 28: Ends soon ----------

export function renderSubscriptionEnding(input: SubscriptionEndingEmail): Rendered {
  const t = T[input.locale];
  const e = t.ending;
  const { school, locale, stop } = input;
  const period = periodOf(input, locale);
  const start = day(input.startsOn, locale);
  const end = day(input.endsOn, locale);
  const after = day(nextDay(input.endsOn), locale);
  // The next month is offered only with monthly billing, when the semester goes on, and with somewhere to ask for it.
  const next = input.billing === "month" && input.nextMonth && input.actionUrl ? monthName(input.nextMonth, locale) : null;
  const subject = e.subject(end);
  const preheader = next ? e.preheader.next(next, end) : e.preheader.last;
  const lead = next ? e.lead.next(next) : e.lead.last;
  const intro = e.intro(period, start, end, stop);
  const afterLabel = e.after(day(input.endsOn, locale, true));
  const daysLeft = typeof input.daysLeft === "number" && Number.isFinite(input.daysLeft) ? Math.max(0, Math.round(input.daysLeft)) : null;
  const notes = next ? e.note.next(school) : e.note.last(school);
  const arrival = next
    ? chapter(e.next.label, text(e.next.text(next, school), { size: 17 }) + action(e.next.action(next), input.actionUrl!, t.fallback), true)
    : chapter(e.last.label, text(e.last.text(school), { size: 17, last: true }), true);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: e.headline(end), lead, pattern: "pulse" },
    chapters: [
      chapter(e.where, text(intro, { last: true })),
      chapter(
        e.lastDay,
        calendar({ ...dateParts(input.endsOn, locale, input.timeZone), title: e.endsIn(daysLeft), sub: `${capital(period)}, ${stop}`, chip: { label: e.chip } }),
      ),
      chapter(afterLabel, text(e.afterText(after), { last: true })),
      arrival,
    ],
    notes,
    footer: [...t.footer(school)],
  });

  const txt = [
    e.headline(end),
    lead,
    "",
    e.where,
    plain(intro),
    "",
    e.lastDay,
    `${end}: ${plain(e.endsIn(daysLeft))}`,
    `${capital(period)}, ${stop}`,
    "",
    afterLabel,
    e.afterText(after),
    "",
    ...(next ? [e.next.label, e.next.text(next, school), `${e.next.action(next)}: ${input.actionUrl}`] : [e.last.label, e.last.text(school)]),
    "",
    ...notes,
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

