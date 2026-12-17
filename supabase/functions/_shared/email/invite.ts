// The invitation to join a school as staff or administrator (docs/emails.md, emails 1 and 31; ADR 0015).
// Sent once an administrator, or BusIn for a new school, adds an email that has no account in the school yet.
// Told as a trip: where it starts, your ticket, the way there, arrival.

import { action, chapter, layout, pass, text, wayThere } from "./layout.ts";
import { type EmailLocale, formatDate, type Part, plain, type Rendered } from "./theme.ts";

export type InviteEmail = {
  locale: EmailLocale;
  school: string;
  role: "staff" | "admin";
  /** The invited address: it is theirs, and they must sign in with exactly it. */
  email: string;
  /** The full name of the administrator who invited them; absent when BusIn set up the school. */
  invitedBy?: string | null;
  /** When the invite stops working (staff_invites.expires_at). */
  expiresAt: string | Date;
  /** The school's time zone, for the date. */
  timeZone: string;
  /** Staff: where to get the ops app. Administrators: the portal's sign-in page. */
  actionUrl: string;
  assetBase: string;
};

const T = {
  en: {
    subject: (school: string) => `Join ${school} on BusIn`,
    preheader: (email: string, date: string) => `Sign in with Google as ${email} before ${date} to join.`,
    tag: "Invitation",
    headline: (school: string) => `Next stop: ${school}`,
    lead: { staff: "An invitation to join its staff on BusIn.", admin: "An invitation to run it on BusIn." },
    introBy: {
      staff: (by: string, school: string): Part[] => [{ strong: by }, ` added you to the staff of ${school} on BusIn.`],
      admin: (by: string, school: string): Part[] => [{ strong: by }, ` added you as an administrator of ${school} on BusIn.`],
    },
    intro: {
      staff: (school: string): Part[] => [`An administrator of ${school} added you to its staff on BusIn.`],
      admin: (school: string): Part[] => [`BusIn set up ${school} and added you as its administrator.`],
    },
    what: {
      staff: "Drivers and assistants run the trips and scan students as they board, from the BusIn Ops app on an Android phone.",
      admin: "From the portal you approve subscriptions, plan the stops and buses, and manage the staff.",
    },
    start: "Where it starts",
    ticket: "Your ticket",
    way: "The way there",
    arrival: "Arrival",
    pass: "Boarding pass",
    from: "From",
    you: "You",
    to: "To",
    school: "School",
    role: "Role",
    roles: { staff: "Staff", admin: "Administrator" },
    signInAs: "Sign in as",
    until: "Valid until",
    by: "Invited by",
    way1: { staff: "Install BusIn Ops on your Android phone.", admin: "Open the BusIn portal, on a computer if you can." },
    way2: (email: string): Part[] => ["Sign in with Google as ", { strong: email }, "."],
    arrive: {
      staff: (school: string) => `You join ${school} at once. An administrator then puts you on trips.`,
      admin: (school: string) => `You land on ${school}'s overview, with what to set up first.`,
    },
    action: { staff: "Get BusIn Ops", admin: "Open BusIn" },
    fallback: "Button not working? Open",
    note: (school: string) => [
      `Use exactly this address: another Google account will not join ${school}.`,
      "Not expecting this? You can ignore it. Nothing happens unless you sign in.",
    ],
    footer: (school: string, email: string) => [
      `You received this because ${school} added ${email} on BusIn.`,
      "BusIn, campus bus subscriptions and tracking.",
    ],
  },
  fr: {
    subject: (school: string) => `Rejoignez ${school} sur BusIn`,
    preheader: (email: string, date: string) => `Connectez-vous avec Google en tant que ${email} avant le ${date}.`,
    tag: "Invitation",
    headline: (school: string) => `Prochain arrêt : ${school}`,
    lead: { staff: "Une invitation à rejoindre son personnel sur BusIn.", admin: "Une invitation à l'administrer sur BusIn." },
    introBy: {
      staff: (by: string, school: string): Part[] => [{ strong: by }, ` vous invite dans le personnel de ${school} sur BusIn.`],
      admin: (by: string, school: string): Part[] => [{ strong: by }, ` vous invite à administrer ${school} sur BusIn.`],
    },
    intro: {
      staff: (school: string): Part[] => [`Un administrateur de ${school} vous invite dans son personnel sur BusIn.`],
      admin: (school: string): Part[] => [`BusIn a créé ${school} et vous invite à l'administrer.`],
    },
    what: {
      staff:
        "Les chauffeurs et assistants font les trajets et scannent les étudiants à la montée, avec l'application BusIn Ops sur un téléphone Android.",
      admin: "Depuis le portail, vous validez les abonnements, organisez les arrêts et les bus, et gérez le personnel.",
    },
    start: "Le départ",
    ticket: "Votre billet",
    way: "Le trajet",
    arrival: "Arrivée",
    pass: "Carte d'embarquement",
    from: "De",
    you: "Vous",
    to: "Vers",
    school: "École",
    role: "Rôle",
    roles: { staff: "Personnel", admin: "Administrateur" },
    signInAs: "Connexion avec",
    until: "Valable jusqu'au",
    by: "Invitation de",
    way1: { staff: "Installez BusIn Ops sur votre téléphone Android.", admin: "Ouvrez le portail BusIn, sur un ordinateur si possible." },
    way2: (email: string): Part[] => ["Connectez-vous avec Google en tant que ", { strong: email }, "."],
    arrive: {
      staff: (school: string) => `Vous rejoignez aussitôt ${school}. Un administrateur vous affecte ensuite aux trajets.`,
      admin: (school: string) => `Vous arrivez sur la vue d'ensemble de ${school}, avec ce qu'il faut configurer d'abord.`,
    },
    action: { staff: "Obtenir BusIn Ops", admin: "Ouvrir BusIn" },
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: (school: string) => [
      `Utilisez exactement cette adresse : un autre compte Google ne rejoindra pas ${school}.`,
      "Vous ne vous y attendiez pas ? Ignorez ce message. Rien ne se passe sans connexion.",
    ],
    footer: (school: string, email: string) => [
      `Vous recevez ce message car ${school} a ajouté ${email} sur BusIn.`,
      "BusIn, abonnements et suivi des bus de campus.",
    ],
  },
} as const;

