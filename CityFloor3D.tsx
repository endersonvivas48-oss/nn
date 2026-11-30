import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  markAsSharedAsset,
  markGeometryAsShared,
  markMaterialAsShared,
  disposeObject3DResources,
} from './ThreeSceneCleanup';
import { MAIN_CDN, MAIN_RAW } from './assetSources';
import {
  loadGltfFromUrl,
  getOrderedGlbUrlsForKey,
  markGlbUrlResult,
  isGlbLoadAbortError,
} from './gltfLoaderSingleton';
import {
  optimizeGlbSceneAsync,
  isMobileOptimizationTarget,
  isPreoptimizedMobileGlbUrl,
} from './glbRuntimeOptimizer';
import {
  getCityCobbleFloorSpriteTexture,
  getCityGroundDecalTexture,
  getCityPlazaMedallionSpriteTexture,
  getCityRoadRunnerSpriteTexture,
  getFloorRenderMode,
  useFloorRenderMode,
} from './floorSpriteRenderer';

// URLs candidatas oficiales del modelo 3D GLB del suelo
const FLOOR_GLB_URLS = [`${MAIN_CDN}/floor.glb`, `${MAIN_RAW}/floor.glb`];

interface FloorMeshAsset {
  scene: THREE.Group;
  baseWidth: number;
  baseDepth: number;
}

let cachedFloorAsset: FloorMeshAsset | null = null;
let isFloorLoading = false;
let hasFloorLoadSettled = false;
let floorEpoch = 0;
let floorAbortController: AbortController | null = null;
const floorListeners: Array<(asset: FloorMeshAsset | null) => void> = [];

export function isCityFloorGlbSettled(): boolean {
  if (getFloorRenderMode() === 'SPRITES') {
    return true;
  }
  return hasFloorLoadSettled && cachedFloorAsset !== null;
}

export function preloadCityFloorGlb(): Promise<FloorMeshAsset | null> {
  if (getFloorRenderMode() === 'SPRITES') {
    return Promise.resolve(null);
  }
  if (cachedFloorAsset) {
    hasFloorLoadSettled = true;
    return Promise.resolve(cachedFloorAsset);
  }
  return new Promise((resolve) => {
    loadFloorModel((asset) => resolve(asset));
  });
}

function loadFloorModel(onLoaded: (asset: FloorMeshAsset | null) => void) {
  if (cachedFloorAsset) {
    hasFloorLoadSettled = true;
    onLoaded(cachedFloorAsset);
    return;
  }

  floorListeners.push(onLoaded);
  if (isFloorLoading) return;
  isFloorLoading = true;

  const loadEpoch = floorEpoch;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  floorAbortController = controller;

  const glbCacheKey = `glb_floor_${isMobileOptimizationTarget() ? 'm' : 'd'}`;
  const effectiveUrls = getOrderedGlbUrlsForKey(FLOOR_GLB_URLS, glbCacheKey);

  const flushListeners = (asset: FloorMeshAsset | null) => {
    const pending = floorListeners.splice(0, floorListeners.length);
    pending.forEach((l) => l(asset));
  };

  const tryUrl = (idx: number) => {
    if (loadEpoch !== floorEpoch || controller?.signal.aborted) {
      if (floorAbortController === controller) floorAbortController = null;
      return;
    }

    if (idx >= effectiveUrls.length) {
      if (loadEpoch === floorEpoch) {
        isFloorLoading = false;
        hasFloorLoadSettled = false;
        if (floorAbortController === controller) floorAbortController = null;
        flushListeners(null);
      }
      return;
    }

    const url = effectiveUrls[idx];
    loadGltfFromUrl(url, controller?.signal)
      .then(async (gltf) => {
        if (loadEpoch !== floorEpoch || controller?.signal.aborted) {
          if (gltf?.scene) disposeObject3DResources(gltf.scene, true);
          return;
        }
        if (gltf && gltf.scene) {
          const rawScene = gltf.scene as THREE.Group;
          const root = await optimizeGlbSceneAsync(rawScene, 'FLOOR', {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          if (loadEpoch !== floorEpoch || controller?.signal.aborted) {
            disposeObject3DResources(root, true);
            if (root !== rawScene) disposeObject3DResources(rawScene, true);
            return;
          }

          markGlbUrlResult(glbCacheKey, url, true);

          root.traverse((child: any) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((mat: any) => {
                if (!mat) return;
                if (typeof mat.roughness === 'number') {
                  mat.roughness = Math.max(0.8, mat.roughness);
                }
                if ('envMapIntensity' in mat) {
                  mat.envMapIntensity = Math.min(0.4, mat.envMapIntensity ?? 0.4);
                }
              });
            }
          });

          const bbox = new THREE.Box3().setFromObject(root);
          const size = bbox.getSize(new THREE.Vector3());
          const center = bbox.getCenter(new THREE.Vector3());

          root.position.set(-center.x, -bbox.min.y, -center.z);

          const wrapper = new THREE.Group();
          wrapper.add(root);
          markAsSharedAsset(wrapper);

          const width = size.x > 0.5 ? size.x : 20;
          const depth = size.z > 0.5 ? size.z : 20;

          cachedFloorAsset = {
            scene: wrapper,
            baseWidth: width,
            baseDepth: depth,
          };

          isFloorLoading = false;
          hasFloorLoadSettled = true;
          if (floorAbortController === controller) floorAbortController = null;
          flushListeners(cachedFloorAsset);
        } else {
          tryUrl(idx + 1);
        }
      })
      .catch((err) => {
        if (loadEpoch !== floorEpoch || isGlbLoadAbortError(err) || controller?.signal.aborted) {
          return;
        }
        markGlbUrlResult(glbCacheKey, url, false);
        tryUrl(idx + 1);
      });
  };

  tryUrl(0);
}

