import { expect, test } from "@playwright/test";
import { createGroup, EXAMPLE_CSV, signUpVerified, uploadCsv } from "./helpers";

test("rules tab: households, add and delete a mutual exclusion, draw settings", async ({ page }) => {
  await signUpVerified(page, "Rules Admin");
  const group = await createGroup(page, "Rules group");
  await uploadCsv(page, group, EXAMPLE_CSV.replace("+447700900123", ""));
  await page.getByRole("button", { name: "Import 4 valid rows" }).click();
  await page.waitForURL(/tab=participants/);

  await page.getByRole("link", { name: "Rules" }).click();
  await expect(page.getByText("mensah: Ama Mensah, Kofi Mensah")).toBeVisible();
  const chips = page.getByRole("list", { name: "Exclusion rules" }).getByRole("listitem");
  await expect(chips).toHaveCount(2); // Jane ✕ John (mutual), John ✕ Ama (mutual after import)

  await page.getByRole("button", { name: "Add rule" }).click();
  await page.getByLabel("Giver").selectOption({ label: "Kofi Mensah" });
  await page.getByLabel("Must not draw").selectOption({ label: "Jane Doe" });
  await page.getByRole("dialog").getByRole("button", { name: "Add rule" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(chips).toHaveCount(3);

  await page.getByRole("button", { name: /Delete rule (Kofi Mensah ✕ Jane Doe|Jane Doe ✕ Kofi Mensah)/ }).click();
  await expect(chips).toHaveCount(2);

  await page.getByLabel(/Gifts per person/).fill("4");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("At most 3 for 4 participants")).toBeVisible();
  await page.getByLabel(/Gifts per person/).fill("2");
  await expect(page.getByLabel(/Single chain/)).toBeDisabled();
  await page.getByLabel(/No direct swaps/).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Gifts per person/)).toHaveValue("2");
  await expect(page.getByLabel(/No direct swaps/)).toBeChecked();
});
