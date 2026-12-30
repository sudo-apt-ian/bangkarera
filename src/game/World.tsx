import { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { ISLANDS, ROCKS, VILLAGE } from "./worldData";
import type { WaterWake } from "./sea";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Water({
  quality,
  wake,
}: {
  quality: "high" | "normal";
  wake?: React.MutableRefObject<WaterWake>;
}) {
  const { scene } = useThree();
  const shores = useMemo(
    () => [...ISLANDS, ...ROCKS].map((d) => new THREE.Vector4(d.x, d.z, d.r, 1)),
    [],
  );

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        defines: { DETAIL_OCTAVES: quality === "high" ? "3" : "2" },
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: new THREE.Vector3(1, 0.82, 0.45).normalize() },
          uSunColor: { value: new THREE.Color(1.0, 0.82, 0.58) },
          uZenith: { value: new THREE.Color(0.36, 0.62, 0.72) },
          uHorizon: { value: new THREE.Color(0.72, 0.85, 0.85) },
          uDeep: { value: new THREE.Color(0.015, 0.12, 0.15) },
          uShallow: { value: new THREE.Color(0.06, 0.34, 0.33) },
          uFoam: { value: new THREE.Color(0.82, 0.9, 0.9) },
          uFogColor: { value: new THREE.Color(0.62, 0.76, 0.78) },
          uFogNear: { value: 260 },
          uFogFar: { value: 1500 },
          uShore: { value: shores },
          uBoat: { value: new THREE.Vector3() },
          uBoatDir: { value: new THREE.Vector2(0, 1) },
          uWake: { value: new THREE.Vector3() },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vWorld;
          varying vec3 vNormal;

          void main() {
            vec3 p = position;
            vec2 p2 = p.xz;
            vec3 disp = vec3(0.0);
            vec3 nrm = vec3(0.0);

            vec2 d0 = normalize(vec2(0.82, 0.57));
            float a0 = 0.18; float w0 = 220.0; float k0 = 6.28318 / w0;
            float f0 = k0 * dot(d0, p2) + uTime * 0.85;
            disp += vec3(d0.x * a0 * sin(f0), a0 * cos(f0), d0.y * a0 * sin(f0));
            nrm += vec3(d0.x * a0 * k0 * sin(f0), 0.0, d0.y * a0 * k0 * sin(f0));

            vec2 d1 = normalize(vec2(-0.55, 0.83));
            float a1 = 0.13; float w1 = 140.0; float k1 = 6.28318 / w1;
            float f1 = k1 * dot(d1, p2) - uTime * 1.05;
            disp += vec3(d1.x * a1 * sin(f1), a1 * cos(f1), d1.y * a1 * sin(f1));
            nrm += vec3(d1.x * a1 * k1 * sin(f1), 0.0, d1.y * a1 * k1 * sin(f1));

            vec2 d2 = normalize(vec2(0.31, -0.95));
            float a2 = 0.11; float w2 = 95.0; float k2 = 6.28318 / w2;
            float f2 = k2 * dot(d2, p2) + uTime * 1.25;
            disp += vec3(d2.x * a2 * sin(f2), a2 * cos(f2), d2.y * a2 * sin(f2));
            nrm += vec3(d2.x * a2 * k2 * sin(f2), 0.0, d2.y * a2 * k2 * sin(f2));

            vec2 d3 = normalize(vec2(-0.90, -0.40));
            float a3 = 0.10; float w3 = 310.0; float k3 = 6.28318 / w3;
            float f3 = k3 * dot(d3, p2) - uTime * 0.65;
            disp += vec3(d3.x * a3 * sin(f3), a3 * cos(f3), d3.y * a3 * sin(f3));
            nrm += vec3(d3.x * a3 * k3 * sin(f3), 0.0, d3.y * a3 * k3 * sin(f3));

            vec2 d4 = normalize(vec2(0.70, -0.70));
            float a4 = 0.08; float w4 = 70.0; float k4 = 6.28318 / w4;
            float f4 = k4 * dot(d4, p2) + uTime * 1.45;
            disp += vec3(d4.x * a4 * sin(f4), a4 * cos(f4), d4.y * a4 * sin(f4));
            nrm += vec3(d4.x * a4 * k4 * sin(f4), 0.0, d4.y * a4 * k4 * sin(f4));

            p += disp;
            vec4 world = modelMatrix * vec4(p, 1.0);
            vWorld = world.xyz;
            vNormal = normalize(mat3(modelMatrix) * vec3(nrm.x, 1.0, nrm.z));
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uDeep;
          uniform vec3 uShallow;
          uniform vec3 uFoam;
          uniform vec3 uFogColor;
          uniform float uFogNear;
          uniform float uFogFar;
          uniform vec4 uShore[11];
          uniform vec3 uBoat;
          uniform vec2 uBoatDir;
          uniform vec3 uWake;
          varying vec3 vWorld;
          varying vec3 vNormal;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          void main() {
            vec2 p = vWorld.xz;

            float shallowAccum = 0.0;
            float foamAccum = 0.0;
            for (int i = 0; i < 11; i++) {
              vec4 s = uShore[i];
              float d = length(p - s.xy);
              float rr = s.z;
              shallowAccum = max(shallowAccum, 1.0 - smoothstep(rr * 0.82, rr * 1.10, d));
              foamAccum = max(
                foamAccum,
                (1.0 - smoothstep(rr * 1.06, rr * 1.24, d)) * smoothstep(rr * 0.98, rr * 1.10, d)
              );
            }

            vec3 n = normalize(vNormal);
            vec2 g = vec2(0.0);
            for (int o = 0; o < DETAIL_OCTAVES; o++) {
              float scale = 0.055 * pow(2.0, float(o));
              vec2 q = p * scale + vec2(
                uTime * (0.035 + 0.012 * float(o)),
                -uTime * (0.028 + 0.010 * float(o))
              );
              float e = 0.6 / scale;
              float cx = vnoise(q + vec2(e, 0.0)) - vnoise(q - vec2(e, 0.0));
              float cz = vnoise(q + vec2(0.0, e)) - vnoise(q - vec2(0.0, e));
              g += vec2(cx, cz) * scale * (0.9 / (1.0 + 1.6 * float(o)));
            }
            n = normalize(n + vec3(g.x, 0.0, g.y) * 1.35);

            vec2 rel = p - uBoat.xz;
            vec2 fwd = normalize(uBoatDir);
            vec2 side = vec2(-fwd.y, fwd.x);
            float along = dot(rel, fwd);
            float across = dot(rel, side);
            float speedT = smoothstep(0.0, 7.0, uWake.x);
            float back = clamp(-along / 10.0, 0.0, 1.0);
            float wakeFoam = exp(-pow(along / 11.0, 2.0) - pow(across / 5.5, 2.0)) * speedT * back * 0.55;
            float hullFoam = exp(-pow(along / 2.4, 2.0) - pow(across / 2.2, 2.0)) * 0.45;
            float wakeRipple = exp(-pow(along / 14.0, 2.0) - pow(across / 8.0, 2.0)) * speedT;
            n = normalize(
              n + vec3(
                sin(along * 0.55 + uTime * 2.1) * 0.18 * wakeRipple,
                0.0,
                cos(across * 0.7 - uTime * 1.7) * 0.14 * wakeRipple
              )
            );

            vec3 view = normalize(cameraPosition - vWorld);
            float fres = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
            vec3 R = reflect(-view, n);
            float h = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 sky = mix(uHorizon, uZenith, pow(h, 0.55));
            sky += uSunColor * pow(max(dot(R, uSunDir), 0.0), 1200.0) * 3.5;

            vec3 water = mix(uDeep, uShallow, clamp(shallowAccum * 1.25, 0.0, 1.0));
            water = mix(water, uShallow * 1.35, 0.06);
            vec3 col = mix(water, sky, 0.18 + 0.82 * fres);

            float cosTheta = max(dot(R, uSunDir), 0.0);
            col += uSunColor * pow(cosTheta, 900.0) * 4.0;
            col += uSunColor * pow(cosTheta, 90.0) * 0.12;

            float foamNoise = vnoise(p * 0.055 + vec2(uTime * 0.02, -uTime * 0.015)) * 0.65
              + vnoise(p * 0.17 - vec2(uTime * 0.03, uTime * 0.02)) * 0.35;
            float crest = smoothstep(0.62, 0.82, foamNoise)
              * smoothstep(0.35, 0.70, vnoise(p * 0.02 + uTime * 0.01));
            float foam = clamp(
              foamAccum * 1.35 + crest * 0.16 + wakeFoam + hullFoam * (0.4 + 0.6 * abs(uWake.y)),
              0.0,
              1.0
            );
            col = mix(col, uFoam, foam * 0.62);

            float dist = length(cameraPosition - vWorld);
            float fogFactor = smoothstep(uFogNear, uFogFar, dist);
            col = mix(col, uFogColor, fogFactor);

            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [shores, quality],
  );

  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
    if (wake) {
      const w = wake.current;
      mat.uniforms.uBoat.value.set(w.x, 0, w.z);
      mat.uniforms.uBoatDir.value.set(Math.sin(w.heading), Math.cos(w.heading));
      mat.uniforms.uWake.value.set(w.speed, w.steer, 0);
    }
    const fog = scene.fog;
    if (fog && (fog as THREE.Fog).isFog) {
      const f = fog as THREE.Fog;
      mat.uniforms.uFogColor.value.copy(f.color);
      mat.uniforms.uFogNear.value = f.near;
      mat.uniforms.uFogFar.value = f.far;
    }
  });

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(3200, 3200, quality === "high" ? 240 : 150);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [quality]);

  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

