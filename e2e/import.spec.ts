import { expect, test } from "@playwright/test";
import { createGroup, EXAMPLE_CSV, signUpVerified, uploadCsv } from "./helpers";

test("import the example CSV, fixing an invalid phone inline (§8.4)", async ({ page }) => {
  await signUpVerified(page, "Importer"); // default country GH
  const group = await createGroup(page, "Import test");
  await uploadCsv(page, group, EXAMPLE_CSV);
  const rows = page.getByTestId("import-row");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(2).getByText("Invalid phone number")).toBeVisible();
  await expect(page.getByRole("button", { name: "Import 3 valid rows" })).toBeVisible();

  await page.getByLabel("Row 3 phone").fill("+44 7911 123456");
  await expect(page.getByRole("button", { name: "Import 4 valid rows" })).toBeVisible();
  await page.getByRole("button", { name: "Import 4 valid rows" }).click();
  await page.waitForURL(/tab=participants/);
  await expect(page.getByTestId("participant-row")).toHaveCount(4);
  await expect(page.getByLabel("Phone for Kofi Mensah")).toHaveValue("+233201234567");
  await page.getByRole("link", { name: "Activity" }).click();
  await expect(page.getByText(/Imported 4 participants \(0 skipped, 4 exclusions/)).toBeVisible();
});

test("a missing name column is rejected; unknown columns are listed", async ({ page }) => {
  await signUpVerified(page, "Importer Two");
  const group = await createGroup(page, "Bad files");
  await uploadCsv(page, group, "email\nx@example.com\n");
  await expect(page.getByRole("alert").filter({ hasText: /name/ })).toBeVisible();
  await uploadCsv(page, group, "Name;Shoe size\nAma;6\n");
  await expect(page.getByText("Ignored columns: shoe size")).toBeVisible();
});

test("500 semicolon-separated rows import in under 5 s", async ({ page }) => {
  await signUpVerified(page, "Big Importer");
  const group = await createGroup(page, "Big group");
  const lines = ["name;email;phone;household;exclude"];
  for (let i = 0; i < 500; i++) lines.push(`Person ${i};p${i}@example.com;+1415555${String(1000 + i)};h${i % 50};${i ? `person ${i - 1}` : ""}`);
  const start = Date.now();
  await uploadCsv(page, group, lines.join("\n"));
  await page.getByRole("button", { name: "Import 500 valid rows" }).click();
  await page.waitForURL(/tab=participants/);
  await expect(page.getByRole("heading", { name: "500 people" })).toBeVisible();
  expect(Date.now() - start).toBeLessThan(5000);
});
