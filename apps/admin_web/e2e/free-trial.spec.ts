import { randomBytes, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { createUser, deleteSchool, deleteUser, serviceClient, signInBrowser, startTrial, type TestUser } from "./support";

// A school's free trial with BusIn (ADR 0029, point 13): what its administrator sees while it runs and once it is over,
// what it leaves out, and accepting billing. The school and its people are the test's own.
const tag = randomBytes(3).toString("hex");
const schoolId = randomUUID();
let admin: TestUser;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const db = serviceClient();
  const created = await db.from("schools").insert({ id: schoolId, name: `E2E Trial ${tag}`, billing_period: "semester", price_xaf: 20000 });
  if (created.error) throw created.error;
  admin = await createUser(`trial-admin-${tag}`, "student", "pending", "example.org");
  const made = await db.from("profiles").update({ school_id: schoolId, role: "admin", status: "verified" }).eq("id", admin.id);
  if (made.error) throw made.error;
});

test.afterAll(async () => {
  await serviceClient().from("buses").delete().eq("school_id", schoolId);
  await deleteUser(admin);
  deleteSchool(schoolId);
});

test("a running trial shows its limits, locks Insights and refuses a second bus", async ({ page, context }) => {
  startTrial(schoolId, 1);
  await signInBrowser(context, admin);
  await page.goto("/billing");
  const card = page.getByTestId("plan-card");
  await expect(card).toHaveAttribute("data-state", "trial");
  await expect(card).toContainText("0 of 10");
  await expect(card).toContainText("2,000 XAF per approved student, per semester");
  await expect(page.getByTestId("plan-notice")).toHaveCount(0);

  // The price already says what is left after the trial, and follows the period before it is saved.
  const receive = page.getByTestId("you-receive");
  await expect(receive).toContainText("18,000 XAF");
  await expect(receive).toContainText("This is after your free trial.");
  await page.getByRole("radio", { name: /month/i }).first().check();
  await expect(receive).toContainText("19,000 XAF");
  await expect(page.getByTestId("billing-receive")).toHaveText("You receive 19,000 XAF per student.");
  await page.getByLabel("Price of one period, in XAF").fill("900");
  await expect(receive).toContainText("At this price nothing is left for your school.");

  await page.goto("/insights");
  await expect(page.getByTestId("insights-locked")).toBeVisible();

  const db = serviceClient();
  const first = await db.from("buses").insert({ school_id: schoolId, name: "Trial 1", plate: `T1 ${tag}`.toUpperCase(), capacity: 20 });
  if (first.error) throw first.error;
  await page.goto("/buses/new");
  await page.getByLabel("Plate").fill(`T2 ${tag}`);
  await page.getByLabel("Seats").fill("20");
  await page.getByRole("button", { name: "Add bus" }).click();
  await expect(page.getByText("Your free trial has no room for more buses. Accept billing to add more.")).toBeVisible();
});

test("a trial that is over says so everywhere, and accepting billing ends it", async ({ page, context }) => {
  startTrial(schoolId, 8);
  await signInBrowser(context, admin);
  await page.goto("/stops");
  await expect(page.getByTestId("plan-notice")).toHaveAttribute("data-kind", "trial_over");
  await page.getByTestId("plan-notice").getByRole("link", { name: "See your plan" }).click();
  const card = page.getByTestId("plan-card");
  await expect(card).toHaveAttribute("data-state", "over");

  await card.getByRole("button", { name: "Accept billing" }).click();
  const dialog = page.getByRole("dialog", { name: "Accept billing for your school?" });
  await expect(dialog).toContainText("2,000 XAF per approved student, per semester");
  await expect(dialog).toContainText("7 days after its date");
  await dialog.getByRole("button", { name: "Accept billing" }).click();
  await expect(page.getByText("Billing accepted. You can approve students again.")).toBeVisible();
  await expect(card).toHaveAttribute("data-state", "active");
  await expect(page.getByTestId("plan-notice")).toHaveCount(0);

  const { data } = await serviceClient().from("schools").select("terms_version").eq("id", schoolId).single();
  expect(data?.terms_version).toBeTruthy();
  await page.goto("/insights");
  await expect(page.getByTestId("insights-locked")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Insights", level: 1 })).toBeVisible();
});
