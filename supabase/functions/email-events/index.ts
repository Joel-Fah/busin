// Resend's webhook (ADR 0030): a hard bounce or a complaint means BusIn never writes to that address again. The
// signature is checked first (../_shared/email/webhook.ts, which has the tests); anything unsigned is refused.
//
// Secret (set with `supabase secrets set`, never in git):
//   RESEND_WEBHOOK_SECRET  the signing secret Resend shows for this webhook (whsec_...)
// In Resend, point a webhook with the events email.bounced and email.complained at /functions/v1/email-events.

import { createClient } from "npm:@supabase/supabase-js@2";

import { readEvent, verifyWebhook } from "../_shared/email/webhook.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  const secret = Deno.env.get("RESEND_WEBHOOK_SECRET") ?? "";
  if (!secret) return json({ error: "not configured" }, 503);

  const body = await request.text();
  if (body.length > 100_000) return json({ error: "too large" }, 413);
  const signed = await verifyWebhook(
    secret,
    { id: request.headers.get("svix-id"), timestamp: request.headers.get("svix-timestamp"), signature: request.headers.get("svix-signature") },
    body,
  );
  if (!signed) return json({ error: "unauthorized" }, 401);

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return json({ error: "not JSON" }, 400);
  }
  const action = readEvent(payload);
  if (!action) return json({ ignored: true });
  for (const email of action.emails) {
    const { error } = await supabase.rpc("suppress_email", { p_email: email, p_reason: action.reason, p_provider_id: action.providerId });
    // A failure makes Resend send the event again later.
    if (error) return json({ error: "could not record" }, 500);
  }
  return json({ suppressed: action.emails.length });
});
