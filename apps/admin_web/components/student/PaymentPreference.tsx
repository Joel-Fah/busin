"use client";

import { useState, useTransition } from "react";

import { Radio } from "@/components/ui/Choice";
import { Contour } from "@/components/ui/Contour";
import { useToast } from "@/components/ui/Toast";
import type { StudentCopy } from "@/lib/i18n/student";
import { setPaymentPreference } from "@/lib/student/settings";

type Mode = "full" | "installments";

/**
 * How the student prefers to pay (ADR 0022), as the app's two radio rows, each with what it means for
 * this school's price. Saved at once.
 */
export function PaymentPreference({ copy, labels, hints, current }: { copy: StudentCopy["me"]["payment"]; labels: { full: string; installments: string; failed: string }; hints: Record<Mode, string>; current: Mode | null }) {
  const toast = useToast();
  // In full is the default while nothing is saved.
  const [value, setValue] = useState<Mode>(current ?? "full");
  const [pending, start] = useTransition();

  const choose = (mode: Mode) => {
    if (mode === value || pending) return;
    const before = value;
    setValue(mode);
    start(async () => {
      if (await setPaymentPreference(mode)) toast(copy.saved, { tone: "ok" });
      else {
        setValue(before);
        toast(labels.failed, { tone: "bad" });
      }
    });
  };

  return (
    <section className="relative flex flex-col gap-3 rounded-lg bg-surface p-5 shadow-soft">
      <Contour radius={28} inset={10} />
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="sr-only">{copy.title}</legend>
        {(["full", "installments"] as const).map((mode) => (
          <Radio
            key={mode}
            name="payment-preference"
            value={mode}
            label={labels[mode]}
            hint={hints[mode]}
            checked={value === mode}
            onChange={() => choose(mode)}
            className="rounded-md border-2 border-line p-4 transition-colors duration-(--dur-fast) has-[:checked]:border-accent has-[:checked]:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] [&>input]:top-4.5 [&>input]:left-4"
          />
        ))}
      </fieldset>
    </section>
  );
}
