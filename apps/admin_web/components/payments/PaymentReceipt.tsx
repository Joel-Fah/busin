import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand/BrandMark";
import { OperatorBadge } from "@/components/student/OperatorBadge";
import { Chip, type ChipTone } from "@/components/ui/Chip";
import { isProvider } from "@/lib/student/mobile-money";

type Line = { label: string; value: string; strong?: boolean };

/** The tear line of a ticket: dashes between two notches in the colour of what the receipt lies on. */
function TearLine() {
  return (
    <div aria-hidden className="relative -mx-5 h-5">
      <span className="absolute top-0 -left-2.5 size-5 rounded-full bg-surface" />
      <span className="absolute top-0 -right-2.5 size-5 rounded-full bg-surface" />
      <span className="absolute inset-x-5 top-1/2 h-0.5 bg-[repeating-linear-gradient(90deg,var(--line)_0_7px,transparent_7px_13px)]" />
    </div>
  );
}

/**
 * A mobile money payment as a receipt (ADR 0029): BusIn's number, what was paid, the total, then the details below a tear
 * line. The same for the student who paid and for the school, where it stands as the proof of payment. Lies on a surface.
 */
export function PaymentReceipt({
  number,
  status,
  what,
  total,
  lines,
  provider,
  operator,
  footer,
  children,
}: {
  number: string;
  status: { label: string; tone: ChipTone };
  what: string;
  total: string;
  lines: Line[];
  provider: string;
  operator: { label: string; name: string };
  footer?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 overflow-hidden rounded-md bg-surface-2 p-5" data-testid="payment-receipt">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BrandMark className="h-8 w-auto" label="BusIn" />
        <Chip tone={status.tone}>{status.label}</Chip>
      </div>
      <div className="flex flex-col items-center gap-0.5 py-3 text-center">
        <p className="m-0 text-sm text-muted">{what}</p>
        <p className="m-0 text-3xl font-extrabold tracking-tight tabular-nums">{total}</p>
        <p className="m-0 text-sm font-semibold">{number}</p>
      </div>
      <TearLine />
      <dl className="m-0 flex flex-col gap-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">{operator.label}</dt>
          <dd className="m-0 min-w-0">{isProvider(provider) ? <OperatorBadge provider={provider} name={operator.name} /> : provider}</dd>
        </div>
        {lines.map((line) => (
          <div key={line.label} className="flex items-baseline justify-between gap-4">
            <dt className={line.strong ? "font-bold" : "shrink-0 text-muted"}>{line.label}</dt>
            <dd className={`m-0 min-w-0 text-right tabular-nums break-all ${line.strong ? "font-bold" : ""}`}>{line.value}</dd>
          </div>
        ))}
      </dl>
      {footer ? <p className="m-0 text-center text-xs text-muted">{footer}</p> : null}
      {children}
    </div>
  );
}
