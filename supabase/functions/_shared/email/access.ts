// Access emails: who may use BusIn, and as what.
//   32 "Your access request was accepted or declined" (ADR 0026): someone with a student account asked a school for staff
//      access in the ops app (request_staff_access); the school's administrators approved it (the account becomes
//      verified staff of the school) or declined it, with an optional note. A decline changes nothing else, and the
//      person may ask again while requests are left (3 in all, 20261117170000_staff_request_limit). Accepted: arrival;
//      declined: break. Staff use the ops app, which has no web address: these emails say where to go, with no button.
//   35 "Your account was suspended or reactivated" (20261114160000_roles_suspended): an administrator of the school
//      suspended the account (admin_set_user_status) or restored it. A suspended account can do nothing and nothing is
//      done to it until it is restored. No reason is recorded, so the email sends the person to the school. Pattern frame.

import { action, bullets, chapter, layout, pass, text } from "./layout.ts";
import { quote } from "./installments.ts";
import { type EmailLocale, formatDate, formatShortDate, type Part, plain, type Rendered } from "./theme.ts";

type Role = "student" | "staff" | "admin";

export type StaffRequestDecidedEmail = {
  locale: EmailLocale;
  school: string;
  /** The person's own address: the account the request came from. */
  email: string;
  decision: "approved" | "declined";
  /** When they asked. The profile clears it on a decision, so the sender reads it first; left out, the email skips it. */
  requestedAt?: string | Date | null;
  decidedAt: string | Date;
  /** The administrators' note, shown as given (declines only; optional). */
  note?: string | null;
  /** Requests still allowed after this one (my_staff_request.requests_left), for a decline. */
  requestsLeft?: number | null;
  /** The school's time zone, for the dates. */
  timeZone: string;
  assetBase: string;
};

export type AccountStatusEmail = {
  locale: EmailLocale;
  school: string;
  role: Role;
  change: "suspended" | "restored";
  /** When this change was made. */
  changedAt: string | Date;
  /** For a restore: when the account was suspended (the audit log has it). Left out, the email skips it. */
  suspendedAt?: string | Date | null;
  /**
   * For a restore: the student web app (students) or the portal's sign-in page (administrators). Staff use the ops
   * app, which has no web address, so no link is shown to them even if one is given.
   */
  appUrl?: string | null;
  timeZone: string;
  assetBase: string;
};

