import { chromium } from "playwright-core";

const BASE = "http://localhost:4174";
const OUT = "/c/Users/Ian/AppData/Local/hermes/cache/scratch";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const checks = [];
const failures = [];

function check(name, ok, detail = "") {
  checks.push({ name, ok: !!ok, detail });
  if (!ok) failures.push({ name, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

function alpha(color) {
  if (!color) return 1;
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return 1;
  const parts = m[1].split(",").map(Number);
  return parts.length === 4 ? parts[3] : 1;
}

async function makePage(viewport, opts = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", ...opts });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return { context, page, errors };
}

async function gotoMenu(page) {
  let lastError;
  for (let i = 0; i < 5; i++) {
    try {
      await page.goto(`${BASE}/?quality=normal`, { waitUntil: "domcontentloaded", timeout: 15000 });
      return;
    } catch (err) {
      lastError = err;
      await page.waitForTimeout(1500);
    }
  }
  throw lastError;
}

async function waitForMenu(page) {
  for (let i = 0; i < 3; i++) {
    try {
      await page.waitForSelector(".menu-shade", { state: "visible", timeout: 10000 });
      await page.waitForTimeout(300);
      return;
    } catch {
      await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1000);
    }
  }
  throw new Error("menu did not stabilize");
}

async function menuChecks(page, label, isReduced = false) {
  await gotoMenu(page);
  await waitForMenu(page);
  await page.waitForTimeout(2500);

  const m = await page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        x: b.x,
        y: b.y,
        w: b.width,
        h: b.height,
        right: b.right,
        bottom: b.bottom,
        fontSize: cs.fontSize,
        color: cs.color,
        backgroundImage: cs.backgroundImage,
        backgroundColor: cs.backgroundColor,
        opacity: cs.opacity,
        visibility: cs.visibility,
        display: cs.display,
      };
    };
    const visible = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
        })
        .map((el) => {
          const b = el.getBoundingClientRect();
          return { w: b.width, h: b.height, text: (el.innerText || "").replace(/\n/g, " ").slice(0, 40) };
        });
    const h1 = document.querySelector("h1.menu-title");
    const shade = document.querySelector(".menu-shade");
    const note = document.querySelector(".menu-shade .border-t");
    const mini = document.querySelector(".mini-label");
    const ghost = document.querySelector(".btn-ghost");
    const h1cs = h1 ? getComputedStyle(h1) : null;
    return {
      vw: innerWidth,
      vh: innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      shade: shade ? { sh: shade.scrollHeight, ch: shade.clientHeight, sl: shade.scrollLeft } : null,
      h1: h1 ? { ...rect(h1), scrollW: h1.scrollWidth, clientW: h1.clientWidth } : null,
      h1cs: h1cs
        ? { backgroundImage: h1cs.backgroundImage, color: h1cs.color }
        : null,
      buttons: visible("button"),
      ghost: ghost ? rect(ghost) : null,
      mini: mini ? rect(mini) : null,
      note: note ? rect(note) : null,
    };
  });

  check(
    `${label}: no horizontal overflow`,
    m.docScrollW <= m.vw + 1 && m.bodyScrollW <= m.vw + 1,
    `doc=${m.docScrollW} body=${m.bodyScrollW} vw=${m.vw}`,
  );
  check(
    `${label}: title inside viewport`,
    m.h1 && m.h1.x >= -1 && m.h1.right <= m.vw + 1,
    m.h1 ? `x=${Math.round(m.h1.x)} right=${Math.round(m.h1.right)} w=${Math.round(m.h1.w)}` : "missing",
  );
  check(
    `${label}: title not text-overflowing`,
    m.h1 && m.h1.scrollW <= m.h1.clientW + 1,
    `${m.h1?.scrollW}/${m.h1?.clientW}`,
  );
  check(
    `${label}: title solid (no gradient text)`,
    m.h1cs && m.h1cs.backgroundImage === "none" && m.h1cs.color !== "transparent",
    `bg=${m.h1cs?.backgroundImage} color=${m.h1cs?.color}`,
  );
  check(
    `${label}: all menu buttons >=44px tall`,
    m.buttons.length > 0 && m.buttons.every((b) => b.h >= 44 - 0.5),
    JSON.stringify(m.buttons.filter((b) => b.h < 44 - 0.5)),
  );
  check(
    `${label}: ghost button opaque`,
    m.ghost && alpha(m.ghost.backgroundColor) >= 0.8,
    m.ghost?.backgroundColor,
  );
  check(
    `${label}: mini-label >=11px`,
    m.mini && parseFloat(m.mini.fontSize) >= 11,
    m.mini?.fontSize,
  );
  check(
    `${label}: controls note >=12px`,
    m.note && parseFloat(m.note.fontSize) >= 12,
    m.note?.fontSize,
  );

  if (m.vw <= 360) {
    check(
      `${label}: menu scrolls on small screen`,
      m.shade && m.shade.sh > m.shade.ch + 10,
      `scroll=${m.shade?.sh}/${m.shade?.ch}`,
    );
    await page.evaluate(() => {
      const s = document.querySelector(".menu-shade");
      s.scrollTop = s.scrollHeight;
    });
    await page.waitForTimeout(300);
    const bottom = await page.evaluate(() => {
      const s = document.querySelector(".menu-shade");
      const p = [...s.querySelectorAll(".panel")].pop();
      if (!p) return null;
      const b = p.getBoundingClientRect();
      const sb = s.getBoundingClientRect();
      return {
        panelBottom: b.bottom,
        viewportBottom: sb.bottom,
        scrollTop: s.scrollTop,
        max: s.scrollHeight - s.clientHeight,
      };
    });
    check(
      `${label}: loadout reachable after scroll`,
      bottom && bottom.panelBottom <= bottom.viewportBottom + 2,
      JSON.stringify(bottom),
    );
  }

  await page.keyboard.press("Tab");
  await page.waitForTimeout(250);
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = el ? getComputedStyle(el) : null;
    return {
      tag: el?.tagName,
      text: el?.innerText?.replace(/\n/g, " ").slice(0, 40),
      outline: cs?.outlineWidth,
      style: cs?.outlineStyle,
      offset: cs?.outlineOffset,
    };
  });
  check(
    `${label}: focus ring visible`,
    focus.tag === "BUTTON" && focus.outline === "3px" && focus.style === "solid",
    JSON.stringify(focus),
  );

  if (isReduced) {
    const vis = await page.evaluate(() => {
      const el = document.querySelector(".btn-primary");
      const cs = el ? getComputedStyle(el) : null;
      return { opacity: cs?.opacity, visibility: cs?.visibility };
    });
    check(`${label}: reduced motion keeps content visible`, vis.opacity === "1" && vis.visibility === "visible", JSON.stringify(vis));
  }

  return m;
}

