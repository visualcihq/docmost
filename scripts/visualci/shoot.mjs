// Screenshots the pages seed.mjs created, at desktop and phone widths, for VisualCI.
//
//   node scripts/visualci/shoot.mjs <base-url> <seed.json> <out-dir>
//
// Signs in as the seeded admin, opens each page (and the home page), waits for
// the editor to load its content over the collaboration socket, and writes
// <out-dir>/<desktop|mobile>/<name>.png. Needs the `playwright` package and a
// Chromium it can launch (the Playwright container has both).
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const [base, seedFile, outDir] = process.argv.slice(2);
const seed = JSON.parse(readFileSync(seedFile, "utf8"));
const SIZES = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const targets = [{ name: "home", path: "/home" }, ...seed.pages];

const browser = await chromium.launch();
let failed = 0;
for (const [size, viewport] of Object.entries(SIZES)) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: size === "mobile",
    hasTouch: size === "mobile",
    reducedMotion: "reduce",
    colorScheme: "light",
    timezoneId: "UTC",
    locale: "en-US",
  });
  // The seeded rows are dated 15 Jan 2026 (see the workflow), so relative
  // times like "2 hours ago" read the same on every run.
  await context.clock.setFixedTime(new Date("2026-01-15T12:00:00Z"));
  const login = await context.request.post(`${base}/api/auth/login`, {
    data: { email: seed.email, password: seed.password },
  });
  if (!login.ok()) throw new Error(`login: ${login.status()} ${await login.text()}`);
  const page = await context.newPage();
  mkdirSync(join(outDir, size), { recursive: true });
  for (const target of targets) {
    try {
      await page.goto(`${base}${target.path}`);
      if (target.name !== "home") {
        await page.locator(".ProseMirror p").first().waitFor({ timeout: 30_000 });
      }
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, viewport.height - 1);
      await page.waitForTimeout(500);
      await page.screenshot({
        path: join(outDir, size, `${target.name}.png`),
        fullPage: true,
        animations: "disabled",
        caret: "hide",
      });
      console.log(`${size}/${target.name}`);
    } catch (e) {
      failed++;
      console.log(`failed: ${size}/${target.name}: ${String(e).split("\n")[0]}`);
    }
  }
  await context.close();
}
await browser.close();
console.log(`done, ${failed} failed`);
if (failed) process.exit(1);
