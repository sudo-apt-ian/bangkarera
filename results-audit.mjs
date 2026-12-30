import { chromium } from "playwright-core";

const BASE = "http://localhost:5181";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const results = [];

function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function runCase(label, viewport, hasTouch, mode) {
  const context = await browser.newContext({ viewport, hasTouch, isMobile: hasTouch });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`${BASE}/?quality=normal&autopilot=1&debug=1`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: mode === "quick" ? /Quick Race/ : /Time Trial/ }).first().click();

  const finished = await page
    .waitForSelector(".results-overlay", { state: "visible", timeout: 300000 })
    .then(() => true)
    .catch(() => false);
  check(`${label}: results overlay appears after full lap`, finished, finished ? "" : "timeout after 180s");
  if (!finished) {
    errors.push("results overlay timeout");
    await context.close();
    return errors;
  }

  await page.waitForTimeout(1200);
  const m = await page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom };
    };
    const card = document.querySelector(".result-card");
    const rows = [...document.querySelectorAll(".result-row")].map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "");
    return {
      vw: innerWidth,
      vh: innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      card: card ? rect(card) : null,
      cardScroll: card ? { scrollHeight: card.scrollHeight, clientHeight: card.clientHeight } : null,
      kicker: document.querySelector(".result-kicker")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      position: document.querySelector(".result-position")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      time: document.querySelector(".result-time")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      reward: document.querySelector(".result-reward")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      statsText: document.querySelector(".result-stats")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      standings: document.querySelector(".result-standings")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      rows,
      newBest: document.querySelector(".result-stamp")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      buttons: [...document.querySelectorAll(".result-card .btn")].map((el) => el.textContent?.trim() ?? ""),
      lapRows: [...document.querySelectorAll(".result-card .result-row")].map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? ""),
    };
  });

  check(`${label}: card within viewport`, m.card && m.card.x >= -1 && m.card.y >= -1 && m.card.right <= m.vw + 1 && m.card.bottom <= m.vh + 1, m.card ? JSON.stringify(m.card) : "missing");
  check(`${label}: no horizontal overflow`, m.docScrollW <= m.vw + 1 && m.bodyScrollW <= m.vw + 1, `doc=${m.docScrollW} body=${m.bodyScrollW} vw=${m.vw}`);
  check(`${label}: result header/reward/time`, /RACE COMPLETE/i.test(m.kicker) && /P\s*\d+\s*\/\s*\d+/.test(m.position) && m.time && m.reward && /₱/.test(m.reward), JSON.stringify({ kicker: m.kicker, position: m.position, time: m.time, reward: m.reward }));
  check(
    `${label}: finish order with player row`,
    m.rows.length >= (mode === "quick" ? 4 : 1) &&
      m.rows.some((r) => /YOU/i.test(r)),
    JSON.stringify({ rows: m.rows.slice(0, 5), expected: mode === "quick" ? 4 : 1 }),
  );
  check(`${label}: lap/best data present`, /Lap\s*1|Best|Last/i.test(m.statsText) || /Lap\s*1|Best|Last/i.test(m.standings), m.statsText.slice(0, 240));
  check(`${label}: results buttons functional labels`, m.buttons.some((b) => /Race Again/i.test(b)) && m.buttons.some((b) => /Menu/i.test(b)), JSON.stringify(m.buttons));

  // Functional: Race Again restarts the race.
  const again = page.getByRole("button", { name: /Race Again/i }).first();
  await again.click();
  await page.waitForSelector(".results-overlay", { state: "detached", timeout: 10000 }).catch(() => {});
  await page.waitForSelector(".hud-top", { state: "visible", timeout: 15000 }).catch(() => {});
  const restarted = await page.locator(".hud-top").count();
  check(`${label}: Race Again restarts race`, restarted > 0, `hud-top count=${restarted}`);

  // Functional: pause → Menu returns to the menu.
  const pause = page.locator(".boat-controls .btn-ghost").first();
  await pause.click();
  await page.waitForSelector(".modal-card", { timeout: 10000 }).catch(() => {});
  const menuButton = page.getByRole("button", { name: /Quit to menu/i }).first();
  if (await menuButton.count()) {
    await menuButton.click();
    await page.waitForSelector(".menu-shade", { timeout: 10000 }).catch(() => {});
  }
  const onMenu = await page.locator(".menu-shade").count();
  check(`${label}: Menu button returns to menu`, onMenu > 0, `menu-shade count=${onMenu}`);

  check(`${label}: no console/page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await context.close();
  return errors;
}

const desktopErrors = await runCase("1280x900", { width: 1280, height: 900 }, false, "quick");
const mobileErrors = await runCase("390x844", { width: 390, height: 844 }, true, "time");

const failed = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("FAILURES:");
  for (const f of failed) console.log(`- ${f.name}: ${f.detail}`);
}
if (desktopErrors.length || mobileErrors.length) process.exitCode = 1;
  await browser.close();