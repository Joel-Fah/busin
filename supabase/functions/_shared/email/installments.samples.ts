import { renderInstallmentDue, renderInstallmentReviewed, type PlanPart } from "./installments.ts";
import type { Sample } from "./samples.ts";

const subscriptionUrl = "https://busin-navy.vercel.app/app/subscription";
const common = { school: "ICT University", timeZone: "Africa/Douala", subscriptionUrl, percent: 30, amountXaf: 45000, part: 2, dueDate: "2027-01-15" };
const semester = { en: "Fall 2026", fr: "Automne 2026" } as const;

// 150,000 XAF in the 40-30-30 plan: part 1 with the request, parts 2 and 3 later.
const plan = (p2: PlanPart["status"], p3: PlanPart["status"] = "due"): PlanPart[] => [
  { seq: 1, amountXaf: 60000, dueDate: "2026-11-20", status: "paid" },
  { seq: 2, amountXaf: 45000, dueDate: "2027-01-15", status: p2 },
  { seq: 3, amountXaf: 45000, dueDate: "2027-02-12", status: p3 },
];

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `installment-due-${locale}`,
    render: (assetBase: string) => renderInstallmentDue({ ...common, locale, assetBase, semester: semester[locale], daysLeft: 3, plan: plan("due") }),
  },
  {
    name: `installment-due-today-${locale}`,
    render: (assetBase: string) => renderInstallmentDue({ ...common, locale, assetBase, semester: semester[locale], daysLeft: 0, plan: plan("rejected") }),
  },
  {
    name: `installment-paid-${locale}`,
    render: (assetBase: string) =>
      renderInstallmentReviewed({
        ...common,
        locale,
        assetBase,
        semester: semester[locale],
        decision: "paid",
        sentAt: "2027-01-12T09:20:00Z",
        decidedAt: "2027-01-13T14:05:00Z",
        plan: plan("paid"),
      }),
  },
  {
    name: `installment-paid-last-${locale}`,
    render: (assetBase: string) =>
      renderInstallmentReviewed({
        ...common,
        locale,
        assetBase,
        semester: semester[locale],
        part: 3,
        dueDate: "2027-02-12",
        decision: "paid",
        sentAt: null,
        note: locale === "fr" ? "Payé en espèces au bureau du transport." : "Paid in cash at the transport office.",
        decidedAt: "2027-02-10T10:30:00Z",
        plan: plan("paid", "paid"),
      }),
  },
  {
    name: `installment-refused-${locale}`,
    render: (assetBase: string) =>
      renderInstallmentReviewed({
        ...common,
        locale,
        assetBase,
        semester: semester[locale],
        decision: "rejected",
        note:
          locale === "fr"
            ? "Le montant sur le reçu est de 40 000 XAF, il manque 5 000 XAF. Merci d'envoyer le reçu du complément."
            : "The receipt shows 40,000 XAF, 5,000 XAF short. Please send the receipt for the rest.",
        sentAt: "2027-01-12T09:20:00Z",
        decidedAt: "2027-01-13T14:05:00Z",
        plan: plan("rejected"),
      }),
  },
]);
