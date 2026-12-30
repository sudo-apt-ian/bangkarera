import { chromium } from "playwright-core";
import fs from "node:fs";

const OUT = "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-sea";
const QUALITY = process.env.QUALITY || "normal";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(err.message));

async function stats(file) {
  // Handled outside; placeholder for node-side shell use.
  return file;
}

// Menu scene
await page.goto(`http://localhost:5181/?quality=${QUALITY}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(7000);
await page.addStyleTag({ content: ".menu-shade, .menu-intro { display: none !important; }" });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${OUT}/menu.png` });

// Quick race
await page.goto(`http://localhost:5181/?quality=${QUALITY}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
await page.getByRole("button", { name: /Quick Race/ }).first().click();
await page.waitForSelector(".hud-top", { timeout: 15000 });
await page.waitForTimeout(6000);
await page.addStyleTag({ content: ".hud-root { display: none !important; }" });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${OUT}/race.png` });

console.log("ERRORS:", errors.length ? errors.slice(0, 8).join(" | ") : "none");
await browser.close();