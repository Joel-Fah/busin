import { cache } from "react";

import { parsePlan, type Plan } from "./plan";
import { createClient } from "./supabase/server";

/** The signed-in administrator's school plan, asked once per request (the shell and the page both need it). */
export const loadPlan = cache(async (): Promise<Plan | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_plan");
  return error ? null : parsePlan(data);
});