async function garageChecks(page, label) {
  await page.getByRole("button", { name: /Boat Garage/ }).first().click();
  await page.waitForSelector(".garage-layout", { timeout: 15000 });
  await page.waitForTimeout(1000);

  const m = await page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom, display: cs.display };
    };
    const visible = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
        })
        .map((el) => {
          const b = el.getBoundingClientRect();
          return { w: b.width, h: b.height, text: (el.innerText || "").replace(/\n/g, " ").slice(0, 40) };
        });
    const right = document.querySelector(".garage-right");
    const panel = document.querySelector(".garage-swatch-panel");
    const save = [...document.querySelectorAll("button")].find((el) => /Save configuration/.test(el.innerText || ""));
    return {
      vw: innerWidth,
      vh: innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      swatches: visible(".swatch"),
      patterns: visible(".pattern-btn"),
      upgrades: visible(".upgrade-card .btn"),
      inputs: visible("input"),
      save: save ? rect(save) : null,
      right: right ? { sh: right.scrollHeight, ch: right.clientHeight } : null,
      panel: panel ? rect(panel) : null,
    };
  });

  check(
    `${label}: garage no horizontal overflow`,
    m.docScrollW <= m.vw + 1 && m.bodyScrollW <= m.vw + 1,
    `doc=${m.docScrollW} body=${m.bodyScrollW} vw=${m.vw}`,
  );
  check(
    `${label}: swatches 44x44`,
    m.swatches.length > 0 && m.swatches.every((s) => s.w >= 44 - 0.5 && s.h >= 44 - 0.5),
    JSON.stringify(m.swatches.filter((s) => s.w < 44 || s.h < 44)),
  );
  check(
    `${label}: pattern buttons >=44`,
    m.patterns.length > 0 && m.patterns.every((b) => b.w >= 44 - 0.5 && b.h >= 44 - 0.5),
    JSON.stringify(m.patterns.filter((b) => b.w < 44 || b.h < 44)),
  );
  check(
    `${label}: upgrade buttons >=44`,
    m.upgrades.length > 0 && m.upgrades.every((b) => b.w >= 44 - 0.5 && b.h >= 44 - 0.5),
    JSON.stringify(m.upgrades.filter((b) => b.w < 44 || b.h < 44)),
  );
  check(
    `${label}: garage inputs >=44`,
    m.inputs.length > 0 && m.inputs.every((b) => b.w >= 44 - 0.5 && b.h >= 44 - 0.5),
    JSON.stringify(m.inputs.filter((b) => b.w < 44 || b.h < 44)),
  );
  check(
    `${label}: save button target`,
    m.save && m.save.w >= 44 - 0.5 && m.save.h >= 44 - 0.5,
    m.save ? `${Math.round(m.save.w)}x${Math.round(m.save.h)}` : "missing",
  );

  if (m.vw <= 600) {
    check(`${label}: mobile swatch panel hidden`, m.panel?.display === "none", m.panel?.display);
    check(`${label}: garage right scrolls`, m.right && m.right.sh > m.right.ch + 10, `${m.right?.sh}/${m.right?.ch}`);
    await page.locator("button", { hasText: /Save configuration/ }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const saveBox = await page.locator("button", { hasText: /Save configuration/ }).boundingBox();
    check(
      `${label}: save button visible after scroll`,
      saveBox && saveBox.y >= 0 && saveBox.y + saveBox.height <= m.vh + 1,
      saveBox ? `y=${Math.round(saveBox.y)} bottom=${Math.round(saveBox.y + saveBox.height)} vh=${m.vh}` : "missing",
    );
  } else {
    check(`${label}: desktop swatch panel visible`, m.panel?.display !== "none", m.panel?.display);
  }
}

