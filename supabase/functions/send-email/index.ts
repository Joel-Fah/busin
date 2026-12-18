// Sends the emails waiting in the outbox through Resend (ADR 0030). Not called by apps: the database calls it every
// minute with the shared secret (private.dispatch_email). What goes and when is decided by claim_emails (the budget,
// the limits, the suppressions); how each looks and what to do with Resend's answer is in ../_shared/email/send.ts, which
// has the tests.
//
// Secrets (set with `supabase secrets set`, never in git):
//   RESEND_API_KEY     Resend's API key (sending access)
//   EMAIL_SECRET       a long random value the caller sends in the x-email-secret header
//   EMAIL_SITE_URL     the portal and student web app, https (links, and the logo at /email/logo-white.png)
//   EMAIL_FROM         the sender, for example "BusIn <no-reply@domain>"; Resend's test sender when not set
//   EMAIL_OPS_APP_URL  optional: where staff get the ops app (the site's home page otherwise)
//   EMAIL_ALLOW_TO     testing only: comma separated addresses; the others are not sent (npm run email:dev sets it)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

import { createClient } from "npm:@supabase/supabase-js@2";

import { sameSecret } from "../_shared/push.ts";
import { allowList, processEmails, siteBase, type ClaimedEmail } from "../_shared/email/send.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);

  const expected = Deno.env.get("EMAIL_SECRET") ?? "";
  if (expected.length < 32 || !sameSecret(request.headers.get("x-email-secret") ?? "", expected)) {
    return json({ error: "unauthorized" }, 401);
  }

  // Check the setup before claiming: a claim counts as an attempt.
  const key = Deno.env.get("RESEND_API_KEY") ?? "";
  const site = siteBase(Deno.env.get("EMAIL_SITE_URL"));
  if (!key) return json({ error: "Resend is not configured" }, 503);
  if (!site) return json({ error: "EMAIL_SITE_URL must be an https address" }, 503);
  const opsApp = Deno.env.get("EMAIL_OPS_APP_URL") ?? "";
  const config = {
    site,
    from: Deno.env.get("EMAIL_FROM") || "BusIn <onboarding@resend.dev>",
    opsAppUrl: /^https:\/\//.test(opsApp) ? opsApp : undefined,
    allowTo: allowList(Deno.env.get("EMAIL_ALLOW_TO")),
  };

  const { data, error } = await supabase.rpc("claim_emails", { p_limit: 20 });
  if (error) return json({ error: "could not claim emails" }, 500);
  const rows = (data ?? []) as ClaimedEmail[];
  if (rows.length === 0) return json({ processed: 0, sent: 0, retry: 0, failed: 0, skipped: 0 });

  const report = await processEmails(
    {
      send: async (message, idempotencyKey) => {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
          body: JSON.stringify(message),
        });
        const body = await response.json().catch(() => null);
        // Stay under Resend's rate limit (a few requests a second).
        await new Promise((r) => setTimeout(r, 300));
        return { status: response.status, body };
      },
      complete: async (id, providerId, failure, final) => {
        await supabase.rpc("complete_email", { p_id: id, p_provider_id: providerId, p_error: failure, p_final: final });
      },
    },
    rows,
    config,
  );
  return json(report);
});
