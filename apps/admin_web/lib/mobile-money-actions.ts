"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { mobileMoneyErrorKey, type MobileMoneyError } from "@/lib/mobile-money-request";
import { createClient } from "@/lib/supabase/server";

export type MobileMoneyAnswer = { ok: true } | { ok: false; error: MobileMoneyError };

/** Asks BusIn to switch mobile money on (`admin_request_mobile_money`, audited), or takes the request back. */
export async function changeMobileMoneyRequest(change: "ask" | "cancel"): Promise<MobileMoneyAnswer> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc(change === "cancel" ? "admin_cancel_mobile_money_request" : "admin_request_mobile_money");
  if (error) return { ok: false, error: mobileMoneyErrorKey(error.code, error.message) };
  revalidatePath("/payments");
  revalidatePath("/billing");
  return { ok: true };
}
