import Image from "next/image";

import type { Provider } from "@/lib/student/mobile-money";

/*
  The operators' own marks, unchanged (sources in docs/guides/payments-setup.md), the same in light and dark. They are the
  operators' trademarks: only beside a way of paying, never as decoration.
*/
const LOGO: Record<Provider, string> = {
  MTN_MOMO_CMR: "/operators/mtn-momo.webp",
  ORANGE_CMR: "/operators/orange-money.svg",
};

/** The operator's logo, then its name. The name is always written out, so the logo is never the only sign. */
export function OperatorBadge({ provider, name, compact = false }: { provider: Provider; name: string; compact?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2" data-testid="operator-badge" data-provider={provider}>
      <Image src={LOGO[provider]} alt="" width={28} height={28} unoptimized className="size-7 shrink-0 rounded-xs ring-1 ring-line" />
      {compact ? <span className="sr-only">{name}</span> : <span className="truncate text-sm font-semibold">{name}</span>}
    </span>
  );
}
