/** One-off screenshot: npx tsx scripts/shot.mts <url> <out.png> [width] [cookieJson] */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const [url, out, w = "1440", cookies] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: Number(w), height: 900 }, deviceScaleFactor: Number(w) < 600 ? 2 : 1, reducedMotion: "reduce" });
if (cookies) await ctx.addCookies(JSON.parse(readFileSync(cookies, "utf8")));
const p = await ctx.newPage();
await p.goto(url, { waitUntil: "networkidle" });
await p.screenshot({ path: out, fullPage: true });
await b.close();
