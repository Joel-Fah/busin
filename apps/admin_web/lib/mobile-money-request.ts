/**
 * Where a school stands with mobile money (ADR 0029, point 14): on, still on its free trial, or asked for and waiting or
 * declined. Pure, so it is tested apart from the page.
 */
export type MobileMoneyState = "on" | "trial" | "open" | "declined" | "none";
export type MobileMoneyStanding = { state: MobileMoneyState; askedAt: string | null; reason: string | null };

export const MOBILE_MONEY_ERRORS = ["on_trial", "already_on", "already_asked", "not_requested", "not_allowed", "generic"] as const;
export type MobileMoneyError = (typeof MOBILE_MONEY_ERRORS)[number];

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

/** Reads `admin_mobile_money`; null when it could not be read. A request cancelled, or approved and since switched off, counts as none. */
export function parseMobileMoney(raw: unknown): MobileMoneyStanding | null {
  if (typeof raw !== "object" || raw === null) return null;
  const root = raw as Record<string, unknown>;
  const request = (typeof root.request === "object" && root.request !== null ? root.request : {}) as Record<string, unknown>;
  const state: MobileMoneyState = root.enabled === true ? "on" : root.trial === true ? "trial" : request.status === "open" || request.status === "declined" ? request.status : "none";
  return { state, askedAt: text(request.requested_at), reason: state === "declined" ? text(request.reason) : null };
}

export function mobileMoneyErrorKey(code: string | undefined, message: string | undefined): MobileMoneyError {
  if (code === "42501") return "not_allowed";
  return (MOBILE_MONEY_ERRORS as readonly string[]).includes(message ?? "") ? (message as MobileMoneyError) : "generic";
}
