import { execFileSync, execSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type BrowserContext, type Page } from "@playwright/test";

import type { Database } from "../lib/database.types";

/** Seed data from supabase/seed.sql (local development only). */
export const SEED = {
  schoolId: "00000000-0000-4000-8000-000000000001",
  semesterId: "00000000-0000-4000-8000-000000000011",
  stopId: "00000000-0000-4000-8000-000000000021",
  domain: "ictuniversity.edu.cm",
};

/** The portal under test. Set E2E_PORT to run beside a dev server you already have on 3000. */
export const BASE_URL = `http://127.0.0.1:${process.env.E2E_PORT ?? "3000"}`;

type LocalKeys = { url: string; publishableKey: string; serviceKey: string };

let cachedKeys: LocalKeys | undefined;

/** Reads the local stack's keys at run time, so no key is stored in the repository. */
export function localKeys(): LocalKeys {
  if (cachedKeys) return cachedKeys;
  const repoRoot = path.resolve(__dirname, "../../..");
  const output = execSync("npx supabase status -o env", { cwd: repoRoot, encoding: "utf8" });
  const read = (name: string) => {
    const match = output.match(new RegExp(`^${name}="?([^"\\r\\n]+)"?`, "m"));
    if (!match) throw new Error(`Could not read ${name} from "supabase status". Is the local stack running?`);
    return match[1];
  };
  cachedKeys = {
    // E2E_API_URL: another address of the same local backend, when its usual port is taken. Give the portal the same one.
    url: process.env.E2E_API_URL ?? read("API_URL"),
    publishableKey: read("PUBLISHABLE_KEY"),
    serviceKey: read("SERVICE_ROLE_KEY"),
  };
  return cachedKeys;
}

/** A client that bypasses Row Level Security. For test setup and checks only. */
export function serviceClient(): SupabaseClient<Database> {
  const { url, serviceKey } = localKeys();
  return createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
}

/** A client holding the user's own session, so Row Level Security applies exactly as it does for the app. */
export async function userClient(user: TestUser): Promise<SupabaseClient<Database>> {
  const { url, publishableKey } = localKeys();
  const client = createClient<Database>(url, publishableKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw new Error(`sign-in failed: ${error.message}`);
  return client;
}

export type TestUser = { id: string; email: string; password: string };

/** Runs SQL in the local database container. Local development only. */
function sql(statement: string): void {
  execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_busin", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-c", statement],
    { encoding: "utf8" },
  );
}

/**
 * Mobile money for a school (ADR 0029), as the platform switches it on: `private.school_payment_terms` is reachable only
 * with a direct connection. Returns whether it was on before, to put back. The id is a generated or seed UUID.
 */
export function setMobileMoney(schoolId: string, enabled: boolean): boolean {
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) throw new Error("a school id is a UUID");
  const before = execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_busin", "psql", "-U", "postgres", "-tAc", `select coalesce((select enabled from private.school_payment_terms where school_id = '${schoolId}'), false)`],
    { encoding: "utf8" },
  ).trim();
  sql(`insert into private.school_payment_terms (school_id, enabled) values ('${schoolId}', ${enabled}) on conflict (school_id) do update set enabled = ${enabled};`);
  return before === "t";
}

/** Puts a school on the free trial (ADR 0029, point 13), as a school the platform creates is. The id is a generated UUID. */
export function startTrial(schoolId: string, startedDaysAgo: number | null = null): void {
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) throw new Error("a school id is a UUID");
  const started = startedDaysAgo === null ? "null" : `now() - interval '${Number(startedDaysAgo)} days'`;
  sql(`insert into private.school_payment_terms (school_id, trial, trial_started_at) values ('${schoolId}', true, ${started}) on conflict (school_id) do update set trial = true, trial_started_at = ${started};`);
}

/**
 * Removes a user's mobile money payments and what hangs on them (ledger lines, refunds, charges, part receipts), so the
 * user and their requests can be deleted. Ledger lines are never edited, but they can be removed in a test database.
 */