const T = {
  en: {
    happened: "What happened",
    ticket: "Your ticket",
    fallback: "Button not working? Open",
    you: "You",
    to: "To",
    from: "From",
    signedInAs: "Signed in as",
    asked: "Asked",
    school: "School",
    role: "Role",
    roles: { student: "Student", staff: "Staff", admin: "Administrator" },
    brand: "BusIn, campus bus subscriptions and tracking.",

    request: {
      tag: "Staff access",
      footer: (school: string) => `You received this because you asked ${school} for staff access in BusIn Ops.`,
      story: (asked: string | null, school: string, decided: string, verb: string) =>
        asked
          ? `On ${asked} you asked ${school} for staff access in BusIn Ops. Its administrators ${verb} it on ${decided}.`
          : `You asked ${school} for staff access in BusIn Ops. Its administrators ${verb} it on ${decided}.`,
      approved: {
        verb: "approved",
        subject: (school: string) => `Your staff access to ${school} is approved`,
        preheader: "Open BusIn Ops on your phone: it now opens for your school.",
        headline: "Welcome to the team",
        lead: (school: string) => `${school} approved your request for staff access.`,
        pass: "Staff pass",
        badge: "Staff",
        approvedOn: "Approved",
        changes: "What changes",
        list: [
          "BusIn Ops opens for you. Drivers and assistants run the trips and scan students as they board.",
          "An administrator puts you on trips, and you see them in the app.",
          "This account is no longer a student account. To ride as a student, use another Google account.",
        ],
        arrival: "Arrival",
        arrive: (email: string, school: string): Part[] => ["Open ", { strong: "BusIn Ops" }, " on your Android phone, signed in as ", { strong: email }, `. It now opens for ${school}.`],
        note: (school: string) => [`Did not ask for this? Contact ${school}: an administrator can make your account a student's again.`],
      },
      declined: {
        verb: "declined",
        subject: (school: string) => `Your staff access request to ${school} was declined`,
        preheader: (left: number | null) =>
          left === 0 ? "Your account stays as it was. Ask the school to invite you." : left ? `Your account stays as it was. You can ask ${left} more ${left === 1 ? "time" : "times"}.` : "Your account stays as it was.",
        headline: "Your request was declined",
        lead: (school: string) => `${school} declined your request for staff access. Your account stays as it was.`,
        noNote: "They left no note.",
        theirNote: "The school's note",
        pass: "Staff access request",
        badge: "Declined",
        declinedOn: "Declined",
        left: "Requests left",
        leftValue: (n: number) => `${n} of 3`,
        same: "What stays the same",
        list: ["Your account stays as it was. Nothing is blocked.", "You can still use this address as a student, in the BusIn app."],
        arrival: "What you can do",
        again: (school: string, left: number | null): Part[] =>
          left === 0
            ? ["You have used all your requests for staff access. ", { strong: `Ask ${school}'s administrator to invite you` }, ": the app opens as soon as they do."]
            : left
              ? [`If you work for ${school}, talk to its administrators, then ask again in BusIn Ops. `, { strong: `You can ask ${left} more ${left === 1 ? "time" : "times"}.` }]
              : [`If you work for ${school}, talk to its administrators, then ask again in BusIn Ops.`],
        note: ["Each school's administrators decide who joins its staff. BusIn does not."],
      },
    },

    status: {
      tag: "Account",
      pass: "BusIn account",
      before: "Before",
      now: "Now",
      active: "Active",
      suspendedWord: "Suspended",
      footer: (school: string) => `You received this because this address has a BusIn account at ${school}.`,
      suspended: {
        subject: "Your BusIn account is suspended",
        preheader: (school: string, date: string) => `${school} suspended it on ${date}. Its transport office can tell you why.`,
        headline: "Your BusIn account is suspended",
        lead: (school: string, date: string) => `${school} suspended it on ${date}. Only the school can restore it.`,
        story: (date: string, school: string) => `On ${date}, ${school} suspended your BusIn account. The school did not give a reason in BusIn: its transport office can tell you why.`,
        meanwhile: "While it lasts",
        list: {
          student: [
            "BusIn shows that your account is suspended, and your boarding code is refused at the bus.",
            "You cannot ask for a subscription or send proofs of payment.",
            "Your subscriptions stay as they are: nothing is changed on them until the account is restored.",
          ],
          staff: ["BusIn Ops does not open: no trips and no scanning.", "You cannot be put on new trips."],
          admin: ["The BusIn portal does not open for you."],
        },
        kept: "Your account and its data stay as they are. Nothing is deleted.",
        arrival: "What to do",
        arrive: (school: string): Part[] => [{ strong: `Contact ${school}'s transport office` }, " to find out why. Only the school can restore your account, and we email you when it does."],
        note: (school: string) => [`Only ${school}'s administrators can suspend or restore your account.`],
      },
      restored: {
        subject: "Your BusIn account is active again",
        preheader: { student: "Your boarding code works again.", staff: "BusIn Ops opens again.", admin: "The BusIn portal opens again." },
        headline: "Your account is active again",
        lead: (school: string, date: string) => `${school} restored it on ${date}.`,
        story: (suspended: string | null, school: string, date: string) =>
          suspended ? `${school} suspended your BusIn account on ${suspended} and restored it on ${date}.` : `On ${date}, ${school} restored your BusIn account.`,
        works: "What works again",
        list: {
          student: ["With an approved subscription, your boarding code works again at the bus.", "You can ask for a subscription and send proofs of payment."],
          staff: ["BusIn Ops opens again, for trips and scanning.", "An administrator can put you on trips again."],
          admin: ["The BusIn portal opens again."],
        },
        arrival: "Arrival",
        arrive: {
          student: "Open BusIn to check your subscription and your boarding code.",
          staff: "Open BusIn Ops on your Android phone: it opens as usual.",
          admin: "Open the BusIn portal to pick up where you left off.",
        },
        action: "Open BusIn",
        note: (school: string) => [`A question about the suspension? Contact ${school}'s transport office.`],
      },
    },
  },
  fr: {
    happened: "Ce qui s'est passé",
    ticket: "Votre billet",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    you: "Vous",
    to: "Vers",
    from: "De",
    signedInAs: "Connexion avec",
    asked: "Demandé",
    school: "École",
    role: "Rôle",
    roles: { student: "Étudiant", staff: "Personnel", admin: "Administrateur" },
    brand: "BusIn, abonnements et suivi des bus de campus.",

    request: {
      tag: "Accès du personnel",
      footer: (school: string) => `Vous recevez ce message car vous avez demandé l'accès du personnel à ${school} dans BusIn Ops.`,
      story: (asked: string | null, school: string, decided: string, verb: string) =>
        asked
          ? `Le ${asked}, vous avez demandé l'accès du personnel à ${school} dans BusIn Ops. Ses administrateurs l'ont ${verb} le ${decided}.`
          : `Vous avez demandé l'accès du personnel à ${school} dans BusIn Ops. Ses administrateurs l'ont ${verb} le ${decided}.`,
      approved: {
        verb: "approuvée",
        subject: (school: string) => `Votre accès du personnel chez ${school} est approuvé`,
        preheader: "Ouvrez BusIn Ops sur votre téléphone : l'application s'ouvre désormais pour votre école.",
        headline: "Bienvenue dans l'équipe",
        lead: (school: string) => `${school} a approuvé votre demande d'accès du personnel.`,
        pass: "Carte du personnel",
        badge: "Personnel",
        approvedOn: "Approuvé",
        changes: "Ce qui change",
        list: [
          "BusIn Ops s'ouvre pour vous. Les chauffeurs et assistants font les trajets et scannent les étudiants à la montée.",
          "Un administrateur vous affecte aux trajets, et vous les voyez dans l'application.",
          "Ce compte n'est plus un compte étudiant. Pour prendre le bus en tant qu'étudiant, utilisez un autre compte Google.",
        ],
        arrival: "Arrivée",
        arrive: (email: string, school: string): Part[] => [
          "Ouvrez ",
          { strong: "BusIn Ops" },
          " sur votre téléphone Android, avec le compte ",
          { strong: email },
          `. L'application s'ouvre désormais pour ${school}.`,
        ],
        note: (school: string) => [`Vous n'avez rien demandé ? Contactez ${school} : un administrateur peut refaire de votre compte un compte étudiant.`],
      },
      declined: {
        verb: "refusée",
        subject: (school: string) => `Votre demande d'accès du personnel chez ${school} a été refusée`,
        preheader: (left: number | null) =>
          left === 0
            ? "Votre compte reste tel quel. Demandez à l'école de vous inviter."
            : left
              ? `Votre compte reste tel quel. Vous pouvez encore demander ${left} fois.`
              : "Votre compte reste tel quel.",
        headline: "Votre demande a été refusée",
        lead: (school: string) => `${school} a refusé votre demande d'accès du personnel. Votre compte reste tel quel.`,
        noNote: "Aucune note n'a été laissée.",
        theirNote: "La note de l'école",
        pass: "Demande d'accès du personnel",
        badge: "Refusée",
        declinedOn: "Refusée",
        left: "Demandes restantes",
        leftValue: (n: number) => `${n} sur 3`,
        same: "Ce qui ne change pas",
        list: ["Votre compte reste tel quel. Rien n'est bloqué.", "Vous pouvez toujours utiliser cette adresse en tant qu'étudiant, dans l'application BusIn."],
        arrival: "Ce que vous pouvez faire",
        again: (school: string, left: number | null): Part[] =>
          left === 0
            ? ["Vous avez utilisé toutes vos demandes d'accès du personnel. ", { strong: `Demandez à l'administrateur de ${school} de vous inviter` }, " : l'application s'ouvre dès qu'il le fait."]
            : left
              ? [`Si vous travaillez pour ${school}, parlez-en à ses administrateurs, puis demandez à nouveau dans BusIn Ops. `, { strong: `Vous pouvez encore demander ${left} fois.` }]
              : [`Si vous travaillez pour ${school}, parlez-en à ses administrateurs, puis demandez à nouveau dans BusIn Ops.`],
        note: ["Ce sont les administrateurs de chaque école qui décident qui rejoint son personnel, pas BusIn."],
      },
    },

    status: {
      tag: "Compte",
      pass: "Compte BusIn",
      before: "Avant",
      now: "Maintenant",
      active: "Actif",
      suspendedWord: "Suspendu",
      footer: (school: string) => `Vous recevez ce message car cette adresse a un compte BusIn chez ${school}.`,
      suspended: {
        subject: "Votre compte BusIn est suspendu",
        preheader: (school: string, date: string) => `${school} l'a suspendu le ${date}. Son service transport peut vous dire pourquoi.`,
        headline: "Votre compte BusIn est suspendu",
        lead: (school: string, date: string) => `${school} l'a suspendu le ${date}. Seule l'école peut le rétablir.`,
        story: (date: string, school: string) =>
          `Le ${date}, ${school} a suspendu votre compte BusIn. L'école n'a pas indiqué de raison dans BusIn : son service transport peut vous dire pourquoi.`,
        meanwhile: "Pendant la suspension",
        list: {
          student: [
            "BusIn indique que votre compte est suspendu, et votre code d'embarquement est refusé au bus.",
            "Vous ne pouvez ni demander un abonnement ni envoyer de preuve de paiement.",
            "Vos abonnements restent tels quels : rien n'y est changé jusqu'au rétablissement du compte.",
          ],
          staff: ["BusIn Ops ne s'ouvre pas : ni trajets ni scans.", "On ne peut pas vous affecter à de nouveaux trajets."],
          admin: ["Le portail BusIn ne s'ouvre pas pour vous."],
        },
        kept: "Votre compte et ses données restent tels quels. Rien n'est supprimé.",
        arrival: "Que faire",
        arrive: (school: string): Part[] => [
          { strong: `Contactez le service transport de ${school}` },
          " pour en connaître la raison. Seule l'école peut rétablir votre compte, et nous vous écrivons dès qu'elle le fait.",
        ],
        note: (school: string) => [`Seuls les administrateurs de ${school} peuvent suspendre ou rétablir votre compte.`],
      },
      restored: {
        subject: "Votre compte BusIn est de nouveau actif",
        preheader: {
          student: "Votre code d'embarquement fonctionne à nouveau.",
          staff: "BusIn Ops s'ouvre à nouveau.",
          admin: "Le portail BusIn s'ouvre à nouveau.",
        },
        headline: "Votre compte est de nouveau actif",
        lead: (school: string, date: string) => `${school} l'a rétabli le ${date}.`,
        story: (suspended: string | null, school: string, date: string) =>
          suspended ? `${school} a suspendu votre compte BusIn le ${suspended} et l'a rétabli le ${date}.` : `Le ${date}, ${school} a rétabli votre compte BusIn.`,
        works: "Ce qui fonctionne à nouveau",
        list: {
          student: [
            "Avec un abonnement approuvé, votre code d'embarquement fonctionne à nouveau au bus.",
            "Vous pouvez demander un abonnement et envoyer des preuves de paiement.",
          ],
          staff: ["BusIn Ops s'ouvre à nouveau, pour les trajets et les scans.", "Un administrateur peut de nouveau vous affecter à des trajets."],
          admin: ["Le portail BusIn s'ouvre à nouveau."],
        },
        arrival: "Arrivée",
        arrive: {
          student: "Ouvrez BusIn pour vérifier votre abonnement et votre code d'embarquement.",
          staff: "Ouvrez BusIn Ops sur votre téléphone Android : elle s'ouvre comme d'habitude.",
          admin: "Ouvrez le portail BusIn pour reprendre là où vous en étiez.",
        },
        action: "Ouvrir BusIn",
        note: (school: string) => [`Une question sur la suspension ? Contactez le service transport de ${school}.`],
      },
    },
  },
} as const;

