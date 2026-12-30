import * as THREE from "three";
import type { BoatConfig, Stats } from "./types";
import { computeStats } from "./upgrades";
import type { Track } from "./track";

export interface InputState {
  throttle: number; // -1 brake, 0 coast, 1 full
  steer: number; // -1 left, 1 right
}

export interface BoatState {
  id: string;
  name: string;
  isAI: boolean;
  config: BoatConfig;
  stats: Stats;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  heading: number;
  speed: number;
  slip: number;
  lap: number;
  nextGate: number;
  finished: boolean;
  finishTime: number | null;
  abs: number;
  prevS: number;
  radius: number;
  bobPhase: number;
  roll: number;
  pitch: number;
}

export interface StepContext {
  track: Track;
  colliders: Array<{ x: number; z: number; r: number }>;
  boats: BoatState[];
  laps: number;
  raceTime: number;
}

export function createBoat(
  id: string,
  name: string,
  config: BoatConfig,
  isAI: boolean,
  pos: THREE.Vector3,
  heading: number,
  track: Track,
): BoatState {
  const nearest = track.nearest(pos);
  // The start/finish line is shared by gate 0 and the lap wrap; keep the whole
  // grid at s=0 so standings/progress don't put boats "just before the line".
  let abs = nearest.s;
  if (abs < 12 || abs > track.length - 12) abs = 0;
  return {
    id,
    name,
    isAI,
    config,
    stats: computeStats(config),
    pos: pos.clone(),
    vel: new THREE.Vector3(),
    heading,
    speed: 0,
    slip: 0,
    lap: 0,
    nextGate: 1,
    finished: false,
    finishTime: null,
    abs,
    prevS: abs,
    radius: 1.75,
    bobPhase: Math.random() * Math.PI * 2,
    roll: 0,
    pitch: 0,
  };
}

export function updateAIInput(b: BoatState, track: Track): InputState {
  const L = track.length;
  // If the boat has left the course corridor, steer back to the centreline
  // instead of pretending the tangent ahead is still where the boat is.
  const near = track.nearest(b.pos);
  if (near.distance > 20) {
    const desired = Math.atan2(near.point.x - b.pos.x, near.point.z - b.pos.z);
    let diff = desired - b.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return { throttle: 1, steer: THREE.MathUtils.clamp(diff / 0.75, -1, 1) };
  }
  const look = 26 + Math.min(34, b.speed * 1.9);
  const targetAbs = b.abs + look;
  const s = ((targetAbs % L) + L) % L;
  const tangent = track.tangentAtDistance(s);
  const desired = Math.atan2(tangent.x, tangent.z);
  let diff = desired - b.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const steer = THREE.MathUtils.clamp(diff / 0.85, -1, 1);

  const ahead = track.tangentAtDistance(s + 34);
  let aheadAng = Math.atan2(ahead.x, ahead.z);
  const corner = Math.abs(
    Math.atan2(Math.sin(aheadAng - desired), Math.cos(aheadAng - desired)),
  );
  const targetSpeed = corner > 0.5 ? 9.8 : corner > 0.2 ? 11.4 : 13.1;
  const throttle = b.speed < targetSpeed - 1.1 ? 1 : b.speed < targetSpeed ? 0.55 : 0;
  return { throttle, steer };
}

