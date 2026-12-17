// The emails about the form on the website (public.interest_requests; docs/guides/landing.md):
//   37 "We received your request": to the address typed in the form, once submit_interest answers 'stored' (not
//      'already': one request per address and kind per 30 days). Kinds: 'school' (bring BusIn to your school) and
//      'notify' (tell me when the app is out). Route pattern. The address is not verified, so this email repeats only
//      the name and school typed, never the free message, so it cannot carry someone else's text to a stranger.
//   38 "A school is interested": to BusIn's team (platform admins, ADR 0027) for a 'school' request, with what the visitor
//      typed (name, school, email, language, message), all escaped, and the link to Leads in the console. Rise pattern.

import { action, chapter, layout, pass, text, wayThere } from "./layout.ts";
import { formatDateTime, portalLink } from "./admin.ts";
import { esc, type EmailLocale, FONT, LIGHT, type Part, plain, type Rendered } from "./theme.ts";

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
    pass: "Request",
    from: "From",
    to: "To",
    replyTo: "Reply to",
    received: "Received",
    next: "What happens next",
    arrival: "Arrival",
    fallback: "Button not working? Open",
    school: {
      subject: "We received your request to bring BusIn to your school",
      preheader: "We will get back to you to set your school up.",
      headline: (first: string | null) => (first ? `Thank you, ${first}. Your request is in` : "Your request is in"),
      lead: "We will get back to you to set your school up.",
      badge: "School",
      schoolLabel: "School",
      steps: [
        ["We read your request and write back to this address."],
        ["We set your school up on BusIn and invite its first administrator by email."],
        ["That administrator signs in with Google and sets up the semester, billing, stops, buses and staff."],
      ] as Part[][],
      arrive: "Then your students subscribe from their phones, and staff scan them as they board.",
    },
    notify: {
      subject: "We will tell you when the BusIn app is out",
      preheader: "We will write once, when the app is ready.",
      headline: "You are on the list",
      lead: "We will write once, when the app is ready.",
      badge: "Notify me",
      you: "You",
      ask: "You asked",
      askValue: "An email when the app is out",
      steps: [
        ["When the app is ready, we write to this address, once."],
        ["You install it and sign in with your school Google account."],
      ] as Part[][],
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
    pass: "Demande",
    from: "De",
    to: "Vers",
    replyTo: "Réponse à",
    received: "Reçue le",
    next: "La suite",
    arrival: "Arrivée",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    school: {
      subject: "Nous avons bien reçu votre demande pour amener BusIn dans votre école",
      preheader: "Nous revenons vers vous pour installer votre école.",
      headline: (first: string | null) => (first ? `Merci, ${first}. Votre demande est arrivée` : "Votre demande est arrivée"),
      lead: "Nous revenons vers vous pour installer votre école.",
      badge: "École",
      schoolLabel: "École",
      steps: [
        ["Nous lisons votre demande et répondons à cette adresse."],
        ["Nous installons votre école sur BusIn et invitons son premier administrateur par e-mail."],
        ["Cet administrateur se connecte avec Google et configure le semestre, la facturation, les arrêts, les bus et le personnel."],
      ] as Part[][],
      arrive: "Ensuite, vos étudiants s'abonnent depuis leur téléphone, et le personnel les scanne à la montée.",
    },
    notify: {
      subject: "Nous vous préviendrons à la sortie de l'application BusIn",
      preheader: "Nous écrirons une fois, quand l'application sera prête.",
      headline: "Vous êtes sur la liste",
      lead: "Nous écrirons une fois, quand l'application sera prête.",
      badge: "Prévenez-moi",
      you: "Vous",
      ask: "Votre demande",
      askValue: "Un e-mail à la sortie de l'application",
      steps: [
        ["Quand l'application est prête, nous écrivons à cette adresse, une fois."],
        ["Vous l'installez et vous vous connectez avec le compte Google de votre école."],
      ] as Part[][],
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

  if (input.kind === "school") {
    const k = t.school;
    const organisation = input.organisation?.trim();
    if (!name || !organisation) throw new Error("a school request has a name and a school");
    const first = clip(name.split(/\s+/)[0], 24);
    const fields = [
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
        chapter(t.ticket, pass({ title: t.pass, badge: k.badge, fromLabel: t.from, from: clip(name, 40), toLabel: t.to, to: "BusIn", fields })),
        chapter(t.next, wayThere(k.steps)),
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
      `${t.from}: ${name}`,
      ...fields.map((f) => `${f.label}: ${f.value}`),
      "",
      t.next,
      ...k.steps.map((s, i) => `${i + 1}. ${plain(s)}`),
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
      chapter(t.ticket, pass({ title: t.pass, badge: k.badge, fromLabel: t.from, from: name ? clip(name, 40) : k.you, toLabel: t.to, to: "BusIn", fields })),
      chapter(t.next, wayThere(k.steps)),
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
    ...k.steps.map((s, i) => `${i + 1}. ${plain(s)}`),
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
    pass: "School lead",
    badge: "New",
    from: "From",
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
    pass: "Contact école",
    badge: "Nouveau",
    from: "De",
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

/** The visitor's message, quoted as typed: escaped, line breaks kept, beside an orange rule. */
function quote(message: string): string {
  const body = message
    .trim()
    .split(/\r?\n/)
    .map((line) => esc(line))
    .join("<br>");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="3" bgcolor="${LIGHT.accent}" style="width:3px;background-color:${LIGHT.accent};font-size:0;line-height:0;">&nbsp;</td>
<td class="b-surface2 t-fg" bgcolor="${LIGHT.surface2}" style="background-color:${LIGHT.surface2};padding:14px 18px;font-family:${FONT};font-size:16px;line-height:25px;color:${LIGHT.fg};overflow-wrap:break-word;word-break:break-word;">${body}</td>
</tr></table>`;
}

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
    { label: t.email, value: input.email, wide: true },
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
      chapter(t.ticket, pass({ title: t.pass, badge: t.badge, fromLabel: t.from, from: clip(name, 40), toLabel: t.to, to: clip(organisation, 40), fields })),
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
    `${t.from}: ${name}`,
    `${t.to}: ${organisation}`,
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
