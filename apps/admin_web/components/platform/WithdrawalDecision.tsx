"use client";

import { Cancel01Icon, MoneySend01Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { useFormAction } from "@/components/payments/useFormAction";
import { ReasonField, type ReasonFieldText } from "@/components/ReasonField";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { PlatformPaymentsCopy } from "@/lib/i18n/platform-payments";
import type { PlatformPaymentState } from "@/lib/platform-payments";

type Action = (previous: PlatformPaymentState, formData: FormData) => Promise<PlatformPaymentState>;
type Props = {
  payout: string;
  school: string;
  amount: string;
  /** Where the money goes: the operator, the masked number and the name on it. */
  to: string;
  failed: boolean;
  copy: PlatformPaymentsCopy["withdrawals"];
  errors: PlatformPaymentsCopy["errors"];
  reasonText: Omit<ReasonFieldText, "label" | "placeholder" | "hint">;
  actions: { release: Action; decline: Action; resend: Action };
};

/** Releases or declines a school's withdrawal, or sends a failed one again (ADR 0029), each after a confirmation. */
export function WithdrawalDecision({ payout, school, amount, to, failed, copy, errors, reasonText, actions }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState<"send" | "decline" | null>(null);
  const done = (text: string) => (answer: PlatformPaymentState) => {
    if (!answer?.ok) return;
    toast(text, { tone: "ok" });
    setOpen(null);
  };
  const send = useFormAction(failed ? actions.resend : actions.release, done(failed ? copy.resent : copy.released));
  const decline = useFormAction(actions.decline, done(copy.declined));
  const textOf = (state: PlatformPaymentState) => (state && !state.ok ? (errors[state.error as keyof typeof errors] ?? errors.generic) : null);
  const sendError = textOf(send.state);
  const declineError = textOf(decline.state);
  const onReason = decline.state && !decline.state.ok && decline.state.error.startsWith("reason_");
  const form = `withdrawal-decline-${payout}`;
  const show = (which: "send" | "decline") => {
    send.reset();
    decline.reset();
    setOpen(which);
  };
  const sendLabel = failed ? copy.resend : copy.release;
  return (
    <div className="flex flex-wrap gap-2">
      {failed ? null : (
        <Button type="button" variant="ghost" icon={Cancel01Icon} onClick={() => show("decline")}>
          {copy.decline}
        </Button>
      )}
      <Button type="button" variant="secondary" icon={MoneySend01Icon} onClick={() => show("send")}>
        {sendLabel}
      </Button>
      <Modal
        open={open === "send"}
        onClose={() => setOpen(null)}
        title={format(failed ? copy.resendTitle : copy.releaseTitle, { amount, school })}
        description={failed ? copy.resendBody : copy.releaseBody}
        actions={
          <form onSubmit={send.onSubmit} className="flex flex-wrap justify-end gap-3">
            <input type="hidden" name="payout" value={payout} />
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {copy.cancel}
            </Button>
            <Button type="submit" icon={MoneySend01Icon} disabled={send.pending}>
              {sendLabel}
            </Button>
          </form>
        }
      >
        <p className="m-0 font-semibold tabular-nums">{to}</p>
        {sendError ? (
          <Notice tone="bad" className="mt-3">
            {sendError}
          </Notice>
        ) : null}
      </Modal>
      <Modal
        open={open === "decline"}
        onClose={() => setOpen(null)}
        title={format(copy.declineTitle, { school })}
        description={format(copy.declineBody, { amount })}
        actions={
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {copy.cancel}
            </Button>
            <Button type="submit" form={form} variant="danger" icon={Cancel01Icon} disabled={decline.pending}>
              {copy.decline}
            </Button>
          </div>
        }
      >
        <form id={form} onSubmit={decline.onSubmit} className="flex flex-col gap-3">
          <input type="hidden" name="payout" value={payout} />
          <ReasonField
            id={`${form}-reason`}
            name="reason"
            text={{ ...reasonText, label: copy.reason, placeholder: copy.reasonPlaceholder }}
            presets={copy.presets}
            max={500}
            required
            error={onReason ? (declineError ?? undefined) : undefined}
          />
          {declineError && !onReason ? <Notice tone="bad">{declineError}</Notice> : null}
        </form>
      </Modal>
    </div>
  );
}
