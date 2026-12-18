// Runs the email sender against the local backend, to test real sending from the app (docs/guides/emails.md):
//   npm run email:dev -- --to you@example.com [--every 30] [--once]
// Starts the send-email function in Supabase's edge runtime image (no file watching, so it works where
// `supabase functions serve` hits the watch limit), then asks it to send every 30 seconds, as the scheduler does when
// hosted. Only the --to addresses receive email (EMAIL_ALLOW_TO); other queued emails are marked not sent. Ctrl+C stops it.
// Needs the local backend (npm run backend:start) and RESEND_API_KEY in supabase/functions/.env (this checkout or the
// main one) or in the environment. No secret is printed; the temporary env file is deleted as soon as the function starts.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { flag, root } from "./email-samples.mjs";

const args = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const to = (flag(args, "--to") ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
if (!to.length) fail("Say which inbox may receive email: --to you@example.com (with Resend's test sender, your Resend account's address).");
for (const address of to) if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(address)) fail(`Not an email address: ${address}`);
const every = Math.max(10, Number(flag(args, "--every") ?? 30) || 30);
const once = args.includes("--once");

/** A value from an env file, never printed. */
function fromEnvFile(file, name) {
  if (!existsSync(file)) return "";
  const line = readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).replace(/^["']|["']$/g, "").trim() : "";
}

// The key: the environment, this checkout's functions env, or the main checkout's (worktrees share it).
const mainRoot = (() => {
  try {
    return dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, encoding: "utf8" }).trim());
  } catch {
    return root;
  }
})();
const key =
  process.env.RESEND_API_KEY?.trim() ||
  fromEnvFile(join(root, "supabase/functions/.env"), "RESEND_API_KEY") ||
  fromEnvFile(join(mainRoot, "supabase/functions/.env"), "RESEND_API_KEY");
if (!key) fail("No Resend key. Put RESEND_API_KEY=... in supabase/functions/.env (git-ignored) or in the environment.");

// The local stack: its project id names the containers and the network.
const projectId = /^\s*project_id\s*=\s*"([^"]+)"/m.exec(readFileSync(join(root, "supabase/config.toml"), "utf8"))?.[1];
if (!projectId) fail("No project_id in supabase/config.toml.");
const docker = (...a) => spawnSync("docker", a, { encoding: "utf8" });
if (docker("info").status !== 0) fail("Docker is not running. Start Docker Desktop, then npm run backend:start.");
if (!docker("ps", "--format", "{{.Names}}").stdout.split("\n").includes(`supabase_kong_${projectId}`)) {
  fail("The local backend is not running: npm run backend:start");
}
const status = spawnSync("npx", ["supabase", "status", "-o", "env"], { cwd: root, encoding: "utf8" }).stdout ?? "";
const serviceKey = /^SERVICE_ROLE_KEY="?([^"\n]+)"?$/m.exec(status)?.[1];
if (!serviceKey) fail("Could not read the local service key from `supabase status`.");
const image = docker("images", "--format", "{{.Repository}}:{{.Tag}}").stdout.split("\n").find((i) => i.includes("supabase/edge-runtime:"));
if (!image) fail("The edge runtime image is missing: run npm run backend:start once with Edge Functions enabled.");

const name = `busin-email-dev-${projectId}`;
const port = 54397;
const secret = randomBytes(32).toString("hex");
const site = process.env.EMAIL_SITE_URL || "https://busin.vercel.app";

docker("rm", "-f", name);
const dir = mkdtempSync(join(tmpdir(), "busin-email-dev-"));
const envFile = join(dir, "env");
writeFileSync(
  envFile,
  [
    `RESEND_API_KEY=${key}`,
    `EMAIL_SECRET=${secret}`,
    `EMAIL_SITE_URL=${site}`,
    `EMAIL_ALLOW_TO=${to.join(",")}`,
    ...(process.env.EMAIL_FROM ? [`EMAIL_FROM=${process.env.EMAIL_FROM}`] : []),
    `SUPABASE_URL=http://supabase_kong_${projectId}:8000`,
    `SUPABASE_SERVICE_ROLE_KEY=${serviceKey}`,
  ].join("\n") + "\n",
  { mode: 0o600 },
);
const run = docker(
  "run", "--rm", "-d", "--name", name, "--network", `supabase_network_${projectId}`, "-p", `127.0.0.1:${port}:9000`,
  "-v", `${join(root, "supabase/functions")}:/home/deno/functions:ro`, "--env-file", envFile,
  image, "start", "--main-service", "/home/deno/functions/send-email",
);
rmSync(dir, { recursive: true, force: true });
if (run.status !== 0) fail(`Could not start the function: ${(run.stderr || "").trim().slice(0, 300)}`);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  docker("rm", "-f", name);
  process.exit(code);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

const url = `http://127.0.0.1:${port}/`;
// Ready when it answers (a call without the secret is refused, which is fine).
for (let i = 0; ; i++) {
  const ok = await fetch(url, { method: "POST" }).then(() => true, () => false);
  if (ok) break;
  if (i > 60) {
    console.error(docker("logs", name).stderr.slice(-500));
    stop(1);
  }
  await new Promise((r) => setTimeout(r, 500));
}

/** The emails the last run touched, from the local database: kind, outcome, and why if it did not go. */
function lastRun() {
  const sql =
    "select kind || ' ' || case when status = 'queued' then 'will retry' else status end || coalesce(': ' || last_error, '') " +
    "from private.email_outbox where claimed_at > now() - interval '2 minutes' or sent_at > now() - interval '2 minutes' order by id";
  return docker("exec", `supabase_db_${projectId}`, "psql", "-U", "postgres", "-At", "-c", sql).stdout.trim();
}

const time = () => new Date().toLocaleTimeString("en-GB");
console.log(`Sending to ${to.join(", ")} only, every ${every} seconds. Use the app or the portal; Ctrl+C stops.`);
do {
  try {
    const response = await fetch(url, { method: "POST", headers: { "x-email-secret": secret } });
    const report = await response.json().catch(() => ({}));
    if (!response.ok) console.log(`${time()} the function answered ${response.status}: ${report.error ?? "no message"}`);
    else if (report.processed > 0) {
      console.log(`${time()} sent ${report.sent}, will retry ${report.retry}, failed ${report.failed}, not for you ${report.skipped}`);
      const lines = lastRun();
      if (lines) console.log(lines.split("\n").map((l) => `  ${l}`).join("\n"));
    } else console.log(`${time()} nothing waiting`);
  } catch {
    console.log(`${time()} could not reach the function`);
  }
  if (once) break;
  await new Promise((r) => setTimeout(r, every * 1000));
} while (!stopping);
stop(0);
