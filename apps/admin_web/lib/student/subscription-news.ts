/**
 * The dot on the Subscription tab, as in the app (tab_badges.dart): shown when something about the student's own
 * subscriptions or installments changed since they last looked at that tab. What was seen is kept on this device, per
 * student. Nothing leaves the browser.
 */

const key = (userId: string) => `busin.subscription.seen.${userId}`;

/** Said when a notification about a subscription or a payment arrives while a page is open, so the tab bar reads again. */
export const SUBSCRIPTION_NEWS_EVENT = "busin:subscription-news";

export type SubscriptionRow = { id: string; status: string; parts: { seq: number; status: string }[] };

/** Every subscription and part with where it stands, in an order that does not depend on how they were read. */
export function subscriptionMark(rows: SubscriptionRow[]): string {
  return rows
    .map((row) => [row.id, row.status, ...[...row.parts].sort((a, b) => a.seq - b.seq).map((part) => `${part.seq}${part.status}`)].join(":"))
    .sort()
    .join("|");
}

/** Whether it changed since it was last seen. Never seen on this device: nothing to point at. */
export function hasSubscriptionNews(seen: string | null, now: string): boolean {
  return seen !== null && seen !== now;
}

export function seenMark(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId));
  } catch {
    return null;
  }
}

export function markSubscriptionSeen(userId: string, mark: string): void {
  try {
    localStorage.setItem(key(userId), mark);
  } catch {
    // Storage refused (a private window): no dot then, which is harmless.
  }
}
