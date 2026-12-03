import { expect, test } from "@playwright/test";
import { addPeople, createGroup, signUpVerified, swapSomething } from "./helpers";

test("draw → redraw → swap → lock → links, export, print, start new", async ({ page }) => {
  await signUpVerified(page, "Draw Admin");
  const group = await createGroup(page, "Draw group", true);
  await addPeople(page, group, "name,household\nAma,a\nKofi,a\nJane,\nJohn,\n");
  await page.goto(`${group}?tab=draw`);
  await expect(page.getByRole("heading", { name: "Ready to draw" })).toBeVisible();
  await page.getByRole("button", { name: "Draw names" }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  const rows = page.getByTestId("pairing-row");
  await expect(rows).toHaveCount(5);

  // The admin's own receiver is blurred until revealed.
  const reveal = page.getByRole("button", { name: /^Reveal mine/ });
  await expect(reveal).toBeVisible();
  await reveal.click();
  await expect(reveal).toHaveCount(0);

  await page.getByRole("button", { name: "Redraw" }).click();
  await expect(page.getByText("Redraws so far: 1")).toBeVisible();
  await swapSomething(page);
  await page.getByRole("button", { name: "Lock & create links" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Lock & create links" }).click();
  await expect(page.getByText("Locked", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Copy link for/ })).toHaveCount(5);

  const wa = page.getByRole("link", { name: "Share Ama's link on WhatsApp" });
  const waText = decodeURIComponent(new URL((await wa.getAttribute("href"))!).searchParams.get("text")!);
  expect(waText).toContain("Hi Ama! 🎁 Names have been drawn for Draw group.");
  expect(waText).toMatch(/\n\nhttp\S+\/r\/[A-Za-z0-9_-]{43}(\n|$)/); // link on its own line so WhatsApp previews it

  // Export CSV (BOM + CRLF, one row per assignment).
  const res = await page.request.get(await page.getByRole("link", { name: "Export CSV" }).getAttribute("href") as string);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toMatch(/draw-group-draw-\d{4}-\d{2}-\d{2}\.csv/);
  const body = await res.text();
  expect(body.startsWith("﻿giver,receiver\r\n")).toBe(true);
  expect(body.trim().split("\r\n")).toHaveLength(6);

  await page.getByRole("link", { name: "Print" }).click();
  await expect(page.getByRole("heading", { name: "Draw group: pairings" })).toBeVisible();
  await page.goBack();

  // Roster is frozen while locked.
  await page.getByRole("link", { name: "Participants" }).click();
  await expect(page.getByText("The draw is locked")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add person" })).toBeDisabled();

  await page.getByRole("link", { name: "Draw" }).click();
  await page.getByRole("button", { name: "Start a new draw" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start a new draw" }).click();
  await expect(page.getByRole("button", { name: "Draw names" })).toBeVisible();
});

test("an infeasible group explains who is blocked and saves nothing", async ({ page }) => {
  await signUpVerified(page, "Infeasible Admin");
  const group = await createGroup(page, "Too many Mensahs");
  await addPeople(page, group, "name,household\nAma,mensah\nKofi,mensah\nAbena,mensah\nJane,\nJohn,\n");
  await page.goto(`${group}?tab=draw`);
  await page.getByRole("button", { name: "Draw names" }).click();
  const panel = page.getByRole("alert").filter({ hasText: "This draw isn't possible" });
  await expect(panel).toContainText("Abena, Ama, Kofi can only give to");
  await expect(panel).toContainText("which isn't enough for 3 gifts");
  await expect(panel.getByRole("link", { name: "Go to the Rules tab" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Draw names" })).toBeVisible();
});
