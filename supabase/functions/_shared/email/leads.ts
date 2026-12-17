// The emails about the form on the website (public.interest_requests; docs/guides/landing.md):
//   37 "We received your request": to the address typed in the form, once submit_interest answers 'stored' (not
//      'already': one request per address and kind per 30 days). Kinds: 'school' (bring BusIn to your school) and
//      'notify' (tell me when the app is out). Route pattern. The address is not verified, so this email repeats only
//      the name and school typed, never the free message, so it cannot carry someone else's text to a stranger.
//   38 "A school is interested": to BusIn's team (platform admins, ADR 0027) for a 'school' request, with what the visitor
//      typed (name, school, email, language, message), all escaped, and the link to Leads in the console. Rise pattern.

import { action, chapter, details, layout, person, quote, steps, type Step, text } from "./layout.ts";
import { formatDateTime, portalLink } from "./admin.ts";
import { type EmailLocale, type Part, plain, type Rendered } from "./theme.ts";

const gap = `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>`;

const BRAND = { en: "BusIn, campus bus subscriptions and tracking.", fr: "BusIn, abonnements et suivi des bus de campus." } as const;

/** Cuts a typed value for a subject or a headline, so a long name cannot push the rest out. */
function clip(value: string, max: number): string {
  const v = value.trim().replace(/\s+/g, " ");
  return v.length > max ? `${v.slice(0, max - 3).trimEnd()}...` : v;
}

// ---------------------------------------------------------------- 37: to the visitor

export type LeadReceivedEmail = {
  /** The language of the form (interest_requests.locale). */
  locale: EmailLocale;
  kind: "school" | "notify";
  /** What they typed; a school request always has both. */
  name?: string | null;
  organisation?: string | null;
  email: string;
  receivedAt: string | Date;
  /** The visitor has no school: the sender picks a zone, for example Africa/Douala. */
  timeZone: string;
  /** The website, for "Invite your school" in the notify email. Leave out to show no button. */
  siteUrl?: string | null;
  assetBase: string;
};

const V = {
  en: {
    tag: "Request",
    ticket: "What you sent",
    nameLabel: "Name",
    replyTo: "Reply to",
    received: "Received",
    next: "Where it stands",
    today: "Today",
    arrival: "Arrival",
    fallback: "Button not working? Open",
    school: {
      subject: "We received your request to bring BusIn to your school",
      preheader: "We will get back to you to set your school up.",
      headline: (first: string | null) => (first ? `Thank you, ${first}. Your request is in` : "Your request is in"),
      lead: "We will get back to you to set your school up.",
      schoolLabel: "School",
      track: [
        { label: "Received", state: "done" },
        { label: "We write back", sub: "To this address", state: "now" },
        { label: "School set up", sub: "Admin invited", state: "next" },
        { label: "First boarding", state: "next" },
      ] as Step[],
      arrive:
        "Once your school is set up, its administrator signs in with Google and prepares the semester, billing, stops, buses and staff. Then your students subscribe from their phones, and staff scan them as they board.",
    },
    notify: {
      subject: "We will tell you when the BusIn app is out",
      preheader: "We will write once, when the app is ready.",
      headline: "You are on the list",
      lead: "We will write once, when the app is ready.",
      ask: "You asked",
      askValue: "An email when the app is out",
      track: [
        { label: "On the list", state: "done" },
        { label: "The app is ready", state: "now" },
        { label: "One email", sub: "To this address", state: "next" },
        { label: "You sign in", sub: "With Google", state: "next" },
      ] as Step[],
      arrive: "BusIn works once your school is on it. If it is not yet, you can ask it to join from the website.",
      action: "Invite your school",
    },
    note: [
      "We use your address only to answer this request.",
      "Did not fill in this form? You can ignore this email.",
    ],
    footer: ["You received this because this address was entered in the form on the BusIn website.", BRAND.en],
  },
  fr: {
    tag: "Demande",
    ticket: "Ce que vous avez envoyé",
    nameLabel: "Nom",
    replyTo: "Réponse à",
    received: "Reçue le",
    next: "Où en est votre demande",
    today: "Aujourd'hui",
    arrival: "Arrivée",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    school: {
      subject: "Nous avons bien reçu votre demande pour amener BusIn dans votre école",
      preheader: "Nous revenons vers vous pour installer votre école.",
      headline: (first: string | null) => (first ? `Merci, ${first}. Votre demande est arrivée` : "Votre demande est arrivée"),
      lead: "Nous revenons vers vous pour installer votre école.",
      schoolLabel: "École",
      track: [
        { label: "Reçue", state: "done" },
        { label: "Notre réponse", sub: "À cette adresse", state: "now" },
        { label: "École installée", sub: "Admin invité", state: "next" },
        { label: "Première montée", state: "next" },
      ] as Step[],
      arrive:
        "Une fois votre école installée, son administrateur se connecte avec Google et configure le semestre, la facturation, les arrêts, les bus et le personnel. Ensuite, vos étudiants s'abonnent depuis leur téléphone, et le personnel les scanne à la montée.",
    },
    notify: {
      subject: "Nous vous préviendrons à la sortie de l'application BusIn",
      preheader: "Nous écrirons une fois, quand l'application sera prête.",
      headline: "Vous êtes sur la liste",
      lead: "Nous écrirons une fois, quand l'application sera prête.",
      ask: "Votre demande",
      askValue: "Un e-mail à la sortie de l'application",
      track: [
        { label: "Sur la liste", state: "done" },
        { label: "L'application prête", state: "now" },
        { label: "Un seul e-mail", sub: "À cette adresse", state: "next" },
        { label: "Vous vous connectez", sub: "Avec Google", state: "next" },
      ] as Step[],
      arrive: "BusIn fonctionne dès que votre école l'utilise. Si ce n'est pas encore le cas, vous pouvez l'inviter depuis le site.",
      action: "Inviter votre école",
    },
    note: [
      "Votre adresse sert uniquement à répondre à cette demande.",
      "Vous n'avez pas rempli ce formulaire ? Vous pouvez ignorer cet e-mail.",
    ],
    footer: ["Vous recevez ce message car cette adresse a été saisie dans le formulaire du site BusIn.", BRAND.fr],
  },
} as const;

