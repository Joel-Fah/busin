import { Notice } from "@/components/ui/Notice";
import { formatAmount, type BillingPeriod, type Receives } from "@/lib/billing";
import { format } from "@/lib/i18n/format";
import type { PaymentsCopy } from "@/lib/i18n/payments";

type Props = {
  copy: PaymentsCopy["billing"];
  locale: string;
  price: number;
  period: BillingPeriod;
  receives: Receives[];
  /** When the charge does not apply yet (a free trial, a later start), in words. */
  note?: string | null;
  /** Dims the figures while a newer answer is on its way. */
  busy?: boolean;
};

/** Right under the price: what the school receives from one student, and what was taken off to get there. */
export function YouReceive({ copy, locale, price, period, receives, note = null, busy = false }: Props) {
  const money = (n: number) => formatAmount(n, locale);
  const methodLabel = (method: string) => (method in copy.methods ? copy.methods[method as keyof typeof copy.methods] : method);
  return (
    <section aria-labelledby="you-receive" aria-busy={busy || undefined} data-testid="you-receive" className={`flex flex-col gap-3 transition-opacity duration-(--dur-fast) ${busy ? "opacity-60" : ""}`}>
      <h3 id="you-receive" className="m-0 text-base font-bold">
        {format(copy.receiveTitle, { period: copy.periods[period] })}
      </h3>
      <dl className="m-0 flex flex-wrap gap-3">
        {receives.map((r) => (
          <div key={r.method ?? "all"} className="min-w-56 flex-1 rounded-md bg-surface-2 px-5 py-4 sm:max-w-sm">
            <dt className="text-sm text-muted">{r.method === null ? copy.receiveAny : methodLabel(r.method)}</dt>
            <dd className="m-0">
              <strong className={`block text-2xl tabular-nums ${r.amount > 0 ? "" : "text-bad"}`}>{money(r.amount)}</strong>
              <span className="text-sm text-muted tabular-nums">
                {[
                  format(copy.receivePrice, { amount: money(price) }),
                  r.charge > 0 ? format(copy.receiveCharge, { amount: money(r.charge) }) : null,
                  r.fee > 0 ? format(copy.receiveFee, { amount: money(r.fee) }) : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {note ? <p className="m-0 max-w-3xl text-sm text-muted">{note}</p> : null}
      {receives.some((r) => r.amount <= 0) ? <Notice tone="warn">{copy.receiveNothing}</Notice> : null}
    </section>
  );
}
