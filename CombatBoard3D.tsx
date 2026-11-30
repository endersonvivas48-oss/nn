import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getConfig } from './constants';
import { HEX_GRID } from './hexGrid';
import { SpecialHexRune } from './types';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { createStudioRoomEnvironment, disposeObject3DResources } from './ThreeSceneCleanup';
import {
  useTableroGlbModel,
  hexGridRingGeometry,
  hexTilePrismGeometry,
  hexGridLineMaterial,
  drawRoundedRectPath,
  starFieldGeometry,
  fallbackBoardGeos,
  fallbackBoardMats,
  arenaEnvGeos,
} from './combatBoardAssets';

const tempV3 = new THREE.Vector3();
const tempColor = new THREE.Color();
const tileDummyObject = new THREE.Object3D();
const FALLBACK_BOARD_PILLAR_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3);

export const InstancedHexGridLines = React.memo(function InstancedHexGridLines() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!meshRef.current) return;
    HEX_GRID.forEach((coord, idx) => {
      tileDummyObject.position.set(coord.worldX, 0.05, coord.worldZ);
      tileDummyObject.rotation.set(-Math.PI / 2, 0, 0);
      tileDummyObject.scale.set(1, 1, 1);
      tileDummyObject.updateMatrix();
      meshRef.current!.setMatrixAt(idx, tileDummyObject.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh
      ref={meshRef}
      args={[hexGridRingGeometry, hexGridLineMaterial, HEX_GRID.length]}
    />
  );
});

