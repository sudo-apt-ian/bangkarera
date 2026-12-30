export interface SeaWave {
  dx: number;
  dz: number;
  amp: number;
  wavelength: number;
  speed: number;
}

/** Same five swells as the water vertex shader, so boat bobbing and wake foam sit on the visible surface. */
export const SEA_WAVES: SeaWave[] = [
  { dx: 0.82, dz: 0.57, amp: 0.18, wavelength: 220, speed: 0.85 },
  { dx: -0.55, dz: 0.83, amp: 0.13, wavelength: 140, speed: 1.05 },
  { dx: 0.31, dz: -0.95, amp: 0.11, wavelength: 95, speed: 1.25 },
  { dx: -0.90, dz: -0.40, amp: 0.10, wavelength: 310, speed: 0.65 },
  { dx: 0.70, dz: -0.70, amp: 0.08, wavelength: 70, speed: 1.45 },
];

const TAU = Math.PI * 2;

export function seaHeightAt(x: number, z: number, t: number) {
  let y = 0;
  for (const w of SEA_WAVES) {
    const len = Math.hypot(w.dx, w.dz) || 1;
    const dx = w.dx / len;
    const dz = w.dz / len;
    const k = TAU / w.wavelength;
    y += w.amp * Math.cos(k * (dx * x + dz * z) + w.speed * t);
  }
  return y;
}

export function seaSlopeAt(x: number, z: number, t: number, eps = 0.7) {
  const hx = seaHeightAt(x + eps, z, t) - seaHeightAt(x - eps, z, t);
  const hz = seaHeightAt(x, z + eps, t) - seaHeightAt(x, z - eps, t);
  return { dx: hx / (2 * eps), dz: hz / (2 * eps) };
}

export interface WaterWake {
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
}

export const ZERO_WAKE: WaterWake = {
  x: 0,
  z: 0,
  heading: 0,
  speed: 0,
  steer: 0,
};