const gap = `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>`;

// ---------- 32: the staff access request was decided ----------

export function renderStaffRequestDecided(input: StaffRequestDecidedEmail): Rendered {
  const t = T[input.locale];
  const q = t.request;
  const { locale, school, email, timeZone } = input;
  const asked = input.requestedAt ? formatDate(input.requestedAt, locale, timeZone) : null;
  const decided = formatDate(input.decidedAt, locale, timeZone);
  const footer = [q.footer(school), t.brand];
  const dates = [
    ...(input.requestedAt ? [{ label: t.asked, value: formatShortDate(input.requestedAt, locale, timeZone), nowrap: true }] : []),
  ];

  if (input.decision === "approved") {
    const a = q.approved;
    const story = q.story(asked, school, decided, a.verb);
    const subject = a.subject(school);
    const arrive = a.arrive(email, school);
    const fields = [
      { label: t.signedInAs, value: email, wide: true },
      ...dates,
      { label: a.approvedOn, value: formatShortDate(input.decidedAt, locale, timeZone), nowrap: true },
    ];
    const html = layout({
      locale,
      title: subject,
      preheader: a.preheader,
      assetBase: input.assetBase,
      hero: { tag: q.tag, headline: a.headline, lead: a.lead(school), pattern: "arrival" },
      chapters: [
        chapter(t.happened, text(story, { last: true })),
        chapter(t.ticket, pass({ title: a.pass, badge: a.badge, fromLabel: t.from, from: t.you, toLabel: t.to, to: school, fields })),
        chapter(a.changes, bullets([...a.list])),
        chapter(a.arrival, text(arrive, { size: 17, last: true }), true),
      ],
      notes: a.note(school),
      footer,
    });
    const txt = [
      a.headline,
      a.lead(school),
      "",
      t.happened,
      story,
      "",
      t.ticket,
      ...fields.map((f) => `${f.label}: ${f.value}`),
      "",
      a.changes,
      ...a.list.map((l) => `- ${l}`),
      "",
      a.arrival,
      plain(arrive),
      "",
      ...a.note(school),
      "",
      "--",
      ...footer,
    ].join("\n");
    return { subject, preheader: a.preheader, html, text: txt };
  }

  const d = q.declined;
  const left = input.requestsLeft == null ? null : Math.max(0, Math.round(input.requestsLeft));
  const note = input.note?.trim() || null;
  const story = q.story(asked, school, decided, d.verb) + (note ? "" : ` ${d.noNote}`);
  const subject = d.subject(school);
  const preheader = d.preheader(left);
  const again = d.again(school, left);
  const fields = [
    { label: t.signedInAs, value: email, wide: true },
    ...dates,
    { label: d.declinedOn, value: formatShortDate(input.decidedAt, locale, timeZone), nowrap: true },
    ...(left == null ? [] : [{ label: d.left, value: d.leftValue(left), nowrap: true }]),
  ];
  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: q.tag, headline: d.headline, lead: d.lead(school), pattern: "break" },
    chapters: [
      chapter(t.happened, text(story, { last: true })),
      ...(note ? [chapter(d.theirNote, quote(note))] : []),
      chapter(t.ticket, pass({ title: d.pass, badge: d.badge, fromLabel: t.from, from: t.you, toLabel: t.to, to: school, fields, voided: true })),
      chapter(d.same, bullets([...d.list])),
      chapter(d.arrival, text(again, { size: 17, last: true }), true),
    ],
    notes: d.note,
    footer,
  });
  const txt = [
    d.headline,
    d.lead(school),
    "",
    t.happened,
    story,
    ...(note ? ["", d.theirNote, note] : []),
    "",
    t.ticket,
    ...fields.map((f) => `${f.label}: ${f.value}`),
    "",
    d.same,
    ...d.list.map((l) => `- ${l}`),
    "",
    d.arrival,
    plain(again),
    "",
    ...d.note,
    "",
    "--",
    ...footer,
  ].join("\n");
  return { subject, preheader, html, text: txt };
}

