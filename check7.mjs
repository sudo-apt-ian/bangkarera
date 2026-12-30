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

let racing = false;
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(1000);
  const t = await page.locator("body").innerText();
  if (t.includes("km/h") && !t.includes("GET READY") && !t.includes("BANGKA!")) { racing = true; console.log("RACING at", i + 1, "s"); break; }
}
console.log("RACING:", racing);

let last = null;
const started = Date.now();
let poll = 0;
while (Date.now() - started < 280000) {
  await page.waitForTimeout(5000);
  poll += 1;
  const data = await page.evaluate(() => {
    const s = window.__bangkaState?.find((b) => b.id === "player");
    const body = document.body.innerText;
    return {
      player: s ? { abs: Math.round(s.abs), lap: s.lap, speed: +s.speed.toFixed(2), finished: s.finished, gate: s.gate } : null,
      body,
      save: Object.fromEntries(Object.entries(localStorage)),
    };
  });
  last = data;
  if (data.player?.finished || /race complete|results|final/i.test(data.body)) {
    console.log("FINISHED DETECTED at", Math.round((Date.now() - started) / 1000), "s");
    console.log("PLAYER:", JSON.stringify(data.player));
    console.log("BODY:", data.body.replace(/\n+/g, " | ").slice(0, 4000));
    console.log("SAVE:", JSON.stringify(data.save, null, 2).slice(0, 3000));
    await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-results.png" });
    break;
  }
  if (poll % 4 === 0) console.log(`T+${Math.round((Date.now() - started) / 1000)}s`, JSON.stringify(data.player));
}
if (!last?.player?.finished) {
  console.log("TIMEOUT last:", JSON.stringify(last?.player));
  console.log("BODY tail:", last?.body.slice(-1500));
  await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-timeout.png" });
}
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await browser.close();