export const InstancedHexTilesBoard = React.memo(function InstancedHexTilesBoard({
  runicTexture,
  specialRunes = [],
  cellMov,
  cellAtq,
  cellInv,
  selectedUnitHex,
  onTileClick,
  onTileHover,
}: {
  runicTexture?: THREE.CanvasTexture;
  specialRunes?: SpecialHexRune[];
  cellMov: number[];
  cellAtq: number[];
  cellInv: number[];
  selectedUnitHex: number;
  onTileClick?: (id: number) => void;
  onTileHover?: (rune: SpecialHexRune | null) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const hoveredIdxRef = useRef<number | null>(null);
  const lastHoveredRuneHexRef = useRef<number | null>(null);

  const runeByHexId = useMemo(() => {
    const map = new Map<number, SpecialHexRune>();
    for (let i = 0; i < specialRunes.length; i++) {
      map.set(specialRunes[i].hexId, specialRunes[i]);
    }
    return map;
  }, [specialRunes]);

  const movSet = useMemo(() => new Set(cellMov), [cellMov]);
  const atkSet = useMemo(() => new Set(cellAtq), [cellAtq]);
  const invSet = useMemo(() => new Set(cellInv), [cellInv]);

  const baseTileStates = useMemo(() => {
    return HEX_GRID.map((coord) => {
      const rune = runeByHexId.get(coord.id) || null;
      const isSel = selectedUnitHex === coord.id;
      const isAtk = atkSet.has(coord.id);
      const isInv = invSet.has(coord.id);
      const isMov = movSet.has(coord.id);

      let color = '#1e293b';
      let y = 0.02;
      let hasPriorityState = false;

      if (isSel) {
        color = '#38bdf8';
        y = 0.08;
        hasPriorityState = true;
      } else if (isAtk) {
        color = '#ef4444';
        y = 0.06;
        hasPriorityState = true;
      } else if (isInv) {
        color = '#fbbf24';
        y = 0.07;
        hasPriorityState = true;
      } else if (isMov) {
        color = '#10b981';
        y = 0.055;
        hasPriorityState = true;
      } else if (rune) {
        color = rune.color;
        y = 0.035;
      }

      return { color, y, coord, rune, hasPriorityState };
    });
  }, [runeByHexId, selectedUnitHex, atkSet, invSet, movSet]);

  const writeTileInstance = (idx: number, isHovered: boolean) => {
    const mesh = meshRef.current;
    const item = baseTileStates[idx];
    if (!mesh || !item) return;

    const effectiveColor =
      isHovered && !item.hasPriorityState
        ? item.rune
          ? item.rune.color
          : '#60a5fa'
        : item.color;
    const effectiveY = isHovered && !item.hasPriorityState ? 0.04 : item.y;

    tileDummyObject.position.set(item.coord.worldX, effectiveY, item.coord.worldZ);
    tileDummyObject.scale.set(1, 1, 1);
    tileDummyObject.rotation.set(-Math.PI / 2, 0, 0);
    tileDummyObject.updateMatrix();
    mesh.setMatrixAt(idx, tileDummyObject.matrix);

    tempColor.set(effectiveColor);
    mesh.setColorAt(idx, tempColor);
  };

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const activeHoverIdx = hoveredIdxRef.current;
    for (let idx = 0; idx < baseTileStates.length; idx++) {
      const item = baseTileStates[idx];
      const isHovered = activeHoverIdx === idx;
      const effectiveColor =
        isHovered && !item.hasPriorityState
          ? item.rune
            ? item.rune.color
            : '#60a5fa'
          : item.color;
      const effectiveY = isHovered && !item.hasPriorityState ? 0.04 : item.y;

      tileDummyObject.position.set(item.coord.worldX, effectiveY, item.coord.worldZ);
      tileDummyObject.scale.set(1, 1, 1);
      tileDummyObject.rotation.set(-Math.PI / 2, 0, 0);
      tileDummyObject.updateMatrix();
      mesh.setMatrixAt(idx, tileDummyObject.matrix);

      tempColor.set(effectiveColor);
      mesh.setColorAt(idx, tempColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [baseTileStates]);

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[hexTilePrismGeometry, undefined, HEX_GRID.length]}
        castShadow={false}
        receiveShadow={false}
        onClick={(e) => {
          if (e.instanceId !== undefined && e.instanceId >= 0 && e.instanceId < HEX_GRID.length) {
            e.stopPropagation();
            const coord = HEX_GRID[e.instanceId];
            if (coord && onTileClick) onTileClick(coord.id);
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          const nextIdx = e.instanceId;
          if (nextIdx === undefined || nextIdx < 0 || nextIdx >= HEX_GRID.length) return;
          e.stopPropagation();
          if (hoveredIdxRef.current === nextIdx) return;

          const prevIdx = hoveredIdxRef.current;
          hoveredIdxRef.current = nextIdx;

          if (prevIdx !== null) {
            writeTileInstance(prevIdx, false);
          }
          writeTileInstance(nextIdx, true);

          if (meshRef.current) {
            meshRef.current.instanceMatrix.needsUpdate = true;
            if (meshRef.current.instanceColor) {
              meshRef.current.instanceColor.needsUpdate = true;
            }
          }

          if (onTileHover) {
            const nextRune = baseTileStates[nextIdx]?.rune || null;
            const nextRuneHex = nextRune ? nextRune.hexId : null;
            if (nextRuneHex !== lastHoveredRuneHexRef.current) {
              lastHoveredRuneHexRef.current = nextRuneHex;
              onTileHover(nextRune);
            }
          }
        }}
        onPointerOut={() => {
          const prevIdx = hoveredIdxRef.current;
          if (prevIdx !== null) {
            hoveredIdxRef.current = null;
            writeTileInstance(prevIdx, false);
            if (meshRef.current) {
              meshRef.current.instanceMatrix.needsUpdate = true;
              if (meshRef.current.instanceColor) {
                meshRef.current.instanceColor.needsUpdate = true;
              }
            }
          }
          if (lastHoveredRuneHexRef.current !== null) {
            lastHoveredRuneHexRef.current = null;
            if (onTileHover) onTileHover(null);
          }
        }}
      >
        <meshStandardMaterial
          map={runicTexture}
          roughness={0.25}
          metalness={0.3}
          transparent
          opacity={0.88}
        />
      </instancedMesh>

      <InstancedHexGridLines />
    </group>
  );
});

function FallbackArenaBoardBase({ timeOfDay = 0 }: { timeOfDay?: 0 | 1 | 2 }) {
  const isMobile = isMobileOptimizationTarget();
  const runeMat =
    timeOfDay === 1
      ? fallbackBoardMats.runeGlowSunset
      : timeOfDay === 2
      ? fallbackBoardMats.runeGlowNight
      : fallbackBoardMats.runeGlowDay;

  return (
    <group position={[0, 0, 0]}>
      <mesh
        geometry={fallbackBoardGeos.upperDeck}
        material={fallbackBoardMats.stoneDeck}
        position={[0, -0.32, 0]}
        rotation={[0, Math.PI / 6, 0]}
        receiveShadow={!isMobile}
      />
      <mesh
        geometry={fallbackBoardGeos.lowerPlinth}
        material={fallbackBoardMats.obsidianPlinth}
        position={[0, -0.98, 0]}
        rotation={[0, Math.PI / 6, 0]}
        receiveShadow={!isMobile}
      />
      <mesh
        geometry={fallbackBoardGeos.runicRim}
        material={runeMat}
        position={[0, -0.08, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 6]}
      />
      <mesh
        geometry={fallbackBoardGeos.outerRim}
        material={fallbackBoardMats.brassTrim}
        position={[0, -0.56, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
      {FALLBACK_BOARD_PILLAR_ANGLES.map((ang, idx) => {
        const px = Math.cos(ang) * 8.65;
        const pz = Math.sin(ang) * 8.65;
        return (
          <group key={idx} position={[px, -0.45, pz]}>
            <mesh
              geometry={fallbackBoardGeos.pillar}
              material={fallbackBoardMats.obsidianPlinth}
              castShadow={!isMobile}
              receiveShadow={!isMobile}
            />
            <mesh
              geometry={fallbackBoardGeos.pillarOrb}
              material={runeMat}
              position={[0, 1.05, 0]}
            />
          </group>
        );
      })}
    </group>
  );
}

export const ArenaEnvironment = React.memo(function ArenaEnvironment({
  timeOfDay = 0,
}: {
  timeOfDay?: 0 | 1 | 2;
}) {
  const { model: officialTablero } = useTableroGlbModel();

  const skyColorTop = timeOfDay === 1 ? '#451a03' : timeOfDay === 2 ? '#020617' : '#0c192e';
  const skyColorBottom = timeOfDay === 1 ? '#7c2d12' : timeOfDay === 2 ? '#0f172a' : '#1e293b';

  return (
    <group>
      <mesh position={[0, -2, 0]} geometry={arenaEnvGeos.skyDome}>
        <meshBasicMaterial color={skyColorTop} side={THREE.BackSide} />
      </mesh>

      <mesh position={[0, -8, 0]} rotation={[0, 0, 0]} geometry={arenaEnvGeos.horizonNebula}>
        <meshBasicMaterial color={skyColorBottom} side={THREE.BackSide} transparent opacity={0.7} />
      </mesh>

      <points geometry={starFieldGeometry}>
        <pointsMaterial
          size={timeOfDay === 1 ? 0.35 : 0.45}
          color={timeOfDay === 1 ? '#fed7aa' : timeOfDay === 2 ? '#7dd3fc' : '#ffffff'}
          transparent
          opacity={0.85}
        />
      </points>

      <mesh position={[0, -5, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={arenaEnvGeos.abyssMist}>
        <meshBasicMaterial color={skyColorTop} transparent opacity={0.65} />
      </mesh>

      {officialTablero ? (
        <primitive object={officialTablero} />
      ) : (
        <FallbackArenaBoardBase timeOfDay={timeOfDay} />
      )}
    </group>
  );
});

export const WeatherBannerSprite = React.memo(function WeatherBannerSprite({
  weatherModifierName,
  weatherModifierDesc,
}: {
  weatherModifierName: string;
  weatherModifierDesc?: string;
}) {
  const bannerRes = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawRoundedRectPath(ctx, 26, 8, canvas.width - 52, 40, 20);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 21px serif';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.85)';
      ctx.fillText(weatherModifierName, canvas.width / 2, 29, canvas.width - 80);

      if (weatherModifierDesc) {
        ctx.font = '600 17px sans-serif';
        ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
        ctx.fillText(weatherModifierDesc, canvas.width / 2, 70, canvas.width - 36);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      depthTest: false,
    });
    return { tex, mat };
  }, [weatherModifierName, weatherModifierDesc]);

  useEffect(() => {
    return () => {
      try {
        bannerRes.tex.dispose();
      } catch (_) {}
      try {
        bannerRes.mat.dispose();
      } catch (_) {}
    };
  }, [bannerRes]);

  return (
    <sprite
      position={[0, 6.2, -8.5]}
      scale={[5.6, 1.05, 1]}
      material={bannerRes.mat}
      renderOrder={8}
    />
  );
});

export const ResponsiveCameraRig = React.memo(function ResponsiveCameraRig({
  cameraMode = 'TACTICAL',
  boardRotation = 0,
  isPaused = false,
}: {
  cameraMode?: 'TACTICAL' | 'ISOMETRIC' | 'CINEMATIC';
  boardRotation?: number;
  isPaused?: boolean;
}) {
  const { camera, size } = useThree();
  const targetPosRef = useRef(new THREE.Vector3(0, 18, 12));
  const targetLookRef = useRef(new THREE.Vector3(0, -1.4, -1.2));
  const currentRotRef = useRef<number>(boardRotation);

  useFrame((_, delta) => {
    if (isPaused) return;
    const aspect = size.width / Math.max(1, size.height);
    if (!Number.isFinite(aspect) || aspect <= 0) return;
    const clampedDelta = Math.min(delta, 0.05);

    const rotLerpRate = 1 - Math.exp(-10 * clampedDelta);
    currentRotRef.current = THREE.MathUtils.lerp(currentRotRef.current, boardRotation, rotLerpRate);
    const theta = currentRotRef.current;

    let baseDist = 12.0;
    let baseY = 18.0;
    let lookDist = -1.2;
    let lookY = -1.4;

    if (cameraMode === 'TACTICAL') {
      if (aspect < 0.8) {
        baseDist = 14.5;
        baseY = 22.0;
        lookDist = -1.2;
        lookY = -1.8;
      } else if (aspect < 1.3) {
        baseDist = 13.0;
        baseY = 19.5;
        lookDist = -1.2;
        lookY = -1.5;
      } else {
        baseDist = 11.5;
        baseY = 17.5;
        lookDist = -1.2;
        lookY = -1.3;
      }
    } else if (cameraMode === 'ISOMETRIC') {
      if (aspect < 0.8) {
        baseDist = 15.5;
        baseY = 16.0;
        lookDist = -0.5;
        lookY = 0.2;
      } else {
        baseDist = 13.0;
        baseY = 13.5;
        lookDist = -0.5;
        lookY = 0.5;
      }
    } else if (cameraMode === 'CINEMATIC') {
      if (aspect < 0.8) {
        baseDist = 11.5;
        baseY = 10.5;
        lookDist = 0;
        lookY = 1.2;
      } else {
        baseDist = 9.5;
        baseY = 8.5;
        lookDist = 0;
        lookY = 1.4;
      }
    }

    const camX = Math.sin(theta) * baseDist;
    const camZ = Math.cos(theta) * baseDist;
    const lookX = Math.sin(theta) * lookDist;
    const lookZ = Math.cos(theta) * lookDist;

    targetPosRef.current.set(camX, baseY, camZ);
    targetLookRef.current.set(lookX, lookY, lookZ);

    const lerpRate = 1 - Math.exp(-8 * clampedDelta);
    camera.position.lerp(targetPosRef.current, lerpRate);

    tempV3.copy(targetLookRef.current);
    camera.lookAt(tempV3);
  });

  return null;
});

export const CombatEnvironmentIBL = React.memo(function CombatEnvironmentIBL({
  timeOfDay = 0,
}: {
  timeOfDay?: 0 | 1 | 2;
}) {
  const { gl, scene } = useThree();
  const envTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);

  useEffect(() => {
    let pmrem: THREE.PMREMGenerator | null = null;
    let roomEnv: THREE.Scene | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;

    try {
      pmrem = new THREE.PMREMGenerator(gl);
      pmrem.compileEquirectangularShader();
      roomEnv = createStudioRoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);

      envTargetRef.current = envRT;
      scene.environment = envRT.texture;
    } catch (e) {
      console.warn('No se pudo inicializar CombatEnvironmentIBL:', e);
    } finally {
      if (roomEnv) {
        disposeObject3DResources(roomEnv);
      }
      if (pmrem && typeof pmrem.dispose === 'function') {
        try {
          pmrem.dispose();
        } catch (_) {}
      }
    }

    return () => {
      if (envRT) {
        if (scene.environment === envRT.texture) {
          scene.environment = null;
        }
        try {
          envRT.dispose();
        } catch (_) {}
      }
      if (envTargetRef.current === envRT) {
        envTargetRef.current = null;
      }
    };
  }, [gl, scene]);

  useEffect(() => {
    if ('environmentIntensity' in scene) {
      (scene as any).environmentIntensity =
        timeOfDay === 1 ? 0.46 : timeOfDay === 2 ? 0.34 : 0.42;
    }
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.84;
  }, [gl, scene, timeOfDay]);

  return null;
});

