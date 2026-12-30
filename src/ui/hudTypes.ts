export interface Standing {
  id: string;
  name: string;
  isAI: boolean;
  position: number;
  speed: number;
  finished: boolean;
  time: number | null;
}

export interface MapPoi {
  id: string;
  x: number;
  z: number;
  heading: number;
  isAI: boolean;
  finished: boolean;
}

export interface HudSnapshot {
  phase: "countdown" | "racing" | "finished";
  countdown: number;
  time: number;
  player: {
    speed: number;
    lap: number;
    nextGate: number;
    progress: number;
    finished: boolean;
    heading: number;
    x: number;
    z: number;
    maxSpeed: number;
  };
  standings: Standing[];
  camMode: number;
  best: number | null;
  positions: MapPoi[];
  lapTimes: number[];
  lastLap: number | null;
  bestLap: number | null;
}

export interface RaceResult {
  mode: "quick" | "time";
  position: number;
  total: number;
  time: number;
  rewards: number;
  newBest: boolean;
  best: number | null;
  standings: Standing[];
  lapTimes: number[];
  bestLap: number | null;
}