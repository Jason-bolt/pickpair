/**
 * Lighthouse accessibility scores for the main pages (M8 DoD: ≥ 95).
 * Needs a running server: BASE (default http://localhost:3100) using the test database.
 * Usage: npx tsx scripts/lighthouse-a11y.mts
 */
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";

const BASE = process.env.BASE ?? "http://localhost:3100";
const email = `lh-${Date.now()}@example.com`;

// 1. Set up a verified admin with a locked draw.
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${BASE}/signup`);
await page.getByLabel("Your name").fill("Lighthouse Admin");
await page.getByLabel("Email").fill(email);
await page.getByLabel(/^Password/).fill("correct-horse-battery");
await page.getByRole("button", { name: "Create account" }).click();
await page.waitForURL("**/verify-email");
await page.goto(`${BASE}/dev/last-email?to=${encodeURIComponent(email)}`);
await page.goto((await page.locator("#email-link").getAttribute("href"))!);
await page.waitForURL("**/dashboard");
await page.goto(`${BASE}/groups/new`);
await page.getByLabel("Group name").fill("Lighthouse group");
await page.getByLabel("Include me in the draw").check();
await page.getByRole("button", { name: "Create group" }).click();
await page.waitForURL(/\/groups\/[0-9a-f-]{36}$/);
const group = new URL(page.url()).pathname;
await page.goto(`${BASE}${group}/import`);
await page.getByLabel(/CSV file/).setInputFiles({ name: "p.csv", mimeType: "text/csv", buffer: Buffer.from("name,household\nAma,a\nKofi,a\nJane,\nJohn,\n") });
await page.getByRole("button", { name: /^Import/ }).click();
await page.waitForURL(/tab=participants/);
await page.goto(`${BASE}${group}?tab=draw`);
await page.getByRole("button", { name: "Draw names" }).click();
await page.getByRole("button", { name: "Lock & create links" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Lock & create links" }).click();
await page.getByText("Locked", { exact: true }).waitFor();
const reveal = (await page.getByRole("button", { name: "Copy link for Ama" }).getAttribute("data-url"))!;
const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
await browser.close();

// 2. Lighthouse accessibility category per page.
const pages = [
  ["/", false], ["/login", false], ["/signup", false], ["/legal/privacy", false],
  ["/dashboard", true], [`${group}?tab=participants`, true], [`${group}?tab=rules`, true],
  [`${group}?tab=draw`, true], [`${group}?tab=activity`, true], [`${group}/import`, true], ["/settings", true],
  [new URL(reveal).pathname, false],
] as const;
const chrome = await launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless=new"] });
let worst = 100;
for (const [path, auth] of pages) {
  const r = await lighthouse(`${BASE}${path}`, {
    port: chrome.port,
    onlyCategories: ["accessibility"],
    extraHeaders: auth ? { Cookie: cookie } : undefined,
    logLevel: "error",
  });
  const score = Math.round((r!.lhr.categories.accessibility.score ?? 0) * 100);
  worst = Math.min(worst, score);
  const failed = Object.values(r!.lhr.audits).filter((a) => a.score === 0 && a.scoreDisplayMode === "binary").map((a) => a.id);
  console.log(`${String(score).padStart(3)}  ${path.replace(/[0-9a-f-]{36}/, "<group>").replace(/\/r\/.+/, "/r/<token>")}${failed.length ? `  failed: ${failed.join(", ")}` : ""}`);
}
await chrome.kill();
console.log(`lowest: ${worst}`);
process.exit(worst >= 95 ? 0 : 1);