function Island({ def }: { def: (typeof ISLANDS)[number] }) {
  const beachGeo = useMemo(() => new THREE.CylinderGeometry(def.r * 1.12, def.r * 1.22, 2.4, 16), [def]);
  const landGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(def.r * 0.96, def.r * 0.82, def.height, 16, 1);
    const pos = g.attributes.position;
    if (!pos) return g;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const n = 1 + Math.sin(a * 3 + def.seed) * 0.045 + Math.sin(a * 7 + def.seed * 2) * 0.025;
      pos.setX(i, x * n);
      pos.setZ(i, z * n);
    }
    g.computeVertexNormals();
    return g;
  }, [def]);

  const coneGeo = useMemo(
    () => new THREE.ConeGeometry(def.r * 0.46, def.height * 1.15, 7),
    [def],
  );

  return (
    <group position={[def.x, 0, def.z]}>
      <mesh geometry={beachGeo} material={sandMat} position={[0, 0.45, 0]} />
      <mesh geometry={landGeo} material={landMat} position={[0, def.height / 2 - 0.2, 0]} castShadow receiveShadow />
      {def.height > 30 && (
        <mesh geometry={coneGeo} material={mountainMat} position={[0, def.height * 0.72, 0]} castShadow />
      )}
      <RasterRocks def={def} />
    </group>
  );
}

