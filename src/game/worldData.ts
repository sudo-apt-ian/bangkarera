import * as THREE from "three";

export interface IslandDef {
  x: number;
  z: number;
  r: number;
  height: number;
  seed: number;
  village?: boolean;
}

/** Land masses. The central island sits inside the circuit; the village is on its own island. */
export const ISLANDS: IslandDef[] = [
  { x: 0, z: 0, r: 86, height: 26, seed: 11 },
  { x: -520, z: -150, r: 78, height: 38, seed: 12 },
  { x: 430, z: 190, r: 64, height: 30, seed: 13 },
  { x: 585, z: -310, r: 46, height: 20, seed: 14 },
  { x: -150, z: -440, r: 96, height: 46, seed: 15 },
  { x: 380, z: -430, r: 58, height: 26, seed: 16 },
  { x: -660, z: 300, r: 72, height: 34, seed: 17 },
  { x: -470, z: 330, r: 128, height: 18, seed: 18, village: true },
];

export const ROCKS = [
  { x: 150, z: -140, r: 15, h: 8 },
  { x: -165, z: 125, r: 12, h: 6 },
  { x: -150, z: -330, r: 11, h: 5 },
];

export interface Collider {
  x: number;
  z: number;
  r: number;
}

export const COLLIDERS: Collider[] = [
  ...ISLANDS.map((i) => ({ x: i.x, z: i.z, r: i.r + 1 })),
  ...ROCKS.map((r) => ({ x: r.x, z: r.z, r: r.r })),
];

export const VILLAGE = { x: -470, z: 330 };

export function islandAt(x: number, z: number): IslandDef | undefined {
  return ISLANDS.find((i) => Math.hypot(i.x - x, i.z - z) < i.r * 0.92);
}
