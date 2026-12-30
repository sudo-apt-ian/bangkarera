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

await page.goto("http://localhost:5181/?quality=normal&debug=1", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);

console.log("MENU BOAT:", await page.evaluate(() => {
  const g = window.__bangkaBoat;
  if (!g) return null;
  const p = g.position.clone();
  g.getWorldPosition(p);
  let meshes = 0;
  g.traverse(() => { meshes++; });
  return { world: p.toArray().map((n) => Math.round(n * 100) / 100), children: g.children.length, objects: meshes, visible: g.visible };
}));
console.log("CANVAS:", await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight } : null;
}));

await page.getByRole("button", { name: /Quick Race/ }).first().click();

let racing = false;
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(1000);
  const text = await page.locator("body").innerText();
  if (!text.includes("GET READY") && !text.includes("BANGKA!") && text.includes("km/h")) {
    racing = true;
    console.log(`RACING at T+${i + 1}s`);
    break;
  }
  if (i === 5) console.log("STILL COUNTDOWN:", text.split("\n").slice(0, 20).join(" | "));
}
console.log("RACING:", racing);

await page.keyboard.down("w");
for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(2000);
  console.log(`DRIVE ${i + 1}:`, await page.evaluate(() => {
    const g = window.__bangkaBoat;
    if (!g) return null;
    const p = g.position.clone();
    g.getWorldPosition(p);
    return { pos: p.toArray().map((n) => Math.round(n * 100) / 100), meshes: g.children.length };
  }));
  console.log((await page.locator("body").innerText()).split("\n").slice(0, 14).join(" | "));
}
await page.keyboard.up("w");
await page.waitForTimeout(500);
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await page.screenshot({ path: "C:/Users/Ian/AppData/Local/hermes/cache/scratch/bangka-race3.png" });
await browser.close();
