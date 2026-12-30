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

await page.goto("http://localhost:5181/?quality=normal&debug=1", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Quick Race/ }).first().click();

await page.keyboard.down("w");
for (let i = 0; i < 5; i++) {
  await page.waitForTimeout(1000);
  const data = await page.evaluate(() => ({
    spawn: window.__bangkaSpawn,
    state: window.__bangkaState,
    track: window.__bangkaTrack,
    local: window.__bangkaLocal,
    group: window.__bangkaBoat ? window.__bangkaBoat.position.toArray() : null,
    parent: window.__bangkaBoat ? window.__bangkaBoat.parent?.type : null,
  }));
  console.log(`T+${i + 1}s`, JSON.stringify(data));
  console.log("HUD:", (await page.locator("body").innerText()).split("\n").slice(0, 12).join(" | "));
}
await page.keyboard.up("w");
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await browser.close();
