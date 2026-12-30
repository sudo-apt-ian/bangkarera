import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
  bypassCSP: true,
});
const page = await context.newPage();
page.on("response", async (res) => {
  if (res.url().includes("5173")) console.log("RESP", res.status(), res.url());
});
page.on("request", (req) => {
  if (req.url().includes("5173")) console.log("REQ", req.method(), req.url());
});
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE", m.text());
});

const resp = await page.goto("http://localhost:5173/", { waitUntil: "domcontentloaded" });
console.log("STATUS", resp?.status());
await page.waitForTimeout(5000);
console.log("URL", page.url());
console.log("TITLE", await page.title());
console.log("BODY", (await page.locator("body").innerText()).slice(0, 500));
console.log("CANVASES", await page.locator("canvas").count());
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-menu2.png" });
await browser.close();
