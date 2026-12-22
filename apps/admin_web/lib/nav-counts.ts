import type { SupabaseClient } from "@supabase/supabase-js";

import type { NavKey } from "@/components/nav/FloatingNav";
import type { Database } from "@/lib/database.types";

export type WaitingCounts = Partial<Record<NavKey, number>>;

type Result = { error: unknown };
type Counted = Result & { count: number | null };
type Listed = Result & { data: readonly unknown[] | null };

/**
 * Turns the four reads into the nav's badges, or null when one failed (the caller keeps what it shows). People adds the
 * students who asked to join and the staff access requests, as the People page does.
 */
export function toWaitingCounts(subscriptions: Counted, joining: Counted, staffRequests: Listed, overdue: Listed): WaitingCounts | null {
  if (subscriptions.error || joining.error || staffRequests.error || overdue.error) return null;
  return {
    subscriptions: subscriptions.count ?? 0,
    people: (joining.count ?? 0) + (staffRequests.data?.length ?? 0),
    trips: overdue.data?.length ?? 0,
  };
}

/**
 * What waits for the admin, for the badges on the nav, read the same way on the server and in the browser. Subscription
 * requests and students asking to join are head-only counts limited to the admin's school by Row Level Security. Staff
 * access requests come from `admin_staff_requests` (ADR 0026): the requester often belongs to another school or none, so
 * the admin cannot read their profile directly. Running trips that should probably have ended come from
 * `admin_overdue_trips`.
 */
export async function readWaitingCounts(supabase: SupabaseClient<Database>): Promise<WaitingCounts | null> {
  const [subscriptions, joining, staffRequests, overdue] = await Promise.all([
    supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("status", "pending").not("join_requested_at", "is", null),
    supabase.rpc("admin_staff_requests"),
    supabase.rpc("admin_overdue_trips"),
  ]);
  return toWaitingCounts(subscriptions, joining, staffRequests, overdue);
}
