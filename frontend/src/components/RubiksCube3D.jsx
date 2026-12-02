import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { COLOR_HEX, getCubieStickers, getMoveAngle } from '../cube/cubeModel.js';

const CUBIE_SIZE = 0.94;
const SPACING = 1.0;
const STICKER_SIZE = 0.8;
const STICKER_DEPTH = 0.04;
const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.004;

// Shared geometries & materials across all 27 cubies & 54 stickers (zero per-cubie allocation)
const SHARED_CUBIE_GEO = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 3, 0.085);
const SHARED_STICKER_GEO = new RoundedBoxGeometry(STICKER_SIZE, STICKER_SIZE, STICKER_DEPTH, 2, 0.055);
const SHARED_BODY_MAT = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.42,
  metalness: 0.12,
});
const SHARED_STICKER_MATS = Object.fromEntries(
  Object.entries(COLOR_HEX).map(([key, hex]) => [
    key,
    new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.4,
      clearcoatRoughness: 0.2,
    }),
  ])
);

const STICKER_TRANSFORMS = {
  py: { pos: [0, STICKER_OFFSET, 0], rot: [-Math.PI / 2, 0, 0] },
  ny: { pos: [0, -STICKER_OFFSET, 0], rot: [Math.PI / 2, 0, 0] },
  px: { pos: [STICKER_OFFSET, 0, 0], rot: [0, Math.PI / 2, 0] },
  nx: { pos: [-STICKER_OFFSET, 0, 0], rot: [0, -Math.PI / 2, 0] },
  pz: { pos: [0, 0, STICKER_OFFSET], rot: [0, 0, 0] },
  nz: { pos: [0, 0, -STICKER_OFFSET], rot: [0, Math.PI, 0] },
};

const Cubie = React.memo(function Cubie({ x, y, z, stickers }) {
  return (
    <group position={[x * SPACING, y * SPACING, z * SPACING]}>
      <mesh geometry={SHARED_CUBIE_GEO} material={SHARED_BODY_MAT} castShadow receiveShadow />
      {Object.entries(stickers).map(([dir, colorCode]) => {
        const t = STICKER_TRANSFORMS[dir];
        const mat = SHARED_STICKER_MATS[colorCode] || SHARED_BODY_MAT;
        return (
          <mesh
            key={dir}
            geometry={SHARED_STICKER_GEO}
            material={mat}
            position={t.pos}
            rotation={t.rot}
            castShadow
          />
        );
      })}
    </group>
  );
});

