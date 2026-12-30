import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Bangka } from "./Bangka";
import { setEngine, disposeAudio } from "./audio";
import { CoastalWorld } from "./World";
import { COLLIDERS } from "./worldData";
import { createTrack, type Track } from "./track";
import {
  computeStandings,
  createBoat,
  progressPercent,
  stepBoat,
  updateAIInput,
  type BoatState,
  type InputState,
  type StepContext,
} from "./physics";
import type { BoatConfig, RaceMode } from "./types";
import { cachedTexture, particleTexture } from "./textures";
import { seaHeightAt, type WaterWake } from "./sea";
import { HUD } from "../ui/Hud";
import { Results } from "../ui/Results";
import type { HudSnapshot, RaceResult } from "../ui/hudTypes";
export type { HudSnapshot, RaceResult, Standing } from "../ui/hudTypes";

interface RaceSimProps {
  track: Track;
  config: BoatConfig;
  laps: number;
  timeTrial: boolean;
  quality: "high" | "normal";
  paused: boolean;
  inputRef: React.MutableRefObject<InputState>;
  camModeRef: React.MutableRefObject<number>;
  onHud: (hud: HudSnapshot) => void;
  onComplete: (result: RaceResult) => void;
  best: number | null;
  sound: { enabled: boolean; volume: number };
}

const AI_NAMES = ["Maya", "Tala", "Joey"];
const AI_COLORS = ["#2f6f9f", "#b07a3a", "#7a4b86"];

function buildAI(config: BoatConfig, index: number): BoatConfig {
  return {
    ...config,
    name: AI_NAMES[index % AI_NAMES.length],
    number: String(11 + index),
    hullColor: AI_COLORS[index % AI_COLORS.length],
    accentColor: index === 1 ? "#e0b24a" : "#e6ddd0",
    levels: { hull: 1, katig: 1, propulsion: 1, handling: 1 },
  };
}

