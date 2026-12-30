import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-dev-shm-usage",
  ],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") {
    errors.push(`[console.${msg.type()}] ${msg.text()}`);
  }
});
page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));

await page.goto("http://localhost:5181/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);

console.log("TITLE:", await page.title());
console.log("CANVASES:", await page.locator("canvas").count());
console.log("WEBGL:", await page.evaluate(() => {
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  return gl ? gl.getParameter(gl.VERSION) : "none";
}));
console.log("BODY:", (await page.locator("body").innerText()).slice(0, 1200));
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-menu.png" });

console.log("--- clicking Quick Race ---");
await page.getByRole("button", { name: /Quick Race/ }).first().click();
await page.waitForTimeout(6000);
console.log("AFTER START BODY:", (await page.locator("body").innerText()).slice(0, 1200));
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-race.png" });

console.log("--- pressing W ---");
await page.keyboard.down("w");
await page.waitForTimeout(2500);
await page.keyboard.up("w");
await page.waitForTimeout(1000);
console.log("AFTER DRIVE BODY:", (await page.locator("body").innerText()).slice(0, 1600));
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-drive.png" });

console.log("--- pause ---");
await page.keyboard.press("Escape");
await page.waitForTimeout(800);
console.log("PAUSED BODY:", (await page.locator("body").innerText()).slice(0, 800));
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-paused.png" });
await page.keyboard.press("Escape");

console.log("--- ERRORS ---");
console.log(errors.length ? errors.join("\n") : "none");
await browser.close();