async function raceChecks(page, label, mobile) {
  await gotoMenu(page);
  await waitForMenu(page);
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: /Quick Race/ }).first().click();
  await page.waitForSelector(".hud-top", { state: "visible", timeout: 15000 });
  await page.waitForTimeout(6000);
  await page
    .waitForFunction(
      () => {
        const t = document.body.innerText;
        return !t.includes("Get ready") && !t.includes("Bangka!");
      },
      null,
      { timeout: 15000 },
    )
    .catch(() => {});
  await page.waitForTimeout(1200);

  const m = await page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom };
    };
    const visible = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
        })
        .map((el) => {
          const b = el.getBoundingClientRect();
          return { w: b.width, h: b.height };
        });
    const hudTop = document.querySelector(".hud-top");
    const bar = document.querySelector(".hud-racebar");
    const pause = document.querySelector(".boat-controls .btn-ghost");
    const cam = document.querySelector(".boat-controls .control-btn");
    const touch = document.querySelector(".touch-controls");
    const track = document.querySelector(".checkpoint-track");
    const timeEl = document.querySelector(".hud-timer");
    const bestEl = document.querySelector(".hud-best");
    const speedoValue = document.querySelector(".speedo-value");
    const speedoUnit = document.querySelector(".speedo-unit");
    const speedoMax = document.querySelector(".speedo-max");
    const speedoAcc = document.querySelector(".speedo-acc");
    const speedoBar = document.querySelector(".speedo-bar i");
    const steerBar = document.querySelector(".steer-bar i");
    const accelBar = document.querySelector(".input-bar.accel i");
    const brakeBar = document.querySelector(".input-bar.brake i");
    const controls = document.querySelector(".boat-controls");
    const minimap = document.querySelector(".hud-minimap");
    const minimapCanvas = document.querySelector(".hud-minimap canvas");
    const arrow = document.querySelector(".checkpoint-arrow");
    const arrowIcon = document.querySelector(".arrow-icon");
    const barText = bar?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const controlText = controls?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const readText = (sel) => document.querySelector(sel)?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return {
      vw: innerWidth,
      vh: innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      hudTop: hudTop ? rect(hudTop) : null,
      hudKids: hudTop ? [...hudTop.children].map(rect).filter(Boolean) : [],
      bar: bar ? rect(bar) : null,
      barText,
      controlText,
      pause: pause ? rect(pause) : null,
      cam: cam ? { display: getComputedStyle(cam).display, rect: rect(cam) } : null,
      touch: touch ? { display: getComputedStyle(touch).display, rect: rect(touch), buttons: visible(".touch-btn") } : null,
      track: track ? rect(track) : null,
      time: timeEl ? rect(timeEl) : null,
      best: bestEl ? { text: bestEl.textContent?.trim(), ...rect(bestEl) } : null,
      speedo: speedoValue
        ? {
            value: speedoValue.textContent?.trim(),
            unit: speedoUnit?.textContent?.trim() ?? "",
            max: speedoMax?.textContent?.trim() ?? "",
            acc: speedoAcc?.textContent?.trim() ?? "",
            barWidth: speedoBar ? (speedoBar.getBoundingClientRect().width / Math.max(1, speedoBar.parentElement?.getBoundingClientRect().width ?? 1)) : 0,
            inViewport: (() => {
              const b = speedoValue.getBoundingClientRect();
              return b.x >= -1 && b.right <= innerWidth + 1 && b.y >= -1 && b.bottom <= innerHeight + 1;
            })(),
          }
        : null,
      controls: controls ? rect(controls) : null,
      steer: {
        label: readText(".steer-gauge > span"),
        thumbLeft: steerBar ? (steerBar.style.left || "") : "",
      },
      input: {
        accelWidth: accelBar ? (accelBar.getBoundingClientRect().width / Math.max(1, accelBar.parentElement?.getBoundingClientRect().width ?? 1)) : 0,
        brakeWidth: brakeBar ? (brakeBar.getBoundingClientRect().width / Math.max(1, brakeBar.parentElement?.getBoundingClientRect().width ?? 1)) : 0,
      },
      minimap: minimap ? rect(minimap) : null,
      minimapCanvas: minimapCanvas
        ? { w: minimapCanvas.width, h: minimapCanvas.height, cssW: minimapCanvas.getBoundingClientRect().width, cssH: minimapCanvas.getBoundingClientRect().height }
        : null,
      arrow: arrow ? { rect: rect(arrow), text: arrow.textContent?.replace(/\s+/g, " ").trim(), iconTransform: arrowIcon ? getComputedStyle(arrowIcon).transform : "" } : null,
    };
  });

  check(
    `${label}: race no horizontal overflow`,
    m.docScrollW <= m.vw + 1 && m.bodyScrollW <= m.vw + 1,
    `doc=${m.docScrollW} body=${m.bodyScrollW} vw=${m.vw}`,
  );
  check(
    `${label}: HUD top children in viewport`,
    m.hudKids.length > 0 && m.hudKids.every((k) => k.x >= -1 && k.right <= m.vw + 1),
    JSON.stringify(m.hudKids.map((k) => ({ x: Math.round(k.x), right: Math.round(k.right), w: Math.round(k.w) }))),
  );
  check(
    `${label}: pause button target`,
    m.pause && m.pause.w >= 44 - 0.5 && m.pause.h >= 44 - 0.5,
    m.pause ? `${Math.round(m.pause.w)}x${Math.round(m.pause.h)}` : "missing",
  );
  check(
    `${label}: race HUD bar visible`,
    m.bar && m.bar.x >= -1 && m.bar.right <= m.vw + 1 && m.bar.y >= -1 && m.bar.bottom <= m.vh + 1,
    m.bar ? `x=${Math.round(m.bar.x)} y=${Math.round(m.bar.y)} w=${Math.round(m.bar.w)} h=${Math.round(m.bar.h)}` : "missing",
  );
  check(
    `${label}: HUD reads position/lap/timer/gate`,
    /P\d+\s*\/\s*\d+/.test(m.barText) &&
      /LAP\s*\d+\s*\/\s*\d+/.test(m.barText) &&
      /GATE\s*\d+\s*\/\s*\d+/.test(m.barText) &&
      /\d+:\d+\.\d/.test(m.barText),
    m.barText.slice(0, 180),
  );
  check(
    `${label}: speedometer live unit/max/acc`,
    !!m.speedo &&
      /^\d+$/.test(m.speedo.value) &&
      m.speedo.unit === "km/h" &&
      /^MAX \d+$/.test(m.speedo.max) &&
      /^(ACCEL|BRAKE|COAST)/.test(m.speedo.acc),
    m.speedo
      ? `${m.speedo.value} ${m.speedo.unit} | ${m.speedo.max} | ${m.speedo.acc}`
      : "missing",
  );
  check(
    `${label}: speedometer/controls/minimap in viewport`,
    !!m.speedo?.inViewport &&
      !!m.controls &&
      m.controls.x >= -1 &&
      m.controls.right <= m.vw + 1 &&
      m.controls.y >= -1 &&
      m.controls.bottom <= m.vh + 1 &&
      !!m.minimap &&
      m.minimap.x >= -1 &&
      m.minimap.right <= m.vw + 1 &&
      !!m.minimapCanvas &&
      m.minimapCanvas.w > 0 &&
      m.minimapCanvas.h > 0 &&
      m.minimapCanvas.cssW > 0 &&
      m.minimapCanvas.cssH > 0,
    JSON.stringify({ speedo: m.speedo?.inViewport, controls: m.controls, minimap: m.minimap, canvas: m.minimapCanvas }),
  );
  check(
    `${label}: control readouts and arrow`,
    !!m.controls &&
      /STEER|ACCEL|BRAKE/.test(m.controlText) &&
      !!m.arrow &&
      /GATE/.test(m.arrow.text) &&
      !!m.arrow.rect &&
      m.arrow.rect.x >= -1 &&
      m.arrow.rect.right <= m.vw + 1 &&
      m.arrow.rect.y >= -1 &&
      m.arrow.rect.bottom <= m.vh + 1,
    JSON.stringify({ controls: m.controls, steer: m.steer, arrow: m.arrow?.text }),
  );

  if (mobile) {
    check(`${label}: touch controls shown`, m.touch?.display === "flex" && m.touch.buttons.length >= 4, m.touch?.display);
    check(
      `${label}: touch targets >=44`,
      m.touch.buttons.length > 0 && m.touch.buttons.every((b) => b.w >= 44 - 0.5 && b.h >= 44 - 0.5),
      JSON.stringify(m.touch.buttons.filter((b) => b.w < 44 || b.h < 44)),
    );
    check(`${label}: CAM visible on mobile`, m.cam?.display !== "none", m.cam?.display);
    check(
      `${label}: time clear of pause`,
      m.time && m.pause && !(m.time.right > m.pause.x && m.time.x < m.pause.right && m.time.bottom > m.pause.y && m.time.y < m.pause.bottom),
      JSON.stringify({ time: m.time, pause: m.pause }),
    );
    check(
      `${label}: checkpoint track in viewport`,
      m.track && m.track.x >= -1 && m.track.right <= m.vw + 1,
      m.track ? `x=${Math.round(m.track.x)} right=${Math.round(m.track.right)}` : "missing",
    );
    check(
      `${label}: touch controls in viewport`,
      m.touch?.rect && m.touch.rect.bottom <= m.vh + 1,
      m.touch?.rect ? `bottom=${Math.round(m.touch.rect.bottom)} vh=${m.vh}` : "missing",
    );

    const before = await page.evaluate(() => {
      const m = document.body.innerText.match(/(\d+)\s*km\/h/);
      return m ? Number(m[1]) : 0;
    });
    const throttle = page.locator(".touch-btn.throttle");
    await throttle.dispatchEvent("pointerdown");
    await page.waitForTimeout(1200);
    const after = await page.evaluate(() => {
      const m = document.body.innerText.match(/(\d+)\s*km\/h/);
      return m ? Number(m[1]) : 0;
    });
    await throttle.dispatchEvent("pointerup");
    check(`${label}: touch throttle accelerates`, after > before + 5, `before=${before} after=${after}`);
  } else {
    check(`${label}: CAM visible on desktop`, m.cam?.display !== "none", m.cam?.display);
    check(`${label}: touch controls hidden on desktop`, m.touch?.display !== "flex", m.touch?.display);
  }

  await page.getByRole("button", { name: /PAUSE/ }).first().click();
  await page.waitForSelector(".modal-card", { timeout: 10000 });
  const pauseModal = await page.evaluate(() => {
    const card = document.querySelector(".modal-card");
    const b = card?.getBoundingClientRect();
    const buttons = [...card.querySelectorAll("button")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { w: r.width, h: r.height, text: el.innerText };
      });
    return { rect: b ? { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom } : null, buttons, vw: innerWidth, vh: innerHeight };
  });
  check(
    `${label}: pause card within viewport`,
    pauseModal.rect &&
      pauseModal.rect.x >= -1 &&
      pauseModal.rect.y >= -1 &&
      pauseModal.rect.right <= pauseModal.vw + 1 &&
      pauseModal.rect.bottom <= pauseModal.vh + 1,
    pauseModal.rect ? JSON.stringify(pauseModal.rect) : "missing",
  );
  check(
    `${label}: pause buttons >=44`,
    pauseModal.buttons.length > 0 && pauseModal.buttons.every((b) => b.w >= 44 - 0.5 && b.h >= 44 - 0.5),
    JSON.stringify(pauseModal.buttons.filter((b) => b.w < 44 || b.h < 44)),
  );
  await page.getByRole("button", { name: /Resume/ }).click();
  await page.waitForTimeout(500);
  check(`${label}: pause resumes`, (await page.locator(".modal-card").count()) === 0, "");
}

