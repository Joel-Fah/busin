import { renderLeadReceived, renderSchoolLead } from "./leads.ts";
import type { Sample } from "./samples.ts";

const common = { timeZone: "Africa/Douala", receivedAt: "2026-12-17T10:24:00Z" };

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `lead-received-${locale}`,
    render: (assetBase: string) =>
      renderLeadReceived({ ...common, locale, assetBase, kind: "school", name: "Clarisse Eyenga", organisation: "ICT University", email: "c.eyenga@ictuniversity.edu.cm" }),
  },
  {
    name: `lead-received-notify-${locale}`,
    render: (assetBase: string) =>
      renderLeadReceived({ ...common, locale, assetBase, kind: "notify", email: "amina.ngono@gmail.com", siteUrl: "https://busin-navy.vercel.app" }),
  },
  {
    name: `lead-school-${locale}`,
    render: (assetBase: string) =>
      renderSchoolLead({
        ...common,
        locale,
        assetBase,
        name: "Clarisse Eyenga",
        organisation: "ICT University",
        email: "c.eyenga@ictuniversity.edu.cm",
        message: "Two buses, about 300 students.\nWe start the spring semester on 2 February and would like to try BusIn before then.",
        leadLocale: "fr",
        portalUrl: "https://busin-navy.vercel.app",
      }),
  },
]);
