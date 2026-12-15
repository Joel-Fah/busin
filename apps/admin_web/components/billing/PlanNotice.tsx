import Link from "next/link";

import { Notice } from "@/components/ui/Notice";
import { formatAmount } from "@/lib/billing";
import { format } from "@/lib/i18n/format";
import { planCatalogues } from "@/lib/i18n/plan";
import { planNotice, trialDaysLeft, type Plan } from "@/lib/plan";

const dateText = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));

/**
 * At the top of every page, only when an administrator has something to do about the school's plan: an invoice near or
 * past its date, approvals paused, or a free trial ending or over.
 */
export function PlanNotice({ plan, now, locale }: { plan: Plan | null; now: number; locale: "en" | "fr" }) {
  const kind = planNotice(plan, now);
  if (!plan || !kind) return null;
  const c = planCatalogues[locale].notices;
  const left = plan.trial ? trialDaysLeft(plan.trial, now) : null;
  const text = format(c[kind], {
    number: plan.invoice?.number ?? "",
    amount: formatAmount(plan.invoice?.amount ?? 0, locale),
    due: plan.invoice ? dateText(plan.invoice.dueDate, locale) : "",
    pause: plan.invoice ? dateText(plan.invoice.pauseDate, locale) : "",
    n: plan.trial?.students ?? 0,
    max: plan.trial?.maxStudents ?? 0,
    days: left === null ? "" : left === 1 ? c.trialDay : format(c.trialDays, { n: left }),
  });
  const invoice = kind !== "trial_over" && kind !== "trial_ending";
  return (
    <div data-testid="plan-notice" data-kind={kind} className="relative z-10">
      <Notice tone={kind === "paused" || kind === "invoice_late" ? "bad" : "warn"}>
        {text}{" "}
        <Link href={invoice ? "/payments" : "/billing"} className="font-bold text-inherit no-underline">
          {invoice ? c.pay : c.plan}
        </Link>
      </Notice>
    </div>
  );
}
