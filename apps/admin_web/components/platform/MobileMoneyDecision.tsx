"use client";

import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { useFormAction } from "@/components/payments/useFormAction";
import { ReasonField, type ReasonFieldText } from "@/components/ReasonField";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { PlatformPaymentsCopy } from "@/lib/i18n/platform-payments";
import type { PlatformPaymentState } from "@/lib/platform-payments";

type Props = {
  request: string;
  school: string;
  /** Whether BusIn's charges already have a first day for this school. */
  charged: boolean;
  copy: PlatformPaymentsCopy["mobileMoney"];
  errors: PlatformPaymentsCopy["errors"];
  reasonText: Omit<ReasonFieldText, "label" | "placeholder" | "hint">;
  action: (previous: PlatformPaymentState, formData: FormData) => Promise<PlatformPaymentState>;
};

/** Answers a school that asks for mobile money (ADR 0029, point 14), each way after a confirmation. */
export function MobileMoneyDecision({ request, school, charged, copy, errors, reasonText, action }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState<"approve" | "decline" | null>(null);
  const done = (text: string) => (answer: PlatformPaymentState) => {
    if (!answer?.ok) return;
    toast(text, { tone: "ok" });
    setOpen(null);
  };
  const approve = useFormAction(action, done(copy.approved));
  const decline = useFormAction(action, done(copy.declined));
  const textOf = (state: PlatformPaymentState) => (state && !state.ok ? (errors[state.error as keyof typeof errors] ?? errors.generic) : null);
  const approveError = textOf(approve.state);
  const declineError = textOf(decline.state);
  const onReason = decline.state && !decline.state.ok && decline.state.error.startsWith("reason_");
  const form = `mobile-money-${request}`;
  const show = (which: "approve" | "decline") => {
    approve.reset();
    decline.reset();
    setOpen(which);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="ghost" icon={Cancel01Icon} onClick={() => show("decline")}>
        {copy.decline}
      </Button>
      <Button type="button" variant="secondary" icon={Tick02Icon} onClick={() => show("approve")}>
        {copy.approve}
      </Button>
      <Modal
        open={open === "approve"}
        onClose={() => setOpen(null)}
        title={format(copy.approveTitle, { school })}
        description={copy.approveBody}
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {copy.cancel}
            </Button>
            <Button type="submit" form={`${form}-approve`} icon={Tick02Icon} disabled={approve.pending}>
              {copy.approve}
            </Button>
          </>
        }
      >
        <form id={`${form}-approve`} onSubmit={approve.onSubmit} className="flex flex-col gap-3">
          <input type="hidden" name="request" value={request} />
          <input type="hidden" name="decision" value="approve" />
          {charged ? null : <Checkbox name="start_charges" label={copy.startCharges} hint={copy.startChargesHint} defaultChecked />}
          {approveError ? <Notice tone="bad">{approveError}</Notice> : null}
        </form>
      </Modal>
      <Modal
        open={open === "decline"}
        onClose={() => setOpen(null)}
        title={format(copy.declineTitle, { school })}
        description={copy.declineBody}
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
              {copy.cancel}
            </Button>
            <Button type="submit" form={`${form}-decline`} variant="danger" icon={Cancel01Icon} disabled={decline.pending}>
              {copy.decline}
            </Button>
          </>
        }
      >
        <form id={`${form}-decline`} onSubmit={decline.onSubmit} className="flex flex-col gap-3">
          <input type="hidden" name="request" value={request} />
          <input type="hidden" name="decision" value="decline" />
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
