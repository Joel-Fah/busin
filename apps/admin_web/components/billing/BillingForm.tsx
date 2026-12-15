"use client";

import { Coins01Icon } from "@hugeicons/core-free-icons";
import { useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Radio } from "@/components/ui/Choice";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { INSTALLMENT_PLANS, MAX_PRICE, formatAmount, planPercents, schoolReceives, splitAmount, type BillingField, type BillingPeriod, type BreakdownLine, type InstallmentPlan, type SchoolBilling } from "@/lib/billing";
import { format, type Messages } from "@/lib/i18n/messages";

import { FeesAndBreakdown } from "./FeesAndBreakdown";
import { PlanParts } from "./PlanParts";
import { usePriceBreakdown } from "./usePriceBreakdown";
import { YouReceive } from "./YouReceive";

/**
 * The school's billing: per semester or per month, the price, and in full or one of the installment plans (semester
 * only). What the school receives from each student shows right under the price and again beside Save, as they type.
 */
export function BillingForm({
  copy,
  current,
  locale,
  action,
  error,
  fees,
}: {
  copy: Messages["billing"];
  current: SchoolBilling | null;
  locale: string;
  action: (formData: FormData) => Promise<void>;
  error: BillingField | "generic" | null;
  /** Who pays the fees and the price breakdown (ADR 0029), beside the price. */
  fees: Pick<ComponentProps<typeof FeesAndBreakdown>, "copy" | "feesPaidBy" | "mobileMoney" | "saveFees"> & {
    /** The breakdown of the saved price, worked out with the page. */
    initial: BreakdownLine[];
    preview: (price: number, period: BillingPeriod) => Promise<BreakdownLine[] | null>;
    /** When BusIn's charge does not apply yet, in words. */
    chargeNote: string | null;
  };
}) {
  const [period, setPeriod] = useState<BillingPeriod>(current?.period ?? "semester");
  const [price, setPrice] = useState(current ? String(current.price) : "");
  const [payment, setPayment] = useState<"full" | InstallmentPlan>(current?.plan ?? "full");
  const amount = Number(price.replace(/[\s,.  ]/g, ""));
  const valid = Number.isInteger(amount) && amount > 0;
  const plan = period === "semester" && payment !== "full" ? payment : null;
  const money = (n: number) => formatAmount(n, locale, current?.currency ?? "XAF");

  const preview = !valid
    ? null
    : plan
      ? format(copy.preview, { parts: splitAmount(amount, plan).map(money).join(", ") })
      : format(copy.previewFull, { amount: money(amount) });

  const typed = valid && amount <= MAX_PRICE ? amount : null;
  const { lines, stale, failed, refresh } = usePriceBreakdown({
    price: typed,
    period,
    initial: { price: current?.price ?? null, period: current?.period ?? "semester", lines: fees.initial },
    preview: fees.preview,
  });
  // The figures of the price they were worked out for: never an old amount beside a new price.
  const pricedAt = lines?.find((l) => l.method === "receipt")?.studentPays ?? null;
  const receives = typed !== null && lines && pricedAt !== null && !failed ? schoolReceives(lines, pricedAt) : [];
  const amounts = receives.map((r) => r.amount);
  const least = Math.min(...amounts);
  const most = Math.max(...amounts);
  const receiveLine = amounts.length === 0 || stale ? null : least === most ? format(fees.copy.receiveLine, { amount: money(least) }) : format(fees.copy.receiveLineFrom, { min: money(least), max: money(most) });

  return (
    <form action={action} className="flex flex-col gap-6">
      {error ? <Notice tone="bad">{copy.errors[error]}</Notice> : null}

      <Card className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{copy.period.title}</h2>
        <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
          <legend className="sr-only">{copy.period.title}</legend>
          {(["semester", "month"] as const).map((value) => (
            <Radio
              key={value}
              name="period"
              value={value}
              label={copy.period[value].label}
              hint={copy.period[value].hint}
              checked={period === value}
              onChange={() => setPeriod(value)}
            />
          ))}
        </fieldset>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{copy.price.title}</h2>
        <Input
          id="billing-price"
          name="price"
          label={copy.price.label}
          hint={copy.price.hint}
          icon={Coins01Icon}
          inputMode="numeric"
          autoComplete="off"
          required
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={error === "price" ? copy.errors.price : undefined}
          className="max-w-xs"
        />
        {receives.length > 0 && pricedAt !== null ? (
          <YouReceive copy={fees.copy} locale={locale} price={pricedAt} period={period} receives={receives} note={receives.some((r) => r.charge > 0) ? fees.chargeNote : null} busy={stale} />
        ) : null}
      </Card>

      <FeesAndBreakdown
        copy={fees.copy}
        feesPaidBy={fees.feesPaidBy}
        mobileMoney={fees.mobileMoney}
        saveFees={fees.saveFees}
        price={typed}
        period={period}
        locale={locale}
        lines={lines}
        loading={stale}
        failed={failed}
        refresh={refresh}
      />

      <Card className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{copy.payment.title}</h2>
        {period === "month" ? <Notice tone="info">{copy.payment.monthNote}</Notice> : null}
        <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
          <legend className="sr-only">{copy.payment.title}</legend>
          <Radio name="payment" value="full" label={copy.payment.full.label} hint={copy.payment.full.hint} checked={plan === null} onChange={() => setPayment("full")} />
          {INSTALLMENT_PLANS.map((value) => (
            <div key={value} className="flex flex-col gap-2">
              <Radio
                name="payment"
                value={value}
                label={format(copy.payment.plan, { parts: planPercents(value).map((p) => `${p}%`).join(", ") })}
                hint={copy.payment.planHint}
                checked={plan === value}
                disabled={period === "month"}
                onChange={() => setPayment(value)}
              />
              <div className="pl-9">
                <PlanParts
                  percents={planPercents(value)}
                  amounts={valid ? splitAmount(amount, value).map(money) : undefined}
                  label={format(copy.payment.plan, { parts: value })}
                />
              </div>
            </div>
          ))}
        </fieldset>
      </Card>

      <div className="flex flex-col gap-3">
        {preview ? (
          <p className="text-lg font-semibold" aria-live="polite" data-testid="billing-preview">
            {preview}
          </p>
        ) : null}
        {receiveLine ? (
          <p className="text-lg font-semibold" aria-live="polite" data-testid="billing-receive">
            {receiveLine}
          </p>
        ) : null}
        <p className="text-sm text-muted">{copy.note}</p>
        <div>
          <Button type="submit">{copy.save}</Button>
        </div>
      </div>
    </form>
  );
}
