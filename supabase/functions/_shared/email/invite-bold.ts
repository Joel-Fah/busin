// Version B of the invitation (see layout-bold.ts), for the side-by-side comparison with invite.ts.
// The same facts, told as a trip: where it starts, your ticket, the way there, arrival.

import { formatDate, type InviteEmail, plain, T, type Part } from "./invite.ts";
import type { Rendered } from "./layout.ts";
import { action, chapter, layoutBold, pass, text, wayThere } from "./layout-bold.ts";

const B = {
  en: {
    stop: "STOP",
    headline: (s: string) => `Next stop: ${s}`,
    lead: { staff: "An invitation to join its staff on BusIn.", admin: "An invitation to run it on BusIn." },
    start: "Where it starts",
    ticket: "Your ticket",
    way: "The way there",
    arrival: "Arrival",
    pass: "Boarding pass",
    from: "From",
    you: "You",
    to: "To",
    by: "Invited by",
  },
  fr: {
    stop: "ARRÊT",
    headline: (s: string) => `Prochain arrêt : ${s}`,
    lead: { staff: "Une invitation à rejoindre son personnel sur BusIn.", admin: "Une invitation à l'administrer sur BusIn." },
    start: "Le départ",
    ticket: "Votre billet",
    way: "Le trajet",
    arrival: "Arrivée",
    pass: "Carte d'embarquement",
    from: "De",
    you: "Vous",
    to: "Vers",
    by: "Invitation de",
  },
} as const;

export function renderInviteBold(input: InviteEmail): Rendered {
  const t = T[input.locale];
  const b = B[input.locale];
  const { school, role, email } = input;
  const date = formatDate(input.expiresAt, input.locale, input.timeZone);
  const by = input.invitedBy?.trim();
  const intro: readonly Part[] = by ? t.introBy[role](by, school) : t.intro[role](school);
  const steps = (t.steps[role](email, school) as ReadonlyArray<string | readonly Part[]>).map((s) => (typeof s === "string" ? [s] : s));
  const way = steps.slice(0, -1);
  const arrival = steps[steps.length - 1];
  const subject = t.subject(school);
  const preheader = t.preheader(email, date);
  const fields = [
    { label: t.signInAs, value: email, wide: true },
    { label: t.until, value: date },
    { label: b.by, value: by || "BusIn" },
  ];

  const html = layoutBold({
    locale: input.locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.eyebrow, stop: b.stop, headline: b.headline(school), lead: b.lead[role] },
    chapters: [
      chapter(b.start, text(intro) + text(t.what[role], { last: true })),
      chapter(b.ticket, pass({ title: b.pass, badge: t.roles[role], fromLabel: b.from, from: b.you, toLabel: b.to, to: school, fields })),
      chapter(b.way, wayThere(way)),
      chapter(b.arrival, text(arrival, { size: 17 }) + action(t.action[role], input.actionUrl, t.fallback), true),
    ],
    notes: t.note(school),
    footer: [...t.footer(school, email)],
  });

  const txt = [
    b.headline(school),
    b.lead[role],
    "",
    `${b.start}`,
    plain(intro),
    t.what[role],
    "",
    `${b.ticket}`,
    ...[{ label: t.school, value: school }, { label: t.role, value: t.roles[role] }, ...fields].map((f) => `${f.label}: ${f.value}`),
    "",
    `${b.way}`,
    ...way.map((s, i) => `${i + 1}. ${plain(s)}`),
    "",
    `${b.arrival}`,
    plain(arrival),
    `${t.action[role]}: ${input.actionUrl}`,
    "",
    ...t.note(school),
    "",
    "--",
    ...t.footer(school, email),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}