function RasterRocks({ def }: { def: (typeof ISLANDS)[number] }) {
  const rnd = useMemo(() => mulberry32(def.seed + 99), [def]);
  const count = def.r > 70 ? 4 : 2;
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const a = rnd() * Math.PI * 2;
        const r = def.r * (0.72 + rnd() * 0.22);
        return (
          <mesh key={i} position={[Math.cos(a) * r, 1.2 + rnd() * 1.8, Math.sin(a) * r]} rotation={[rnd() * 3, rnd() * 3, rnd() * 3]} scale={[0.7 + rnd() * 1.4, 0.5 + rnd() * 1.1, 0.7 + rnd() * 1.4]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#6b6257" roughness={1} flatShading />
          </mesh>
        );
      })}
    </>
  );
}

const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 1 });
const landMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 1 });
const mountainMat = new THREE.MeshStandardMaterial({ color: 0x3d5b45, roughness: 1 });
const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6257, roughness: 1, flatShading: true });

function Palm({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const frondGeo = useMemo(() => {
    const segs = 7;
    const len = 3.4;
    const baseW = 0.7;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = t * len;
      const y = -Math.sin(t * Math.PI * 0.82) * 1.15 * (0.35 + t * 0.9);
      const w = baseW * (1 - t * 0.88) / 2;
      for (const side of [-1, 1]) {
        positions.push(side * w, y, z);
        uvs.push(t, side > 0 ? 1 : 0);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0.18, 2.5, 0.1]} rotation={[0.06, 0.1, 0.1]}>
        <cylinderGeometry args={[0.32, 0.44, 5, 7]} />
        <meshStandardMaterial color="#7b5736" roughness={1} />
      </mesh>
      <group position={[0.6, 5.0, 0.3]}>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh
            key={i}
            geometry={frondGeo}
            material={frondMat}
            position={[0, 0, 0]}
            rotation={[0.12 + (i % 3) * 0.16, (i / 7) * Math.PI * 2, -0.18 - (i % 2) * 0.12]}
            scale={[0.85 + (i % 3) * 0.18, 0.85 + (i % 2) * 0.2, 0.85 + (i % 3) * 0.18]}
          />
        ))}
        <mesh position={[0, 0.2, 0]}>
          <sphereGeometry args={[0.32, 6, 5]} />
          <meshStandardMaterial color="#4d4a2c" roughness={1} />
        </mesh>
        <mesh position={[0.4, 0.1, 0.2]}>
          <sphereGeometry args={[0.26, 6, 5]} />
          <meshStandardMaterial color="#4d4a2c" roughness={1} />
        </mesh>
      </group>
    </group>
  );
}