export function deletePaymentsOf(userId: string): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error("a user id is a UUID");
  sql(`
    delete from public.school_ledger where payment_id in (select id from public.payments where paid_by = '${userId}')
      or refund_id in (select r.id from public.refunds r join public.payments p on p.id = r.payment_id where p.paid_by = '${userId}')
      or charge_id in (select c.id from public.busin_charges c join public.subscriptions s on s.id = c.subscription_id where s.student_id = '${userId}');
    delete from public.refunds where payment_id in (select id from public.payments where paid_by = '${userId}');
    delete from public.installment_receipts where payment_id in (select id from public.payments where paid_by = '${userId}');
    delete from public.payments where paid_by = '${userId}';
    delete from public.busin_charges where subscription_id in (select id from public.subscriptions where student_id = '${userId}');
  `);
}

/** Reads one value with SQL in the local database container (school payment settings live in the private schema). */
function sqlValue(statement: string): string {
  return execFileSync("docker", ["exec", "-i", "supabase_db_busin", "psql", "-U", "postgres", "-tAc", statement], { encoding: "utf8" }).trim();
}

/** A school's balance as the portal shows it (`private.school_balance`). The id is a generated or seed UUID. */
export function schoolBalance(schoolId: string): { available: number; onHold: number; owed: number } {
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) throw new Error("a school id is a UUID");
  const [available, onHold, owed] = sqlValue(`select available_xaf || ',' || on_hold_xaf || ',' || owed_xaf from private.school_balance('${schoolId}')`).split(",").map(Number);
  return { available, onHold, owed };
}

/**
 * Removes the ledger lines a test wrote with its own note (ledger lines are never edited, but a test database may lose
 * the ones a test added). The note holds letters, digits and dashes only.
 */
export function deleteLedgerRowsByNote(note: string): void {
  if (!/^[a-z0-9-]+$/.test(note)) throw new Error("a test note has letters, digits and dashes only");
  sql(`delete from public.school_ledger where note = '${note}';`);
}

/**
 * The payout numbers a school has in use now, so a test that confirms another can put them back with
 * restorePayoutAccounts after removing the ones its administrators proposed.
 */
export function activePayoutAccounts(schoolId: string): string[] {
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) throw new Error("a school id is a UUID");
  return sqlValue(`select coalesce(string_agg(id::text, ','), '') from public.school_payout_accounts where school_id = '${schoolId}' and status = 'active'`)
    .split(",")
    .filter(Boolean);
}

/** Removes the payout numbers the given users proposed, and makes the numbers that were in use before active again. */
export function restorePayoutAccounts(proposers: string[], active: string[]): void {
  for (const id of [...proposers, ...active]) if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("ids are UUIDs");
  const list = (ids: string[]) => ids.map((id) => `'${id}'`).join(", ");
  sql(`
    ${proposers.length ? `delete from public.school_ledger where payout_id in (select o.id from public.payouts o join public.school_payout_accounts a on a.id = o.account_id where a.proposed_by in (${list(proposers)}));
    delete from public.payouts where account_id in (select id from public.school_payout_accounts where proposed_by in (${list(proposers)}));
    delete from public.school_payout_accounts where proposed_by in (${list(proposers)});` : ""}
    ${active.length ? `update public.school_payout_accounts set status = 'active', retired_at = null where id in (${list(active)});` : ""}
  `);
}

/**
 * Removes what a platform admin entered in the console's private payment tables (infrastructure costs and wallet
 * movements, ADR 0029), so a test leaves the books as it found them. The id is a generated UUID.
 */
export function deletePlatformPaymentRowsBy(userId: string): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error("a user id is a UUID");
  sql(`
    delete from private.infra_costs where created_by = '${userId}';
    delete from private.wallet_movements where created_by = '${userId}';
  `);
}

