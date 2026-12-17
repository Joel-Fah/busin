// The invitation to join a school as staff or administrator (docs/emails.md, emails 1 and 31; ADR 0015).
// Sent once an administrator, or BusIn for a new school, adds an email that has no account in the school yet.

import { button, details, type EmailLocale, eyebrow, heading, layout, linkFallback, note, paragraph, type Rendered, steps } from "./layout.ts";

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

export const T = {
  en: {
    subject: (school: string) => `Join ${school} on BusIn`,
    preheader: (email: string, date: string) => `Sign in with Google as ${email} before ${date} to join.`,
    eyebrow: "Invitation",
    heading: (school: string) => `You are invited to join ${school}`,
    introBy: {
      staff: (by: string, school: string) => [{ strong: by }, ` added you to the staff of ${school} on BusIn.`],
      admin: (by: string, school: string) => [{ strong: by }, ` added you as an administrator of ${school} on BusIn.`],
    },
    intro: {
      staff: (school: string) => [`An administrator of ${school} added you to its staff on BusIn.`],
      admin: (school: string) => [`BusIn set up ${school} and added you as its administrator.`],
    },
    what: {
      staff: "Drivers and assistants run the trips and scan students as they board, from the BusIn Ops app on an Android phone.",
      admin: "From the portal you approve subscriptions, plan the stops and buses, and manage the staff.",
    },
    card: "Your invitation",
    school: "School",
    role: "Role",
    roles: { staff: "Staff", admin: "Administrator" },
    signInAs: "Sign in as",
    until: "Valid until",
    how: "How to join",
    steps: {
      staff: (email: string, school: string) => [
        "Install BusIn Ops on your Android phone.",
        ["Open it and sign in with Google as ", { strong: email }, "."],
        `You join ${school} at once. An administrator then puts you on trips.`,
      ],
      admin: (email: string, school: string) => [
        "Open the BusIn portal, on a computer if you can.",
        ["Sign in with Google as ", { strong: email }, "."],
        `You land on ${school}'s overview, with what to set up first.`,
      ],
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
    eyebrow: "Invitation",
    heading: (school: string) => `Une invitation à rejoindre ${school}`,
    introBy: {
      staff: (by: string, school: string) => [{ strong: by }, ` vous invite dans le personnel de ${school} sur BusIn.`],
      admin: (by: string, school: string) => [{ strong: by }, ` vous invite à administrer ${school} sur BusIn.`],
    },
    intro: {
      staff: (school: string) => [`Un administrateur de ${school} vous invite dans son personnel sur BusIn.`],
      admin: (school: string) => [`BusIn a créé ${school} et vous invite à l'administrer.`],
    },
    what: {
      staff:
        "Les chauffeurs et assistants font les trajets et scannent les étudiants à la montée, avec l'application BusIn Ops sur un téléphone Android.",
      admin: "Depuis le portail, vous validez les abonnements, organisez les arrêts et les bus, et gérez le personnel.",
    },
    card: "Votre invitation",
    school: "École",
    role: "Rôle",
    roles: { staff: "Personnel", admin: "Administrateur" },
    signInAs: "Connexion avec",
    until: "Valable jusqu'au",
    how: "Pour rejoindre",
    steps: {
      staff: (email: string, school: string) => [
        "Installez BusIn Ops sur votre téléphone Android.",
        ["Ouvrez-la et connectez-vous avec Google en tant que ", { strong: email }, "."],
        `Vous rejoignez aussitôt ${school}. Un administrateur vous affecte ensuite aux trajets.`,
      ],
      admin: (email: string, school: string) => [
        "Ouvrez le portail BusIn, sur un ordinateur si possible.",
        ["Connectez-vous avec Google en tant que ", { strong: email }, "."],
        `Vous arrivez sur la vue d'ensemble de ${school}, avec ce qu'il faut configurer d'abord.`,
      ],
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

export function formatDate(value: string | Date, locale: EmailLocale, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("invalid expiresAt");
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone }).format(date);
}

export type Part = string | { strong: string };
export const plain = (parts: readonly Part[]) => parts.map((p) => (typeof p === "string" ? p : p.strong)).join("");

export function renderInvite(input: InviteEmail): Rendered {
  const t = T[input.locale];
  const { school, role, email } = input;
  const date = formatDate(input.expiresAt, input.locale, input.timeZone);
  const by = input.invitedBy?.trim();
  const intro: readonly Part[] = by ? t.introBy[role](by, school) : t.intro[role](school);
  const stepList = t.steps[role](email, school) as ReadonlyArray<string | readonly Part[]>;
  const subject = t.subject(school);
  const preheader = t.preheader(email, date);
  const rows = [
    { label: t.school, value: school },
    { label: t.role, value: t.roles[role] },
    { label: t.signInAs, value: email },
    { label: t.until, value: date },
  ];

  const html = layout({
    locale: input.locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    blocks: [
      eyebrow(t.eyebrow),
      heading(t.heading(school)),
      paragraph([...intro]),
      paragraph(t.what[role], true),
      details(t.card, rows),
      steps(t.how, stepList.map((s) => (typeof s === "string" ? s : [...s]))),
      button(t.action[role], input.actionUrl),
      linkFallback(t.fallback, input.actionUrl),
      note([...t.note(school)]),
    ],
    footer: [...t.footer(school, email)],
  });

  const text = [
    t.heading(school),
    "",
    plain(intro),
    t.what[role],
    "",
    ...rows.map((r) => `${r.label}: ${r.value}`),
    "",
    `${t.how}:`,
    ...stepList.map((s, i) => `${i + 1}. ${typeof s === "string" ? s : plain(s)}`),
    "",
    `${t.action[role]}: ${input.actionUrl}`,
    "",
    ...t.note(school),
    "",
    "--",
    ...t.footer(school, email),
  ].join("\n");

  return { subject, preheader, html, text };
}
