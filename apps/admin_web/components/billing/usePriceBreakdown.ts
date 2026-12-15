"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { BillingPeriod, BreakdownLine } from "@/lib/billing";

type Answer = { price: number | null; period: BillingPeriod; lines: BreakdownLine[] | null };

/**
 * What the typed price means per way of paying. The database is asked again a moment after the price or the period stops
 * changing, so the portal never repeats the fee rules. `lines` may be those of the last price while `stale` is true.
 */
export function usePriceBreakdown({ price, period, initial, preview }: { price: number | null; period: BillingPeriod; initial: Answer; preview: (price: number, period: BillingPeriod) => Promise<BreakdownLine[] | null> }) {
  const [answer, setAnswer] = useState<Answer>(initial);
  const [version, setVersion] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    const ask = ++latest.current;
    if (price === null) return;
    const timer = window.setTimeout(async () => {
      const lines = await preview(price, period).catch(() => null);
      if (ask === latest.current) setAnswer({ price, period, lines });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [price, period, version, preview]);

  const stale = price !== null && (answer.price !== price || answer.period !== period);
  return { lines: answer.lines, stale, failed: !stale && price !== null && answer.lines === null, refresh: useCallback(() => setVersion((v) => v + 1), []) };
}