/** 37: the visitor's request arrived. */
export function renderLeadReceived(input: LeadReceivedEmail): Rendered {
  const t = V[input.locale];
  const { locale, timeZone, email } = input;
  const received = formatDateTime(input.receivedAt, locale, timeZone);
  const name = input.name?.trim() || null;
  // The email goes out as the request arrives, so the first stop is today.
  const track = (list: readonly Step[]): Step[] => list.map((s, i) => (i === 0 ? { ...s, sub: t.today } : s));
  const trackText = (list: readonly Step[]) => list.map((s, i) => `${i + 1}. ${s.label}${i === 0 ? ` (${t.today})` : s.sub ? ` (${s.sub})` : ""}`);

  if (input.kind === "school") {
    const k = t.school;
    const organisation = input.organisation?.trim();
    if (!name || !organisation) throw new Error("a school request has a name and a school");
    const first = clip(name.split(/\s+/)[0], 24);
    const fields = [
      { label: t.nameLabel, value: clip(name, 40), wide: true },
      { label: k.schoolLabel, value: organisation, wide: true },
      { label: t.replyTo, value: email, wide: true },
      { label: t.received, value: received, wide: true },
    ];
    const html = layout({
      locale,
      title: k.subject,
      preheader: k.preheader,
      assetBase: input.assetBase,
      hero: { tag: t.tag, headline: k.headline(first), lead: k.lead, pattern: "route" },
      chapters: [
        chapter(t.ticket, details(fields)),
        chapter(t.next, steps(track(k.track))),
        chapter(t.arrival, text(k.arrive, { size: 17, last: true }), true),
      ],
      notes: t.note,
      footer: [...t.footer],
    });
    const txt = [
      k.headline(first),
      k.lead,
      "",
      t.ticket,
      ...fields.map((f) => `${f.label}: ${f.value}`),
      "",
      t.next,
      ...trackText(k.track),
      "",
      t.arrival,
      k.arrive,
      "",
      ...t.note,
      "",
      "--",
      ...t.footer,
    ].join("\n");
    return { subject: k.subject, preheader: k.preheader, html, text: txt };
  }

  const k = t.notify;
  const site = input.siteUrl ?? null;
  const fields = [
    ...(name ? [{ label: t.nameLabel, value: clip(name, 40), wide: true }] : []),
    { label: k.ask, value: k.askValue, wide: true },
    { label: t.replyTo, value: email, wide: true },
    { label: t.received, value: received, wide: true },
  ];
  const html = layout({
    locale,
    title: k.subject,
    preheader: k.preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: k.headline, lead: k.lead, pattern: "route" },
    chapters: [
      chapter(t.ticket, details(fields)),
      chapter(t.next, steps(track(k.track))),
      chapter(t.arrival, text(k.arrive, { size: 17, last: !site }) + (site ? action(k.action, site, t.fallback) : ""), true),
    ],
    notes: t.note,
    footer: [...t.footer],
  });
  const txt = [
    k.headline,
    k.lead,
    "",
    t.ticket,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    t.next,
    ...trackText(k.track),
    "",
    t.arrival,
    k.arrive,
    ...(site ? [`${k.action}: ${site}`] : []),
    "",
    ...t.note,
    "",
    "--",
    ...t.footer,
  ].join("\n");
  return { subject: k.subject, preheader: k.preheader, html, text: txt };
}

