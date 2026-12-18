import { renderAccountStatus, renderStaffRequestDecided } from "./access.ts";
import type { Sample } from "./samples.ts";

const common = { school: "ICT University", timeZone: "Africa/Douala" };
const request = { ...common, email: "amina.ngono@gmail.com", requestedAt: "2026-12-14T07:40:00Z", decidedAt: "2026-12-15T10:15:00Z" };

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `access-request-approved-${locale}`,
    render: (assetBase: string) => renderStaffRequestDecided({ ...request, locale, assetBase, decision: "approved" }),
  },
  {
    name: `access-request-declined-${locale}`,
    render: (assetBase: string) =>
      renderStaffRequestDecided({
        ...request,
        locale,
        assetBase,
        decision: "declined",
        note: locale === "fr" ? "Nous ne trouvons pas votre nom sur la liste des chauffeurs. Passez au bureau du transport avec votre contrat." : "We cannot find your name on the drivers' list. Please come to the transport office with your contract.",
        requestsLeft: 2,
      }),
  },
  {
    name: `access-request-declined-last-${locale}`,
    render: (assetBase: string) => renderStaffRequestDecided({ ...request, locale, assetBase, decision: "declined", note: null, requestsLeft: 0 }),
  },
  {
    name: `access-suspended-student-${locale}`,
    render: (assetBase: string) => renderAccountStatus({ ...common, locale, assetBase, role: "student", change: "suspended", changedAt: "2026-12-16T08:30:00Z" }),
  },
  {
    name: `access-suspended-staff-${locale}`,
    render: (assetBase: string) => renderAccountStatus({ ...common, locale, assetBase, role: "staff", change: "suspended", changedAt: "2026-12-16T08:30:00Z" }),
  },
  {
    name: `access-restored-student-${locale}`,
    render: (assetBase: string) =>
      renderAccountStatus({
        ...common,
        locale,
        assetBase,
        role: "student",
        change: "restored",
        suspendedAt: "2026-12-16T08:30:00Z",
        changedAt: "2026-12-18T11:00:00Z",
        appUrl: "https://busin-navy.vercel.app/app",
      }),
  },
  {
    name: `access-restored-staff-${locale}`,
    render: (assetBase: string) =>
      renderAccountStatus({ ...common, locale, assetBase, role: "staff", change: "restored", suspendedAt: "2026-12-16T08:30:00Z", changedAt: "2026-12-18T11:00:00Z" }),
  },
]);
