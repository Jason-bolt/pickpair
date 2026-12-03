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

export const EXAMPLE_CSV = `name,email,phone,household,exclude
Ama Mensah,ama@example.com,+233241234567,Mensah,
Kofi Mensah,kofi@example.com,0201234567,Mensah,
Jane Doe,jane@example.com,+447700900123,,John Smith
John Smith,,+14155550123,,Jane Doe;Ama Mensah
`;

export async function createGroup(page: Page, name: string, includeMe = false) {
  await page.goto("/groups/new");
  await page.getByLabel("Group name").fill(name);
  if (includeMe) await page.getByLabel("Include me in the draw").check();
  await page.getByRole("button", { name: "Create group" }).click();
  await page.waitForURL(/\/groups\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname;
}

export async function uploadCsv(page: Page, groupPath: string, csv: string, fileName = "people.csv") {
  await page.goto(`${groupPath}/import`);
  await page.getByLabel(/CSV file/).setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from(csv) });
}

export async function addPeople(page: Page, groupPath: string, csv: string) {
  await uploadCsv(page, groupPath, csv);
  await page.getByRole("button", { name: /^Import \d+ valid rows?$/ }).click();
  await page.waitForURL(/tab=participants/);
}

/** Opens the Swap dialog and tries pairs until one is accepted. False if every swap breaks a rule. */
export async function trySwap(page: Page): Promise<boolean> {
  await page.getByRole("button", { name: "Swap" }).click();
  const dialog = page.getByRole("dialog");
  const count = await dialog.getByLabel("First pairing").locator("option").count();
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      await dialog.getByLabel("First pairing").selectOption({ index: i });
      await dialog.getByLabel("Second pairing").selectOption({ index: j });
      await dialog.getByRole("button", { name: "Swap" }).click();
      const error = dialog.getByRole("alert").filter({ hasText: /\S/ });
      // Wait until the dialog closes (accepted) or shows the refusal.
      await page.waitForTimeout(200);
      for (let t = 0; t < 100; t++) {
        if ((await dialog.count()) === 0) return true;
        if (await error.count()) break;
        await page.waitForTimeout(100);
      }
      if (!(await error.count())) throw new Error("swap neither accepted nor refused");
    }
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  return false;
}

export async function swapSomething(page: Page) {
  for (let i = 0; i < 8; i++) {
    if (await trySwap(page)) return;
    await page.getByRole("button", { name: "Redraw" }).click(); // tight rules: some draws allow no swap
    await expect(page.getByText(`Redraws so far: ${i + 1}`)).toBeVisible();
  }
  throw new Error("no valid swap found");
}