// ---------------------------------------------------------------- 38: to BusIn's team

export type SchoolLeadEmail = {
  /** The team member's language. */
  locale: EmailLocale;
  /** What the visitor typed. */
  name: string;
  organisation: string;
  email: string;
  message?: string | null;
  /** The language the visitor used on the website, to answer in it. */
  leadLocale: EmailLocale;
  receivedAt: string | Date;
  timeZone: string;
  /** The portal's address; the email links to the new school leads in the console. */
  portalUrl: string;
  assetBase: string;
};

const B = {
  en: {
    subject: (org: string) => `New school lead: ${org}`,
    preheader: (name: string, org: string) => `${name} asked to bring BusIn to ${org}.`,
    tag: "New lead",
    headline: (org: string) => `${org} is interested in BusIn`,
    lead: "A school filled in the form on the website.",
    ticket: "Who wrote",
    chip: "New lead",
    to: "School",
    email: "Email",
    language: "Language",
    languages: { en: "English", fr: "French" },
    received: "Received",
    said: "What they wrote",
    noMessage: "They left no message.",
    arrival: "Your move",
    arrive: (lang: string): Part[] => ["Reply to them, in ", { strong: lang }, ", mark the lead contacted with a note, and create the school from it when they are ready."],
    action: "Open the leads",
    fallback: "Button not working? Open",
    note: ["They were told we use their address only to answer this request: keep it off any mailing list."],
    footer: ["You received this as a member of the BusIn team, from the form on the website.", BRAND.en],
  },
  fr: {
    subject: (org: string) => `Nouveau contact école : ${org}`,
    preheader: (name: string, org: string) => `${name} souhaite amener BusIn à ${org}.`,
    tag: "Nouveau contact",
    headline: (org: string) => `${org} s'intéresse à BusIn`,
    lead: "Une école a rempli le formulaire du site.",
    ticket: "Qui a écrit",
    chip: "Nouveau contact",
    to: "École",
    email: "E-mail",
    language: "Langue",
    languages: { en: "Anglais", fr: "Français" },
    received: "Reçu le",
    said: "Leur message",
    noMessage: "Aucun message.",
    arrival: "À vous",
    arrive: (lang: string): Part[] => ["Répondez-leur, en ", { strong: lang.toLowerCase() }, ", marquez le contact comme contacté avec une note, et créez l'école à partir de lui quand elle est prête."],
    action: "Ouvrir les contacts",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    note: ["On leur a dit que leur adresse sert uniquement à répondre à cette demande : ne l'ajoutez à aucune liste de diffusion."],
    footer: ["Vous recevez ce message en tant que membre de l'équipe BusIn, depuis le formulaire du site.", BRAND.fr],
  },
} as const;

/** 38: a school asked for BusIn on the website. */
export function renderSchoolLead(input: SchoolLeadEmail): Rendered {
  const t = B[input.locale];
  const { locale, timeZone } = input;
  const name = input.name.trim();
  const organisation = input.organisation.trim();
  if (!name || !organisation) throw new Error("a school request has a name and a school");
  const message = input.message?.trim() || null;
  const lang = t.languages[input.leadLocale];
  const url = portalLink(input.portalUrl, "/platform/leads?kind=school&status=new");
  const subject = t.subject(clip(organisation, 60));
  const preheader = t.preheader(clip(name, 40), clip(organisation, 60));
  const headline = t.headline(clip(organisation, 70));
  const fields = [
    { label: t.to, value: organisation, wide: true },
    { label: t.language, value: lang },
    { label: t.received, value: formatDateTime(input.receivedAt, locale, timeZone) },
  ];
  const arrive = t.arrive(lang);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline, lead: t.lead, pattern: "rise" },
    chapters: [
      chapter(t.ticket, person({ name: clip(name, 40), email: input.email, chip: t.chip }) + gap + details(fields)),
      chapter(t.said, message ? quote(message) : text(t.noMessage, { muted: true, last: true })),
      chapter(t.arrival, text(arrive, { size: 17 }) + action(t.action, url, t.fallback), true),
    ],
    notes: t.note,
    footer: [...t.footer],
  });

  const txt = [
    headline,
    t.lead,
    "",
    t.ticket,
    name,
    `${t.email}: ${input.email}`,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    t.said,
    message ?? t.noMessage,
    "",
    t.arrival,
    plain(arrive),
    `${t.action}: ${url}`,
    "",
    ...t.note,
    "",
    "--",
    ...t.footer,
  ].join("\n");

  return { subject, preheader, html, text: txt };
}
