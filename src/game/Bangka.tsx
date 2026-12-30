import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BoatConfig } from "./types";
import type { BoatState } from "./physics";
import { seaHeightAt, seaSlopeAt } from "./sea";
import {
  bambooTexture,
  cachedTexture,
  hullTexture,
  numberTexture,
  plaqueTexture,
  sailTexture,
  woodTexture,
} from "./textures";

const HULL_L = 8.6;
const HULL_B = 2.05;
const HULL_D = 1.15;

const hullHalfWidth = (s: number) => (HULL_B / 2) * Math.pow(Math.max(0, 1 - s * s), 0.42);
const hullDepth = (s: number) => HULL_D * Math.pow(Math.max(0, 1 - s * s), 0.62);
const hullRise = (s: number) => 1.12 * Math.pow(Math.abs(s), 5.5);

function createHullGeometry(): THREE.BufferGeometry {
  const along = 42;
  const across = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= along; i++) {
    const s = -0.995 + 1.99 * (i / along);
    const z = (s * HULL_L) / 2;
    const w = hullHalfWidth(s);
    const rise = hullRise(s);
    const depth = hullDepth(s);
    for (let j = 0; j <= across; j++) {
      const t = -1 + 2 * (j / across);
      const x = t * w;
      const y = 0.55 + rise - depth * Math.pow(Math.max(0, 1 - t * t), 0.8);
      positions.push(x, y, z);
      uvs.push(i / along, j / across);
    }
  }

  for (let i = 0; i < along; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + 1;
      const c = a + across + 1;
      const d = c + 1;
      indices.push(a, c, b, c, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSheerGeometry(): THREE.BufferGeometry {
  const along = 42;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= along; i++) {
    const s = -0.995 + 1.99 * (i / along);
    const z = (s * HULL_L) / 2;
    const w = hullHalfWidth(s);
    const y = 0.55 + hullRise(s) - 0.045;
    for (const side of [-1, 1]) {
      positions.push(side * w, y, z);
      positions.push(side * (w + 0.17), y - 0.035, z);
      uvs.push(i / along, 0);
      uvs.push(i / along, 1);
    }
  }

  for (let i = 0; i < along; i++) {
    for (const sideOffset of [0, 2]) {
      const a = i * 4 + sideOffset;
      const b = a + 2;
      const c = a + 4;
      const d = a + 6;
      indices.push(a, c, b, c, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSailGeometry(): THREE.BufferGeometry {
  const a = new THREE.Vector3(0, 4.12, 1.25);
  const b = new THREE.Vector3(0.16, 3.5, 3.0);
  const c = new THREE.Vector3(0, 3.22, -3.02);
  const nu = 10;
  const nv = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu - j; i++) {
      const u = i / nu;
      const x = (1 - u - v) * a.x + u * b.x + v * c.x + 0.16 * Math.sin(Math.PI * Math.min(1, u + v));
      const y = (1 - u - v) * a.y + u * b.y + v * c.y;
      const z = (1 - u - v) * a.z + u * b.z + v * c.z + Math.sin(Math.PI * Math.min(1, u + v)) * 0.12;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < nv; j++) {
    for (let i = 0; i <= nu - j - 1; i++) {
      const i0 = j * (nu + 1) + i;
      const i1 = i0 + 1;
      const i2 = (j + 1) * (nu + 1) + i;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface BeamProps {
  a: THREE.Vector3;
  b: THREE.Vector3;
  radius: number;
  material: THREE.Material;
  cylGeo: THREE.CylinderGeometry;
}

function Beam({ a, b, radius, material, cylGeo }: BeamProps) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a);
  const len = Math.max(0.001, dir.length());
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return (
    <mesh geometry={cylGeo} material={material} position={mid} quaternion={quat} scale={[radius, len, radius]} />
  );
}

interface BangkaProps {
  config: BoatConfig;
  state?: BoatState;
  autoSpin?: boolean;
  tag?: string;
}

export function Bangka({ config, state, autoSpin = false, tag }: BangkaProps) {
  const group = useRef<THREE.Group>(null);
  const flagGroup = useRef<THREE.Group>(null);
  const cylGeo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 12, 1), []);
  const hullGeo = useMemo(() => createHullGeometry(), []);
  const sheerGeo = useMemo(() => createSheerGeometry(), []);
  const sailGeo = useMemo(() => createSailGeometry(), []);
  const deckGeo = useMemo(() => new THREE.BoxGeometry(1.62, 0.14, 4.25), []);
  const thwartGeo = useMemo(() => new THREE.BoxGeometry(1.5, 0.095, 0.17), []);
  const bladeGeo = useMemo(() => new THREE.BoxGeometry(0.5, 0.09, 0.22), []);
  const flagGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.15, 0.32);
    shape.lineTo(0, 0.66);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  const hullTex = useMemo(
    () =>
      cachedTexture(
        `hull:${config.hullColor}:${config.accentColor}:${config.pattern}`,
        () => hullTexture(config.hullColor, config.accentColor, config.pattern),
      ),
    [config.hullColor, config.accentColor, config.pattern],
  );
  const sailTex = useMemo(
    () => cachedTexture(`sail:${config.accentColor}`, () => sailTexture(config.accentColor)),
    [config.accentColor],
  );
  const plaqueTex = useMemo(
    () =>
      cachedTexture(
        `plaque:${config.name}:${config.number}:${config.accentColor}`,
        () => plaqueTexture(config.name, config.number, config.accentColor),
      ),
    [config.name, config.number, config.accentColor],
  );
  const numberTex = useMemo(
    () => cachedTexture(`number:${config.number}:${config.accentColor}`, () => numberTexture(config.number, config.accentColor)),
    [config.number, config.accentColor],
  );

  const hullMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.72, metalness: 0.02 }),
    [hullTex],
  );
  const sheerMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: config.accentColor, roughness: 0.55, metalness: 0.02 }),
    [config.accentColor],
  );
  const bambooMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: bambooTexture(), roughness: 0.88 }),
    [],
  );
  const deckMat = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.86 }), []);
  const sailMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.95, side: THREE.DoubleSide }),
    [sailTex],
  );
  const ropeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x3d2b18, roughness: 1 }), []);
  const darkWoodMat = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x5b3b24, roughness: 0.9 }), []);
  const plaqueMat = useMemo(() => new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6 }), [plaqueTex]);
  const numberMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: numberTex, transparent: true, roughness: 0.6 }),
    [numberTex],
  );
  const flagMat = useMemo(() => new THREE.MeshStandardMaterial({ color: config.accentColor, side: THREE.DoubleSide, roughness: 0.9 }), [config.accentColor]);

  useEffect(() => {
    return () => {
      hullMat.dispose();
      sheerMat.dispose();
      bambooMat.dispose();
      deckMat.dispose();
      sailMat.dispose();
      ropeMat.dispose();
      darkWoodMat.dispose();
      plaqueMat.dispose();
      numberMat.dispose();
      flagMat.dispose();
      cylGeo.dispose();
      hullGeo.dispose();
      sheerGeo.dispose();
      sailGeo.dispose();
      deckGeo.dispose();
      thwartGeo.dispose();
      bladeGeo.dispose();
      flagGeo.dispose();
    };
  }, [hullMat, sheerMat, bambooMat, deckMat, sailMat, ropeMat, darkWoodMat, plaqueMat, numberMat, flagMat, cylGeo, hullGeo, sheerGeo, sailGeo]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) {
      if (state) {
        const waveY = seaHeightAt(state.pos.x, state.pos.z, t);
        const slope = seaSlopeAt(state.pos.x, state.pos.z, t);
        const bob =
          waveY +
          Math.min(0.08, state.speed * 0.004) +
          Math.sin(t * 1.65 + state.bobPhase) * 0.012;
        group.current.position.set(state.pos.x, 0.12 + bob, state.pos.z);
        group.current.rotation.set(
          state.pitch + slope.dz * 0.9,
          state.heading,
          state.roll + slope.dx * 0.9,
          "YXZ",
        );
      } else {
        const isMenu = tag === "menu";
        const seaX = isMenu ? 150 : 0;
        const seaZ = isMenu ? 30 : 0;
        const waveY = seaHeightAt(seaX, seaZ, t);
        const slope = seaSlopeAt(seaX, seaZ, t);
        group.current.position.y = 0.12 + waveY + (isMenu ? Math.sin(t * 1.25) * 0.035 : 0);
        group.current.rotation.y = autoSpin ? Math.sin(t * 0.12) * 0.35 : 0;
        group.current.rotation.z = (isMenu ? Math.sin(t * 1.1) * 0.012 : 0) + slope.dx * 0.5;
      }
    }
    if (flagGroup.current) {
      flagGroup.current.rotation.z = Math.sin(t * 2.1) * 0.22 + 0.35;
    }
    if (tag && group.current && typeof window !== "undefined") {
      const g = group.current;
      (window as unknown as { __bangkaBoat?: THREE.Group }).__bangkaBoat = g;
      (window as unknown as { __bangkaLocal?: { x: number; y: number; z: number } }).__bangkaLocal = {
        x: g.position.x,
        y: g.position.y,
        z: g.position.z,
      };
    }
  });

  const prop = config.levels.propulsion;
  const katig = config.levels.katig;
  const hullLevel = config.levels.hull;
  const handling = config.levels.handling;
  const sailScale = 1 + prop * 0.065;
  const sparR = 0.105 + katig * 0.008;
  const floatR = 0.5 + katig * 0.045;
  const floatLen = 4.75 + katig * 0.22;
  const sparX = HULL_B / 2 + 1.12;
  const beamZs = katig >= 2 ? [-2.7, -1.95, -1.3, -0.65, 0.65, 1.3, 1.95, 2.7] : [-2.6, -1.3, 0, 1.3, 2.6];

  return (
    <group ref={group}>
      <mesh geometry={hullGeo} material={hullMat} />
      <mesh geometry={sheerGeo} material={sheerMat} />

      {/* deck, thwarts and stored paddles */}
      <mesh geometry={deckGeo} material={deckMat} position={[0, 0.55, 0.12]} />
      {[-1.62, 0.18, 1.72].map((z) => (
        <mesh key={z} geometry={thwartGeo} material={darkWoodMat} position={[0, 0.73, z]} />
      ))}
      <Beam
        a={new THREE.Vector3(-0.78, 0.78, -1.8)}
        b={new THREE.Vector3(0.78, 0.78, -1.8)}
        radius={0.045}
        material={bambooMat}
        cylGeo={cylGeo}
      />
      <Beam
        a={new THREE.Vector3(-0.72, 0.78, 1.9)}
        b={new THREE.Vector3(0.72, 0.78, 1.9)}
        radius={0.045}
        material={bambooMat}
        cylGeo={cylGeo}
      />

      {/* name board on the foredeck */}
      <mesh position={[0, 0.68, 2.18]} rotation={[-Math.PI / 2, 0, 0]} material={plaqueMat}>
        <planeGeometry args={[1.72, 0.42]} />
      </mesh>
      <mesh position={[0, 0.665, 2.18]} material={ropeMat}>
        <boxGeometry args={[1.8, 0.04, 0.5]} />
      </mesh>

      {/* outriggers: bamboo katig, logs, cross-beams and lashings */}
      {([-1, 1] as const).map((side) => {
        const sx = side * sparX;
        return (
          <group key={side}>
            <mesh
              geometry={cylGeo}
              material={bambooMat}
              position={[sx, 1.2, -0.1]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[sparR, 7.55, sparR]}
            />
            <mesh
              geometry={cylGeo}
              material={bambooMat}
              position={[sx, 0.4 + floatR * 0.35, -0.15]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[floatR, floatLen, floatR]}
            />
            {beamZs.map((z) => {
              const s = z / (HULL_L / 2);
              const hw = hullHalfWidth(s);
              return (
                <Beam
                  key={z}
                  a={new THREE.Vector3(side * Math.max(0.18, hw - 0.08), 1.12, z)}
                  b={new THREE.Vector3(sx, 1.12, z)}
                  radius={0.085 + katig * 0.004}
                  material={bambooMat}
                  cylGeo={cylGeo}
                />
              );
            })}
            {beamZs.map((z) => (
              <mesh key={`lash-${z}`} geometry={new THREE.TorusGeometry(sparR + 0.035, 0.026, 6, 14)} material={ropeMat} position={[sx, 1.2, z]} />
            ))}
            {[-1.1, 1.5].map((z) => (
              <mesh key={`flash-${z}`} geometry={new THREE.TorusGeometry(floatR + 0.04, 0.03, 6, 16)} material={ropeMat} position={[sx, 0.42, z]} />
            ))}
            <mesh
              geometry={new THREE.PlaneGeometry(0.58, 0.58)}
              material={numberMat}
              position={[sx + side * (floatR + 0.01), 0.48, 0.55]}
              rotation={[0, side * Math.PI / 2, 0]}
            />
          </group>
        );
      })}

      {/* mast, lateen yard and sail */}
      <Beam
        a={new THREE.Vector3(0, 0.72, 1.25)}
        b={new THREE.Vector3(0, 4.12, 1.25)}
        radius={0.07}
        material={bambooMat}
        cylGeo={cylGeo}
      />
      <group position={[0, 3.4, 0]}>
        <group scale={[sailScale, sailScale, sailScale]}>
          <Beam
            a={new THREE.Vector3(0.16, 0.1, 3.0)}
            b={new THREE.Vector3(0, -0.18, -3.02)}
            radius={0.052}
            material={bambooMat}
            cylGeo={cylGeo}
          />
          <mesh geometry={sailGeo} material={sailMat} position={[0, -3.4, 0]} />
        </group>
      </group>

      {config.flag && (
        <group ref={flagGroup} position={[0, 4.2, 1.25]}>
          <mesh geometry={flagGeo} material={flagMat} />
        </group>
      )}

      {/* stored paddles */}
      {[-1, 1].map((side) => (
        <group key={`paddle-${side}`} rotation={[0, 0, side * 0.12]} position={[side * 0.35, 0.82, -1.9]}>
          <Beam
            a={new THREE.Vector3(-1.45, 0, 0)}
            b={new THREE.Vector3(1.45, 0, 0)}
            radius={0.045}
            material={bambooMat}
            cylGeo={cylGeo}
          />
          <mesh geometry={bladeGeo} material={bambooMat} position={[-1.72, 0, 0]} />
          <mesh geometry={bladeGeo} material={bambooMat} position={[1.72, 0, 0]} />
        </group>
      ))}

      {/* upgrade-visible details, still traditional in character */}
      {handling >= 1 && (
        <mesh geometry={new THREE.BoxGeometry(0.14, 0.8, 0.62)} material={darkWoodMat} position={[0, -0.18, -3.72]} />
      )}
      {hullLevel >= 2 && (
        <mesh geometry={new THREE.ConeGeometry(0.22, 0.7, 6)} material={sheerMat} position={[0, 1.05, 4.32]} rotation={[0, 0, Math.PI / 4]} />
      )}
      {hullLevel >= 3 && (
        <mesh geometry={new THREE.BoxGeometry(0.18, 0.1, 6.6)} material={ropeMat} position={[0, -0.52, 0.1]} />
      )}
      {prop >= 2 && (
        <mesh geometry={new THREE.BoxGeometry(0.16, 0.16, 0.8)} material={ropeMat} position={[0, 2.45, 2.15]} />
      )}
    </group>
  );
}
