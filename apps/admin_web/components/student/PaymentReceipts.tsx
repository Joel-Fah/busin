import { PaymentReceipt } from "@/components/payments/PaymentReceipt";
import { Contour } from "@/components/ui/Contour";
import { formatAmount } from "@/lib/billing";
import { format } from "@/lib/i18n/format";
import type { StudentCopy } from "@/lib/i18n/student";
import { isProvider, maskedDisplay, type PaymentRow } from "@/lib/student/mobile-money";
import { canAskRefund, latestRefunds, refundStage, type RefundRow } from "@/lib/student/refunds";

import { Notice } from "@/components/ui/Notice";

import { RefundAsk } from "./RefundAsk";

/**
 * The student's receipts for what they paid by mobile money (ADR 0029): number, date, amount, fee, total, network, the
 * number that paid (masked) and pawaPay's transaction id. A payment the request could no longer take is being refunded
 * in full, and says so. Under each, its refund (ADR 0029): where it stands, or "Ask for a refund" while none is under way.
 */
export function PaymentReceipts({
  copy,
  receipts,
  partOf,
  timeOf,
  locale,
  refunds = [],
}: {
  copy: StudentCopy["subscription"]["pay"];
  receipts: PaymentRow[];
  /** The part number a payment paid, by installment id. */
  partOf: Record<string, number>;
  timeOf: (iso: string) => string;
  locale: string;
  /** The refunds of these payments, newest first. */
  refunds?: RefundRow[];
}) {
  if (receipts.length === 0) return null;
  const r = copy.receipts;
  const latest = latestRefunds(refunds);
  const rc = copy.refunds;
  return (
    <section aria-labelledby="payments-title" className="relative flex flex-col gap-3 rounded-lg bg-surface p-6 shadow-soft" data-testid="payment-receipts">
      <Contour radius={28} inset={10} />
      <div>
        <h2 id="payments-title" className="m-0 text-lg font-bold">
          {r.title}
        </h2>
        <p className="m-0 text-sm text-muted">{r.hint}</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {receipts.map((p) => {
          const money = (n: number) => formatAmount(n, locale, p.currency);
          const refunded = p.outcome === "refunded";
          const what = p.purpose === "installment" && p.installment_id && partOf[p.installment_id] ? format(r.forPart, { n: partOf[p.installment_id] }) : r.forRequest;
          return (
            <li key={p.id}>
              <PaymentReceipt
                number={format(r.number, { number: p.receipt_no ?? "" })}
                status={{ label: refunded ? copy.refunding : r.paid, tone: refunded ? "warn" : "ok" }}
                what={what}
                total={money(p.total_xaf)}
                provider={p.provider}
                operator={{ label: r.operator, name: isProvider(p.provider) ? copy.operators[p.provider] : p.provider }}
                lines={[
                  { label: r.payer, value: maskedDisplay(p.payer_masked) },
                  { label: r.date, value: timeOf(p.completed_at ?? p.created_at) },
                  { label: r.amount, value: money(p.amount_xaf) },
                  ...(p.fee_xaf > 0 ? [{ label: r.fee, value: money(p.fee_xaf) }] : []),
                  { label: r.total, value: money(p.total_xaf), strong: true },
                  ...(p.provider_txn ? [{ label: r.txn, value: p.provider_txn }] : []),
                ]}
              >
                {refunded ? <p className="m-0 text-sm">{r.refundedBody}</p> : null}
                {latest[p.id] ? <RefundLine copy={rc} refund={latest[p.id]} money={money} /> : null}
                {canAskRefund(p, refunds) ? <RefundAsk copy={rc} paymentId={p.id} /> : null}
              </PaymentReceipt>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RefundLine({ copy, refund, money }: { copy: StudentCopy["subscription"]["pay"]["refunds"]; refund: RefundRow; money: (n: number) => string }) {
  const stage = refundStage(refund.status);
  const amount = money(refund.total_xaf);
  const text = { requested: copy.requested, onItsWay: format(copy.onItsWay, { amount }), done: format(copy.done, { amount }), declined: copy.declined, delayed: copy.delayed }[stage];
  const tone = stage === "done" ? "ok" : stage === "declined" ? "bad" : stage === "delayed" ? "warn" : "info";
  return (
    <Notice tone={tone} className="flex flex-col gap-1">
      <span data-testid="refund-line">{text}</span>
      {stage === "declined" && refund.decision_note ? <span>{refund.decision_note}</span> : null}
      {refund.receipt_no ? <span>{format(copy.receipt, { number: refund.receipt_no })}</span> : null}
    </Notice>
  );
}
