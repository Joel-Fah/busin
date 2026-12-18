import { renderInvite } from "./invite.ts";
import type { Sample } from "./samples.ts";

const common = { school: "ICT University", expiresAt: "2027-01-16T10:00:00Z", timeZone: "Africa/Douala" };

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `invite-staff-${locale}`,
    render: (assetBase: string) =>
      renderInvite({ ...common, locale, assetBase, role: "staff", email: "amina.ngono@gmail.com", invitedBy: "Paul Mbarga", actionUrl: "https://busin-navy.vercel.app/ops" }),
  },
  {
    name: `invite-admin-${locale}`,
    render: (assetBase: string) =>
      renderInvite({ ...common, locale, assetBase, role: "admin", email: "registrar@ictuniversity.edu.cm", invitedBy: null, actionUrl: "https://busin-navy.vercel.app/login" }),
  },
]);