export function disposeCityFloorGlbAsset(): void {
  floorEpoch += 1;
  if (floorAbortController) {
    try {
      floorAbortController.abort();
    } catch (_) {}
    floorAbortController = null;
  }
  if (cachedFloorAsset) {
    disposeObject3DResources(cachedFloorAsset.scene, true);
    cachedFloorAsset = null;
  }
  isFloorLoading = false;
  hasFloorLoadSettled = false;
  const pending = floorListeners.splice(0, floorListeners.length);
  pending.forEach((l) => l(null));
}

interface TileTransform {
  pos: [number, number, number];
  scale: [number, number, number];
}

function InstancedFloorSubmesh({
  geometry,
  material,
  localMatrix,
  tiles,
  receiveShadow,
  onPointerDown,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  localMatrix: THREE.Matrix4;
  tiles: TileTransform[];
  receiveShadow: boolean;
  onPointerDown?: (e: any) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const finalMatrix = useMemo(() => new THREE.Matrix4(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    tiles.forEach((t, i) => {
      dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
      dummy.scale.set(t.scale[0], t.scale[1], t.scale[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      finalMatrix.multiplyMatrices(dummy.matrix, localMatrix);
      mesh.setMatrixAt(i, finalMatrix);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [tiles, dummy, finalMatrix, localMatrix]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, tiles.length]}
      receiveShadow={receiveShadow}
      frustumCulled={true}
      onPointerDown={onPointerDown}
    />
  );
}

const DECAL_PLANE_GEO = markGeometryAsShared(new THREE.PlaneGeometry(2.1, 2.1));

interface DecalPlacement {
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

function buildCityGroundDecalPlacements(): Record<0 | 1 | 2 | 3, DecalPlacement[]> {
  const groups: Record<0 | 1 | 2 | 3, DecalPlacement[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
  };

  for (let i = 0; i < 64; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 1.919) * 24634.6345) % 1;
    const h3 = Math.abs(Math.sin(i * 39.425 + 9.731) * 19531.1173) % 1;

    const x = -54 + h1 * 108;
    const z = -42 + h2 * 88;

    // Excluir fuente central, iglesia sur y zonas interiores de edificios
    if (Math.hypot(x, z) < 9.2) continue;
    if (Math.abs(x) < 12 && z > 38) continue;
    if (Math.abs(x) > 22 && Math.abs(z - 18) < 12) continue;
    if (x > 22 && Math.abs(z + 18) < 11) continue;
    if (Math.abs(x) < 18 && z < -34) continue;
    if (Math.abs(x) > 48) continue;

    const variant = (i % 4) as 0 | 1 | 2 | 3;
    groups[variant].push({
      x,
      z,
      rotY: variant === 0 ? Math.floor(h3 * 4) * (Math.PI / 2) : h3 * Math.PI * 2,
      scale: variant === 0 ? 1.05 : 0.8 + h3 * 0.45,
    });
  }

  return groups;
}

const CITY_GROUND_DECAL_PLACEMENTS = buildCityGroundDecalPlacements();

function CityGroundSpriteDecalLayer({
  variant,
  timeOfDay,
  placements,
}: {
  variant: 0 | 1 | 2 | 3;
  timeOfDay: 0 | 1 | 2;
  placements: DecalPlacement[];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => getCityGroundDecalTexture(variant, timeOfDay), [variant, timeOfDay]);
  const material = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    return markMaterialAsShared(mat);
  }, [texture]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || placements.length === 0) return;
    placements.forEach((p, idx) => {
      dummy.position.set(p.x, 0.02 + variant * 0.002, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, p.rotY);
      dummy.scale.set(p.scale, p.scale, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [placements, dummy, variant]);

  if (placements.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[DECAL_PLANE_GEO, material, placements.length]}
      frustumCulled={true}
      renderOrder={3}
    />
  );
}

export interface CityFloorBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function CityFloor3D({
  extent = 270,
  bounds,
  sectionKey = 'all',
  campaignIndex = 0,
  timeOfDay = 0,
  fallbackMap,
  fallbackColor = '#52433d',
  onPointerDown,
}: {
  extent?: number;
  bounds?: CityFloorBounds;
  sectionKey?: string;
  campaignIndex?: number;
  timeOfDay?: 0 | 1 | 2;
  fallbackMap?: THREE.Texture;
  fallbackColor?: string;
  onPointerDown?: (e: any) => void;
}) {
  const floorMode = useFloorRenderMode();
  const [floorAsset, setFloorAsset] = useState<FloorMeshAsset | null>(() => cachedFloorAsset);

  useEffect(() => {
    if (floorMode !== '3D') return;
    let isMounted = true;
    loadFloorModel((asset) => {
      if (isMounted && asset) {
        setFloorAsset(asset);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [floorMode]);

  const tiles: TileTransform[] = useMemo(() => {
    if (floorMode !== '3D' || !floorAsset) return [];

    const isMobileDevice = isMobileOptimizationTarget();
    const targetTileSize = isMobileDevice ? 22.0 : 14.0;
    const scaleX = targetTileSize / floorAsset.baseWidth;
    const scaleZ = targetTileSize / floorAsset.baseDepth;
    const avgScale = (scaleX + scaleZ) / 2;

    const effectiveTileSize = targetTileSize;
    const halfExtent = extent / 2;
    const countX = Math.ceil(extent / effectiveTileSize);
    const countZ = Math.ceil(extent / effectiveTileSize);

    const startX = -halfExtent + effectiveTileSize / 2;
    const startZ = -halfExtent + effectiveTileSize / 2;

    const list: TileTransform[] = [];
    const halfTile = effectiveTileSize * 0.5;
    for (let ix = 0; ix < countX; ix++) {
      for (let iz = 0; iz < countZ; iz++) {
        const x = startX + ix * effectiveTileSize;
        const z = startZ + iz * effectiveTileSize;
        if (bounds) {
          if (
            x + halfTile < bounds.minX ||
            x - halfTile > bounds.maxX ||
            z + halfTile < bounds.minZ ||
            z - halfTile > bounds.maxZ
          ) {
            continue;
          }
        }
        list.push({
          pos: [x, -0.02, z],
          scale: [avgScale, avgScale, avgScale],
        });
      }
    }
    return list;
  }, [floorMode, floorAsset, extent, bounds]);

  const submeshes = useMemo(() => {
    if (floorMode !== '3D' || !floorAsset) return [];
    floorAsset.scene.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(floorAsset.scene.matrixWorld).invert();
    const list: Array<{
      id: string;
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      localMatrix: THREE.Matrix4;
    }> = [];
    let counter = 0;
    floorAsset.scene.traverse((child: any) => {
      if (child.isMesh && child.geometry && child.material) {
        const localMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, child.matrixWorld);
        list.push({
          id: `floor_mesh_${counter++}`,
          geometry: child.geometry,
          material: child.material,
          localMatrix,
        });
      }
    });
    return list;
  }, [floorMode, floorAsset]);

  const isMobile = isMobileOptimizationTarget();
  const hasInstancedFloor = floorMode === '3D' && tiles.length > 0 && submeshes.length > 0;

  const fallbackCenterX = bounds ? (bounds.minX + bounds.maxX) * 0.5 : 0;
  const fallbackCenterZ = bounds ? (bounds.minZ + bounds.maxZ) * 0.5 : 0;
  const fallbackW = bounds ? Math.max(20, bounds.maxX - bounds.minX) : extent;
  const fallbackD = bounds ? Math.max(20, bounds.maxZ - bounds.minZ) : extent;

  const spriteRepeatX = Math.max(6, Math.round(fallbackW / 6.5));
  const spriteRepeatY = Math.max(6, Math.round(fallbackD / 6.5));

  const cobbleSpriteTex = useMemo(
    () =>
      getCityCobbleFloorSpriteTexture(campaignIndex, timeOfDay, spriteRepeatX, spriteRepeatY),
    [campaignIndex, timeOfDay, spriteRepeatX, spriteRepeatY]
  );
  const boulevardRoadTex = useMemo(
    () => getCityRoadRunnerSpriteTexture(campaignIndex, timeOfDay, 2, 16),
    [campaignIndex, timeOfDay]
  );
  const sidePathRoadTex = useMemo(
    () => getCityRoadRunnerSpriteTexture(campaignIndex, timeOfDay, 1, 7),
    [campaignIndex, timeOfDay]
  );
  const plazaMedallionTex = useMemo(
    () => getCityPlazaMedallionSpriteTexture(timeOfDay),
    [timeOfDay]
  );

  if (floorMode === 'SPRITES') {
    return (
      <group>
        {/* Suelo principal empedrado HD-2D sin costuras */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[fallbackCenterX, 0, fallbackCenterZ]}
          receiveShadow={!isMobile}
          onPointerDown={onPointerDown}
        >
          <planeGeometry args={[fallbackW, fallbackD]} />
          <meshStandardMaterial
            color="#ffffff"
            map={cobbleSpriteTex}
            roughness={0.86}
            metalness={0.04}
          />
        </mesh>

        {/* Calzada principal Norte-Sur del Bulevar */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.008, -2]}
          onPointerDown={onPointerDown}
          renderOrder={1}
        >
          <planeGeometry args={[12.5, 102]} />
          <meshStandardMaterial
            color="#ffffff"
            map={boulevardRoadTex}
            roughness={0.82}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Senderos transversales hacia Tienda (-X, +Z), Taberna (+X, +Z) y Forja (+X, -Z) */}
        <mesh
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          position={[27.125, 0.007, 30.5]}
          onPointerDown={onPointerDown}
          renderOrder={1}
        >
          <planeGeometry args={[6.8, 41.75]} />
          <meshStandardMaterial
            color="#ffffff"
            map={sidePathRoadTex}
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <mesh
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          position={[-16.675, 0.007, 31]}
          onPointerDown={onPointerDown}
          renderOrder={1}
        >
          <planeGeometry args={[6.8, 20.85]} />
          <meshStandardMaterial
            color="#ffffff"
            map={sidePathRoadTex}
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-30.5, 0.007, 34]}
          onPointerDown={onPointerDown}
          renderOrder={1}
        >
          <planeGeometry args={[6.8, 12.8]} />
          <meshStandardMaterial
            color="#ffffff"
            map={sidePathRoadTex}
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <mesh
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          position={[28.125, 0.007, -3]}
          onPointerDown={onPointerDown}
          renderOrder={1}
        >
          <planeGeometry args={[6.8, 43.75]} />
          <meshStandardMaterial
            color="#ffffff"
            map={sidePathRoadTex}
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Gran Medallón Rúnico de la Plaza Central bajo la fuente */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.015, 0]}
          onPointerDown={onPointerDown}
          renderOrder={2}
        >
          <planeGeometry args={[17.5, 17.5]} />
          <meshStandardMaterial
            color="#ffffff"
            map={plazaMedallionTex}
            transparent
            alphaTest={0.08}
            roughness={0.76}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>

        {/* Sprites decorativos planos en el piso (runas, musgo, guijarros y hojas/brasas) */}
        {([0, 1, 2, 3] as const).map((variant) => (
          <CityGroundSpriteDecalLayer
            key={`city_decal_layer_${variant}_${timeOfDay}`}
            variant={variant}
            timeOfDay={timeOfDay}
            placements={CITY_GROUND_DECAL_PLACEMENTS[variant]}
          />
        ))}
      </group>
    );
  }

  return (
    <group>
      {!hasInstancedFloor && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[fallbackCenterX, 0, fallbackCenterZ]}
          receiveShadow={!isMobile}
          onPointerDown={onPointerDown}
        >
          <planeGeometry args={[fallbackW, fallbackD]} />
          <meshStandardMaterial
            color={fallbackColor}
            map={fallbackMap}
            roughness={0.8}
          />
        </mesh>
      )}

      {hasInstancedFloor &&
        submeshes.map((sub) => (
          <InstancedFloorSubmesh
            key={`${sub.id}_${sectionKey}_${tiles.length}`}
            geometry={sub.geometry}
            material={sub.material}
            localMatrix={sub.localMatrix}
            tiles={tiles}
            receiveShadow={!isMobile}
            onPointerDown={onPointerDown}
          />
        ))}
    </group>
  );
}
