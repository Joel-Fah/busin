import { renderLegalChanged, renderSchoolTermsChanged } from "./notices.ts";
import type { Sample } from "./samples.ts";

const common = { school: "ICT University", timeZone: "Africa/Douala" };

const changes = {
  en: [
    "We say how long the photos of payment receipts are kept once a subscription ends.",
    "Boarding times are now kept for one year, then counted without names.",
  ],
  fr: [
    "Nous précisons combien de temps les photos de reçus sont gardées après la fin d'un abonnement.",
    "Les heures de montée sont désormais gardées un an, puis comptées sans les noms.",
  ],
};

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `notice-school-terms-${locale}`,
    render: (assetBase: string) =>
      renderSchoolTermsChanged({
        ...common,
        locale,
        assetBase,
        version: "2027-02-01",
        accepted: { version: "2026-11-11", on: "2026-11-20T10:00:00Z" },
        effectiveOn: "2027-02-01T12:00:00Z",
        changes: changes[locale],
        url: "https://busin-navy.vercel.app/school",
      }),
  },
  {
    name: `notice-terms-${locale}`,
    render: (assetBase: string) =>
      renderLegalChanged({
        ...common,
        locale,
        assetBase,
        role: "student",
        documents: ["terms", "privacy"],
        updatedOn: "2027-01-05T12:00:00Z",
        effectiveOn: "2027-02-01T12:00:00Z",
        changes: changes[locale],
        readUrl: "https://busin-navy.vercel.app/app/legal",
      }),
  },
  {
    name: `notice-privacy-staff-${locale}`,
    render: (assetBase: string) =>
      renderLegalChanged({
        ...common,
        locale,
        assetBase,
        role: "staff",
        documents: ["privacy"],
        updatedOn: "2027-01-05T12:00:00Z",
        effectiveOn: "2027-02-01T12:00:00Z",
        changes: changes[locale].slice(1),
      }),
  },
]);
