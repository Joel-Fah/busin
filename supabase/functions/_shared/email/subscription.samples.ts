import type { Sample } from "./samples.ts";
import {
  type Covered,
  renderStudentWelcome,
  renderSubscriptionApproved,
  renderSubscriptionChanged,
  renderSubscriptionEnding,
  renderSubscriptionRejected,
} from "./subscription.ts";

const app = "https://busin-navy.vercel.app/app";
const common = { school: "ICT University", timeZone: "Africa/Douala" };

const spring: Covered = { semester: { name: "spring", year: 2027 }, billing: "semester", startsOn: "2027-01-25", endsOn: "2027-06-30", stop: "Carrefour Biyem-Assi, near the pharmacy" };
const fall: Covered = { semester: { name: "fall", year: 2026 }, billing: "semester", startsOn: "2026-09-07", endsOn: "2027-01-15", stop: "Mvan" };
const december: Covered = { semester: { name: "fall", year: 2026 }, billing: "month", startsOn: "2026-12-01", endsOn: "2026-12-31", stop: "Poste Centrale" };

const reasons = {
  rejected: {
    en: "The receipt photo is blurred and the amount cannot be read. Please send a clear photo of the whole receipt.",
    fr: "La photo du reçu est floue et le montant est illisible. Merci d'envoyer une photo nette du reçu entier.",
  },
  stopped: {
    en: "The payment on your receipt was cancelled by the bank. Send a new request with a valid receipt.",
    fr: "Le paiement de votre reçu a été annulé par la banque. Envoyez une nouvelle demande avec un reçu valide.",
  },
  restored: {
    en: "The bank confirmed your payment after all. Sorry for the trouble.",
    fr: "La banque a finalement confirmé votre paiement. Désolés pour le dérangement.",
  },
};

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `welcome-student-${locale}`,
    render: (assetBase: string) =>
      renderStudentWelcome({
        ...common,
        locale,
        assetBase,
        firstName: "Amina",
        email: "amina.ngono@ictuniversity.edu.cm",
        signedUpAt: "2026-12-17T07:30:00Z",
        price: { amount: 30000, period: "semester" },
        actionUrl: `${app}/subscription`,
      }),
  },
  {
    name: `subscription-approved-semester-${locale}`,
    render: (assetBase: string) =>
      renderSubscriptionApproved({ ...common, ...spring, locale, assetBase, approvedAt: "2026-12-16T09:10:00Z", paymentMode: "installments", amount: 30000, codeUrl: `${app}/code` }),
  },
  {
    name: `subscription-approved-month-${locale}`,
    render: (assetBase: string) =>
      renderSubscriptionApproved({ ...common, ...december, locale, assetBase, approvedAt: "2026-11-28T15:00:00Z", paymentMode: "full", amount: 6000, codeUrl: `${app}/code` }),
  },
  {
    name: `subscription-rejected-${locale}`,
    render: (assetBase: string) =>
      renderSubscriptionRejected({
        ...common,
        ...spring,
        locale,
        assetBase,
        sentAt: "2026-12-14T18:20:00Z",
        decidedAt: "2026-12-15T08:05:00Z",
        reason: reasons.rejected[locale],
        againUrl: `${app}/subscription`,
      }),
  },
  {
    name: `subscription-stopped-${locale}`,
    render: (assetBase: string) =>
      renderSubscriptionChanged({ ...common, ...fall, locale, assetBase, change: "stopped", changedAt: "2026-12-10T11:00:00Z", reason: reasons.stopped[locale], actionUrl: `${app}/subscription` }),
  },
  {
    name: `subscription-restored-${locale}`,
    render: (assetBase: string) =>
      renderSubscriptionChanged({
        ...common,
        ...fall,
        locale,
        assetBase,
        change: "restored",
        changedAt: "2026-12-12T10:30:00Z",
        stoppedAt: "2026-12-10T11:00:00Z",
        reason: reasons.restored[locale],
        actionUrl: `${app}/code`,
      }),
  },
  {
    name: `subscription-ending-semester-${locale}`,
    render: (assetBase: string) => renderSubscriptionEnding({ ...common, ...fall, locale, assetBase, daysLeft: 7 }),
  },
  {
    name: `subscription-ending-month-${locale}`,
    render: (assetBase: string) => renderSubscriptionEnding({ ...common, ...december, locale, assetBase, daysLeft: 4, nextMonth: "2027-01-01", actionUrl: `${app}/subscription` }),
  },
]);