/**
 * Creates a user that looks like a Google sign-up. The Auth admin API marks every user it
 * creates as an email sign-up, which the sign-up trigger rightly refuses, so the row is
 * inserted directly. A password is set only so the test can open a real session.
 * All interpolated values are generated here and contain only hex digits, dashes and the seed domain.
 */
export async function createUser(
  label: string,
  role: "student" | "staff" | "admin",
  status: "verified" | "suspended" | "pending" = "verified",
  /** Another email domain, for a student without a school email (ADR 0012): the account starts pending with no school. */
  domain: string = SEED.domain,
): Promise<TestUser> {
  if (!/^[a-z0-9.-]+$/.test(domain)) throw new Error("a test domain has letters, digits, dots and hyphens only");
  const id = randomUUID();
  const email = `e2e-${label}-${randomBytes(4).toString("hex")}@${domain}`;
  const password = randomBytes(16).toString("hex");

  sql(`
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated',
      '${email}', extensions.crypt('${password}', extensions.gen_salt('bf')), now(),
      '{"provider":"google","providers":["google"]}',
      '{"full_name":"E2E ${label}"}', now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), '${id}', '${id}', 'google',
      '{"sub":"${id}","email":"${email}"}', now(), now(), now());
    ${domain === SEED.domain ? `update public.profiles set role = '${role}', status = '${status}' where id = '${id}';` : ""}
  `);

  return { id, email, password };
}

/**
 * Signs up an exact email as Google would, and leaves the rest to the sign-up rules (an invite, a school domain). For
 * the test of an invited person's first sign-in. The email is checked to hold only safe characters.
 */
export async function signUpAs(email: string): Promise<TestUser> {
  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+$/.test(email)) throw new Error("a test email has letters, digits and . _ + - only");
  const id = randomUUID();
  const password = randomBytes(16).toString("hex");
  sql(`
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated',
      '${email}', extensions.crypt('${password}', extensions.gen_salt('bf')), now(),
      '{"provider":"google","providers":["google"]}',
      '{"full_name":"E2E invited"}', now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), '${id}', '${id}', 'google', '{"sub":"${id}","email":"${email}"}', now(), now(), now());
  `);
  return { id, email, password };
}

/** Removes a school a test created, with its accounts and the rows that point at it. The id is a generated UUID. */
export function deleteSchool(schoolId: string): void {
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) throw new Error("a school id is a UUID");
  sql(`
    delete from public.school_ledger where school_id = '${schoolId}';
    delete from public.payouts where school_id = '${schoolId}';
    delete from public.school_payout_accounts where school_id = '${schoolId}';
    delete from public.audit_log where school_id = '${schoolId}';
    delete from auth.users where id in (select id from public.profiles where school_id = '${schoolId}');
    delete from public.staff_invites where school_id = '${schoolId}';
    delete from public.schools where id = '${schoolId}';
  `);
}

/** Lists or unlists a user as a platform admin (ADR 0027), as the owner does with SQL. The id is a generated UUID. */
export function setPlatformAdmin(userId: string, on: boolean): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error("a user id is a UUID");
  sql(
    on
      ? `insert into private.platform_admins (user_id, note) values ('${userId}', 'e2e') on conflict do nothing;`
      : `delete from private.platform_admins where user_id = '${userId}';`,
  );
}

/** Removes a user and anything the tests created for them. */
export async function deleteUser(user: TestUser): Promise<void> {
  const admin = serviceClient();
  await admin.from("subscriptions").delete().eq("student_id", user.id);
  await admin.auth.admin.deleteUser(user.id);
}

/** Opens a real session for the user and gives the browser the same cookies the app would set. */
export async function signInBrowser(context: BrowserContext, user: TestUser): Promise<void> {
  const { url, publishableKey } = localKeys();
  let captured: { name: string; value: string }[] = [];

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => [],
      setAll: (list) => {
        captured = list.map(({ name, value }) => ({ name, value }));
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw new Error(`sign-in failed: ${error.message}`);

  await context.addCookies(captured.map(({ name, value }) => ({ name, value, url: BASE_URL })));
  // The student web app welcomes a first visit with a modal (ADR 0021); tests that are not about it start as returning visitors.
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem("busin-welcomed", "1");
    } catch {
      // No storage: the welcome would show, and only the welcome test expects it.
    }
  });
}

