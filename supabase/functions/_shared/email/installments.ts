// The installment emails (ADR 0022), for a semester paid in parts. The student pays the school outside BusIn and sends
// a photo of the receipt in BusIn; an administrator accepts it (the part is paid) or refuses it with a reason. Part 1 is
// the subscription request's own proof and is decided with the request, so these emails are about parts 2 to 4.
//   26 "An installment is due": the reminder, three days before a part is due and on the day (remind_installments,
//      outbox kind installment_due), for a part not yet sent or paid, or whose last receipt was refused. Pattern pulse.
//   27 "An installment was accepted or refused": the school decided on a part (admin_review_installment, outbox kinds
//      installment_paid and installment_rejected). An administrator can also mark a part paid without a receipt.
//      Accepted: arrival; refused: break.

import { action, chapter, layout, pass, text, wayThere } from "./layout.ts";
import { esc, type EmailLocale, FONT, formatDate, formatShortDate, LIGHT, type Part, plain, type Rendered } from "./theme.ts";

/** A part as subscription_installments has it. */
export type PlanPart = {
  seq: number;
  amountXaf: number;
  /** subscription_installments.due_date, a day (YYYY-MM-DD). */
  dueDate: string;
  status: "due" | "submitted" | "paid" | "rejected";
};

type Common = {
  locale: EmailLocale;
  school: string;
  /** The semester as the student app names it, for example Fall 2026. */
  semester: string;
  /** This part: its number, its share of the price and its amount. */
  part: number;
  percent: number;
  amountXaf: number;
  /** The school's currency (schools.currency); XAF by default. */
  currency?: string;
  /** This part's due day (YYYY-MM-DD). */
  dueDate: string;
  /** Every part of the subscription, in order, as they stand now. */
  plan: PlanPart[];
  /** The school's time zone, for the dates. */
  timeZone: string;
  /** The student web app's Subscription page, where proofs are sent. */
  subscriptionUrl: string;
  assetBase: string;
};

export type InstallmentDueEmail = Common & {
  /** School days until the due day: 3 for the first reminder, 0 on the day. */
  daysLeft: number;
};

export type InstallmentReviewedEmail = Common & {
  decision: "paid" | "rejected";
  /** The school's note (review_note): its reason when refused, optional when paid. */
  note?: string | null;
  /** When the receipt was sent; absent when an administrator marked the part paid without one. */
  sentAt?: string | Date | null;
  decidedAt: string | Date;
};

