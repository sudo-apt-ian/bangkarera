import * as THREE from "three";

export interface TrackGate {
  id: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  distance: number;
}

export interface Track {
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  cumul: number[];
  length: number;
  gates: TrackGate[];
  pointAtDistance(d: number): THREE.Vector3;
  tangentAtDistance(d: number): THREE.Vector3;
  nearest(p: THREE.Vector3): { s: number; point: THREE.Vector3; tangent: THREE.Vector3; distance: number };
}

const WAYPOINTS: Array<[number, number]> = [
  [230, -40],
  [300, 60],
  [260, 175],
  [150, 235],
  [30, 255],
  [-100, 235],
  [-205, 185],
  [-285, 95],
  [-300, -20],
  [-265, -125],
  [-190, -210],
  [-90, -250],
  [40, -262],
  [160, -240],
  [235, -165],
];

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function createTrack(): Track {
  const points = WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, true, "centripetal", 0.5);
  const raw = curve.getPoints(360);
  // drop the duplicated closing sample
  const samples = raw.length > 1 && raw[0].distanceTo(raw[raw.length - 1]) < 0.01 ? raw.slice(0, -1) : raw;
  const n = samples.length;

  const cumul: number[] = [0];
  for (let i = 1; i < n; i++) cumul.push(cumul[i - 1] + samples[i].distanceTo(samples[i - 1]));
  const closing = samples[0].distanceTo(samples[n - 1]);
  const length = cumul[n - 1] + closing;

  function pointAtDistance(d: number): THREE.Vector3 {
    const dd = mod(d, length);
    // binary search the segment
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const segEnd = mid === n - 1 ? length : cumul[mid + 1];
      if (dd < segEnd) hi = mid;
      else lo = mid + 1;
    }
    const segStart = lo === n - 1 ? length - closing : cumul[lo];
    const segLen = lo === n - 1 ? closing : cumul[Math.min(lo + 1, n - 1)] - (lo === n - 1 ? cumul[n - 1] : cumul[lo]);
    const t = segLen > 0 ? (dd - segStart) / segLen : 0;
    const a = samples[lo];
    const b = samples[lo === n - 1 ? 0 : lo + 1];
    return a.clone().lerp(b, THREE.MathUtils.clamp(t, 0, 1));
  }

  function tangentAtDistance(d: number): THREE.Vector3 {
    const p = pointAtDistance(d);
    const q = pointAtDistance(d + 2);
    return q.sub(p).normalize();
  }

  function nearest(p: THREE.Vector3): { s: number; point: THREE.Vector3; tangent: THREE.Vector3; distance: number } {
    let bestS = 0;
    let bestD2 = Infinity;
    let bestPoint = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % n];
      const ab = b.clone().sub(a);
      const abLen2 = ab.lengthSq();
      // NB: do not mutate `p` here — p.sub(a) would corrupt the caller's position.
      const dx = p.x - a.x;
      const dz = p.z - a.z;
      const t = abLen2 > 0.0001 ? THREE.MathUtils.clamp((dx * ab.x + dz * ab.z) / abLen2, 0, 1) : 0;
      const point = a.clone().addScaledVector(ab, t);
      const d2 = point.distanceToSquared(p);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestPoint = point;
        bestS = (i === n - 1 ? length - closing : cumul[i]) + t * (i === n - 1 ? closing : cumul[i + 1] - cumul[i]);
      }
    }
    return {
      s: mod(bestS, length),
      point: bestPoint,
      tangent: tangentAtDistance(bestS),
      distance: Math.sqrt(bestD2),
    };
  }

  const gates: TrackGate[] = Array.from({ length: 8 }, (_, id) => {
    const f = id / 8;
    return {
      id,
      position: curve.getPointAt(f).setY(0.35),
      tangent: curve.getTangentAt(f).normalize(),
      distance: f * length,
    };
  });

  return { curve, samples, cumul, length, gates, pointAtDistance, tangentAtDistance, nearest };
}

export function formatTime(seconds: number, withTenths = true): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.--";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const t = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, "0")}${withTenths ? `.${t}` : ""}`;
}

export function formatClock(seconds: number): string {
  return formatTime(seconds, false);
}
