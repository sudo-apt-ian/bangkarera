import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Bangka } from "./Bangka";
import { CoastalWorld } from "./World";
import type { BoatConfig } from "./types";

const MENU_BOOT = new THREE.Vector3(150, 0, 30);

function MenuCamera() {
  const { camera } = useThree();
  const t = useRef(0);

  useFrame((_, delta) => {
    t.current += delta;
    const a = t.current * 0.075;
    camera.position.set(
      MENU_BOOT.x + Math.cos(a) * 27,
      9.5 + Math.sin(a * 0.8) * 1.8,
      MENU_BOOT.z + Math.sin(a) * 27,
    );
    camera.lookAt(MENU_BOOT.x, 1.4, MENU_BOOT.z);
  });

  return null;
}

export function MenuScene({ config, quality }: { config: BoatConfig; quality: "high" | "normal" }) {
  return (
    <Canvas camera={{ position: [180, 12, 80], fov: 42 }} dpr={[1, 2]}>
      <color attach="background" args={["#9fc3c6"]} />
      <CoastalWorld quality={quality} />
      <group position={[MENU_BOOT.x, 0, MENU_BOOT.z]}>
        <Bangka config={config} tag="menu" />
      </group>
      <MenuCamera />
      <ambientLight intensity={0.4} />
    </Canvas>
  );
}

export function GarageScene({ config }: { config: BoatConfig }) {
  return (
    <Canvas camera={{ position: [8, 4.5, 14], fov: 42 }} dpr={[1, 2]}>
      <color attach="background" args={["#08202a"]} />
      <fog args={["#08202a", 25, 90]} />
      <hemisphereLight args={["#9fd6de", "#0b1a1c", 1.15]} />
      <directionalLight position={[7, 11, 8]} intensity={2.4} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#123d44" roughness={0.35} metalness={0.15} />
      </mesh>
      <mesh position={[0, -1.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[34, 64]} />
        <meshStandardMaterial color="#c3ae86" roughness={1} />
      </mesh>
      <mesh position={[38, 0, 60]}>
        <cylinderGeometry args={[30, 33, 1.6, 24]} />
        <meshStandardMaterial color="#d9c49a" roughness={1} />
      </mesh>
      <mesh position={[38, 7, 60]}>
        <cylinderGeometry args={[24, 26, 22, 18]} />
        <meshStandardMaterial color="#2f6b3c" roughness={1} />
      </mesh>
      <Bangka config={config} />
      <OrbitControls
        target={[0, 1.2, 0]}
        enablePan={false}
        minDistance={6}
        maxDistance={30}
        maxPolarAngle={Math.PI / 2 - 0.06}
        autoRotate
        autoRotateSpeed={0.55}
      />
    </Canvas>
  );
}
