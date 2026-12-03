import { expect, test, type Page } from "@playwright/test";
import { createGroup, EXAMPLE_CSV, signUpVerified, trySwap, uploadCsv } from "./helpers";

const linkFor = (page: Page, name: string) => page.getByRole("button", { name: `Copy link for ${name}` }).getAttribute("data-url");

test("Phase 1 end to end (§19)", async ({ page, browser }) => {
  const adminEmail = await signUpVerified(page, "Phase One"); // default country GH
  const group = await createGroup(page, "Mensah Christmas", true);

  // Import the example CSV; fix Jane's (fictional-range) phone inline.
  await uploadCsv(page, group, EXAMPLE_CSV);
  await page.getByLabel("Row 3 phone").fill("+447911123456");
  await page.getByRole("button", { name: "Import 4 valid rows" }).click();
  await page.waitForURL(/tab=participants/);

  // Add a mutual exclusion.
  await page.getByRole("link", { name: "Rules" }).click();
  await page.getByRole("button", { name: "Add rule" }).click();
  await page.getByLabel("Giver").selectOption({ label: "Kofi Mensah" });
  await page.getByLabel("Must not draw").selectOption({ label: "Jane Doe" });
  await page.getByRole("dialog").getByRole("button", { name: "Add rule" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Draw → swap → lock.
  await page.getByRole("link", { name: "Draw" }).click();
  await page.getByRole("button", { name: "Draw names" }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  // With the example's households and exclusions every valid draw differs from every other in
  // 3+ places, so no single swap is valid: the server must refuse each one (trySwap throws if a
  // swap is neither applied nor refused). draw.spec.ts covers an accepted swap.
  await trySwap(page);
  await page.getByRole("button", { name: "Lock & create links" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Lock & create links" }).click();
  await expect(page.getByText("Locked", { exact: true })).toBeVisible();
  const drawPath = await page.getByRole("link", { name: "Export CSV" }).getAttribute("href");
  const janeUrl = (await linkFor(page, "Jane Doe"))!;
  const johnUrl = (await linkFor(page, "John Smith"))!;
  expect(janeUrl).toMatch(/\/r\/[A-Za-z0-9_-]{43}$/);

  // Open a reveal link in a fresh context (no session).
  const anon = await browser.newContext();
  const p = await anon.newPage();
  const res = await p.goto(janeUrl);
  expect(res?.status()).toBe(200);
  const h = res!.headers();
  expect(h["x-robots-tag"]).toBe("noindex, nofollow");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["cache-control"]).toContain("no-store");
  // The result stays sealed until the participant taps Reveal.
  await expect(p.getByText("Hi Jane Doe.")).toBeVisible();
  await expect(p.getByText("Jane Doe, you're buying for")).toBeHidden();
  await p.getByRole("button", { name: "Reveal" }).click();
  await expect(p.getByText("Jane Doe, you're buying for")).toBeVisible();
  await expect(p.getByTestId("receivers")).not.toBeEmpty();
  await expect(p.getByText(/Drawn on .+\. Redraws before locking: \d+\./)).toBeVisible();

  // No contact data anywhere in the HTML (§8.7 AC).
  const html = await res!.text();
  for (const needle of ["@example.com", adminEmail, "241234567", "201234567", "7911123456", "4155550123"]) {
    expect(html, needle).not.toContain(needle);
  }

  // The admin sees "Opened".
  await page.reload();
  await expect(page.getByTestId("pairing-row").filter({ has: page.getByRole("rowheader", { name: "Jane Doe" }) }).getByText("Opened")).toBeVisible();

  // Reissue John's link: old one goes inactive, new one works.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reissue link for John Smith" }).click();
  await expect.poll(() => linkFor(page, "John Smith")).not.toBe(johnUrl);
  const johnNew = (await linkFor(page, "John Smith"))!;
  await p.goto(johnUrl);
  await expect(p.getByText("This link is no longer active.")).toBeVisible();
  await p.goto(johnNew);
  await expect(p.getByText("Hi John Smith")).toBeVisible();

  // Unknown token: same neutral page, 404.
  const unknown = await p.goto("/r/" + "x".repeat(43));
  expect(unknown?.status()).toBe(404);
  await expect(p.getByText("This link is no longer active.")).toBeVisible();

  // Another admin gets 404 on every group route, including this draw's export and print.
  const other = await browser.newContext();
  const q = await other.newPage();
  await signUpVerified(q, "Someone Else");
  for (const path of [group, `${group}?tab=draw`, `${group}/import`, drawPath!, drawPath!.replace("export.csv", "print")]) {
    const r = await q.goto(path);
    expect(r?.status(), path).toBe(404);
  }
  await other.close();

  // Cancel → links inactive.
  await page.getByRole("button", { name: "Cancel draw" }).click();
  await page.getByRole("dialog").getByLabel(/Type "Mensah Christmas" to confirm/).fill("Mensah Christmas");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel draw" }).click();
  await expect(page.getByRole("button", { name: "Draw names" })).toBeVisible();
  const after = await p.goto(janeUrl);
  expect(after?.status()).toBe(200);
  await expect(p.getByText("This link is no longer active.")).toBeVisible();
  await expect(p.getByText("Jane Doe")).toHaveCount(0);
  await anon.close();
});
