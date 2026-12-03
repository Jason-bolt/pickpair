import { expect, type Page } from "@playwright/test";

export const uniqueEmail = (tag: string) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
export const PASSWORD = "correct-horse-battery";

/** Read the newest auth email for `to` from the dev inbox and return its link. */
export async function emailLink(page: Page, to: string): Promise<string> {
  let href: string | null = null;
  await expect(async () => {
    await page.goto(`/dev/last-email?to=${encodeURIComponent(to)}`);
    href = await page.locator("#email-link").getAttribute("href", { timeout: 1000 });
    expect(href).toBeTruthy();
  }).toPass({ timeout: 15_000 });
  return href!;
}

/** Sign up and verify; leaves the page logged in on /dashboard. */
export async function signUpVerified(page: Page, name: string, email = uniqueEmail(name.toLowerCase().replace(/\W+/g, "-"))) {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByLabel("Default country").selectOption("GH");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/verify-email");
  await page.goto(await emailLink(page, email));
  await page.waitForURL("**/dashboard");
  return email;
}
