// Sends sample emails (made-up data) to a real inbox through Resend, to check them in Gmail, Outlook and on phones:
//   npm run email:send -- --to you@example.com [--only invite-staff-en,deletion] [--from "BusIn <no-reply@domain>"] [--dry-run]
// The key comes from RESEND_API_KEY, or from the git-ignored supabase/functions/.env (here or in the main checkout). It is never printed. Until a
// domain is verified in Resend, the sender is Resend's test address and Resend delivers only to the account's own email.
// The logo goes inline (cid), because no public site serves it yet. See docs/guides/emails.md, "Sending a test".
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { flag, loadSamples, root } from "./email-samples.mjs";

const args = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const to = (flag(args, "--to") ?? "").split(",").map((a) => a.trim()).filter(Boolean);
if (!to.length) fail("Give the inbox to send to: --to you@example.com");
if (to.length > 3) fail("At most 3 addresses at a time.");
for (const address of to) if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(address)) fail(`Not an email address: ${address}`);

const only = flag(args, "--only")?.split(",") ?? null;
if (!only) fail("Say which samples to send with --only (for example --only invite-staff-en). npm run email:preview lists them all.");
const from = flag(args, "--from") ?? process.env.EMAIL_FROM ?? "BusIn <onboarding@resend.dev>";
const dryRun = args.includes("--dry-run");

const samples = await loadSamples(only);
if (!samples.length) fail(`No sample starts with ${only.join(" or ")}.`);
if (samples.length > 20) fail(`${samples.length} samples match; send at most 20 at a time (each one counts against the quota).`);

/** The key, from the environment or supabase/functions/.env (this checkout, else the main one), never shown. */
function apiKey() {
  if (process.env.RESEND_API_KEY) return process.env.RESEND_API_KEY.trim();
  let mainRoot = root;
  try {
    mainRoot = dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, encoding: "utf8" }).trim());
  } catch {
    // not a git checkout: this one only
  }
  for (const base of [root, mainRoot]) {
    const file = join(base, "supabase/functions/.env");
    if (!existsSync(file)) continue;
    const line = readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*RESEND_API_KEY\s*=/.test(l));
    const value = line ? line.replace(/^\s*RESEND_API_KEY\s*=\s*/, "").replace(/^["']|["']$/g, "").trim() : "";
    if (value) return value;
  }
  return "";
}

// The templates need an https asset base; the logo's address is then swapped for the inline attachment.
const PLACEHOLDER = "https://assets.busin.invalid/email";
const LOGO_CID = "busin-logo";
const logo = readFileSync(join(root, "apps/admin_web/public/email/logo-white.png")).toString("base64");

const messages = samples.map((sample) => {
  const email = sample.render(PLACEHOLDER);
  const html = email.html.replaceAll(`${PLACEHOLDER}/logo-white.png`, `cid:${LOGO_CID}`);
  if (html.includes(PLACEHOLDER)) fail(`${sample.name}: an asset other than the logo is linked; add it as an attachment first.`);
  return {
    name: sample.name,
    body: {
      from,
      to,
      subject: email.subject,
      html,
      text: email.text,
      attachments: [{ filename: "busin-logo.png", content: logo, content_id: LOGO_CID }],
      tags: [{ name: "sample", value: sample.name.replace(/[^A-Za-z0-9_-]/g, "_") }],
    },
  };
});

if (dryRun) {
  for (const m of messages) console.log(`${m.name}: "${m.body.subject}" (${Buffer.byteLength(m.body.html)} bytes of HTML)`);
  console.log(`Dry run: ${messages.length} email(s) to ${to.length} address(es) from ${from}. Nothing was sent.`);
  process.exit(0);
}

const key = apiKey();
if (!key) fail("No Resend key. Put RESEND_API_KEY=... in supabase/functions/.env (git-ignored) or in the environment.");

let sent = 0;
for (const m of messages) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(m.body),
  });
  const result = await response.json().catch(() => ({}));
  if (response.ok) {
    sent += 1;
    console.log(`sent ${m.name} (${result.id})`);
  } else {
    // Resend's message says what went wrong (an unverified domain, a recipient other than the account's own, the quota).
    console.error(`failed ${m.name}: ${response.status} ${result.message ?? result.name ?? "no message"}`);
    if (response.status === 401 || response.status === 403) break;
  }
  await new Promise((r) => setTimeout(r, 1000)); // stay well under the API's rate limit
}
console.log(`${sent} of ${messages.length} sent.`);
process.exit(sent === messages.length ? 0 : 1);