const frondMat = new THREE.MeshStandardMaterial({
  color: 0x2f6b35,
  roughness: 0.95,
  side: THREE.DoubleSide,
});

function IslandPalms({ def }: { def: (typeof ISLANDS)[number] }) {
  const rnd = useMemo(() => mulberry32(def.seed + 5), [def]);
  const count = def.village ? 10 : Math.max(2, Math.min(8, Math.floor(def.r / 42)));
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const a = rnd() * Math.PI * 2;
        const r = def.r * (0.55 + rnd() * 0.34);
        return (
          <Palm
            key={i}
            position={[def.x + Math.cos(a) * r, 0, def.z + Math.sin(a) * r]}
            scale={0.85 + rnd() * 0.7}
          />
        );
      })}
    </>
  );
}

function House({ x, z, s = 1, rot = 0 }: { x: number; z: number; s?: number; rot?: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={rot}>
      <mesh castShadow receiveShadow position={[0, 1.4 * s, 0]}>
        <boxGeometry args={[4.4 * s, 2.8 * s, 3.6 * s]} />
        <meshStandardMaterial color="#c9a47c" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[0, 3.0 * s, 0]}>
        <coneGeometry args={[3.1 * s, 3.2 * s, 4]} />
        <meshStandardMaterial color="#b18b55" roughness={1} />
      </mesh>
      <mesh position={[0, 1.65 * s, 1.81 * s]}>
        <boxGeometry args={[1.4 * s, 1.7 * s, 0.14 * s]} />
        <meshStandardMaterial color="#26343a" roughness={0.6} />
      </mesh>
      <mesh position={[-1.6 * s, 1.1 * s, 1.82 * s]}>
        <boxGeometry args={[0.9 * s, 1.1 * s, 0.12 * s]} />
        <meshStandardMaterial color="#c9a47c" roughness={0.9} />
      </mesh>
      <mesh position={[1.55 * s, 1.2 * s, 1.82 * s]}>
        <boxGeometry args={[0.7 * s, 1.0 * s, 0.12 * s]} />
        <meshStandardMaterial color="#26343a" roughness={0.6} />
      </mesh>
    </group>
  );
}

function SmallCanoe({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={rot}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[5.2, 0.5, 1.5]} />
        <meshStandardMaterial color="#a97b4f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.18, -2.6]}>
        <boxGeometry args={[4.4, 0.25, 1.15]} />
        <meshStandardMaterial color="#8f643c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.9, -1.8]}>
        <cylinderGeometry args={[0.09, 0.09, 4.4, 6]} />
        <meshStandardMaterial color="#b6a05c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.28, -3.1]}>
        <cylinderGeometry args={[0.45, 0.5, 1.4, 8]} />
        <meshStandardMaterial color="#b6a05c" roughness={0.9} />
      </mesh>
    </group>
  );
}

