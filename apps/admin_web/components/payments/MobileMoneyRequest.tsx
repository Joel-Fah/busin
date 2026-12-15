"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SmartPhone01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { NOTICE_ACTION, Notice, NoticeBar } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { PaymentsCopy } from "@/lib/i18n/payments";
import type { MobileMoneyAnswer } from "@/lib/mobile-money-actions";
import type { MobileMoneyState } from "@/lib/mobile-money-request";

type Props = {
  copy: PaymentsCopy["mobileMoney"];
  state: Exclude<MobileMoneyState, "on">;
  /** The day it was asked for, already written for the school. */
  asked: string | null;
  reason: string | null;
  change: (change: "ask" | "cancel") => Promise<MobileMoneyAnswer>;
};

/**
 * Where mobile money is off (ADR 0029, point 14): what that means for students, and asking BusIn for it. While a request
 * waits it can be taken back; a declined one shows BusIn's reason and can be asked again.
 */
export function MobileMoneyRequest({ copy, state, asked, reason, change }: Props) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = (what: "ask" | "cancel") =>
    start(async () => {
      const answer = await change(what).catch(() => ({ ok: false, error: "generic" }) as const);
      if (!answer.ok) {
        setError(copy.errors[answer.error]);
        if (what === "cancel") toast(copy.errors[answer.error], { tone: "bad" });
        return;
      }
      setOpen(false);
      toast(what === "ask" ? copy.sent : copy.cancelled, { tone: "ok" });
      router.refresh();
    });

  const ask = (
    <button
      type="button"
      className={NOTICE_ACTION}
      onClick={() => {
        setError(null);
        setOpen(true);
      }}
    >
      {state === "declined" ? copy.askAgain : copy.ask}
    </button>
  );

  return (
    <div data-testid="mobile-money-request" data-state={state}>
      {state === "trial" ? (
        <NoticeBar tone="info" link={{ href: "/billing", label: copy.seePlan }}>
          {copy.trial}
        </NoticeBar>
      ) : state === "open" ? (
        <NoticeBar
          tone="warn"
          action={
            <button type="button" className={NOTICE_ACTION} disabled={pending} onClick={() => send("cancel")}>
              {copy.cancel}
            </button>
          }
        >
          {format(copy.waiting, { date: asked ?? "" })}
        </NoticeBar>
      ) : (
        <NoticeBar tone={state === "declined" ? "warn" : "info"} action={ask}>
          {state === "declined" ? format(copy.declined, { reason: reason ?? "" }) : copy.off}
        </NoticeBar>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={copy.title}
        description={copy.body}
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {copy.notNow}
            </Button>
            <Button type="button" icon={SmartPhone01Icon} disabled={pending} onClick={() => send("ask")}>
              {copy.ask}
            </Button>
          </>
        }
      >
        <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-sm">
          {copy.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {error ? (
          <Notice tone="bad" className="mt-3">
            {error}
          </Notice>
        ) : null}
      </Modal>
    </div>
  );
}