export const GameLighting = React.memo(function GameLighting({
  timeOfDay = 0,
}: {
  timeOfDay?: 0 | 1 | 2;
}) {
  const ambientIntensity = getConfig('ambientIntensity');
  const sunIntensity = getConfig('sunIntensity');
  const hemiIntensity = getConfig('hemiIntensity');
  const hemiSkyColor = getConfig('hemiSkyColor');
  const hemiGroundColor = getConfig('hemiGroundColor');

  const isMobileDevice = isMobileOptimizationTarget();
  const enableShadows = !isMobileDevice;
  const shadowResolution = 1024;

  const sunColor = timeOfDay === 1 ? '#f97316' : timeOfDay === 2 ? '#93c5fd' : '#ffffff';
  const effectiveSunIntensity =
    timeOfDay === 1 ? sunIntensity * 1.15 : timeOfDay === 2 ? sunIntensity * 0.78 : sunIntensity;
  const effectiveAmbient =
    timeOfDay === 1
      ? ambientIntensity * 1.05
      : timeOfDay === 2
      ? Math.max(1.45, ambientIntensity * 0.92)
      : ambientIntensity;
  const effectiveHemiSky =
    timeOfDay === 1 ? '#fbbf24' : timeOfDay === 2 ? '#7dd3fc' : hemiSkyColor;
  const effectiveHemiGround =
    timeOfDay === 1 ? '#451a03' : timeOfDay === 2 ? '#1e293b' : hemiGroundColor;

  return (
    <>
      <hemisphereLight args={[effectiveHemiSky, effectiveHemiGround, hemiIntensity * 0.72]} />
      <directionalLight
        position={[8, 22, 10]}
        intensity={effectiveSunIntensity * 0.72}
        color={sunColor}
        castShadow={enableShadows}
        shadow-mapSize={[shadowResolution, shadowResolution]}
        shadow-camera-near={0.5}
        shadow-camera-far={45}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-6, 18, -8]}
        intensity={timeOfDay === 2 ? 0.55 : 0.72}
        color={timeOfDay === 1 ? '#fde047' : timeOfDay === 2 ? '#7dd3fc' : '#f8fafc'}
      />
      <ambientLight intensity={effectiveAmbient * 0.62} />
      <pointLight
        position={[0, 10, 0]}
        intensity={timeOfDay === 2 ? 26 : 14}
        color={timeOfDay === 1 ? '#fed7aa' : timeOfDay === 2 ? '#93c5fd' : '#e0e7ff'}
        distance={32}
        decay={1.6}
      />
    </>
  );
});