function FishingVillage() {
  return (
    <group position={[VILLAGE.x, 0, VILLAGE.z]}>
      <House x={-55} z={-45} s={1.05} rot={0.5} />
      <House x={55} z={-70} s={0.9} rot={-0.4} />
      <House x={80} z={40} s={1.15} rot={0.2} />
      <House x={-35} z={75} s={0.95} rot={-0.3} />
      <House x={-105} z={25} s={0.85} rot={0.7} />
      <House x={10} z={-95} s={0.8} rot={0.1} />

      {/* pier */}
      <group position={[0, 0, 108]}>
        <mesh position={[0, 1.0, 24]} castShadow>
          <boxGeometry args={[7, 0.22, 52]} />
          <meshStandardMaterial color="#a1794c" roughness={0.95} />
        </mesh>
        {[-3, 0, 3].map((x) => (
          <mesh key={x} position={[x, 0.5, 18]}>
            <boxGeometry args={[0.35, 1.0, 48]} />
            <meshStandardMaterial color="#6f4d2f" roughness={1} />
          </mesh>
        ))}
      </group>

      <SmallCanoe x={-45} z={95} rot={0.4} />
      <SmallCanoe x={35} z={115} rot={-0.2} />
      <IslandPalms def={{ x: 0, z: 0, r: 128, height: 18, seed: 129, village: true }} />
      <Buoy x={-95} z={140} />
      <Buoy x={-120} z={110} scale={0.8} />
    </group>
  );
}

function Buoy({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.45, 1.0, 10]} />
        <meshStandardMaterial color="#d8d1bf" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.9, 10]} />
        <meshStandardMaterial color="#b83a32" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 1.2, 5]} />
        <meshStandardMaterial color="#e8e0cc" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Clouds() {
  const rnd = useMemo(() => mulberry32(42), []);
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh
          key={i}
          position={[-700 + rnd() * 1400, 110 + rnd() * 80, -900 + rnd() * 1400]}
          scale={[35 + rnd() * 45, 5 + rnd() * 5, 20 + rnd() * 30]}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#f4f1e8" roughness={1} transparent opacity={0.72} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export function CoastalWorld({
  quality,
  wake,
}: {
  quality: "high" | "normal";
  wake?: React.MutableRefObject<WaterWake>;
}) {
  return (
    <>
      <Sky
        sunPosition={[1, 0.82, 0.45]}
        turbidity={7}
        rayleigh={1.7}
        mieCoefficient={0.006}
        mieDirectionalG={0.85}
      />
      <fog args={["#9fc3c6", 260, 1500]} />
      <hemisphereLight args={["#bfe2e8", "#1c3536", 1.15]} />
      <directionalLight
        position={[300, 280, 140]}
        intensity={2.4}
        castShadow
        shadow-mapSize={quality === "high" ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-420}
        shadow-camera-right={420}
        shadow-camera-top={420}
        shadow-camera-bottom={-420}
        shadow-bias={-0.0006}
      />
      <Water quality={quality} wake={wake} />
      {ISLANDS.map((def) => (
        <Island key={`${def.x}-${def.z}`} def={def} />
      ))}
      <FishingVillage />
      {ROCKS.map((r) => (
        <mesh
          key={`${r.x}-${r.z}`}
          position={[r.x, r.h * 0.35, r.z]}
          rotation={[0.4, 0.8, 0.2]}
          scale={[r.r * 1.1, r.h * 0.7, r.r * 0.9]}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#6d6459" roughness={1} flatShading />
        </mesh>
      ))}
      <Buoy x={250} z={150} />
      <Buoy x={-300} z={130} scale={0.9} />
      <Buoy x={-120} z={-290} scale={0.9} />
      <Buoy x={330} z={-120} scale={1.1} />
      <Buoy x={120} z={-180} scale={0.85} />
      <Clouds />
    </>
  );
}
