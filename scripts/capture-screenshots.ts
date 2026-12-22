import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright-core";

const PORT = 5177;
const BASE = process.env.CAPTURE_URL ?? `http://127.0.0.1:${PORT}`;
const DOCS = path.resolve("docs");
const FUND_ITEM = process.env.FUND_ITEM ?? "Compact Espresso Machine";

async function waitForServer(url: string) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("server not ready");
}

function watch(page: Page, errors: string[]) {
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

async function main() {
  fs.mkdirSync(DOCS, { recursive: true });
  const local = !process.env.CAPTURE_URL;
  const server = local
    ? spawn("npx", ["vite", "preview", "--port", String(PORT), "--host", "127.0.0.1", "--strictPort"], { stdio: "ignore" })
    : null;
  const errors: string[] = [];
  const results: Record<string, unknown> = {};
  try {
    if (local) await waitForServer(BASE);
    const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });

    // Desktop
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await desktop.newPage();
    watch(page, errors);
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    results.desktopOverflow = await overflow(page);
    await page.screenshot({ path: path.join(DOCS, "01-deck-desktop.png"), fullPage: true });

    // Bring the fundable item to the top if needed
    for (let i = 0; i < 4; i++) {
      const title = await page.locator("article h2").first().textContent();
      if (title?.trim() === FUND_ITEM) break;
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(600);
    }
    await page.keyboard.press("ArrowRight");
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(DOCS, "02-chip-in-desktop.png") });

    await page.getByRole("button", { name: /Fill remaining/i }).click();
    await page.getByRole("button", { name: /^Chip in /i }).click();
    await page.locator(".card-flip-inner.is-flipped").first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(1500);
    const txLink = await page.locator(".card-face-back a[href*='stellar.expert']").first().getAttribute("href").catch(() => null);
    results.fundedTx = txLink;
    await page.screenshot({ path: path.join(DOCS, "03-funded-flip-desktop.png") });
    await desktop.close();

    // Mobile 390
    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const m = await mobile.newPage();
    watch(m, errors);
    await m.goto(BASE, { waitUntil: "networkidle" });
    await m.waitForTimeout(1600);
    results.mobileOverflow = await overflow(m);
    await m.screenshot({ path: path.join(DOCS, "04-deck-mobile-390.png"), fullPage: true });

    // Peeking stack close-up
    const deck = m.locator(".card-flip-scene").first();
    const box = await deck.boundingBox();
    if (box) {
      await m.screenshot({
        path: path.join(DOCS, "06-stack-mobile-390.png"),
        fullPage: true,
        clip: { x: 0, y: Math.max(0, box.y - 16), width: 390, height: box.height + 150 },
      });
    }

    await m.getByRole("tab", { name: /All gifts/i }).click();
    await m.waitForTimeout(400);
    results.mobileLedgerOverflow = await overflow(m);
    await m.screenshot({ path: path.join(DOCS, "05-ledger-mobile-390.png"), fullPage: true });
    await mobile.close();
    await browser.close();
  } finally {
    server?.kill("SIGTERM");
  }
  results.consoleErrors = errors;
  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