export function stepBoat(
  b: BoatState,
  input: InputState,
  dt: number,
  ctx: StepContext,
): void {
  if (b.finished) return;

  const L = ctx.track.length;
  const startX = b.pos.x;
  const startZ = b.pos.z;

  // Steering: slower at high speed, but still usable from a stop.
  const speedFactor = Math.min(1, Math.abs(b.speed) / 7.5);
  const turnRate = b.stats.turn * (0.35 + 0.65 * speedFactor);
  b.heading += input.steer * turnRate * dt;

  // Visual heel/pitch updates independently of the planar race physics.
  const heelTarget =
    -input.steer * 0.085 * Math.min(1, Math.abs(b.speed) / 10) *
    (0.55 + 0.45 * b.stats.stability);
  b.roll += (heelTarget - b.roll) * (1 - Math.exp(-4 * dt));
  b.pitch +=
    (Math.sin(b.heading * 7.0 + b.bobPhase) * 0.004 * Math.min(1, b.speed / 8) - b.pitch) *
    (1 - Math.exp(-3 * dt));

  // Speed: arcade approach to a top speed, with water drag and braking.
  if (input.throttle > 0) {
    const rate = 0.85 + b.stats.accel / 13;
    b.speed += (b.stats.maxSpeed - b.speed) * Math.min(1, rate * dt);
    b.speed -= 0.02 * b.speed * b.speed * dt;
  } else {
    const rate = input.throttle < 0 ? 3.8 : 0.9;
    b.speed -= rate * dt;
    if (b.speed < 0) b.speed = 0;
  }

  const forward = new THREE.Vector3(Math.sin(b.heading), 0, Math.cos(b.heading));
  const right = new THREE.Vector3(Math.cos(b.heading), 0, -Math.sin(b.heading));
  const slipTarget =
    -input.steer * Math.min(b.speed, 11) * 0.2 * (0.55 + 0.45 * b.stats.stability);
  const k = 1 - Math.exp(-2.4 * dt);
  b.slip += (slipTarget - b.slip) * k;
  b.vel.copy(forward).multiplyScalar(b.speed).addScaledVector(right, b.slip);
  b.pos.addScaledVector(b.vel, dt);

  // Land / rocks
  for (const c of ctx.colliders) {
    const dx = b.pos.x - c.x;
    const dz = b.pos.z - c.z;
    const minD = c.r + 1.15;
    const dist = Math.hypot(dx, dz);
    if (dist < minD && dist > 0.0001) {
      const nx = dx / dist;
      const nz = dz / dist;
      b.pos.x = c.x + nx * minD;
      b.pos.z = c.z + nz * minD;
      const outward = b.vel.x * nx + b.vel.z * nz;
      if (outward < 0) {
        b.vel.x -= nx * outward * 1.6;
        b.vel.z -= nz * outward * 1.6;
      }
      b.speed *= 0.45;
      b.slip *= 0.5;
    }
  }

  // Boat-to-boat
  for (const other of ctx.boats) {
    if (other === b || other.finished) continue;
    const dx = b.pos.x - other.pos.x;
    const dz = b.pos.z - other.pos.z;
    const minD = (b.radius + other.radius) * 0.9;
    const dist = Math.hypot(dx, dz);
    if (dist < minD && dist > 0.0001) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minD - dist;
      b.pos.x += nx * overlap * 0.5;
      b.pos.z += nz * overlap * 0.5;
      other.pos.x -= nx * overlap * 0.5;
      other.pos.z -= nz * overlap * 0.5;
      const rvx = other.vel.x - b.vel.x;
      const rvz = other.vel.z - b.vel.z;
      const vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        const imp = -vn * 0.35;
        b.vel.x += nx * imp;
        b.vel.z += nz * imp;
        other.vel.x -= nx * imp;
        other.vel.z -= nz * imp;
        b.speed *= 0.9;
        other.speed *= 0.9;
      }
    }
  }

  // Track distance (unwrapped across the start/finish line). Clamp the
  // reported progress to the distance the boat actually moved: without this,
  // cutting inside a corner makes `nearest` jump ahead and the boat "finishes"
  // a lap it has not sailed.
  const moved = Math.hypot(b.pos.x - startX, b.pos.z - startZ);
  const near = ctx.track.nearest(b.pos);
  let s = near.s;
  if (b.prevS - s > L * 0.45) s += L;
  else if (s - b.prevS > L * 0.45) s -= L;
  const maxAdvance = moved + 1.0;
  if (s - b.prevS > maxAdvance) s = b.prevS + maxAdvance;
  else if (b.prevS - s > maxAdvance) s = b.prevS - maxAdvance;
  b.prevS = s;
  b.abs = b.lap * L + s;

  // Off-track drag: the course is a corridor, not open water. Staying near
  // the centreline keeps speed; cutting across the island raises the drag.
  if (near.distance > 24) b.speed *= Math.max(0, 1 - 0.5 * dt);

  // Gate ids 0..7; 0 is the start/finish line, so nextGate wraps from 7 to 0.
  const gateIndex = b.nextGate === 0 || b.nextGate >= ctx.track.gates.length ? 0 : b.nextGate;
  const threshold =
    gateIndex === 0
      ? (b.lap + 1) * L
      : b.lap * L + ctx.track.gates[gateIndex].distance;

  if (b.abs >= threshold) {
    if (gateIndex === 0) {
      b.lap += 1;
      if (b.lap >= ctx.laps) {
        b.finished = true;
        b.finishTime = ctx.raceTime;
      }
      b.nextGate = 1;
    } else {
      b.nextGate += 1;
    }
  }
}

export function computeStandings(boats: BoatState[]): BoatState[] {
  return [...boats].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.abs - a.abs;
  });
}

export function progressPercent(b: BoatState, track: Track): number {
  const L = track.length;
  return (b.abs % L) / L;
}

export function lapDisplay(b: BoatState): number {
  return b.finished ? b.lap : b.lap + 1;
}
