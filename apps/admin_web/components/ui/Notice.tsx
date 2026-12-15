import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";

import { Icon } from "./Icon";

const TONES = {
  ok: "bg-ok-bg text-ok font-semibold",
  bad: "bg-bad-bg text-bad",
  warn: "bg-warn-bg text-warn",
  info: "bg-info-bg text-info",
} as const;

/** The link a NoticeBar ends with: a soft fill of the message's own colour, so it stands out without shouting. */
export const NOTICE_ACTION =
  "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-[color-mix(in_srgb,currentColor_14%,transparent)] px-4 font-sans text-sm font-bold text-inherit no-underline " +
  "transition-colors duration-(--dur-fast) hover:bg-[color-mix(in_srgb,currentColor_24%,transparent)] focus-visible:outline-3 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60";

/** A message with something to do about it: the words first, the action at the far end (under them on a phone). */
export function NoticeBar({ tone, children, link, action, className = "" }: { tone: keyof typeof TONES; children: ReactNode; link?: { href: string; label: string }; action?: ReactNode; className?: string }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md px-5 py-4 text-sm ${TONES[tone]} ${className}`}>
      <div className="min-w-0 flex-[1_1_18rem]">{children}</div>
      {link ? (
        <Link href={link.href} className={NOTICE_ACTION}>
          {link.label}
          <Icon icon={ArrowRight01Icon} size={16} />
        </Link>
      ) : null}
      {action}
    </div>
  );
}

/** A short message in a tone. Errors are announced at once (role alert); successes politely (role status). */
export function Notice({ tone, children, className = "" }: { tone: keyof typeof TONES; children: ReactNode; className?: string }) {
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`rounded-md px-5 py-4 text-sm ${TONES[tone]} ${className}`}>
      {children}
    </p>
  );
}