function WakeParticles({
  boatsRef,
  quality,
}: {
  boatsRef: React.MutableRefObject<BoatState[]>;
  quality: "high" | "normal";
}) {
  const MAX = quality === "high" ? 900 : 500;
  const positions = useMemo(() => new Float32Array(MAX * 3), [MAX]);
  const life = useMemo(() => new Float32Array(MAX), [MAX]);
  const maxLife = useMemo(() => new Float32Array(MAX), [MAX]);
  const size = useMemo(() => new Float32Array(MAX), [MAX]);
  const vel = useMemo(() => new Float32Array(MAX * 3), [MAX]);
  const type = useMemo(() => new Uint8Array(MAX), [MAX]);
  const cursor = useRef(0);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aLife", new THREE.BufferAttribute(life, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    return g;
  }, [positions, life, size]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: cachedTexture("particle", particleTexture) },
          uColor: { value: new THREE.Color(0.86, 0.96, 1) },
        },
        vertexShader: /* glsl */ `
          attribute float aLife;
          attribute float aSize;
          varying float vAlpha;
          void main() {
            vAlpha = clamp(aLife, 0.0, 1.0);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * (170.0 / max(1.0, -mv.z));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform vec3 uColor;
          varying float vAlpha;
          void main() {
            vec4 t = texture2D(uMap, gl_PointCoord);
            gl_FragColor = vec4(uColor, t.a * vAlpha * 0.72);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const boats = boatsRef.current;
    const spawn = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      l: number,
      s: number,
      t: number,
    ) => {
      const i = cursor.current % MAX;
      cursor.current += 1;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      vel[i * 3] = vx;
      vel[i * 3 + 1] = vy;
      vel[i * 3 + 2] = vz;
      life[i] = l;
      maxLife[i] = l;
      size[i] = s;
      type[i] = t;
    };

    for (const b of boats) {
      if (b.finished) continue;
      const sp = Math.hypot(b.vel.x, b.vel.z);
      if (sp < 3.5) continue;
      const fwd = new THREE.Vector3(Math.sin(b.heading), 0, Math.cos(b.heading));
      const right = new THREE.Vector3(Math.cos(b.heading), 0, -Math.sin(b.heading));
      const emitCount = sp > 12 ? 4 : sp > 9 ? 3 : 1;
      for (let k = 0; k < emitCount; k++) {
        const off = (Math.random() - 0.5) * 2.2;
        const stern = b.pos.clone().addScaledVector(fwd, -3.6).addScaledVector(right, off);
        spawn(
          stern.x + (Math.random() - 0.5) * 0.6,
          seaHeightAt(stern.x, stern.z, t) + 0.08,
          stern.z + (Math.random() - 0.5) * 0.6,
          -fwd.x * (1.2 + Math.random()) + right.x * (Math.random() - 0.5),
          Math.random() * 0.35,
          -fwd.z * (1.2 + Math.random()) + right.z * (Math.random() - 0.5),
          0.9 + Math.random() * 0.9,
          0.5 + Math.random() * 0.9,
          0,
        );
      }
      if (sp > 7 && Math.abs(b.roll) > 0.015) {
        const side = b.roll > 0 ? 1 : -1;
        const sx = b.pos.x + right.x * side * 2.3 + (Math.random() - 0.5) * 0.5;
        const sz = b.pos.z + right.z * side * 2.3 + (Math.random() - 0.5) * 0.5;
        spawn(
          sx,
          seaHeightAt(sx, sz, t) + 0.12,
          sz,
          right.x * side * (1.6 + Math.random() * 1.8),
          Math.random() * 0.5,
          right.z * side * (1.6 + Math.random() * 1.8),
          0.5 + Math.random() * 0.8,
          0.5 + Math.random() * 0.8,
          0,
        );
      }
      if (sp > 8.5) {
        const bow = b.pos.clone().addScaledVector(fwd, 4.0).addScaledVector(right, (Math.random() - 0.5) * 1.4);
        spawn(
          bow.x,
          seaHeightAt(bow.x, bow.z, t) + 0.35,
          bow.z,
          fwd.x * (1 + Math.random() * 2.2) + (Math.random() - 0.5),
          0.8 + Math.random() * 2.2,
          fwd.z * (1 + Math.random() * 2.2) + (Math.random() - 0.5),
          0.35 + Math.random() * 0.45,
          0.35 + Math.random() * 0.5,
          1,
        );
      }
    }

    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        life[i] = 0;
        continue;
      }
      if (type[i] === 1) vel[i * 3 + 1] -= 5.2 * dt;
      positions[i * 3] += vel[i * 3] * dt;
      positions[i * 3 + 1] += vel[i * 3 + 1] * dt;
      positions[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (positions[i * 3 + 1] < 0.08) {
        positions[i * 3 + 1] = 0.08;
        vel[i * 3 + 1] = 0;
      }
      if (type[i] === 0)
        positions[i * 3 + 1] =
          seaHeightAt(positions[i * 3], positions[i * 3 + 2], t) + 0.08 + Math.sin(performance.now() * 0.008 + i) * 0.015;
      size[i] += type[i] === 0 ? dt * 1.4 : dt * 0.4;
    }

    geo.getAttribute("position")!.needsUpdate = true;
    geo.getAttribute("aLife")!.needsUpdate = true;
    geo.getAttribute("aSize")!.needsUpdate = true;
  });

  return (
    <points geometry={geo} material={mat} frustumCulled={false} />
  );
}

function Gate({ gate, start }: { gate: { position: THREE.Vector3; tangent: THREE.Vector3; id: number }; start: boolean }) {
  const yaw = Math.atan2(gate.tangent.x, gate.tangent.z);
  const colA = start ? 0x2f6b45 : 0xb83a32;
  const colB = start ? 0xe9ddc4 : 0xf0e8d6;
  const flagGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.2, 0.5);
    s.lineTo(0, 1);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  return (
    <group position={gate.position} rotation-y={yaw}>
      {[-7.2, 7.2].map((x, i) => (
        <group key={x}>
          <mesh position={[x, 1.75, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 3.5, 7]} />
            <meshStandardMaterial color={i === 0 ? 0x2b3a3c : 0x6d4a31} roughness={0.8} />
          </mesh>
          <mesh
            geometry={flagGeo}
            position={[x + (x > 0 ? 0.25 : -0.25), 3.05, 0]}
            rotation-y={x > 0 ? 0.3 : -0.3}
            material={new THREE.MeshStandardMaterial({ color: colA, side: THREE.DoubleSide, roughness: 0.8 })}
          />
        </group>
      ))}
      <mesh position={[0, 2.15, 0]}>
        <boxGeometry args={[14.4, 0.08, 0.5]} />
        <meshStandardMaterial color={colB} transparent opacity={0.9} roughness={0.7} />
      </mesh>
    </group>
  );
}

function autopilotInput(b: BoatState, track: Track): InputState {
  const L = track.length;
  const near = track.nearest(b.pos);
  if (near.distance > 18) {
    const desired = Math.atan2(near.point.x - b.pos.x, near.point.z - b.pos.z);
    let diff = desired - b.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return { throttle: 1, steer: THREE.MathUtils.clamp(diff / 0.7, -1, 1) };
  }
  const look = 30 + Math.min(46, b.speed * 1.7);
  const s = ((b.abs + look) % L + L) % L;
  const tan = track.tangentAtDistance(s);
  const desired = Math.atan2(tan.x, tan.z);
  let diff = desired - b.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const steer = THREE.MathUtils.clamp(diff / 0.9, -1, 1);
  return { throttle: b.speed < 12.4 ? 1 : 0, steer };
}

function RaceSim({
  track,
  config,
  laps,
  timeTrial,
  quality,
  paused,
  inputRef,
  camModeRef,
  onHud,
  onComplete,
  best,
  sound,
}: RaceSimProps) {
  const boatsRef = useRef<BoatState[]>([]);
  const wakeRef = useRef<WaterWake>({
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    steer: 0,
  });
  const simRef = useRef({
    phase: "countdown" as "countdown" | "racing" | "finished",
    raceTime: 0,
    countdown: 3.0,
    reported: false,
  });
  const camRef = useRef({
    pos: new THREE.Vector3(0, 7, 24),
    look: new THREE.Vector3(0, 1, 0),
    init: false,
  });
  const hudClock = useRef(0);
  const autoRef = useRef(new URLSearchParams(window.location.search).has("autopilot"));
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onHudRef = useRef(onHud);
  onHudRef.current = onHud;
  const lapRef = useRef({
    lastLap: 0,
    started: false,
    lastTime: null as number | null,
    start: 0,
    times: [] as number[],
    best: null as number | null,
  });
  const syncLap = (p: BoatState) => {
    if (!lapRef.current.started) {
      if (p.lap === 0) lapRef.current.started = true;
      else return;
    }
    if (p.lap <= lapRef.current.lastLap) return;
    const t = simRef.current.raceTime - lapRef.current.start;
    if (t > 0) {
      lapRef.current.times.push(t);
      lapRef.current.best = lapRef.current.best === null ? t : Math.min(lapRef.current.best, t);
      lapRef.current.lastLap = p.lap;
      lapRef.current.lastTime = t;
      lapRef.current.start = simRef.current.raceTime;
    }
  };

  if (boatsRef.current.length === 0) {
    const g0 = track.gates[0];
    const right = new THREE.Vector3(g0.tangent.z, 0, -g0.tangent.x);
    const heading = Math.atan2(g0.tangent.x, g0.tangent.z);
    const offsets = timeTrial ? [0] : [-3.4, 3.4, -1.6, 1.6];
    const aiConfigs = timeTrial ? [] : [0, 1, 2].map((i) => buildAI(config, i));
    const player = createBoat(
      "player",
      config.name,
      config,
      false,
      new THREE.Vector3(g0.position.x + right.x * offsets[0], 0, g0.position.z + right.z * offsets[0]),
      heading,
      track,
    );
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __bangkaSpawn?: unknown }).__bangkaSpawn = {
        gate0: g0.position.toArray(),
        tangent: g0.tangent.toArray(),
        right: right.toArray(),
        rightLen: right.length(),
        offsets,
        start: player.pos.toArray(),
        startExpr: new THREE.Vector3(g0.position.x + right.x * offsets[0], 0, g0.position.z + right.z * offsets[0]).toArray(),
        trackLength: track.length,
      };
    }
    const list: BoatState[] = [player];
    if (!timeTrial) {
      for (let i = 0; i < 3; i++) {
        const ai = createBoat(
          `ai-${i}`,
          aiConfigs[i].name,
          aiConfigs[i],
          true,
          new THREE.Vector3(g0.position.x + right.x * offsets[i + 1], 0, g0.position.z + right.z * offsets[i + 1]),
          heading,
          track,
        );
        list.push(ai);
      }
    }
    boatsRef.current = list;
  }

  const updateCamera = (camera: THREE.Camera, dt: number) => {
    const p = boatsRef.current[0];
    if (!p) return;
    const fwd = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
    const right = new THREE.Vector3(Math.cos(p.heading), 0, -Math.sin(p.heading));
    const up = new THREE.Vector3(0, 1, 0);
    const mode = camModeRef.current;
    let desired: THREE.Vector3;
    let look: THREE.Vector3;
    if (mode === 1) {
      desired = p.pos.clone().addScaledVector(right, 13).addScaledVector(up, 4.0);
      look = p.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
    } else if (mode === 2) {
      desired = p.pos.clone().addScaledVector(fwd, -6.5).addScaledVector(up, 10.0);
      look = p.pos.clone().add(new THREE.Vector3(0, 1.6, 0));
    } else {
      desired = p.pos.clone().addScaledVector(fwd, -11.5).addScaledVector(up, 5.4);
      look = p.pos.clone().addScaledVector(fwd, 3.2).addScaledVector(up, 1.1);
    }
    if (!camRef.current.init) {
      camRef.current.pos.copy(desired);
      camRef.current.look.copy(look);
      camRef.current.init = true;
    }
    const k = 1 - Math.exp(-4.2 * dt);
    camRef.current.pos.lerp(desired, k);
    camRef.current.look.lerp(look, 1 - Math.exp(-6 * dt));
    camera.position.copy(camRef.current.pos);
    camera.lookAt(camRef.current.look);
  };

  const buildHud = (): HudSnapshot => {
    const boats = boatsRef.current;
    syncLap(boats[0]);
    const standings = computeStandings(boats).map((b, i) => ({
      id: b.id,
      name: b.name,
      isAI: b.isAI,
      position: i + 1,
      speed: b.speed,
      finished: b.finished,
      time: b.finishTime,
    }));
    const p = boats[0];
    return {
      phase: simRef.current.phase,
      countdown: simRef.current.countdown,
      time: simRef.current.raceTime,
      player: {
        speed: p.speed,
        lap: p.lap + (p.finished ? 0 : 1),
        nextGate: p.nextGate,
        progress: progressPercent(p, track),
        finished: p.finished,
        heading: p.heading,
        x: p.pos.x,
        z: p.pos.z,
        maxSpeed: p.stats.maxSpeed,
      },
      standings,
      camMode: camModeRef.current,
      best,
      positions: boats.map((b) => ({
        id: b.id,
        x: b.pos.x,
        z: b.pos.z,
        heading: b.heading,
        isAI: b.isAI,
        finished: b.finished,
      })),
      lapTimes: [...lapRef.current.times],
      lastLap: lapRef.current.lastTime,
      bestLap: lapRef.current.best,
    };
  };

  useFrame(({ camera }, delta) => {
    if (paused) {
      setEngine(false, 0, sound.volume);
      return;
    }
    const frameDt = Math.min(delta, 0.25);
    const sim = simRef.current;

    if (sim.phase === "countdown") {
      sim.countdown -= frameDt;
      if (sim.countdown <= 0) {
        sim.countdown = 0;
        sim.phase = "racing";
        sim.raceTime = 0;
      }
    } else if (sim.phase === "racing") {
      sim.raceTime += frameDt;
      // Split large frame deltas so low-FPS machines still run in real time.
      const steps = frameDt > 0.09 ? 2 : 1;
      const dt = frameDt / steps;
      for (let step = 0; step < steps; step++) {
        const ctx: StepContext = {
          track,
          colliders: COLLIDERS,
          boats: boatsRef.current,
          laps,
          raceTime: sim.raceTime,
        };
        for (const b of boatsRef.current) {
          const input = b.isAI
            ? updateAIInput(b, track)
            : autoRef.current
              ? autopilotInput(b, track)
              : inputRef.current;
          stepBoat(b, input, dt, ctx);
        }
      }
      const p = boatsRef.current[0];
      wakeRef.current.x = p.pos.x;
      wakeRef.current.z = p.pos.z;
      wakeRef.current.heading = p.heading;
      wakeRef.current.speed = Math.hypot(p.vel.x, p.vel.z);
      wakeRef.current.steer = p.roll;
      if (p.finished && !sim.reported) {
        syncLap(p);
        sim.reported = true;
        sim.phase = "finished";
        const finishedBefore = boatsRef.current.filter(
          (b) => b !== p && b.finished && (b.finishTime ?? Infinity) < (p.finishTime ?? Infinity),
        ).length;
        const position = finishedBefore + 1;
        const standings = computeStandings(boatsRef.current).map((b, i) => ({
          id: b.id,
          name: b.name,
          isAI: b.isAI,
          position: i + 1,
          speed: b.speed,
          finished: b.finished,
          time: b.finishTime,
        }));
        const positionBonus =
          position === 1 ? 180 : position === 2 ? 110 : position === 3 ? 70 : 35;
        const rewards = (timeTrial ? 90 : 140) + positionBonus;
        const newBest = best === null || p.finishTime! < best;
        onCompleteRef.current({
          mode: timeTrial ? "time" : "quick",
          position,
          total: boatsRef.current.length,
          time: p.finishTime!,
          rewards,
          newBest,
          best: best ?? p.finishTime!,
          standings,
          lapTimes: [...lapRef.current.times],
          bestLap: lapRef.current.best,
        });
      }
    }

    updateCamera(camera, frameDt);

    const p = boatsRef.current[0];
    setEngine(sim.phase === "racing" && !paused, p ? p.speed / 15 : 0, sound.volume);

    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __bangkaTrack?: unknown }).__bangkaTrack = {
        length: track.length,
        gate0: track.gates[0].position.toArray(),
        sample0: track.samples[0].toArray(),
        sampleLast: track.samples[track.samples.length - 1].toArray(),
      };
      (window as unknown as { __bangkaState?: unknown }).__bangkaState = boatsRef.current.map((b) => ({
        id: b.id,
        x: b.pos.x,
        z: b.pos.z,
        vx: b.vel.x,
        vz: b.vel.z,
        speed: b.speed,
        abs: b.abs,
        lap: b.lap,
        gate: b.nextGate,
        heading: b.heading,
        finished: b.finished,
      }));
    }

    hudClock.current += frameDt;
    if (hudClock.current > 0.1 || sim.phase === "finished") {
      hudClock.current = 0;
      onHudRef.current(buildHud());
    }
  });

  return (
    <>
      <CoastalWorld quality={quality} wake={wakeRef} />
      {track.gates.map((gate) => (
        <Gate key={gate.id} gate={gate} start={gate.id === 0} />
      ))}
      {boatsRef.current.map((b) => (
        <Bangka key={b.id} config={b.config} state={b} tag={b.id === "player" ? "player" : undefined} />
      ))}
      <WakeParticles boatsRef={boatsRef} quality={quality} />
    </>
  );
}

export function Race({
  config,
  mode,
  laps,
  quality,
  best,
  sound,
  onExit,
  onComplete,
}: {
  config: BoatConfig;
  mode: RaceMode;
  laps: number;
  quality: "high" | "normal";
  best: number | null;
  sound: { enabled: boolean; volume: number };
  onExit: () => void;
  onComplete: (result: RaceResult) => void;
}) {
  const track = useMemo(createTrack, []);
  useEffect(() => () => disposeAudio(), []);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [phase, setPhase] = useState<"countdown" | "racing" | "finished">("countdown");
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RaceResult | null>(null);
  const [simKey, setSimKey] = useState(0);
  const [camMode, setCamMode] = useState(0);
  const camModeRef = useRef(0);
  const inputRef = useRef<InputState>({ throttle: 0, steer: 0 });
  const keys = useRef(new Set<string>());
  const completeRef = useRef(false);
  const timeTrial = mode === "time";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        setPaused((p) => !p);
        return;
      }
      if (e.code === "KeyC") {
        setCamMode((m) => {
          const next = (m + 1) % 3;
          camModeRef.current = next;
          return next;
        });
        return;
      }
      keys.current.add(e.code);
      const throttle =
        keys.current.has("KeyW") || keys.current.has("ArrowUp")
          ? 1
          : keys.current.has("KeyS") || keys.current.has("ArrowDown")
            ? -1
            : 0;
      const steer =
        keys.current.has("KeyD") || keys.current.has("ArrowRight")
          ? 1
          : keys.current.has("KeyA") || keys.current.has("ArrowLeft")
            ? -1
            : 0;
      inputRef.current = { throttle, steer };
    };
    const onUp = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
      const throttle =
        keys.current.has("KeyW") || keys.current.has("ArrowUp")
          ? 1
          : keys.current.has("KeyS") || keys.current.has("ArrowDown")
            ? -1
            : 0;
      const steer =
        keys.current.has("KeyD") || keys.current.has("ArrowRight")
          ? 1
          : keys.current.has("KeyA") || keys.current.has("ArrowLeft")
            ? -1
            : 0;
      inputRef.current = { throttle, steer };
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  useEffect(() => {
    if (phase === "finished" && result && !completeRef.current) {
      completeRef.current = true;
      onComplete(result);
    }
  }, [phase, result, onComplete]);

  const restart = () => {
    setSimKey((k) => k + 1);
    setResult(null);
    setHud(null);
    setPaused(false);
    setPhase("countdown");
    completeRef.current = false;
    inputRef.current = { throttle: 0, steer: 0 };
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Canvas
        key={simKey}
        camera={{ fov: 55, near: 0.1, far: 3000, position: [0, 7, 24] }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#9fc3c6"]} />
        <RaceSim
          key={simKey}
          track={track}
          config={config}
          laps={laps}
          timeTrial={timeTrial}
          quality={quality}
          paused={paused}
          inputRef={inputRef}
          camModeRef={camModeRef}
          onHud={setHud}
          onComplete={(r) => {
            setResult(r);
            setPhase("finished");
          }}
          best={best}
          sound={sound}
        />
      </Canvas>

      <HUD
        hud={hud}
        laps={laps}
        best={best}
        camMode={camMode}
        onCycleCamera={() =>
          setCamMode((m) => {
            const next = (m + 1) % 3;
            camModeRef.current = next;
            return next;
          })
        }
        onPause={() => setPaused(true)}
        inputRef={inputRef}
        track={track}
      />

      {phase === "countdown" && hud?.phase === "countdown" && (
        <div className="countdown">
          {hud.countdown > 0.3 ? (
          <>
            <small>Get ready</small>
            <span className="countdown-number">{Math.ceil(hud.countdown)}</span>
          </>
        ) : (
          <>
            <small>Bangka!</small>
            <span className="countdown-number">GO</span>
          </>
        )}
        </div>
      )}

      {paused && phase !== "finished" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(3,15,23,0.72)",
            backdropFilter: "blur(8px)",
            display: "grid",
            placeItems: "center",
            zIndex: 30,
          }}
        >
          <div className="panel modal-card" style={{ width: "min(420px, 90vw)" }}>
            <h2 className="display-font" style={{ fontSize: 40, marginBottom: 16 }}>
              Paused
            </h2>
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => setPaused(false)}>
                Resume
              </button>
              <button className="btn" onClick={restart}>
                Restart
              </button>
              <button className="btn btn-ghost" onClick={onExit}>
                Quit to menu
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "finished" && result && (
        <Results
          result={result}
          onAgain={restart}
          onMenu={() => {
            completeRef.current = true;
            onExit();
          }}
        />
      )}
    </div>
  );
}