function CubeScene({
  cubeState,
  activeMove,
  durationMs,
  onMoveComplete,
  controlsRef,
  onMoveSound,
}) {
  const pivotRef = useRef(null);
  const animRef = useRef({
    moveId: null,
    elapsed: 0,
    completed: false,
    soundFired: false,
  });

  const moveSpec = useMemo(() => {
    if (!activeMove) return null;
    return getMoveAngle(activeMove.notation);
  }, [activeMove]);

  useLayoutEffect(() => {
    if (pivotRef.current) {
      pivotRef.current.rotation.set(0, 0, 0);
    }
    if (activeMove) {
      animRef.current = {
        moveId: activeMove.id,
        elapsed: 0,
        completed: false,
        soundFired: false,
      };
    } else {
      animRef.current = { moveId: null, elapsed: 0, completed: false, soundFired: false };
    }
  }, [activeMove]);

  useFrame((_, delta) => {
    if (!activeMove || !moveSpec || !pivotRef.current || animRef.current.completed) return;

    if (!animRef.current.soundFired) {
      animRef.current.soundFired = true;
      if (onMoveSound) onMoveSound(activeMove.notation);
    }

    const durSec = Math.max(0.04, (activeMove.durationMs || durationMs) / 1000);
    animRef.current.elapsed += delta;
    const rawT = Math.min(1, animRef.current.elapsed / durSec);
    const eased = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

    pivotRef.current.rotation.set(0, 0, 0);
    pivotRef.current.rotation[moveSpec.axis] = moveSpec.angle * eased;

    if (rawT >= 1) {
      animRef.current.completed = true;
      onMoveComplete(activeMove);
    }
  });

  const { staticCubies, rotatingCubies } = useMemo(() => {
    const stat = [];
    const rot = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const stickers = getCubieStickers(cubeState, x, y, z);
          const coord = { x, y, z, key: `${x}_${y}_${z}`, stickers };
          const matchesLayer =
            moveSpec &&
            ((moveSpec.axis === 'x' && x === moveSpec.layer) ||
              (moveSpec.axis === 'y' && y === moveSpec.layer) ||
              (moveSpec.axis === 'z' && z === moveSpec.layer));
          if (matchesLayer) {
            rot.push(coord);
          } else {
            stat.push(coord);
          }
        }
      }
    }
    return { staticCubies: stat, rotatingCubies: rot };
  }, [cubeState, moveSpec]);

  return (
    <>
      <color attach="background" args={['#eef2f7']} />
      <fog attach="fog" args={['#eef2f7', 13, 28]} />

      <ambientLight intensity={0.85} />
      <directionalLight
        position={[5.5, 8.5, 6.5]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <directionalLight position={[-6, -4, -5]} intensity={0.55} color="#bae6fd" />
      <pointLight position={[5, -2, -6]} intensity={0.35} color="#c7d2fe" />

      <group>
        {staticCubies.map((c) => (
          <Cubie key={c.key} x={c.x} y={c.y} z={c.z} stickers={c.stickers} />
        ))}
        <group ref={pivotRef}>
          {rotatingCubies.map((c) => (
            <Cubie key={c.key} x={c.x} y={c.y} z={c.z} stickers={c.stickers} />
          ))}
        </group>
      </group>

      <ContactShadows
        position={[0, -2.25, 0]}
        opacity={0.32}
        scale={10}
        blur={2.2}
        far={5}
        color="#334155"
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={4.3}
        maxDistance={12}
        enablePan={false}
      />
    </>
  );
}

export default function RubiksCube3D({
  cubeState,
  activeMove,
  durationMs = 230,
  onMoveComplete,
  onMoveSound,
  onResetCameraReady,
}) {
  const controlsRef = useRef(null);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.object.position.set(4.5, 3.8, 5.2);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  useLayoutEffect(() => {
    if (onResetCameraReady) {
      onResetCameraReady(resetCamera);
    }
  }, [onResetCameraReady]);

  return (
    <div className="relative w-full h-full min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 bg-[#eef2f7] shadow-sm">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [4.5, 3.8, 5.2], fov: 40, near: 0.1, far: 100 }}
      >
        <CubeScene
          cubeState={cubeState}
          activeMove={activeMove}
          durationMs={durationMs}
          onMoveComplete={onMoveComplete}
          controlsRef={controlsRef}
          onMoveSound={onMoveSound}
        />
      </Canvas>

      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5 text-[11px] font-mono">
        <span className="px-2 py-0.5 rounded bg-white/85 border border-slate-200 text-slate-700 backdrop-blur-sm shadow-sm">
          U: White
        </span>
        <span className="px-2 py-0.5 rounded bg-white/85 border border-slate-200 text-red-600 backdrop-blur-sm shadow-sm">
          F: Red
        </span>
        <span className="px-2 py-0.5 rounded bg-white/85 border border-slate-200 text-blue-600 backdrop-blur-sm shadow-sm">
          R: Blue
        </span>
      </div>

      <button
        type="button"
        onClick={resetCamera}
        className="absolute top-3 right-3 px-2.5 py-1 rounded-lg text-xs font-medium bg-white/90 hover:bg-white border border-slate-200 text-slate-700 transition backdrop-blur-sm shadow-sm"
      >
        Reset View
      </button>

      <div className="pointer-events-none absolute bottom-3 left-3 text-[11px] text-slate-500 bg-white/75 px-2 py-0.5 rounded-md backdrop-blur-sm">
        Drag to orbit · Scroll to zoom · Keys U/D/L/R/F/B (+Shift for &apos;) · Ctrl+Z/Y
      </div>
    </div>
  );
}
