import { expect, test } from "@playwright/test";
import { emailLink, PASSWORD, uniqueEmail } from "./helpers";

test("sign up → verify → log in → delete account", async ({ page }) => {
  const email = uniqueEmail("auth");
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Ama Mensah");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/verify-email");

  // Unverified users can't reach the dashboard (§8.1 AC).
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/verify-email$/);

  await page.goto(await emailLink(page, email));
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: "Your groups" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("/settings");
  await page.getByLabel("Type DELETE to confirm").fill("nope");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Type DELETE");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL((u) => u.pathname === "/");

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
});

test("password reset", async ({ page }) => {
  const email = uniqueEmail("reset");
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Reset Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/verify-email");
  await page.context().clearCookies();

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(async () => {
    await page.goto(`/dev/last-email?to=${encodeURIComponent(email)}`);
    await expect(page.getByText(/Subject: Reset your/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.goto(await emailLink(page, email));
  await page.waitForURL("**/reset-password?token=*");
  await page.getByLabel("New password").fill("another-long-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("another-long-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/verify-email|dashboard/);
});
