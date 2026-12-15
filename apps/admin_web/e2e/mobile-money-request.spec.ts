import { randomBytes, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { createUser, deleteSchool, deleteUser, serviceClient, setMobileMoney, setPlatformAdmin, signInBrowser, type TestUser } from "./support";

// A school asks for mobile money and BusIn answers (ADR 0029, point 14). The school and its people are the test's own.
const tag = randomBytes(3).toString("hex");
const schoolId = randomUUID();
const name = `E2E Momo ${tag}`;
let admin: TestUser;
let platform: TestUser;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const db = serviceClient();
  const created = await db.from("schools").insert({ id: schoolId, name, billing_period: "semester", price_xaf: 20000 });
  if (created.error) throw created.error;
  setMobileMoney(schoolId, false);
  admin = await createUser(`momo-admin-${tag}`, "student", "pending", "example.org");
  const made = await db.from("profiles").update({ school_id: schoolId, role: "admin", status: "verified" }).eq("id", admin.id);
  if (made.error) throw made.error;
  platform = await createUser(`momo-platform-${tag}`, "admin");
  setPlatformAdmin(platform.id, true);
});

test.afterAll(async () => {
  setPlatformAdmin(platform.id, false);
  await deleteUser(platform);
  await deleteUser(admin);
  deleteSchool(schoolId);
});

test("a school asks, takes it back, asks again and reads why it was declined", async ({ page, context, browser }) => {
  await signInBrowser(context, admin);
  await page.goto("/payments");
  const request = page.getByTestId("mobile-money-request");
  await expect(request).toHaveAttribute("data-state", "none");
  const ask = async (button: string) => {
    await request.getByRole("button", { name: button }).click();
    await page.getByRole("dialog", { name: "Ask for mobile money?" }).getByRole("button", { name: "Ask for mobile money" }).click();
    await expect(request).toHaveAttribute("data-state", "open");
  };
  await ask("Ask for mobile money");
  await request.getByRole("button", { name: "Cancel the request" }).click();
  await expect(request).toHaveAttribute("data-state", "none");
  await ask("Ask for mobile money");

  const other = await browser.newContext();
  await signInBrowser(other, platform);
  const console_ = await other.newPage();
  await console_.goto("/platform/payments");
  const row = console_.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText("Asks for mobile money");
  await row.getByRole("button", { name: "Decline" }).click();
  const dialog = console_.getByRole("dialog", { name: `Decline mobile money for ${name}?` });
  await dialog.getByRole("textbox", { name: "Reason" }).fill("Please add your payout number first.");
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(console_.getByText("Request declined.")).toBeVisible();
  await expect(row).toHaveCount(0);
  await other.close();

  // Billing says the same, and the school can ask again from there.
  await page.goto("/billing");
  await expect(request).toHaveAttribute("data-state", "declined");
  await expect(request).toContainText("Please add your payout number first.");
  await ask("Ask again");
});

test("BusIn approves, with its charges from today, and mobile money is on", async ({ page, context }) => {
  await signInBrowser(context, platform);
  await page.goto("/platform/payments");
  const row = page.getByRole("listitem").filter({ hasText: name });
  await row.getByRole("button", { name: "Approve" }).click();
  const dialog = page.getByRole("dialog", { name: `Switch mobile money on for ${name}?` });
  await expect(dialog.getByRole("checkbox", { name: /Start BusIn's charges today/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Mobile money is on.")).toBeVisible();
  await expect(row).toHaveCount(0);

  await context.clearCookies();
  await signInBrowser(context, admin);
  await page.goto("/payments");
  await expect(page.getByTestId("tile-available")).toBeVisible();
  await expect(page.getByTestId("mobile-money-request")).toHaveCount(0);
  // Read last: it puts the same value back.
  expect(setMobileMoney(schoolId, true)).toBe(true);
});
