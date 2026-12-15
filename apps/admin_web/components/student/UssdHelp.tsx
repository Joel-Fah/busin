"use client";

import { Call02Icon, Copy01Icon } from "@hugeicons/core-free-icons";
import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { format } from "@/lib/i18n/format";
import type { StudentCopy } from "@/lib/i18n/student";
import { USSD_CODE, dialLink, type Provider } from "@/lib/student/mobile-money";

const never = () => () => {};
const ACTION =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border-0 px-4 font-sans text-sm font-semibold no-underline focus-visible:outline-3 focus-visible:outline-focus";

/**
 * When the phone never asked for the PIN (a weak network, usually): the operator's code that brings the request back, as
 * pawaPay gives it. On a phone the main button opens the dialler with the code; copying it stays beside, for an iPhone
 * that refuses such a code and for someone paying with another phone. A computer can only copy.
 */
export function UssdHelp({ copy, provider }: { copy: StudentCopy["subscription"]["pay"]["ussd"]; provider: Provider }) {
  const toast = useToast();
  const phone = useSyncExternalStore(never, () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent), () => false);
  const code = USSD_CODE[provider];
  return (
    <div className="flex flex-col gap-3 rounded-md bg-surface p-4" data-testid="ussd-help">
      <p className="m-0 text-sm font-bold">{copy.title}</p>
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-sm">
        <li>
          {copy.dial} <strong className="whitespace-nowrap tabular-nums">{code}</strong>
        </li>
        <li>{copy.pin}</li>
        <li>{copy.back}</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        {phone ? (
          <a href={dialLink(provider)} className={`${ACTION} flex-1 bg-accent text-on-accent hover:bg-accent`}>
            <Icon icon={Call02Icon} size={18} />
            {format(copy.call, { code })}
          </a>
        ) : null}
        <button
          type="button"
          aria-label={format(copy.copy, { code })}
          className={`${ACTION} bg-surface-2 text-fg hover:bg-line ${phone ? "" : "flex-1"}`}
          onClick={() =>
            void navigator.clipboard.writeText(code).then(
              () => toast(copy.copied, { tone: "ok" }),
              () => undefined,
            )
          }
        >
          <Icon icon={Copy01Icon} size={18} />
          {phone ? null : format(copy.copy, { code })}
        </button>
      </div>
    </div>
  );
}