// ---------- 35: the account was suspended or restored ----------

export function renderAccountStatus(input: AccountStatusEmail): Rendered {
  const t = T[input.locale];
  const s = t.status;
  const { locale, school, role, timeZone } = input;
  const date = formatDate(input.changedAt, locale, timeZone);
  const short = formatShortDate(input.changedAt, locale, timeZone);
  const footer = [s.footer(school), t.brand];
  const fields = [
    { label: t.school, value: school },
    { label: t.role, value: t.roles[role] },
  ];

  if (input.change === "suspended") {
    const x = s.suspended;
    const story = x.story(date, school);
    const list = x.list[role];
    const arrive = x.arrive(school);
    const html = layout({
      locale,
      title: x.subject,
      preheader: x.preheader(school, date),
      assetBase: input.assetBase,
      hero: { tag: s.tag, headline: x.headline, lead: x.lead(school, date), pattern: "frame" },
      chapters: [
        chapter(t.happened, text(story, { last: true })),
        chapter(t.ticket, pass({ title: s.pass, badge: short, fromLabel: s.before, from: s.active, toLabel: s.now, to: s.suspendedWord, fields, voided: true })),
        chapter(x.meanwhile, bullets([...list]) + gap + text(x.kept, { last: true })),
        chapter(x.arrival, text(arrive, { size: 17, last: true }), true),
      ],
      notes: x.note(school),
      footer,
    });
    const txt = [
      x.headline,
      x.lead(school, date),
      "",
      t.happened,
      story,
      "",
      x.meanwhile,
      ...list.map((l) => `- ${l}`),
      x.kept,
      "",
      x.arrival,
      plain(arrive),
      "",
      ...x.note(school),
      "",
      "--",
      ...footer,
    ].join("\n");
    return { subject: x.subject, preheader: x.preheader(school, date), html, text: txt };
  }

  const x = s.restored;
  const suspended = input.suspendedAt ? formatDate(input.suspendedAt, locale, timeZone) : null;
  const story = x.story(suspended, school, date);
  const list = x.list[role];
  const url = role === "staff" ? null : input.appUrl ?? null;
  const preheader = x.preheader[role];
  const html = layout({
    locale,
    title: x.subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: s.tag, headline: x.headline, lead: x.lead(school, date), pattern: "frame" },
    chapters: [
      chapter(t.happened, text(story, { last: true })),
      chapter(t.ticket, pass({ title: s.pass, badge: short, fromLabel: s.before, from: s.suspendedWord, toLabel: s.now, to: s.active, fields })),
      chapter(x.works, bullets([...list])),
      chapter(x.arrival, text(x.arrive[role], { size: 17, last: !url }) + (url ? action(x.action, url, t.fallback) : ""), true),
    ],
    notes: x.note(school),
    footer,
  });
  const txt = [
    x.headline,
    x.lead(school, date),
    "",
    t.happened,
    story,
    "",
    x.works,
    ...list.map((l) => `- ${l}`),
    "",
    x.arrival,
    x.arrive[role],
    ...(url ? [`${x.action}: ${url}`] : []),
    "",
    ...x.note(school),
    "",
    "--",
    ...footer,
  ].join("\n");
  return { subject: x.subject, preheader, html, text: txt };
}
