"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { PlanCopy } from "@/lib/i18n/plan";

export type PlanCardView = {
  state: "trial" | "over" | "active";
  students: number;
  maxStudents: number;
  /** Days left, once the trial has started. */
  daysLeft: number | null;
  days: number;
  endsOn: string | null;
  maxBuses: number;
  maxStaff: number;
  /** What BusIn charges for the school's way of billing, in words; null while it charges nothing. */
  charge: string | null;
  /** What accepting billing means per student, in words. */
  acceptCharge: string;
  chargedSince: string | null;
  pauseDays: number;
};

type Props = { copy: PlanCopy; plan: PlanCardView; accept: () => Promise<{ ok: true } | { ok: false; error: "not_on_trial" | "generic" }> };

/** The school's plan with BusIn, on Billing: where its free trial stands and what it leaves out, BusIn's charge, and accepting billing. */
export function PlanCard({ copy, plan, accept }: Props) {
  const toast = useToast();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const onTrial = plan.state !== "active";

  const confirm = () =>
    startSaving(async () => {
      const answer = await accept();
      if (!answer.ok) {
        setError(copy.errors[answer.error]);
        return;
      }
      setAsking(false);
      toast(copy.accepted, { tone: "ok" });
      router.refresh();
    });

  return (
    <Card className="flex flex-col gap-5">
      <section aria-labelledby="plan-title" data-testid="plan-card" data-state={plan.state} className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="plan-title" className="m-0 text-xl font-bold">
            {copy.title}
          </h2>
          {onTrial || plan.chargedSince ? <Chip tone={plan.state === "over" ? "warn" : plan.state === "trial" ? "info" : "ok"}>{plan.state === "over" ? copy.overChip : plan.state === "trial" ? copy.trialChip : copy.activeChip}</Chip> : null}
        </div>

        {onTrial ? (
          <>
            <p className="m-0 max-w-3xl text-sm">
              {plan.state === "over"
                ? copy.over
                : plan.endsOn
                  ? format(copy.running, { date: plan.endsOn, students: plan.maxStudents })
                  : format(copy.notStarted, { days: plan.days, students: plan.maxStudents })}
            </p>
            <dl className="m-0 grid grid-cols-2 gap-4 sm:max-w-md">
              <div className="rounded-md bg-surface-2 px-4 py-3">
                <dt className="text-sm text-muted">{copy.students}</dt>
                <dd className="m-0 text-lg font-bold tabular-nums">{format(copy.studentsOf, { n: plan.students, max: plan.maxStudents })}</dd>
              </div>
              <div className="rounded-md bg-surface-2 px-4 py-3">
                <dt className="text-sm text-muted">{copy.daysLeft}</dt>
                <dd className="m-0 text-lg font-bold tabular-nums">{plan.daysLeft ?? plan.days}</dd>
              </div>
            </dl>
            <div>
              <h3 className="m-0 text-base font-bold">{copy.limitsTitle}</h3>
              <p className="mt-1 mb-0 max-w-3xl text-sm text-muted">{format(copy.limits, { buses: plan.maxBuses, staff: plan.maxStaff })}</p>
            </div>
          </>
        ) : null}

        <div>
          <h3 className="m-0 text-base font-bold">{copy.chargeTitle}</h3>
          <p className="mt-1 mb-0 max-w-3xl text-sm">
            {plan.charge ? <strong className="tabular-nums">{plan.charge}</strong> : copy.noCharge} {plan.chargedSince ? format(copy.from, { date: plan.chargedSince }) : null}
          </p>
          {plan.charge ? <p className="mt-1 mb-0 max-w-3xl text-sm text-muted">{copy.chargeNote}</p> : null}
        </div>

        {onTrial ? (
          <div>
            <Button
              type="button"
              icon={CheckmarkCircle02Icon}
              onClick={() => {
                setError(null);
                setAsking(true);
              }}
            >
              {copy.accept}
            </Button>
          </div>
        ) : null}
      </section>

      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title={copy.acceptTitle}
        description={format(copy.acceptBody, { charge: plan.acceptCharge, pause: plan.pauseDays })}
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              {copy.cancel}
            </Button>
            <Button type="button" icon={CheckmarkCircle02Icon} onClick={confirm} disabled={saving}>
              {copy.accept}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-sm">
          <p className="m-0">
            {copy.acceptTerms}{" "}
            <Link href="/school#terms" className="font-semibold no-underline">
              {copy.readTerms}
            </Link>
          </p>
          {error ? <Notice tone="bad">{error}</Notice> : null}
        </div>
      </Modal>
    </Card>
  );
}
