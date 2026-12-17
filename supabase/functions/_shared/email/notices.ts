// Notices of a new version, with the pulse pattern (something comes up):
//   19 "The school terms changed": to the administrators of a school whose accepted version (schools.terms_version) is
//      not the current one (SCHOOL_TERMS_VERSION in apps/admin_web/lib/school.ts). One administrator accepts for the
//      whole school, on the school profile; until then the school works as usual and the profile shows a notice.
//   36 "Our terms or privacy policy changed": to everyone the new version matters to. The documents are read in the apps,
//      under Profile, then Legal (the student web app at /app/legal too). No one accepts them in BusIn today.
// Neither has a trigger yet: nothing records when a version is published. The sender passes the version and its dates.

import { action, bullets, calendar, chapter, layout, text } from "./layout.ts";
import { dateParts, type EmailLocale, formatDate, type Rendered } from "./theme.ts";

const BRAND = { en: "BusIn, campus bus subscriptions and tracking.", fr: "BusIn, abonnements et suivi des bus de campus." } as const;

// ---------------------------------------------------------------- 19: terms for schools

export type SchoolTermsEmail = {
  locale: EmailLocale;
  school: string;
  /** The new version (SCHOOL_TERMS_VERSION), for example 2027-02-01. */
  version: string;
  /** The version the school accepted, and when; null when it never accepted any. */
  accepted?: { version: string; on: string | Date } | null;
  /** When the new version applies. */
  effectiveOn: string | Date;
  /** What changed, in short, in the person's language (written by BusIn for this version). */
  changes?: readonly string[];
  timeZone: string;
  /** The school profile page, where the terms are read and accepted: the portal's /school. */
  url: string;
  assetBase: string;
};

const S = {
  en: {
    subject: (school: string) => `New terms for schools to accept for ${school}`,
    preheader: (version: string) => `Version ${version} of the terms for schools is out. One administrator accepts it for the whole school.`,
    tag: "Terms",
    headline: "The terms for schools changed",
    lead: (version: string, school: string) => `Version ${version} is ready for ${school} to read and accept.`,
    what: "What changed",
    intro: "BusIn published a new version of the terms for schools: what your school agrees to by using BusIn.",
    changesLead: "In short:",
    noChanges: "The school profile shows the full text, section by section.",
    day: "When it applies",
    badge: "New",
    dayTitle: "In force from this day",
    daySub: (version: string, accepted: string | null, on: string | null) =>
      accepted ? `Version ${version}. Your school accepted version ${accepted} on ${on}.` : `Version ${version}. Your school has not accepted a version yet.`,
    from: "Accepted on",
    to: "Applies from",
    none: "None",
    acceptedVersion: "Version accepted",
    newVersion: "New version",
    meanwhile: "Until then",
    keep: "Your school keeps working as usual. Until an administrator accepts the new version, the school profile shows a notice.",
    appliesText: (day: string) => `The new version applies from ${day}.`,
    arrival: "Arrival",
    arrive: "Read it on the school profile, under Terms for schools, and accept it there. One administrator accepts for the whole school.",
    action: "Read and accept",
    fallback: "Button not working? Open",
    note: [
      'Accepting includes allowing BusIn to show your school name and logo publicly while "Show our school publicly" is on.',
      "Someone else may accept it before you: the school profile then shows it as accepted.",
    ],
    footer: (school: string) => [`You received this because you are an administrator of ${school}.`, BRAND.en],
  },
  fr: {
    subject: (school: string) => `Nouvelles conditions pour les écoles à accepter pour ${school}`,
    preheader: (version: string) => `La version ${version} des conditions pour les écoles est publiée. Un administrateur l'accepte pour toute l'école.`,
    tag: "Conditions",
    headline: "Les conditions pour les écoles changent",
    lead: (version: string, school: string) => `La version ${version} est prête à être lue et acceptée par ${school}.`,
    what: "Ce qui change",
    intro: "BusIn a publié une nouvelle version des conditions pour les écoles : ce que votre école accepte en utilisant BusIn.",
    changesLead: "En bref :",
    noChanges: "Le profil de l'école montre le texte complet, section par section.",
    day: "Quand elle s'applique",
    badge: "Nouvelle",
    dayTitle: "En vigueur dès ce jour",
    daySub: (version: string, accepted: string | null, on: string | null) =>
      accepted ? `Version ${version}. Votre école a accepté la version ${accepted} le ${on}.` : `Version ${version}. Votre école n'a encore accepté aucune version.`,
    from: "Acceptée le",
    to: "Dès le",
    none: "Aucune",
    acceptedVersion: "Version acceptée",
    newVersion: "Nouvelle version",
    meanwhile: "D'ici là",
    keep: "Votre école fonctionne normalement. Tant qu'un administrateur n'a pas accepté la nouvelle version, le profil de l'école affiche un avis.",
    appliesText: (day: string) => `La nouvelle version s'applique dès le ${day}.`,
    arrival: "Arrivée",
    arrive: "Lisez-la sur le profil de l'école, sous Conditions pour les écoles, et acceptez-la au même endroit. Un administrateur accepte pour toute l'école.",
    action: "Lire et accepter",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: [
      "Accepter inclut d'autoriser BusIn à afficher publiquement le nom et le logo de votre école tant que « Afficher notre école publiquement » est activé.",
      "Un autre administrateur peut l'accepter avant vous : le profil de l'école l'indique alors comme acceptée.",
    ],
    footer: (school: string) => [`Vous recevez ce message car vous êtes administrateur de ${school}.`, BRAND.fr],
  },
} as const;

