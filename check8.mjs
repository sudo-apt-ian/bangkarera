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
await page.getByRole("button", { name: /Quick Race/ }).first().click();

let racing = false;
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(1000);
  const t = await page.locator("body").innerText();
  if (t.includes("km/h") && !t.includes("GET READY") && !t.includes("BANGKA!")) { racing = true; console.log("RACING at", i + 1, "s"); break; }
}
console.log("RACING:", racing);

for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(5000);
  const data = await page.evaluate(() => ({
    boats: window.__bangkaState?.map((b) => ({ id: b.id, abs: Math.round(b.abs), speed: +b.speed.toFixed(2), lap: b.lap, gate: b.gate, finished: b.finished })),
    hud: document.body.innerText.split("\n").slice(0, 14).join(" | "),
  }));
  console.log(`T+${i * 5 + 5}s`, JSON.stringify(data.boats));
  console.log("HUD:", data.hud);
}
console.log("ERRORS:", errors.length ? errors.slice(0, 10).join("\n") : "none");
await browser.close();
