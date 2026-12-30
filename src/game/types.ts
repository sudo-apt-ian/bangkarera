export type UpgradePart = "hull" | "katig" | "propulsion" | "handling";

export type Pattern = "none" | "stripes" | "diamonds" | "waves";

export interface UpgradeLevels {
  hull: number;
  katig: number;
  propulsion: number;
  handling: number;
}

export interface BoatConfig {
  name: string;
  number: string;
  hullColor: string;
  accentColor: string;
  pattern: Pattern;
  flag: boolean;
  levels: UpgradeLevels;
}

export interface Stats {
  maxSpeed: number;
  accel: number;
  turn: number;
  stability: number;
}

export interface Settings {
  volume: number;
  engine: boolean;
  quality: "high" | "normal";
}

export interface SaveData {
  config: BoatConfig;
  currency: number;
  races: number;
  wins: number;
  bestQuick: number | null;
  bestTime: number | null;
  settings: Settings;
}

export type RaceMode = "quick" | "time";