const T = {
  en: {
    tag: "Payment",
    pass: "Installment",
    partLabel: "Part",
    partOf: (n: number, total: number) => `${n} of ${total}`,
    partName: (n: number) => `Part ${n}`,
    amount: "Amount",
    share: "Share",
    semester: "Semester",
    school: "School",
    dueLabel: "Due",
    dueOn: (date: string) => `Due ${date}`,
    status: { paid: "Paid", submitted: "Proof sent, waiting for the school", rejected: (date: string) => `Proof not accepted, due ${date}` },
    ticket: "Your ticket",
    plan: "Your plan",
    way: "The way there",
    fallback: "Button not working? Open",
    send: "Send proof of payment",
    footer: (school: string) => [`You received this because you pay your bus subscription at ${school} in installments.`, "BusIn, campus bus subscriptions and tracking."],
    pay: (amount: string, school: string): Part[] => ["Pay ", { strong: amount }, ` to ${school}, the way the school takes payments.`],
    photo: ["Take a clear photo of the whole receipt."] as Part[],
    upload: (n: number): Part[] => ["In BusIn, open ", { strong: "Subscription" }, ` and send it under Part ${n}.`],

    due: {
      when: (days: number, date: string) => (days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days, on ${date}`),
      subject: (n: number, amount: string, date: string, days: number) =>
        days <= 0 ? `Your bus subscription: part ${n}, ${amount}, is due today` : `Your bus subscription: part ${n}, ${amount}, is due on ${date}`,
      preheader: (school: string) => `Pay ${school}, then send a photo of the receipt in BusIn.`,
      headline: (n: number, days: number) => (days <= 0 ? `Part ${n} is due today` : days === 1 ? `Part ${n} is due tomorrow` : `Part ${n} is due in ${days} days`),
      lead: (amount: string, school: string, date: string) => `${amount} to ${school}, by ${date}.`,
      badge: (days: number) => (days <= 0 ? "Due today" : days === 1 ? "Due tomorrow" : `In ${days} days`),
      coming: "Coming up",
      intro: (n: number, total: number, semester: string, amount: string, when: string): Part[] => [
        `Part ${n} of ${total} of your ${semester} bus subscription, `,
        { strong: amount },
        `, is due ${when}.`,
      ],
      refused: "Your last receipt for this part was not accepted, so it is still open. Send a new photo.",
      arrival: "Arrival",
      arrive: (school: string) => `${school} checks the photo and marks the part paid. We let you know as soon as it does.`,
      note: (school: string) => [
        `Cannot pay by then? Talk to ${school}'s transport office before the date.`,
        `You pay ${school} directly. BusIn only carries the receipt to the school.`,
      ],
    },

    paid: {
      subject: (n: number) => `Part ${n} of your bus subscription is paid`,
      preheaderNext: (n: number, amount: string, date: string) => `Next: part ${n}, ${amount}, due on ${date}.`,
      preheaderDone: (semester: string) => `Your ${semester} bus subscription is now paid in full.`,
      headline: (n: number) => `Part ${n} is paid`,
      leadReceipt: (school: string, amount: string) => `${school} accepted your receipt for ${amount}.`,
      leadOffice: (school: string, amount: string) => `${school} marked ${amount} as received.`,
      happened: "What happened",
      withReceipt: (sent: string, n: number, semester: string, school: string, decided: string) =>
        `On ${sent} you sent a photo of your receipt for part ${n} of your ${semester} bus subscription. ${school} checked it and accepted it on ${decided}.`,
      withoutReceipt: (decided: string, school: string, n: number, semester: string) => `On ${decided}, ${school} marked part ${n} of your ${semester} bus subscription as paid.`,
      noteLead: "Their note:",
      badge: "Paid",
      to: "Paid",
      sent: "Receipt sent",
      left: "What is left",
      next: (n: number, amount: string, date: string): Part[] => ["Next: ", { strong: `part ${n}, ${amount}` }, `, due on ${date}. BusIn reminds you three days before and on the day.`],
      done: (semester: string): Part[] => ["That was the last part: your ", { strong: `${semester} bus subscription is paid in full` }, "."],
      arrival: "Arrival",
      arrive: "Nothing more to do for this part. Your receipts and the school's decisions stay in BusIn, under Subscription.",
      action: "See my subscription",
      note: (school: string) => [`A question about this payment? Contact ${school}'s transport office.`],
    },

    rejected: {
      subject: (n: number) => `Your receipt for part ${n} was not accepted`,
      preheader: (school: string) => `${school} gave its reason. Send a new photo in BusIn and it checks again.`,
      headline: (n: number) => `Your receipt for part ${n} was not accepted`,
      lead: (school: string) => `${school} explains why below. Send a new photo and it checks again.`,
      happened: "What happened",
      story: (sent: string, n: number, semester: string, decided: string, school: string) =>
        `On ${sent} you sent a photo of your receipt for part ${n} of your ${semester} bus subscription. On ${decided}, ${school} looked at it and could not accept it.`,
      reason: "The school's reason",
      noReason: (school: string) => `${school} gave no reason. Its transport office can tell you why.`,
      badge: "Not accepted",
      fix: ["Get a receipt that answers the school's reason."] as Part[],
      arrival: "Arrival",
      arrive: (school: string, n: number, date: string) => `${school} checks the new photo. Until a receipt is accepted, part ${n} stays open, due on ${date}.`,
      note: (school: string) => [`A question about the reason? Contact ${school}'s transport office.`, "Nothing else about your subscription changes."],
    },
  },
  fr: {
    tag: "Paiement",
    pass: "Paiement échelonné",
    partLabel: "Tranche",
    partOf: (n: number, total: number) => `${n} sur ${total}`,
    partName: (n: number) => `Tranche ${n}`,
    amount: "Montant",
    share: "Part",
    semester: "Semestre",
    school: "École",
    dueLabel: "Échéance",
    dueOn: (date: string) => `À payer le ${date}`,
    status: { paid: "Payée", submitted: "Preuve envoyée, en attente de l'école", rejected: (date: string) => `Preuve refusée, à payer le ${date}` },
    ticket: "Votre billet",
    plan: "Votre échéancier",
    way: "Le trajet",
    fallback: "Le bouton ne marche pas ? Ouvrez",
    send: "Envoyer la preuve de paiement",
    footer: (school: string) => [
      `Vous recevez ce message car vous payez votre abonnement au bus chez ${school} en plusieurs fois.`,
      "BusIn, abonnements et suivi des bus de campus.",
    ],
    pay: (amount: string, school: string): Part[] => ["Payez ", { strong: amount }, ` à ${school}, selon les moyens de paiement de l'école.`],
    photo: ["Prenez une photo nette du reçu entier."] as Part[],
    upload: (n: number): Part[] => ["Dans BusIn, ouvrez ", { strong: "Abonnement" }, ` et envoyez-la sous Tranche ${n}.`],

    due: {
      when: (days: number, date: string) => (days <= 0 ? "aujourd'hui" : days === 1 ? "demain" : `dans ${days} jours, le ${date}`),
      subject: (n: number, amount: string, date: string, days: number) =>
        days <= 0 ? `Votre abonnement au bus : tranche ${n}, ${amount}, à payer aujourd'hui` : `Votre abonnement au bus : tranche ${n}, ${amount}, à payer le ${date}`,
      preheader: (school: string) => `Payez ${school}, puis envoyez une photo du reçu dans BusIn.`,
      headline: (n: number, days: number) =>
        days <= 0 ? `La tranche ${n} est à payer aujourd'hui` : days === 1 ? `La tranche ${n} est à payer demain` : `La tranche ${n} est à payer dans ${days} jours`,
      lead: (amount: string, school: string, date: string) => `${amount} à ${school}, d'ici le ${date}.`,
      badge: (days: number) => (days <= 0 ? "Aujourd'hui" : days === 1 ? "Demain" : `Dans ${days} jours`),
      coming: "À venir",
      intro: (n: number, total: number, semester: string, amount: string, when: string): Part[] => [
        `La tranche ${n} sur ${total} de votre abonnement au bus ${semester}, `,
        { strong: amount },
        `, est à payer ${when}.`,
      ],
      refused: "Votre dernier reçu pour cette tranche n'a pas été accepté : elle reste donc ouverte. Envoyez une nouvelle photo.",
      arrival: "Arrivée",
      arrive: (school: string) => `${school} vérifie la photo et marque la tranche comme payée. Nous vous prévenons dès que c'est fait.`,
      note: (school: string) => [
        `Vous ne pourrez pas payer à temps ? Parlez-en au service transport de ${school} avant la date.`,
        `Vous payez ${school} directement. BusIn transmet seulement le reçu à l'école.`,
      ],
    },

    paid: {
      subject: (n: number) => `La tranche ${n} de votre abonnement au bus est payée`,
      preheaderNext: (n: number, amount: string, date: string) => `Prochaine : tranche ${n}, ${amount}, à payer le ${date}.`,
      preheaderDone: (semester: string) => `Votre abonnement au bus ${semester} est désormais entièrement payé.`,
      headline: (n: number) => `La tranche ${n} est payée`,
      leadReceipt: (school: string, amount: string) => `${school} a accepté votre reçu de ${amount}.`,
      leadOffice: (school: string, amount: string) => `${school} a enregistré votre paiement de ${amount}.`,
      happened: "Ce qui s'est passé",
      withReceipt: (sent: string, n: number, semester: string, school: string, decided: string) =>
        `Le ${sent}, vous avez envoyé une photo de votre reçu pour la tranche ${n} de votre abonnement au bus ${semester}. ${school} l'a vérifiée et acceptée le ${decided}.`,
      withoutReceipt: (decided: string, school: string, n: number, semester: string) =>
        `Le ${decided}, ${school} a marqué la tranche ${n} de votre abonnement au bus ${semester} comme payée.`,
      noteLead: "Leur note :",
      badge: "Payée",
      to: "Payée",
      sent: "Reçu envoyé",
      left: "Ce qui reste",
      next: (n: number, amount: string, date: string): Part[] => [
        "Prochaine : ",
        { strong: `tranche ${n}, ${amount}` },
        `, à payer le ${date}. BusIn vous le rappelle trois jours avant et le jour même.`,
      ],
      done: (semester: string): Part[] => ["C'était la dernière tranche : votre ", { strong: `abonnement au bus ${semester} est entièrement payé` }, "."],
      arrival: "Arrivée",
      arrive: "Plus rien à faire pour cette tranche. Vos reçus et les décisions de l'école restent dans BusIn, sous Abonnement.",
      action: "Voir mon abonnement",
      note: (school: string) => [`Une question sur ce paiement ? Contactez le service transport de ${school}.`],
    },

    rejected: {
      subject: (n: number) => `Votre reçu pour la tranche ${n} n'a pas été accepté`,
      preheader: (school: string) => `${school} a donné sa raison. Envoyez une nouvelle photo dans BusIn pour une nouvelle vérification.`,
      headline: (n: number) => `Votre reçu pour la tranche ${n} n'a pas été accepté`,
      lead: (school: string) => `${school} explique pourquoi ci-dessous. Envoyez une nouvelle photo et l'école vérifie à nouveau.`,
      happened: "Ce qui s'est passé",
      story: (sent: string, n: number, semester: string, decided: string, school: string) =>
        `Le ${sent}, vous avez envoyé une photo de votre reçu pour la tranche ${n} de votre abonnement au bus ${semester}. Le ${decided}, ${school} l'a examinée et n'a pas pu l'accepter.`,
      reason: "La raison de l'école",
      noReason: (school: string) => `${school} n'a pas donné de raison. Son service transport peut vous l'expliquer.`,
      badge: "Refusé",
      fix: ["Munissez-vous d'un reçu qui répond à la raison de l'école."] as Part[],
      arrival: "Arrivée",
      arrive: (school: string, n: number, date: string) =>
        `${school} vérifie la nouvelle photo. Tant qu'aucun reçu n'est accepté, la tranche ${n} reste ouverte, à payer le ${date}.`,
      note: (school: string) => [`Une question sur la raison ? Contactez le service transport de ${school}.`, "Rien d'autre ne change pour votre abonnement."],
    },
  },
} as const;

