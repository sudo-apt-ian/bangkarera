import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
await page.goto("http://localhost:5181/?quality=normal&autopilot=1&debug=1", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Quick Race/ }).first().click();

const started = Date.now();
let lastLap = null;
let lastAbs = -1;
while (Date.now() - started < 280000) {
  await page.waitForTimeout(5000);
  const d = await page.evaluate(() => {
    const s = window.__bangkaState?.find((b) => b.id === "player");
    const results = document.querySelector(".result-card");
    return {
      lap: s?.lap,
      gate: s?.gate,
      abs: s?.abs,
      finished: s?.finished,
      results: results ? results.innerText.replace(/\s+/g, " ").slice(0, 400) : null,
    };
  });
  if (!d.lab && d.lap === undefined) continue;
  const lapChanged = d.lap !== lastLap;
  const moved = d.abs !== lastAbs;
  console.log(
    `t=${Math.round((Date.now() - started) / 1000)}s lap=${d.lap} gate=${d.gate} abs=${Math.round(d.abs)} finished=${d.finished}${lapChanged ? "  <-- LAP CHANGE" : ""}${moved ? "" : "  (no move)"}`,
  );
  lastLap = d.lap;
  lastAbs = d.abs;
  if (d.finished) {
    console.log("FINISHED at", Math.round((Date.now() - started) / 1000), "s");
    console.log("RESULTS:", d.results);
    break;
  }
}
console.log("ERRORS:", errors.length ? errors.slice(0, 5).join(" | ") : "none");
await browser.close();