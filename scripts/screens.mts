/**
 * Design review helper: seeds a demo admin with a group and a locked draw on BASE,
 * then screenshots the main pages (desktop 1440 + mobile 390) into OUT.
 * Usage: BASE=http://localhost:3000 OUT=/tmp/shots npx tsx scripts/screens.mts
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "screens";
mkdirSync(OUT, { recursive: true });
const email = `demo-${Date.now()}@example.com`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const shot = async (p: Page, name: string) => p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });

for (const [path, name] of [["/", "landing"], ["/login", "login"], ["/signup", "signup"], ["/legal/privacy", "privacy"]]) {
  await page.goto(BASE + path);
  await shot(page, name);
}
await page.goto(`${BASE}/signup`);
await page.getByLabel("Your name").fill("Ama Owusu");
await page.getByLabel("Email").fill(email);
await page.getByLabel(/^Password/).fill("correct-horse-battery");
await page.getByLabel("Default country").selectOption("GH");
await page.getByRole("button", { name: /Create account/ }).click();
await page.waitForURL("**/verify-email");
await shot(page, "verify-email");
await page.goto(`${BASE}/dev/last-email?to=${encodeURIComponent(email)}`);
await page.goto((await page.locator("#email-link").getAttribute("href"))!);
await page.waitForURL("**/dashboard");
await shot(page, "dashboard-empty");
await page.goto(`${BASE}/groups/new`);
await shot(page, "group-new");
await page.getByLabel(/Group name/).fill("Owusu family Christmas");
await page.getByLabel(/Occasion/).fill("Christmas Eve dinner");
await page.getByLabel(/Budget/).fill("200");
await page.getByLabel(/Exchange date/).fill("2026-12-24");
await page.getByLabel(/Notes/).fill("Wrap gifts in brown paper. Bring them to Auntie Efua's by 6pm.");
await page.getByLabel(/Include me/).check();
await page.getByRole("button", { name: /Create group/ }).click();
await page.waitForURL(/\/groups\/[0-9a-f-]{36}$/);
const group = new URL(page.url()).pathname;
await page.goto(`${BASE}${group}/import`);
await page.getByLabel(/CSV file/).setInputFiles({
  name: "family.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    "name,email,phone,household,exclude\nKwame Owusu,kwame@example.com,0241234567,owusu,\nEfua Mensah,efua@example.com,,mensah,\nKojo Mensah,,0201234567,mensah,\nAbena Asante,abena@example.com,,,Yaw Boateng\nYaw Boateng,yaw@example.com,0551234567,,Abena Asante\nAkosua Darko,akosua,,,\n",
  ),
});
await shot(page, "import-preview");
await page.getByLabel("Row 6 email").fill("akosua@example.com");
await page.getByRole("button", { name: /^Import/ }).click();
await page.waitForURL(/tab=participants/);
await shot(page, "participants");
await page.goto(`${BASE}${group}?tab=rules`);
await shot(page, "rules");
await page.goto(`${BASE}${group}?tab=draw`);
await shot(page, "draw-preflight");
await page.getByRole("button", { name: /Draw names/ }).click();
await page.getByRole("button", { name: /^Redraw/ }).waitFor();
await shot(page, "draw-draft");
await page.getByRole("button", { name: /Lock/ }).first().click();
await page.getByRole("dialog").getByRole("button", { name: /Lock/ }).click();
await page.getByRole("button", { name: /^Copy link for Kwame/ }).waitFor();
await page.waitForTimeout(400);
await shot(page, "draw-locked");
const reveal = (await page.getByRole("button", { name: /^Copy link for Kwame/ }).getAttribute("data-url"))!;
await page.goto(`${BASE}${group}?tab=activity`);
await shot(page, "activity");
await page.goto(`${BASE}/dashboard`);
await shot(page, "dashboard");
await page.goto(`${BASE}/settings`);
await shot(page, "settings");

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mobile.addCookies(await ctx.cookies());
const m = await mobile.newPage();
for (const [path, name] of [["/", "m-landing"], ["/dashboard", "m-dashboard"], [`${group}?tab=participants`, "m-participants"], [`${group}?tab=draw`, "m-draw-locked"]]) {
  await m.goto(BASE + path);
  await shot(m, name);
}
const anon = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await anon.goto(reveal);
await shot(anon, "m-reveal");
await anon.goto(`${BASE}/r/${"x".repeat(43)}`);
await shot(anon, "m-inactive");
await browser.close();
console.log(`saved to ${OUT}; demo login ${email} / correct-horse-battery`);
