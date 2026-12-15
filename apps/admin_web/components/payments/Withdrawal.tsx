"use client";

import { Coins01Icon, MoneySend01Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { SideSheet } from "@/components/ui/SideSheet";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { PaymentsCopy } from "@/lib/i18n/payments";
import type { PaymentActionState } from "@/lib/payments";

import { useFormAction } from "./useFormAction";

type Action = (previous: PaymentActionState, formData: FormData) => Promise<PaymentActionState>;
type Shared = { copy: PaymentsCopy["withdrawal"]; errors: PaymentsCopy["errors"]; action: Action };

const AMOUNT_ERRORS = ["withdraw_bad_amount", "below_min", "above_available"];

/**
 * Asks BusIn for money of the available balance (ADR 0029), in a side sheet: how much, the number it goes to and the
 * date it is paid by. The whole balance is filled in. The button is the confirmation.
 */
export function WithdrawalRequest(
  props: Shared & { available: number; availableText: string; minText: string; to: string; due: string; numberFrom: string | null },
) {
  const { available, availableText, minText, to, due, numberFrom, copy, errors, action } = props;
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { state, pending, onSubmit, reset } = useFormAction(action, (answer) => {
    if (!answer?.ok) return;
    toast(copy.asked, { tone: "ok" });
    setOpen(false);
  });
  const code = state && !state.ok ? state.error : null;
  const error = code ? (errors[code as keyof typeof errors] ?? errors.generic) : null;
  const onAmount = code !== null && AMOUNT_ERRORS.includes(code);
  return (
    <>
      <div>
        <Button
          type="button"
          icon={MoneySend01Icon}
          onClick={() => {
            reset();
            setOpen(true);
          }}
        >
          {copy.ask}
        </Button>
      </div>
      <SideSheet open={open} onClose={() => setOpen(false)} title={copy.sheetTitle} closeLabel={copy.close}>
        <form onSubmit={onSubmit} className="flex flex-col gap-5" data-testid="withdrawal-sheet">
          <Input
            id="withdrawal-amount"
            name="amount"
            label={copy.amount}
            hint={format(copy.amountHint, { min: minText, max: availableText })}
            icon={Coins01Icon}
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={String(available)}
            error={onAmount ? (error ?? undefined) : undefined}
          />
          <dl className="m-0 grid gap-3 rounded-md bg-surface-2 p-4 text-sm">
            <div>
              <dt className="text-muted">{copy.to}</dt>
              <dd className="m-0 font-semibold tabular-nums">{to}</dd>
            </div>
            <div>
              <dt className="text-muted">{copy.paidBy}</dt>
              <dd className="m-0 font-semibold">{due}</dd>
            </div>
          </dl>
          {numberFrom ? <Notice tone="info">{format(copy.numberFrom, { date: numberFrom })}</Notice> : null}
          <p className="m-0 text-sm text-muted">{copy.explain}</p>
          {error && !onAmount ? <Notice tone="bad">{error}</Notice> : null}
          <div>
            <Button type="submit" icon={MoneySend01Icon} disabled={pending}>
              {copy.send}
            </Button>
          </div>
        </form>
      </SideSheet>
    </>
  );
}

/** Takes a withdrawal back while BusIn has not released it. */
export function WithdrawalCancel({ payout, amountText, copy, errors, action }: Shared & { payout: string; amountText: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { state, pending, onSubmit } = useFormAction(action, (answer) => {
    if (!answer?.ok) return;
    toast(copy.cancelled, { tone: "ok" });
    setOpen(false);
  });
  const error = state && !state.ok ? (errors[state.error as keyof typeof errors] ?? errors.generic) : null;
  return (
    <>
      <div>
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          {copy.cancel}
        </Button>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={copy.cancelTitle}
        description={format(copy.cancelBody, { amount: amountText })}
        actions={
          <form onSubmit={onSubmit} className="flex flex-wrap justify-end gap-3">
            <input type="hidden" name="payout" value={payout} />
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {copy.keep}
            </Button>
            <Button type="submit" variant="danger" disabled={pending}>
              {copy.cancel}
            </Button>
          </form>
        }
      >
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </Modal>
    </>
  );
}