/** 19: a new version of the terms for schools, for the school's administrators to accept. */
export function renderSchoolTermsChanged(input: SchoolTermsEmail): Rendered {
  const t = S[input.locale];
  const { school, locale, timeZone, version } = input;
  const changes = (input.changes ?? []).map((c) => c.trim()).filter(Boolean);
  const applies = formatDate(input.effectiveOn, locale, timeZone);
  const subject = t.subject(school);
  const preheader = t.preheader(version);
  const fields = [
    { label: t.acceptedVersion, value: input.accepted?.version ?? t.none },
    { label: t.newVersion, value: version },
  ];
  const acceptedOn = input.accepted ? formatDate(input.accepted.on, locale, timeZone) : null;
  const daySub = t.daySub(version, input.accepted?.version ?? null, acceptedOn);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: t.headline, lead: t.lead(version, school), pattern: "pulse" },
    chapters: [
      chapter(t.what, text(t.intro) + (changes.length ? text(t.changesLead, { last: false }) + bullets(changes) : text(t.noChanges, { last: true }))),
      chapter(t.day, calendar({ ...dateParts(input.effectiveOn, locale, timeZone), title: t.dayTitle, sub: daySub, chip: { label: t.badge } })),
      chapter(t.meanwhile, text(t.keep, { last: true })),
      chapter(t.arrival, text(t.arrive, { size: 17 }) + action(t.action, input.url, t.fallback), true),
    ],
    notes: t.note,
    footer: [...t.footer(school)],
  });

  const txt = [
    t.headline,
    t.lead(version, school),
    "",
    t.what,
    t.intro,
    ...(changes.length ? [t.changesLead, ...changes.map((c) => `- ${c}`)] : [t.noChanges]),
    "",
    t.day,
    t.appliesText(applies),
    ...fields.map((f) => `${f.label}: ${f.value}`),
    `${t.from}: ${input.accepted ? formatDate(input.accepted.on, locale, timeZone) : t.none}`,
    "",
    t.meanwhile,
    t.keep,
    "",
    t.arrival,
    t.arrive,
    `${t.action}: ${input.url}`,
    "",
    ...t.note,
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------------------------------------------------------------- 36: terms of use and privacy policy

export type LegalDocKind = "terms" | "privacy";

export type LegalChangedEmail = {
  locale: EmailLocale;
  /** The person's school, which the documents apply to. */
  school: string;
  role: "student" | "staff" | "admin";
  /** Which documents changed: one or both. */
  documents: readonly LegalDocKind[];
  /** The date of the new version (LEGAL_UPDATED in apps/admin_web/lib/student/legal.ts). */
  updatedOn: string | Date;
  /** When it applies. */
  effectiveOn: string | Date;
  /** What changes for the person, in short, in their language (written by BusIn for this version). At least one. */
  changes: readonly string[];
  timeZone: string;
  /** A page where the person reads the new version, when there is one (students: the web app's /app/legal). */
  readUrl?: string | null;
  assetBase: string;
};

const L = {
  en: {
    titles: { terms: "Terms of use", privacy: "Privacy policy" },
    subject: (docs: string) => `We updated BusIn's ${docs}`,
    preheader: (day: string) => `The new version applies from ${day}. Here is what changes for you.`,
    tag: "Legal",
    headline: (day: string) => `What changes on ${day}`,
    lead: (docs: string, plural: boolean) => `Our ${docs} ${plural ? "have" : "has"} a new version. Here is what it means for you, in short.`,
    what: "In short",
    day: "When it applies",
    badge: "New",
    dayTitle: "In force from this day",
    daySub: (docs: string, published: string, _plural: boolean) => `${docs}, published on ${published}.`,
    from: "Published",
    to: "Applies",
    documents: "Documents",
    appliesTo: "Applies to",
    read: "Read it",
    where: {
      student: "The full text is in BusIn: open Profile, then Legal.",
      staff: "The full text is in BusIn Ops: open Profile, then Legal.",
      admin: "The full text is in the BusIn apps: open Profile, then Legal.",
    },
    action: "Read the new version",
    fallback: "Button not working? Open",
    note: [
      "If you do not agree with the new version, you can delete your account from your profile.",
      "Questions about your data? Ask your school's administration.",
    ],
    footer: (school: string) => [`You received this because you have a BusIn account at ${school}.`, BRAND.en],
  },
  fr: {
    titles: { terms: "Conditions d'utilisation", privacy: "Politique de confidentialité" },
    subject: (docs: string) => `BusIn met à jour ${docs}`,
    preheader: (day: string) => `La nouvelle version s'applique dès le ${day}. Voici ce qui change pour vous.`,
    tag: "Mentions légales",
    headline: (day: string) => `Ce qui change le ${day}`,
    lead: (docs: string, plural: boolean) => `${docs.charAt(0).toUpperCase()}${docs.slice(1)} ${plural ? "ont" : "a"} une nouvelle version. Voici ce qu'elle change pour vous, en bref.`,
    what: "En bref",
    day: "Quand elle s'applique",
    badge: "Nouvelle",
    dayTitle: "En vigueur dès ce jour",
    daySub: (docs: string, published: string, plural: boolean) => `${docs}, ${plural ? "publiées" : "publiée"} le ${published}.`,
    from: "Publiée",
    to: "S'applique",
    documents: "Documents",
    appliesTo: "S'applique à",
    read: "La lire",
    where: {
      student: "Le texte complet est dans BusIn : ouvrez Profil, puis Mentions légales.",
      staff: "Le texte complet est dans BusIn Ops : ouvrez Profil, puis Mentions légales.",
      admin: "Le texte complet est dans les applications BusIn : ouvrez Profil, puis Mentions légales.",
    },
    action: "Lire la nouvelle version",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: [
      "Si vous n'êtes pas d'accord avec la nouvelle version, vous pouvez supprimer votre compte depuis votre profil.",
      "Des questions sur vos données ? Adressez-vous à l'administration de votre école.",
    ],
    footer: (school: string) => [`Vous recevez ce message car vous avez un compte BusIn chez ${school}.`, BRAND.fr],
  },
} as const;

// How the documents are named in the subject and the headline (French needs its articles).
const DOCS = {
  en: {
    subject: { terms: "terms of use", privacy: "privacy policy", both: "terms of use and privacy policy" },
    headline: { terms: "terms of use", privacy: "privacy policy", both: "terms of use and privacy policy" },
  },
  fr: {
    subject: { terms: "ses conditions d'utilisation", privacy: "sa politique de confidentialité", both: "ses conditions d'utilisation et sa politique de confidentialité" },
    headline: { terms: "nos conditions d'utilisation", privacy: "notre politique de confidentialité", both: "nos conditions d'utilisation et notre politique de confidentialité" },
  },
} as const;

/** 36: a new version of BusIn's terms of use or privacy policy. */
export function renderLegalChanged(input: LegalChangedEmail): Rendered {
  const t = L[input.locale];
  const { school, locale, timeZone, role } = input;
  const kinds = (["terms", "privacy"] as const).filter((k) => input.documents.includes(k));
  if (!kinds.length) throw new Error("name at least one document");
  const changes = input.changes.map((c) => c.trim()).filter(Boolean);
  if (!changes.length) throw new Error("say what changes");
  const key = kinds.length === 2 ? "both" : kinds[0];
  const plural = key !== "privacy";
  const docsSubject = DOCS[locale].subject[key];
  const docsHeadline = DOCS[locale].headline[key];
  const applies = formatDate(input.effectiveOn, locale, timeZone);
  const subject = t.subject(docsSubject);
  const preheader = t.preheader(applies);
  const headline = t.headline(applies);
  const lead = t.lead(docsHeadline, plural);
  const url = input.readUrl ?? null;
  // "Terms of use and privacy policy": capital only at the start.
  const docTitles = kinds.map((k, i) => (i === 0 ? t.titles[k] : t.titles[k].charAt(0).toLowerCase() + t.titles[k].slice(1))).join(locale === "fr" ? " et " : " and ");
  const fields = [
    { label: t.documents, value: kinds.map((k) => t.titles[k]).join(", "), wide: true },
    { label: t.appliesTo, value: school, wide: true },
  ];

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline, lead, pattern: "pulse" },
    chapters: [
      chapter(t.what, bullets(changes)),
      chapter(
        t.day,
        calendar({
          ...dateParts(input.effectiveOn, locale, timeZone),
          title: t.dayTitle,
          sub: t.daySub(docTitles, formatDate(input.updatedOn, locale, timeZone), plural),
          chip: { label: t.badge },
        }),
      ),
      chapter(t.read, text(t.where[role], { size: 17, last: !url }) + (url ? action(t.action, url, t.fallback) : ""), true),
    ],
    notes: t.note,
    footer: [...t.footer(school)],
  });

  const txt = [
    headline,
    lead,
    "",
    t.what,
    ...changes.map((c) => `- ${c}`),
    "",
    t.day,
    `${t.from}: ${formatDate(input.updatedOn, locale, timeZone)}`,
    `${t.to}: ${applies}`,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    t.read,
    t.where[role],
    ...(url ? [`${t.action}: ${url}`] : []),
    "",
    ...t.note,
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

