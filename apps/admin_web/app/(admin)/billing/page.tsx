import type { Metadata } from "next";
import { Suspense } from "react";

import { BillingForm } from "@/components/billing/BillingForm";
import { MobileMoneyRequest } from "@/components/payments/MobileMoneyRequest";
import { PlanCard, type PlanCardView } from "@/components/billing/PlanCard";
import { FlashToast } from "@/components/FlashToast";
import { BackLink } from "@/components/ui/BackLink";
import { ListSkeleton } from "@/components/ui/ListSkeleton";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { breakdownLines, formatAmount, schoolBilling, type BillingField } from "@/lib/billing";
import { format } from "@/lib/i18n/format";
import { paymentsCatalogues } from "@/lib/i18n/payments";
import { changeMobileMoneyRequest } from "@/lib/mobile-money-actions";
import { parseMobileMoney } from "@/lib/mobile-money-request";
import { planCatalogues } from "@/lib/i18n/plan";
import { getMessages } from "@/lib/i18n/server";
import { first } from "@/lib/pagination";
import { trialDaysLeft, type Plan } from "@/lib/plan";
import { loadPlan } from "@/lib/plan-data";
import { createClient } from "@/lib/supabase/server";

import { acceptBilling, previewBreakdown, saveBilling, saveFeesPaidBy } from "./actions";

export const metadata: Metadata = { title: "Billing" };

// Depends on who is signed in, so it cannot be an instant navigation.
export const instant = false;

type SearchParams = Promise<{ done?: string | string[]; error?: string | string[] }>;

const ERRORS: readonly (BillingField | "generic")[] = ["period", "price", "plan", "generic"];

export default function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <Billing searchParams={searchParams} />
    </Suspense>
  );
}

/** The day mobile money was asked for, at the school. */
const askedOn = (iso: string | null, locale: string, timeZone: string) => (iso ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone }).format(new Date(iso)) : null);

/** The plan card's words and figures, worked out here so the server and the browser show the same dates. */
function planView(plan: Plan, period: "month" | "semester", locale: "en" | "fr", timeZone: string): PlanCardView {
  const now = new Date();
  const date = (iso: string, zone: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: zone }).format(new Date(iso));
  const amount = period === "month" ? plan.chargeMonth : plan.chargeSemester;
  const words = format(planCatalogues[locale].charge[period], { amount: formatAmount(amount, locale) });
  const charged = plan.chargesFrom !== null && Date.parse(`${plan.chargesFrom}T00:00:00Z`) <= now.getTime();
  return {
    state: plan.trial ? (plan.trial.over ? "over" : "trial") : "active",
    students: plan.trial?.students ?? 0,
    maxStudents: plan.trial?.maxStudents ?? 0,
    daysLeft: plan.trial ? trialDaysLeft(plan.trial, now.getTime()) : null,
    days: plan.trial?.days ?? 0,
    endsOn: plan.trial?.endsAt ? date(plan.trial.endsAt, timeZone) : null,
    maxBuses: plan.trial?.maxBuses ?? 0,
    maxStaff: plan.trial?.maxStaff ?? 0,
    charge: amount > 0 && (plan.trial || charged) ? words : null,
    acceptCharge: words,
    chargedSince: !plan.trial && charged && amount > 0 && plan.chargesFrom ? date(`${plan.chargesFrom}T00:00:00Z`, "UTC") : null,
    pauseDays: plan.pauseDays,
  };
}

/** The school's billing (ADR 0022): per semester or per month, the price, and whether students may pay in installments. */
async function Billing({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const { locale, t } = await getMessages();
  const b = t.billing;
  const query = await searchParams;
  const errorParam = first(query.error);
  const error = ERRORS.find((key) => key === errorParam) ?? null;

  const supabase = await createClient();
  // The school's billing, and for the fees (ADR 0029): whether mobile money is on, and the saved price's breakdown.
  const [{ data: school }, mobile, breakdown, plan] = await Promise.all([
    supabase.from("schools").select("billing_period, price_xaf, installment_plan, currency, fees_paid_by").eq("id", admin.schoolId).maybeSingle(),
    supabase.rpc("admin_mobile_money"),
    supabase.rpc("price_breakdown", {}),
    loadPlan(),
  ]);
  const current = schoolBilling(school);
  const standing = parseMobileMoney(mobile.data);
  const p = paymentsCatalogues[locale].billing;
  const starts = plan?.chargesFrom ? new Date(`${plan.chargesFrom}T00:00:00Z`) : null;
  const later = starts && starts.getTime() > new Date().getTime() ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(starts) : null;

  return (
    <>
      <BackLink href="/profile">{b.back}</BackLink>
      <PageHeader title={b.title} subtitle={b.subtitle} />
      {first(query.done) === "saved" ? <FlashToast message={b.saved} /> : null}
      {current ? null : <Notice tone="warn">{b.notSet}</Notice>}
      {plan ? <PlanCard copy={planCatalogues[locale]} plan={planView(plan, current?.period === "month" ? "month" : "semester", locale, admin.schoolTimezone)} accept={acceptBilling} /> : null}
      <BillingForm
        copy={b}
        current={current}
        locale={locale}
        action={saveBilling}
        error={error}
        fees={{
          copy: p,
          feesPaidBy: school?.fees_paid_by === "school" ? "school" : "student",
          mobileMoney: standing && standing.state !== "on" ? (
            <MobileMoneyRequest copy={paymentsCatalogues[locale].mobileMoney} state={standing.state} asked={askedOn(standing.askedAt, locale, admin.schoolTimezone)} reason={standing.reason} change={changeMobileMoneyRequest} />
          ) : null,
          initial: breakdownLines(breakdown.data ?? []),
          saveFees: saveFeesPaidBy,
          preview: previewBreakdown,
          chargeNote: plan?.trial ? p.receiveTrial : later ? format(p.receiveLater, { date: later }) : null,
        }}
      />
    </>
  );
}
