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
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border-0 bg-surface-2 px-4 font-sans text-sm font-semibold text-fg no-underline hover:bg-line focus-visible:outline-3 focus-visible:outline-focus";

/**
 * When the phone never asked for the PIN (a weak network, usually): the operator's code that brings the request back, as
 * pawaPay gives it. An Android phone can dial it from here; an iPhone does not let a page dial such a code, so elsewhere
 * it is copied.
 */
export function UssdHelp({ copy, provider }: { copy: StudentCopy["subscription"]["pay"]["ussd"]; provider: Provider }) {
  const toast = useToast();
  const android = useSyncExternalStore(never, () => /Android/i.test(navigator.userAgent), () => false);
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
      {android ? (
        <a href={dialLink(provider)} className={ACTION}>
          <Icon icon={Call02Icon} size={18} />
          {format(copy.call, { code })}
        </a>
      ) : (
        <button
          type="button"
          className={ACTION}
          onClick={() =>
            void navigator.clipboard.writeText(code).then(
              () => toast(copy.copied, { tone: "ok" }),
              () => undefined,
            )
          }
        >
          <Icon icon={Copy01Icon} size={18} />
          {format(copy.copy, { code })}
        </button>
      )}
    </div>
  );
}