/** Creates a subscription request for a student, as the app would (status starts as pending). */
/** A request for the seed semester. It has a proof path by default, since a request cannot be approved without one. */
export async function createSubscription(studentId: string, stopId: string = SEED.stopId, withProof = true): Promise<string> {
  const { data, error } = await serviceClient()
    .from("subscriptions")
    .insert({
      school_id: SEED.schoolId,
      student_id: studentId,
      semester_id: SEED.semesterId,
      stop_id: stopId,
      proof_path: withProof ? `${SEED.schoolId}/${studentId}/e2e-proof.jpg` : null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`could not create a subscription: ${error?.message}`);
  return data.id;
}

/** Switches the portal language on the profile page, where the language choice lives. Leaves the browser there. */
export async function setLanguage(page: Page, language: "en" | "fr"): Promise<void> {
  await page.goto("/profile");
  const button = page.getByRole("button", { name: language === "fr" ? "Français" : "English" });
  await button.click();
  // The chosen language becomes the pressed, disabled one once the server has saved it.
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Picks an option in a custom dropdown the way a person does: open it, choose by name. */
export async function chooseOption(page: Page, label: string | RegExp, option: string | RegExp): Promise<void> {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}

/** Picks from a dropdown with a search box (SearchSelect, CountrySelect): open it, search, choose by name. */
export async function searchAndChoose(page: Page, label: string | RegExp, search: string, option: string | RegExp): Promise<void> {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("searchbox").fill(search);
  await page.getByRole("option", { name: option }).click();
}

/**
 * Sets the value a custom picker will submit (its hidden field), for tests that are about what the
 * server does with a date, not about the picker. The picker itself is tested on its own.
 */
export async function setPickerValue(page: Page, fieldName: string, value: string): Promise<void> {
  await page.locator(`input[type="hidden"][name="${fieldName}"]`).evaluate((el, next) => {
    (el as HTMLInputElement).value = next;
  }, value);
}

const MONTH = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleString("en", { month: "long", timeZone: "UTC" });
const LONG = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleString("en", { dateStyle: "long", timeZone: "UTC" });

/** Chooses a date through the real calendar: open it, jump years with Shift and Page Up or Down, pick the day. */
export async function pickDate(page: Page, label: string, iso: string): Promise<void> {
  await page.getByRole("button", { name: label, exact: true }).click();
  const calendar = page.getByRole("dialog", { name: label });
  const title = calendar.getByRole("button", { name: "Choose month and year" });
  const shown = async () => Number(((await title.textContent()) ?? "").match(/\d{4}/)?.[0]);
  const targetYear = Number(iso.slice(0, 4));

  // Open the month grid and step the year with its arrows until it matches.
  await title.click();
  for (let guard = 0; guard < 200; guard++) {
    const year = await shown();
    if (year === targetYear) break;
    await calendar.getByRole("button", { name: year < targetYear ? "Next year" : "Previous year" }).click();
  }
  await calendar.getByRole("button", { name: MONTH(iso), exact: true }).click();
  await calendar.getByRole("gridcell", { name: LONG(iso) }).click();
}

/** Chooses a date and a time in the date-time picker through the real controls. `local` is YYYY-MM-DDTHH:mm. */
export async function pickDateTime(page: Page, local: string): Promise<void> {
  const [date, time] = local.split("T");
  const [hour, minute] = time.split(":");
  await pickDate(page, "Date", date);
  await page.getByRole("button", { name: "Time", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Time" });
  await panel.getByRole("listbox", { name: "Hours" }).getByRole("option", { name: hour, exact: true }).click();
  await panel.getByRole("listbox", { name: "Minutes" }).getByRole("option", { name: minute, exact: true }).click();
}
