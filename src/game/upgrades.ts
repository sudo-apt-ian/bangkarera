import type { BoatConfig, Stats, UpgradePart } from "./types";

export type { UpgradePart } from "./types";

export const MAX_LEVEL = 4;

export const BASE_STATS: Stats = {
  maxSpeed: 13.0,
  accel: 8.0,
  turn: 1.15,
  stability: 1.0,
};

/** Flat per-level additions. Traditional geometry stays; capability changes. */
const PER_LEVEL: Record<UpgradePart, Partial<Stats>> = {
  hull: { maxSpeed: 0.45, accel: 0.5, turn: 0.05, stability: 0.05 },
  katig: { maxSpeed: 0.25, accel: 0.2, turn: 0.04, stability: 0.16 },
  propulsion: { maxSpeed: 1.15, accel: 1.8, turn: 0.1, stability: 0 },
  handling: { maxSpeed: 0, accel: 0.15, turn: 0.18, stability: 0.1 },
};

/** Cost to go from `level` to `level + 1`. */
const COSTS: Record<UpgradePart, number[]> = {
  hull: [70, 170, 340, 600],
  katig: [80, 190, 360, 640],
  propulsion: [110, 240, 460, 820],
  handling: [90, 200, 380, 680],
};

export const PART_META: Record<
  UpgradePart,
  { name: string; short: string; blurb: string }
> = {
  hull: {
    name: "Hull",
    short: "HULL",
    blurb: "Carved planking and a deeper keel. Better grip in the water, quicker launches, less drag.",
  },
  katig: {
    name: "Katig",
    short: "KATIG",
    blurb: "Thicker bamboo outriggers and larger floats. More stability when the sea piles on.",
  },
  propulsion: {
    name: "Propulsion",
    short: "PROPULSION",
    blurb: "Larger lateen rig and better paddle catch. More top end and a harder off the line.",
  },
  handling: {
    name: "Handling",
    short: "HANDLING",
    blurb: "Refined trim and a stabilizing skeg. Sharper turns, less slip in the corners.",
  },
};

export function upgradeCost(part: UpgradePart, level: number): number | null {
  if (level >= MAX_LEVEL) return null;
  return COSTS[part][level];
}

export function computeStats(config: BoatConfig): Stats {
  const stats: Stats = { ...BASE_STATS };
  (Object.keys(PER_LEVEL) as UpgradePart[]).forEach((part) => {
    const level = config.levels[part];
    const add = PER_LEVEL[part];
    for (let i = 0; i < level; i++) {
      stats.maxSpeed += add.maxSpeed ?? 0;
      stats.accel += add.accel ?? 0;
      stats.turn += add.turn ?? 0;
      stats.stability += add.stability ?? 0;
    }
  });
  stats.maxSpeed = Math.round(stats.maxSpeed * 10) / 10;
  stats.accel = Math.round(stats.accel * 10) / 10;
  stats.turn = Math.round(stats.turn * 100) / 100;
  stats.stability = Math.round(stats.stability * 100) / 100;
  return stats;
}

export function totalLevels(config: BoatConfig): number {
  return (Object.keys(config.levels) as UpgradePart[]).reduce(
    (sum, part) => sum + config.levels[part],
    0,
  );
}

export function maxedOut(config: BoatConfig): boolean {
  return (Object.keys(config.levels) as UpgradePart[]).every(
    (part) => config.levels[part] >= MAX_LEVEL,
  );
}
