import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`[console] ${msg.text()}`);
});
page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));

await page.goto("http://localhost:5181/?quality=normal", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);

async function fps() {
  return page.evaluate(() => new Promise((res) => {
    let n = 0;
    const t0 = performance.now();
    const tick = () => {
      n++;
      if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
      else res(n / 2);
    };
    requestAnimationFrame(tick);
  }));
}

console.log("MENU FPS:", await fps());
console.log("MENU TEXT:", (await page.locator("body").innerText()).slice(0, 700));

await page.getByRole("button", { name: /Quick Race/ }).first().click();

let last = "";
for (let i = 0; i < 25; i++) {
  await page.waitForTimeout(1000);
  const text = await page.locator("body").innerText();
  const line = text.split("\n").slice(0, 14).join(" | ");
  if (line !== last) {
    console.log(`T+${i + 1}s:`, line);
    last = line;
  }
  if (!text.includes("GET READY") && !text.includes("GO") && i > 4) break;
}

console.log("FPS RACE:", await fps());
await page.keyboard.down("w");
for (let i = 0; i < 5; i++) {
  await page.waitForTimeout(2000);
  console.log(`DRIVE T+${i + 1}s:`, (await page.locator("body").innerText()).split("\n").slice(0, 14).join(" | "));
}
await page.keyboard.up("w");
await page.waitForTimeout(500);
await page.keyboard.press("KeyA");
await page.waitForTimeout(1200);
await page.keyboard.press("KeyA");
console.log("AFTER STEER:", (await page.locator("body").innerText()).split("\n").slice(0, 14).join(" | "));

await page.keyboard.press("Escape");
await page.waitForTimeout(700);
console.log("PAUSED:", (await page.locator("body").innerText()).includes("Paused"));
await page.keyboard.press("Escape");
await page.waitForTimeout(1000);

await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-race2.png" });
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await browser.close();
