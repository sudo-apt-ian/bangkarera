import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
page.on("pageerror", (err) => errors.push(err.message));

await page.goto("http://localhost:5181/?quality=normal", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
console.log("MENU TEXT:", (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 800));

await page.getByRole("button", { name: /Boat Garage/ }).first().click();
await page.waitForTimeout(3000);
console.log("CANVASES:", await page.locator("canvas").count());
console.log("GARAGE TEXT:", (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 1600));

const upgrade = page.getByRole("button", { name: /Upgrade · ₱110/ }).first();
console.log("UPGRADE BUTTON COUNT:", await upgrade.count());
if (await upgrade.count()) {
  await upgrade.click();
  await page.waitForTimeout(800);
  console.log("AFTER CLICK:", (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(-1200));
  const confirm = page.getByRole("button", { name: /Confirm · ₱110/ }).first();
  console.log("CONFIRM COUNT:", await confirm.count());
  if (await confirm.count()) {
    await confirm.click();
    await page.waitForTimeout(1200);
  }
}
const save = await page.evaluate(() => JSON.parse(localStorage.getItem("bangkarera.save.v1") || "null"));
console.log("SAVE:", JSON.stringify(save, null, 2));
console.log("ERRORS:", errors.length ? errors.slice(0, 5).join("\n") : "none");
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-garage.png" });
await browser.close();