const pages = [];

try {
  const desktop = await makePage({ width: 1280, height: 900 });
  pages.push(desktop);
  await menuChecks(desktop.page, "1280x900 menu");
  await garageChecks(desktop.page, "1280x900 garage");
  await raceChecks(desktop.page, "1280x900 race", false);
  await desktop.context.close();

  const tablet = await makePage({ width: 768, height: 1024 });
  pages.push(tablet);
  await menuChecks(tablet.page, "768x1024 menu");
  await garageChecks(tablet.page, "768x1024 garage");
  await tablet.context.close();

  const landscape = await makePage({ width: 1024, height: 768 });
  pages.push(landscape);
  await menuChecks(landscape.page, "1024x768 menu");
  await garageChecks(landscape.page, "1024x768 garage");
  await landscape.context.close();

  const phone = await makePage({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  pages.push(phone);
  await menuChecks(phone.page, "390x844 menu");
  await garageChecks(phone.page, "390x844 garage");
  await raceChecks(phone.page, "390x844 race", true);
  await phone.context.close();

  const small = await makePage({ width: 320, height: 568 }, { hasTouch: true, isMobile: true });
  pages.push(small);
  await menuChecks(small.page, "320x568 menu");
  await garageChecks(small.page, "320x568 garage");
  await raceChecks(small.page, "320x568 race", true);
  await small.context.close();

  const reduced = await makePage({ width: 390, height: 844 }, { hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  pages.push(reduced);
  await menuChecks(reduced.page, "390x844 reduced-motion menu", true);
  await reduced.context.close();
} catch (err) {
  failures.push({ name: "audit crashed", detail: err.message });
  console.log("FAIL  audit crashed —", err.message);
} finally {
  for (const p of pages) await p.context.close().catch(() => {});
  await browser.close();
}

const errors = pages.flatMap((p) => p.errors);
if (errors.length) {
  console.log("CONSOLE/PAGE ERRORS:", errors.slice(0, 10).join("\n"));
  failures.push({ name: "console/page errors", detail: errors.slice(0, 10).join(" | ") });
}

const passed = checks.length - failures.length;
console.log(`\nSUMMARY: ${passed}/${checks.length} checks passed`);
if (failures.length) {
  console.log("FAILURES:");
  for (const f of failures) console.log(`- ${f.name}: ${f.detail}`);
  process.exitCode = 1;
} else {
  console.log("ALL CHECKS PASSED");
}