import { renderAdminChanged, renderAdminWelcome, renderMonthlySummary, renderRequestsWaiting } from "./admin.ts";
import type { Sample } from "./samples.ts";

const common = { school: "ICT University", timeZone: "Africa/Douala", portalUrl: "https://busin-navy.vercel.app" };

export const samples: Sample[] = (["en", "fr"] as const).flatMap((locale) => [
  {
    name: `admin-welcome-${locale}`,
    render: (assetBase: string) =>
      renderAdminWelcome({ ...common, locale, assetBase, name: "Beatrice Ndzi", email: "registrar@ictuniversity.edu.cm", signedInAt: "2026-12-17T08:20:00Z", done: ["semester"] }),
  },
  {
    name: `admin-waiting-${locale}`,
    render: (assetBase: string) =>
      renderRequestsWaiting({
        ...common,
        locale,
        assetBase,
        on: "2026-12-17T06:00:00Z",
        counts: { subscriptions: 7, payments: 2, students: 0, staff: 1 },
        oldestSubscriptionAt: "2026-12-15T14:05:00Z",
      }),
  },
  {
    name: `admin-waiting-one-${locale}`,
    render: (assetBase: string) => renderRequestsWaiting({ ...common, locale, assetBase, on: "2026-12-18T06:00:00Z", counts: { students: 1 } }),
  },
  {
    name: `admin-month-${locale}`,
    render: (assetBase: string) =>
      renderMonthlySummary({
        ...common,
        locale,
        assetBase,
        month: "2026-11-15T12:00:00Z",
        boardings: 3184,
        boardingsBefore: 2847,
        trips: 176,
        riders: 214,
        approved: 38,
        checkedXaf: 1_140_000,
        busiestStop: { name: "Carrefour Obili", boardings: 612 },
        semester: { name: locale === "fr" ? "Automne 2026" : "Fall 2026", endsOn: "2027-01-22T12:00:00Z" },
      }),
  },
  {
    name: `admin-added-${locale}`,
    render: (assetBase: string) =>
      renderAdminChanged({
        ...common,
        locale,
        assetBase,
        change: { kind: "added", how: "role" },
        person: { name: "Paul Mbarga", email: "paul.mbarga@ictuniversity.edu.cm" },
        by: "Beatrice Ndzi",
        at: "2026-12-17T09:42:00Z",
      }),
  },
  {
    name: `admin-removed-${locale}`,
    render: (assetBase: string) =>
      renderAdminChanged({
        ...common,
        locale,
        assetBase,
        change: { kind: "removed", how: "suspended" },
        person: { name: "Paul Mbarga", email: "paul.mbarga@ictuniversity.edu.cm" },
        by: "Beatrice Ndzi",
        at: "2026-12-17T16:10:00Z",
      }),
  },
]);