// ---------- Helpers ----------

/** An amount as the portal writes it (apps/admin_web/lib/billing.ts formatAmount), kept on one line. */
export function money(amount: number, locale: EmailLocale, currency = "XAF"): string {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)} ${currency}`;
}

const percentOf = (p: number, locale: EmailLocale) => (locale === "fr" ? `${p} %` : `${p}%`);

/** A due day (YYYY-MM-DD) is a calendar day already: shown as is, whatever the time zone. Times go to the school's. */
function day(value: string | Date, locale: EmailLocale, timeZone: string, short = false): string {
  const f = short ? formatShortDate : formatDate;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return f(`${value}T12:00:00Z`, locale, "UTC");
  return f(value, locale, timeZone);
}

/** A quoted note from the school, set apart with an orange rule. Shared with access.ts. */
export function quote(note: string, lead?: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="b-surface2" bgcolor="${LIGHT.surface2}" style="background-color:${LIGHT.surface2};border-left:3px solid ${LIGHT.accent};border-radius:0 8px 8px 0;padding:14px 18px;">${
    lead
      ? `<p style="margin:0 0 4px 0;font-family:${FONT};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${LIGHT.muted};" class="t-muted">${esc(lead)}</p>`
      : ""
  }<p style="margin:0;font-family:${FONT};font-size:16px;line-height:24px;color:${LIGHT.fg};white-space:pre-line;overflow-wrap:break-word;" class="t-fg">${esc(note)}</p></td>
</tr></table>`;
}

