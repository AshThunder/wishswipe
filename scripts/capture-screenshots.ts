import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 5177;
const URL = `http://127.0.0.1:${PORT}`;
const DOCS_DIR = path.resolve("docs");

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server at ${url} did not become ready in ${timeoutMs}ms`);
}

async function main() {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--host", "127.0.0.1", "--strictPort"], {
    stdio: "ignore",
    detached: false,
  });

  try {
    await waitForServer(URL);
    const browser = await chromium.launch({
      executablePath: "/usr/bin/google-chrome",
      headless: true,
      args: ["--no-sandbox", "--disable-gpu"],
    });

    const consoleErrors: string[] = [];

    // 1. Desktop 1440x900
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktop.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.goto(URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    console.log("Desktop horizontal overflow:", desktopOverflow);

    await page.screenshot({ path: path.join(DOCS_DIR, "01-deck-desktop.png") });
    console.log("Saved docs/01-deck-desktop.png");

    // Verify keyboard skip + undo
    const firstTitleBefore = await page.locator("article h2").first().textContent();
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(350);
    const firstTitleAfterSkip = await page.locator("article h2").first().textContent();
    await page.keyboard.press("z");
    await page.waitForTimeout(350);
    const firstTitleAfterUndo = await page.locator("article h2").first().textContent();
    console.log("Keyboard skip+undo:", { firstTitleBefore, firstTitleAfterSkip, firstTitleAfterUndo });

    // Open Chip-In sheet via Right Arrow
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(DOCS_DIR, "02-chip-in-desktop.png") });
    console.log("Saved docs/02-chip-in-desktop.png");

    // Click "Fill remaining" and submit REAL Testnet tx to trigger the 100% FUNDED flip!
    const fillBtn = page.getByRole("button", { name: /Fill remaining/i });
    if (await fillBtn.isVisible()) {
      await fillBtn.click();
      await page.waitForTimeout(200);
      await page.getByRole("button", { name: /^Chip in /i }).click();
      console.log("Submitted live Testnet chip-in from Demo Wallet (Tunde)... waiting for confirmation...");
      await page.locator(".card-flip-inner.is-flipped").first().waitFor({ timeout: 60000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(DOCS_DIR, "03-funded-flip-desktop.png") });
      console.log("Saved docs/03-funded-flip-desktop.png");
    }

    await desktop.close();

    // 2. Mobile 390x844
    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobile.newPage();
    mPage.on("pageerror", (err) => consoleErrors.push(String(err)));

    await mPage.goto(URL, { waitUntil: "networkidle" });
    await mPage.waitForTimeout(1500);

    const mobileOverflow = await mPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    console.log("Mobile 390px horizontal overflow:", mobileOverflow);

    await mPage.screenshot({ path: path.join(DOCS_DIR, "04-deck-mobile-390.png") });
    console.log("Saved docs/04-deck-mobile-390.png");

    await mPage.getByRole("tab", { name: /All gifts/i }).click();
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(DOCS_DIR, "05-ledger-mobile-390.png") });
    console.log("Saved docs/05-ledger-mobile-390.png");

    await mobile.close();
    await browser.close();

    console.log("Console/Page errors:", consoleErrors.length, consoleErrors);
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
