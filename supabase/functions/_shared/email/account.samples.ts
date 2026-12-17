import { renderAccountDeleted, renderDeletionRequested } from "./account.ts";
import type { Sample } from "./samples.ts";

const common = { school: "ICT University", requestedAt: "2026-12-09T08:15:00Z", timeZone: "Africa/Douala" };

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `deletion-requested-student-${locale}`,
    render: (assetBase: string) =>
      renderDeletionRequested({ ...common, locale, assetBase, role: "student", askedBy: "self", dueAt: "2026-12-16T08:15:00Z", cancelUrl: "https://busin-navy.vercel.app/app/profile" }),
  },
  {
    name: `deletion-requested-staff-${locale}`,
    render: (assetBase: string) => renderDeletionRequested({ ...common, locale, assetBase, role: "staff", askedBy: "busin", dueAt: "2026-12-16T08:15:00Z" }),
  },
  {
    name: `account-deleted-student-${locale}`,
    render: (assetBase: string) => renderAccountDeleted({ ...common, locale, assetBase, role: "student", askedBy: "self", erasedAt: "2026-12-17T02:40:00Z" }),
  },
  {
    name: `account-deleted-staff-${locale}`,
    render: (assetBase: string) => renderAccountDeleted({ ...common, locale, assetBase, role: "staff", askedBy: "busin", erasedAt: "2026-12-17T02:40:00Z" }),
  },
]);
