import type { BoatConfig, SaveData, Settings } from "./types";

const KEY = "bangkarera.save.v1";

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.65,
  engine: true,
  quality: "high",
};

export const DEFAULT_CONFIG: BoatConfig = {
  name: "Bangka ng Bayan",
  number: "07",
  hullColor: "#b97a4b",
  accentColor: "#b83a32",
  pattern: "stripes",
  flag: true,
  levels: { hull: 0, katig: 0, propulsion: 0, handling: 0 },
};

export function createSave(): SaveData {
  return {
    config: structuredClone(DEFAULT_CONFIG),
    currency: 600,
    races: 0,
    wins: 0,
    bestQuick: null,
    bestTime: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function sanitizeConfig(raw: any): BoatConfig {
  const base = createSave().config;
  const levels = base.levels;
  const part = (k: keyof BoatConfig["levels"]) =>
    Math.max(0, Math.min(4, Math.floor(Number(raw?.levels?.[k] ?? 0) || 0)));
  const name = String(raw?.name ?? base.name).slice(0, 24) || base.name;
  const number = String(raw?.number ?? base.number).slice(0, 4) || base.number;
  const pattern = ["none", "stripes", "diamonds", "waves"].includes(raw?.pattern)
    ? raw.pattern
    : base.pattern;
  return {
    name,
    number,
    hullColor: /^#[0-9a-f]{6}$/i.test(String(raw?.hullColor ?? ""))
      ? String(raw.hullColor)
      : base.hullColor,
    accentColor: /^#[0-9a-f]{6}$/i.test(String(raw?.accentColor ?? ""))
      ? String(raw.accentColor)
      : base.accentColor,
    pattern,
    flag: Boolean(raw?.flag ?? base.flag),
    levels: {
      hull: part("hull"),
      katig: part("katig"),
      propulsion: part("propulsion"),
      handling: part("handling"),
    },
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createSave();
    const parsed = JSON.parse(raw);
    const settings: Settings = {
      volume: Math.min(1, Math.max(0, Number(parsed?.settings?.volume ?? 0.65))),
      engine: parsed?.settings?.engine ?? true,
      quality: parsed?.settings?.quality === "normal" ? "normal" : "high",
    };
    return {
      config: sanitizeConfig(parsed?.config),
      currency: Math.max(0, Math.floor(Number(parsed?.currency ?? 600) || 0)),
      races: Math.max(0, Math.floor(Number(parsed?.races ?? 0) || 0)),
      wins: Math.max(0, Math.floor(Number(parsed?.wins ?? 0) || 0)),
      bestQuick:
        typeof parsed?.bestQuick === "number" && Number.isFinite(parsed.bestQuick)
          ? parsed.bestQuick
          : null,
      bestTime:
        typeof parsed?.bestTime === "number" && Number.isFinite(parsed.bestTime)
          ? parsed.bestTime
          : null,
      settings,
    };
  } catch {
    return createSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage can be unavailable (private mode); the session still works.
  }
}

export function resetSave(): SaveData {
  const fresh = createSave();
  persistSave(fresh);
  return fresh;
}
