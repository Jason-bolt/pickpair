import { expect, test } from "@playwright/test";
import { signUpVerified } from "./helpers";

test("create a group, include me, add and edit participants", async ({ page }) => {
  await signUpVerified(page, "Group Admin");
  await page.getByRole("link", { name: "New group" }).click();
  await page.getByLabel("Group name").fill("Office party");
  await page.getByLabel("Budget (optional)").fill("50");
  await expect(page.getByLabel("Currency")).toHaveValue("GHS"); // from the admin's country
  await page.getByLabel("Include me in the draw").check();
  await page.getByRole("button", { name: "Create group" }).click();
  await page.waitForURL(/\/groups\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Office party" })).toBeVisible();
  await expect(page.getByText("You", { exact: true })).toBeVisible();

  const rows = page.getByTestId("participant-row");
  await page.getByRole("button", { name: "Add person" }).click();
  await rows.nth(1).getByLabel("Name").fill("Ama Mensah");
  await rows.nth(1).getByLabel("Phone").fill("0241234567");
  await rows.nth(1).getByLabel("Phone").blur();
  await expect(rows.nth(1).getByLabel("Phone for Ama Mensah")).toHaveValue("+233241234567");

  // Duplicate name (different case/spacing) is rejected inline (§6 AC).
  await page.getByRole("button", { name: "Add person" }).click();
  await rows.nth(2).getByLabel("Name").fill("ama  mensah");
  await rows.nth(2).getByLabel("Name").blur();
  await expect(rows.nth(2).getByText("already in the group")).toBeVisible();
  await rows.nth(2).getByLabel(/^Name/).fill("Kofi");
  await rows.nth(2).getByLabel(/^Name/).blur();
  await rows.nth(2).getByLabel("Email for Kofi").fill("not-an-email");
  await rows.nth(2).getByLabel("Email for Kofi").blur();
  await expect(rows.nth(2).getByText("Invalid email")).toBeVisible();

  await page.reload();
  await expect(rows).toHaveCount(3);

  await page.getByRole("link", { name: "Activity" }).click();
  await expect(page.getByText("Added Ama Mensah")).toBeVisible();
  await expect(page.getByText('Created the group "Office party"')).toBeVisible();
});

test("another admin gets 404 on someone else's group (§17)", async ({ browser }) => {
  const a = await browser.newContext();
  const pa = await a.newPage();
  await signUpVerified(pa, "Owner A");
  await pa.goto("/groups/new");
  await pa.getByLabel("Group name").fill("Private group");
  await pa.getByRole("button", { name: "Create group" }).click();
  await pa.waitForURL(/\/groups\/[0-9a-f-]{36}$/);
  const groupUrl = new URL(pa.url()).pathname;

  const b = await browser.newContext();
  const pb = await b.newPage();
  await signUpVerified(pb, "Intruder B");
  for (const path of [groupUrl, `${groupUrl}?tab=activity`, `${groupUrl}?tab=draw`, `${groupUrl}/import`]) {
    const res = await pb.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(pb.getByText("Private group")).toHaveCount(0);
  }
  await a.close();
  await b.close();
});
