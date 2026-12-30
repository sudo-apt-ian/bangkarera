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

await page.goto("http://localhost:5181/?quality=normal&autopilot=1&debug=1", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Time Trial/ }).first().click();

for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(1000);
  const t = await page.locator("body").innerText();
  if (t.includes("km/h") && !t.includes("GET READY") && !t.includes("BANGKA!")) break;
}

let prev = null;
let jumps = 0;
const started = Date.now();
while (Date.now() - started < 170000) {
  await page.waitForTimeout(2000);
  const d = await page.evaluate(() => {
    const s = window.__bangkaState?.find((b) => b.id === "player");
    return s ? { x: s.x, z: s.z, abs: s.abs, speed: s.speed, lap: s.lap, gate: s.gate, finished: s.finished } : null;
  });
  if (!d) continue;
  if (prev) {
    const dt = 2;
    const rate = (d.abs - prev.abs) / dt;
    const flag = rate > 20 ? "  <-- JUMP?" : "";
    if (rate > 20) jumps++;
    console.log(`t=${Math.round((Date.now() - started) / 1000)}s abs=${Math.round(d.abs)} x=${Math.round(d.x)} z=${Math.round(d.z)} v=${d.speed.toFixed(2)} rate=${rate.toFixed(1)} lap=${d.lap} gate=${d.gate}${flag}`);
  } else {
    console.log(`start abs=${Math.round(d.abs)} x=${Math.round(d.x)} z=${Math.round(d.z)} v=${d.speed.toFixed(2)}`);
  }
  prev = d;
  if (d.finished) {
    console.log("FINISHED", Math.round((Date.now() - started) / 1000), "s");
    break;
  }
}
console.log("JUMPS:", jumps);
console.log("ERRORS:", errors.length ? errors.slice(0, 10).join("\n") : "none");
await browser.close();
