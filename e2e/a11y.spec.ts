import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addPeople, createGroup, signUpVerified } from "./helpers";

async function audit(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = r.violations.map((v) => `${label}: ${v.id} (${v.impact}) ${v.nodes.map((n) => `${n.target.join(" ")} ${n.html.slice(0, 160)} ${n.failureSummary?.slice(0, 200)}`).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

test("main pages have no WCAG 2.1 AA axe violations, at 360px too", async ({ page }) => {
  for (const path of ["/", "/login", "/signup", "/forgot-password", "/legal/privacy", "/legal/terms"]) {
    await page.goto(path);
    await audit(page, path);
  }
  await signUpVerified(page, "Axe Admin");
  await audit(page, "/dashboard");
  const group = await createGroup(page, "Axe group", true);
  await addPeople(page, group, "name,email,household\nAma,ama@example.com,a\nKofi,,a\nJane,,\nJohn,,\n");
  for (const tab of ["participants", "rules", "draw", "activity"]) {
    await page.goto(`${group}?tab=${tab}`);
    await audit(page, `group ${tab}`);
  }
  await page.goto(`${group}?tab=draw`);
  await page.getByRole("button", { name: "Draw names" }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  await audit(page, "draft");
  await page.getByRole("button", { name: "Lock & create links" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(400); // let the fade-in finish, or axe measures half-transparent text
  await audit(page, "lock dialog");
  await page.getByRole("dialog").getByRole("button", { name: "Lock & create links" }).click();
  await expect(page.getByText("Locked", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(400);
  await audit(page, "locked");
  const url = await page.getByRole("button", { name: "Copy link for Ama" }).getAttribute("data-url");
  await page.goto(`${group}/import`);
  await audit(page, "import");
  await page.goto("/settings");
  await audit(page, "settings");

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(url!);
  await audit(page, "reveal");
  for (const path of ["/", `${group}?tab=draw`]) {
    await page.goto(path);
    // No horizontal page scroll at 360px (§18): wide tables scroll inside their container.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
});