export function renderInvite(input: InviteEmail): Rendered {
  const t = T[input.locale];
  const { school, role, email } = input;
  const date = formatDate(input.expiresAt, input.locale, input.timeZone);
  const by = input.invitedBy?.trim();
  const intro = by ? t.introBy[role](by, school) : t.intro[role](school);
  const way: Part[][] = [[t.way1[role]], t.way2(email)];
  const subject = t.subject(school);
  const preheader = t.preheader(email, date);
  const fields = [
    { label: t.signInAs, value: email, wide: true },
    { label: t.until, value: date, nowrap: true },
    { label: t.by, value: by || "BusIn" },
  ];

  const html = layout({
    locale: input.locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: t.headline(school), lead: t.lead[role], pattern: "route" },
    chapters: [
      chapter(t.start, text(intro) + text(t.what[role], { last: true })),
      chapter(t.ticket, pass({ title: t.pass, badge: t.roles[role], fromLabel: t.from, from: t.you, toLabel: t.to, to: school, fields })),
      chapter(t.way, wayThere(way)),
      chapter(t.arrival, text(t.arrive[role](school), { size: 17 }) + action(t.action[role], input.actionUrl, t.fallback), true),
    ],
    notes: t.note(school),
    footer: [...t.footer(school, email)],
  });

  const txt = [
    t.headline(school),
    t.lead[role],
    "",
    t.start,
    plain(intro),
    t.what[role],
    "",
    t.ticket,
    ...[{ label: t.school, value: school }, { label: t.role, value: t.roles[role] }, ...fields].map((f) => `${f.label}: ${f.value}`),
    "",
    t.way,
    ...way.map((s, i) => `${i + 1}. ${plain(s)}`),
    "",
    t.arrival,
    t.arrive[role](school),
    `${t.action[role]}: ${input.actionUrl}`,
    "",
    ...t.note(school),
    "",
    "--",
    ...t.footer(school, email),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}