/**
 * The plan as a short line of stops: a filled stop for a paid part, an orange ring for the part this email is about,
 * a grey ring for the others, each with its amount and where it stands.
 */
function planBlock(plan: readonly PlanPart[], current: number, locale: EmailLocale, currency: string): string {
  const t = T[locale];
  const rows = plan
    .map((p, i) => {
      const marker =
        p.status === "paid"
          ? `<td width="12" height="12" bgcolor="${LIGHT.accent}" style="width:12px;height:12px;background-color:${LIGHT.accent};border-radius:7px;font-size:0;line-height:0;">&nbsp;</td>`
          : p.seq === current
            ? `<td width="8" height="8" class="b-surface" bgcolor="${LIGHT.surface}" style="width:8px;height:8px;background-color:${LIGHT.surface};border:3px solid ${LIGHT.accent};border-radius:7px;font-size:0;line-height:0;">&nbsp;</td>`
            : `<td width="8" height="8" class="b-surface bd-line" bgcolor="${LIGHT.surface}" style="width:8px;height:8px;background-color:${LIGHT.surface};border:3px solid ${LIGHT.line};border-radius:7px;font-size:0;line-height:0;">&nbsp;</td>`;
      const top = i === 0 ? "" : `border-top:1px solid ${LIGHT.line};`;
      const cls = i === 0 ? "" : ' class="bd-line"';
      const weight = p.seq === current ? 800 : 700;
      return `<tr>
<td width="26"${cls} style="width:26px;padding:12px 0;vertical-align:middle;${top}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>${marker}</tr></table></td>
<td${cls} style="padding:12px 10px 12px 0;vertical-align:middle;${top}"><p style="margin:0;font-family:${FONT};font-size:15px;line-height:21px;font-weight:${weight};color:${LIGHT.fg};" class="t-fg">${esc(t.partName(p.seq))}</p><p style="margin:2px 0 0 0;font-family:${FONT};font-size:13px;line-height:18px;color:${LIGHT.muted};" class="t-muted">${esc(partStatus(p, locale))}</p></td>
<td align="right" style="padding:12px 0;vertical-align:middle;text-align:right;white-space:nowrap;font-family:${FONT};font-size:15px;line-height:21px;font-weight:${weight};color:${LIGHT.fg};${top}" class="t-fg${i === 0 ? "" : " bd-line"}">${esc(money(p.amountXaf, locale, currency))}</td>
</tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

function partStatus(p: PlanPart, locale: EmailLocale): string {
  const t = T[locale];
  const due = day(p.dueDate, locale, "UTC", true);
  if (p.status === "paid") return t.status.paid;
  if (p.status === "submitted") return t.status.submitted;
  if (p.status === "rejected") return t.status.rejected(due);
  return t.dueOn(due);
}

const planText = (plan: readonly PlanPart[], locale: EmailLocale, currency: string) =>
  plan.map((p) => `- ${T[locale].partName(p.seq)}: ${money(p.amountXaf, locale, currency)}, ${partStatus(p, locale)}`);

const gap = `<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>`;

// ---------- 26: a part is due ----------

export function renderInstallmentDue(input: InstallmentDueEmail): Rendered {
  const t = T[input.locale];
  const d = t.due;
  const { locale, school, part, plan, timeZone } = input;
  const currency = input.currency ?? "XAF";
  const amount = money(input.amountXaf, locale, currency);
  const date = day(input.dueDate, locale, timeZone);
  const days = Math.max(0, Math.round(input.daysLeft));
  const total = plan.length;
  const refused = plan.find((p) => p.seq === part)?.status === "rejected";
  const intro = d.intro(part, total, input.semester, amount, d.when(days, date));
  const way: Part[][] = [t.pay(amount, school), t.photo, t.upload(part)];
  const subject = d.subject(part, amount, date, days);
  const preheader = d.preheader(school);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: d.headline(part, days), lead: d.lead(amount, school, date), pattern: "pulse" },
    chapters: [
      chapter(d.coming, text(intro, { last: !refused }) + (refused ? text(d.refused, { last: true }) : "")),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: d.badge(days),
          fromLabel: t.partLabel,
          from: t.partOf(part, total),
          toLabel: t.dueLabel,
          to: day(input.dueDate, locale, timeZone, true),
          fields: [
            { label: t.amount, value: amount, nowrap: true },
            { label: t.share, value: percentOf(input.percent, locale), nowrap: true },
            { label: t.semester, value: input.semester },
            { label: t.school, value: school },
          ],
        }),
      ),
      chapter(t.plan, planBlock(plan, part, locale, currency)),
      chapter(t.way, wayThere(way)),
      chapter(d.arrival, text(d.arrive(school), { size: 17 }) + action(t.send, input.subscriptionUrl, t.fallback), true),
    ],
    notes: d.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    d.headline(part, days),
    d.lead(amount, school, date),
    "",
    d.coming,
    plain(intro),
    ...(refused ? [d.refused] : []),
    "",
    t.ticket,
    `${t.partLabel}: ${t.partOf(part, total)}`,
    `${t.dueLabel}: ${date}`,
    `${t.amount}: ${amount}`,
    `${t.share}: ${percentOf(input.percent, locale)}`,
    `${t.semester}: ${input.semester}`,
    `${t.school}: ${school}`,
    "",
    t.plan,
    ...planText(plan, locale, currency),
    "",
    t.way,
    ...way.map((s, i) => `${i + 1}. ${plain(s)}`),
    "",
    d.arrival,
    d.arrive(school),
    `${t.send}: ${input.subscriptionUrl}`,
    "",
    ...d.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

// ---------- 27: the school decided on a part ----------

export function renderInstallmentReviewed(input: InstallmentReviewedEmail): Rendered {
  return input.decision === "paid" ? renderPaid(input) : renderRejected(input);
}

function renderPaid(input: InstallmentReviewedEmail): Rendered {
  const t = T[input.locale];
  const r = t.paid;
  const { locale, school, part, plan, timeZone, semester } = input;
  const currency = input.currency ?? "XAF";
  const amount = money(input.amountXaf, locale, currency);
  const decided = formatDate(input.decidedAt, locale, timeZone);
  const sent = input.sentAt ? formatDate(input.sentAt, locale, timeZone) : null;
  const note = input.note?.trim() || null;
  const story = sent ? r.withReceipt(sent, part, semester, school, decided) : r.withoutReceipt(decided, school, part, semester);
  const lead = sent ? r.leadReceipt(school, amount) : r.leadOffice(school, amount);
  const next = plan.find((p) => p.seq !== part && p.status !== "paid");
  const nextDate = next ? day(next.dueDate, locale, timeZone) : "";
  const left = next ? r.next(next.seq, money(next.amountXaf, locale, currency), nextDate) : r.done(semester);
  const subject = r.subject(part);
  const preheader = next ? r.preheaderNext(next.seq, money(next.amountXaf, locale, currency), nextDate) : r.preheaderDone(semester);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: r.headline(part), lead, pattern: "arrival" },
    chapters: [
      chapter(r.happened, text(story, { last: !note }) + (note ? quote(note, r.noteLead) : "")),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: r.badge,
          fromLabel: t.partLabel,
          from: t.partOf(part, plan.length),
          toLabel: r.to,
          to: formatShortDate(input.decidedAt, locale, timeZone),
          fields: [
            { label: t.amount, value: amount, nowrap: true },
            { label: t.share, value: percentOf(input.percent, locale), nowrap: true },
            { label: t.semester, value: semester },
            sent ? { label: r.sent, value: formatShortDate(input.sentAt!, locale, timeZone), nowrap: true } : { label: t.school, value: school },
          ],
        }),
      ),
      chapter(r.left, planBlock(plan, part, locale, currency) + gap + text(left, { last: true })),
      chapter(r.arrival, text(r.arrive, { size: 17 }) + action(r.action, input.subscriptionUrl, t.fallback), true),
    ],
    notes: r.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    r.headline(part),
    lead,
    "",
    r.happened,
    story,
    ...(note ? [`${r.noteLead} ${note}`] : []),
    "",
    t.ticket,
    `${t.partLabel}: ${t.partOf(part, plan.length)}`,
    `${t.amount}: ${amount}`,
    `${t.semester}: ${semester}`,
    "",
    r.left,
    ...planText(plan, locale, currency),
    plain(left),
    "",
    r.arrival,
    r.arrive,
    `${r.action}: ${input.subscriptionUrl}`,
    "",
    ...r.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}

function renderRejected(input: InstallmentReviewedEmail): Rendered {
  const t = T[input.locale];
  const r = t.rejected;
  const { locale, school, part, plan, timeZone, semester } = input;
  // A refusal always answers a receipt (admin_review_installment refuses only a part whose proof was sent).
  if (!input.sentAt) throw new Error("a refused part has a receipt");
  const currency = input.currency ?? "XAF";
  const amount = money(input.amountXaf, locale, currency);
  const decided = formatDate(input.decidedAt, locale, timeZone);
  const sent = formatDate(input.sentAt, locale, timeZone);
  const date = day(input.dueDate, locale, timeZone);
  const note = input.note?.trim() || null;
  const story = r.story(sent, part, semester, decided, school);
  const way: Part[][] = [r.fix, t.photo, t.upload(part)];
  const subject = r.subject(part);
  const preheader = r.preheader(school);

  const html = layout({
    locale,
    title: subject,
    preheader,
    assetBase: input.assetBase,
    hero: { tag: t.tag, headline: r.headline(part), lead: r.lead(school), pattern: "break" },
    chapters: [
      chapter(r.happened, text(story, { last: true })),
      chapter(r.reason, note ? quote(note) : text(r.noReason(school), { last: true })),
      chapter(
        t.ticket,
        pass({
          title: t.pass,
          badge: r.badge,
          fromLabel: t.partLabel,
          from: t.partOf(part, plan.length),
          toLabel: t.dueLabel,
          to: day(input.dueDate, locale, timeZone, true),
          fields: [
            { label: t.amount, value: amount, nowrap: true },
            { label: t.share, value: percentOf(input.percent, locale), nowrap: true },
            { label: t.semester, value: semester },
            { label: t.paid.sent, value: formatShortDate(input.sentAt, locale, timeZone), nowrap: true },
          ],
          voided: true,
        }),
      ),
      chapter(t.way, wayThere(way)),
      chapter(r.arrival, text(r.arrive(school, part, date), { size: 17 }) + action(t.send, input.subscriptionUrl, t.fallback), true),
    ],
    notes: r.note(school),
    footer: [...t.footer(school)],
  });

  const txt = [
    r.headline(part),
    r.lead(school),
    "",
    r.happened,
    story,
    "",
    r.reason,
    note ?? r.noReason(school),
    "",
    t.ticket,
    `${t.partLabel}: ${t.partOf(part, plan.length)}`,
    `${t.amount}: ${amount}`,
    `${t.dueLabel}: ${date}`,
    "",
    t.way,
    ...way.map((s, i) => `${i + 1}. ${plain(s)}`),
    "",
    r.arrival,
    r.arrive(school, part, date),
    `${t.send}: ${input.subscriptionUrl}`,
    "",
    ...r.note(school),
    "",
    "--",
    ...t.footer(school),
  ].join("\n");

  return { subject, preheader, html, text: txt };
}
