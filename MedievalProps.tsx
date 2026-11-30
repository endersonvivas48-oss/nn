import React, { useMemo } from 'react';
import * as THREE from 'three';
import { markAsSharedAsset, markGeometryAsShared, markMaterialAsShared } from './ThreeSceneCleanup';
import { MAIN_CDN, MAIN_RAW } from './assetSources';
import { createSharedGlbAssetLoader, useSharedGlbAsset } from './gltfLoaderSingleton';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { InstancedGlbGroup, InstancedTransformItem, mergeStaticGeometries } from './InstancedGlbGroup';

// ========================================================
// GEOMETRÍAS Y MATERIALES COMPARTIDOS PARA PROPS Y ÁRBOLES
// ========================================================
const propGeos = {
  planterPot: markGeometryAsShared(new THREE.CylinderGeometry(0.55, 0.38, 0.9, 10)),
  planterRim: markGeometryAsShared(new THREE.CylinderGeometry(0.62, 0.55, 0.12, 10)),
  planterSoil: markGeometryAsShared(new THREE.CircleGeometry(0.5, 12)),
  planterFoliageMain: markGeometryAsShared(new THREE.DodecahedronGeometry(0.65, 1)),
  planterFoliageTop: markGeometryAsShared(new THREE.DodecahedronGeometry(0.55, 1)),
  planterFlower: markGeometryAsShared(new THREE.SphereGeometry(0.14, 6, 6)),
  oakTrunk: markGeometryAsShared(new THREE.CylinderGeometry(0.3, 0.55, 4.0, 8)),
  oakRoots: markGeometryAsShared(new THREE.CylinderGeometry(0.65, 0.9, 0.5, 7)),
  oakBranch: markGeometryAsShared(new THREE.CylinderGeometry(0.16, 0.26, 1.8, 6)),
  oakCanopyMain: markGeometryAsShared(new THREE.DodecahedronGeometry(2.0, 1)),
  oakCanopySide: markGeometryAsShared(new THREE.DodecahedronGeometry(1.8, 1)),
  oakCanopyTop: markGeometryAsShared(new THREE.DodecahedronGeometry(1.7, 1)),
  sack: markGeometryAsShared(new THREE.SphereGeometry(0.38, 8, 8)),
};

const propMats = {
  barrelWood: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.85 })),
  barrelIron: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.8, roughness: 0.4 })),
  crateWood: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#784e2d', roughness: 0.9 })),
  crateBrace: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#543319', roughness: 0.85 })),
  planterClay: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#7c3f1d', roughness: 0.88 })),
  planterRim: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#9a4d25', roughness: 0.85 })),
  planterSoil: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#2d1b0e', roughness: 0.95 })),
  planterLeafDark: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#2d6a2e', roughness: 0.85, flatShading: true })),
  planterLeafLight: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#3a8a3a', roughness: 0.85, flatShading: true })),
  oakBark: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.92 })),
  oakRoots: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#3b291c', roughness: 0.95 })),
  oakBranch: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.9 })),
  oakLeafDark: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#234a17', roughness: 0.8, flatShading: true })),
  oakLeafLight: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#3d7828', roughness: 0.8, flatShading: true })),
  sack: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.95 })),
};

const planterFlowerMatCache = new Map<string, THREE.MeshStandardMaterial>();
const oakTintMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getPlanterFlowerMat(flowerColor: string): THREE.MeshStandardMaterial {
  let mat = planterFlowerMatCache.get(flowerColor);
  if (!mat) {
    mat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: flowerColor, roughness: 0.5 }));
    planterFlowerMatCache.set(flowerColor, mat);
  }
  return mat;
}

function getOakTintMat(tint: string): THREE.MeshStandardMaterial {
  let mat = oakTintMatCache.get(tint);
  if (!mat) {
    mat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.8, flatShading: true }));
    oakTintMatCache.set(tint, mat);
  }
  return mat;
}

// URLs candidatas oficiales del modelo 3D GLB de cajas de provisiones (CDN primero)
const CRATES_GLB_URLS = [
  `${MAIN_CDN}/cajas.glb`,
  `${MAIN_RAW}/cajas.glb`,
  `${MAIN_CDN}/caja.glb`,
  `${MAIN_RAW}/caja.glb`,
];

// URLs candidatas oficiales del modelo 3D GLB de barriles (CDN primero)
const BARREL_GLB_URLS = [
  `${MAIN_CDN}/barrel.glb`,
  `${MAIN_RAW}/barrel.glb`,
  `${MAIN_CDN}/barril.glb`,
  `${MAIN_RAW}/barril.glb`,
];

// URLs candidatas oficiales del modelo 3D GLB de macetas / tiestos (CDN primero)
const POT_GLB_URLS = [
  `${MAIN_CDN}/pot-v1.glb`,
  `${MAIN_RAW}/pot-v1.glb`,
  `${MAIN_CDN}/pot.glb`,
  `${MAIN_RAW}/pot.glb`,
];

function normalizePropGlbScene(
  root: THREE.Group,
  targetSize: number,
  options?: { isPot?: boolean; minDimThreshold?: number }
): THREE.Group {
  const isMobile = isMobileOptimizationTarget();
  root.traverse((child: any) => {
    if (child.isMesh) {
      child.castShadow = !isMobile;
      child.receiveShadow = !isMobile;
      if (child.geometry) {
        if (typeof child.geometry.computeBoundingBox === 'function') {
          child.geometry.computeBoundingBox();
        }
        if (typeof child.geometry.computeBoundingSphere === 'function') {
          child.geometry.computeBoundingSphere();
        }
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat: any) => {
          if (!mat) return;
          mat.depthWrite = true;
          if (options?.isPot) {
            mat.transparent = false;
            mat.opacity = 1.0;
          }
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.needsUpdate = true;
          }
        });
      }
    }
  });

  if (options?.isPot) {
    root.updateMatrixWorld(true);
  }
  const bbox = new THREE.Box3().setFromObject(root);
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());

  const maxDim = Math.max(size.x, size.y, size.z);
  const threshold = options?.minDimThreshold ?? 0.05;
  const scale = maxDim > threshold ? targetSize / maxDim : 1.0;

  root.position.set(-center.x * scale, -bbox.min.y * scale, -center.z * scale);
  root.scale.set(scale, scale, scale);

  const wrapper = new THREE.Group();
  wrapper.add(root);
  return markAsSharedAsset(wrapper);
}

const cratesGlbLoader = createSharedGlbAssetLoader<THREE.Group>(
  CRATES_GLB_URLS,
  (root) => normalizePropGlbScene(root, 1.3),
  undefined,
  'PROP'
);

const barrelGlbLoader = createSharedGlbAssetLoader<THREE.Group>(
  BARREL_GLB_URLS,
  (root) => normalizePropGlbScene(root, 1.25),
  undefined,
  'PROP'
);

const potGlbLoader = createSharedGlbAssetLoader<THREE.Group>(
  POT_GLB_URLS,
  (root) => normalizePropGlbScene(root, 0.95, { isPot: true, minDimThreshold: 0.001 }),
  'MedievalProps',
  'PROP'
);

let cachedLowPolyBarrelTemplate: THREE.Group | null = null;
let cachedLowPolyCrateTemplate: THREE.Group | null = null;
let cachedSackTemplate: THREE.Group | null = null;
let cachedLowPolyPlanterTemplate: THREE.Group | null = null;
let cachedOakTreeTemplate: THREE.Group | null = null;

function getLowPolyPlanterTemplate(): THREE.Group {
  if (cachedLowPolyPlanterTemplate) return cachedLowPolyPlanterTemplate;
  const group = new THREE.Group();

  const clayGeo = mergeStaticGeometries([
    { geometry: new THREE.CylinderGeometry(0.55, 0.38, 0.9, 10), position: [0, 0.45, 0] },
    { geometry: new THREE.CylinderGeometry(0.62, 0.55, 0.12, 10), position: [0, 0.88, 0] },
  ]);
  group.add(new THREE.Mesh(clayGeo, propMats.planterClay));

  group.add(
    new THREE.Mesh(
      mergeStaticGeometries([
        {
          geometry: new THREE.CircleGeometry(0.5, 12),
          position: [0, 0.86, 0],
          rotation: [-Math.PI / 2, 0, 0],
        },
      ]),
      propMats.planterSoil
    )
  );

  group.add(
    new THREE.Mesh(
      mergeStaticGeometries([
        { geometry: new THREE.DodecahedronGeometry(0.65, 1), position: [0, 1.25, 0] },
        {
          geometry: new THREE.DodecahedronGeometry(0.55, 1),
          position: [0.2, 1.45, 0.1],
          scale: [0.7, 0.7, 0.7],
        },
      ]),
      propMats.planterLeafDark
    )
  );

  const flowersGeo = mergeStaticGeometries([
    { geometry: new THREE.SphereGeometry(0.14, 6, 6), position: [-0.25, 1.6, -0.05] },
    { geometry: new THREE.SphereGeometry(0.14, 6, 6), position: [0.2, 1.6, 0.1] },
    { geometry: new THREE.SphereGeometry(0.14, 6, 6), position: [0, 1.6, 0.25] },
  ]);
  const flowersMat = markMaterialAsShared(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
  );
  const flowersMesh = new THREE.Mesh(flowersGeo, flowersMat);
  flowersMesh.userData.tintSlot = 'flower';
  group.add(flowersMesh);

  cachedLowPolyPlanterTemplate = markAsSharedAsset(group);
  return cachedLowPolyPlanterTemplate;
}

function getOakTreeTemplate(): THREE.Group {
  if (cachedOakTreeTemplate) return cachedOakTreeTemplate;
  const group = new THREE.Group();

  const barkGeo = mergeStaticGeometries([
    { geometry: new THREE.CylinderGeometry(0.3, 0.55, 4.0, 8), position: [0, 2.0, 0] },
    { geometry: new THREE.CylinderGeometry(0.65, 0.9, 0.5, 7), position: [0, 0.25, 0] },
    {
      geometry: new THREE.CylinderGeometry(0.16, 0.26, 1.8, 6),
      position: [0.5, 3.4, 0],
      rotation: [0, 0, 0.45],
    },
    {
      geometry: new THREE.CylinderGeometry(0.16, 0.26, 1.8, 6),
      position: [-0.5, 3.3, 0],
      rotation: [0, 0, -0.45],
    },
  ]);
  group.add(new THREE.Mesh(barkGeo, propMats.oakBark));

  const mainCanopyGeo = mergeStaticGeometries([
    { geometry: new THREE.DodecahedronGeometry(2.0, 1), position: [0, 5.2, 0] },
  ]);
  const mainCanopyMat = markMaterialAsShared(
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true })
  );
  const mainCanopyMesh = new THREE.Mesh(mainCanopyGeo, mainCanopyMat);
  mainCanopyMesh.userData.tintSlot = 'canopy';
  group.add(mainCanopyMesh);

  const sideCanopyGeo = mergeStaticGeometries([
    {
      geometry: new THREE.DodecahedronGeometry(1.8, 1),
      position: [-1.4, 4.7, 0.3],
      scale: [0.85, 0.85, 0.85],
    },
    {
      geometry: new THREE.DodecahedronGeometry(1.8, 1),
      position: [1.4, 4.8, -0.3],
      scale: [0.85, 0.85, 0.85],
    },
  ]);
  group.add(new THREE.Mesh(sideCanopyGeo, propMats.oakLeafDark));

  const topCanopyGeo = mergeStaticGeometries([
    {
      geometry: new THREE.DodecahedronGeometry(1.7, 1),
      position: [0, 6.5, -0.2],
      scale: [0.85, 0.9, 0.85],
    },
  ]);
  group.add(new THREE.Mesh(topCanopyGeo, propMats.oakLeafLight));

  cachedOakTreeTemplate = markAsSharedAsset(group);
  return cachedOakTreeTemplate;
}

function getLowPolyBarrelTemplate(): THREE.Group {
  if (cachedLowPolyBarrelTemplate) return cachedLowPolyBarrelTemplate;
  const group = new THREE.Group();

  const woodGeo = mergeStaticGeometries([
    { geometry: new THREE.CylinderGeometry(0.42, 0.45, 1.25, 8), position: [0, 0.625, 0] },
    { geometry: new THREE.CylinderGeometry(0.51, 0.51, 0.48, 8), position: [0, 0.625, 0] },
  ]);
  group.add(new THREE.Mesh(woodGeo, propMats.barrelWood));

  const ironGeo = mergeStaticGeometries([
    { geometry: new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8), position: [0, 1.12, 0] },
    { geometry: new THREE.CylinderGeometry(0.52, 0.52, 0.08, 8), position: [0, 0.63, 0] },
    { geometry: new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8), position: [0, 0.14, 0] },
  ]);
  group.add(new THREE.Mesh(ironGeo, propMats.barrelIron));

  cachedLowPolyBarrelTemplate = markAsSharedAsset(group);
  return cachedLowPolyBarrelTemplate;
}

function getLowPolyCrateTemplate(): THREE.Group {
  if (cachedLowPolyCrateTemplate) return cachedLowPolyCrateTemplate;
  const group = new THREE.Group();

  const woodGeo = mergeStaticGeometries([
    { geometry: new THREE.BoxGeometry(1.0, 1.0, 1.0), position: [0, 0.5, 0] },
  ]);
  group.add(new THREE.Mesh(woodGeo, propMats.crateWood));

  const trimGeo = mergeStaticGeometries([
    { geometry: new THREE.BoxGeometry(1.04, 0.1, 1.04), position: [0, 0.94, 0] },
    { geometry: new THREE.BoxGeometry(1.04, 0.1, 1.04), position: [0, 0.06, 0] },
    { geometry: new THREE.BoxGeometry(1.15, 0.11, 0.04), position: [0, 0.5, 0.51], rotation: [0, 0, Math.PI / 4] },
    { geometry: new THREE.BoxGeometry(1.15, 0.11, 0.04), position: [0, 0.5, -0.51], rotation: [0, 0, -Math.PI / 4] },
  ]);
  group.add(new THREE.Mesh(trimGeo, propMats.crateBrace));

  cachedLowPolyCrateTemplate = markAsSharedAsset(group);
  return cachedLowPolyCrateTemplate;
}

function getSackTemplate(): THREE.Group {
  if (cachedSackTemplate) return cachedSackTemplate;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(propGeos.sack, propMats.sack));
  cachedSackTemplate = markAsSharedAsset(group);
  return cachedSackTemplate;
}

export function isCratesGlbSettled(): boolean {
  return cratesGlbLoader.isSettledOrAttempted();
}

export function isBarrelGlbSettled(): boolean {
  return barrelGlbLoader.isSettledOrAttempted();
}

export function isPotGlbSettled(): boolean {
  return potGlbLoader.isSettledOrAttempted();
}

export function isMedievalPropsGlbsSettled(): boolean {
  return (
    isCratesGlbSettled() &&
    isBarrelGlbSettled() &&
    isPotGlbSettled()
  );
}

export function preloadCratesGlb(): Promise<THREE.Group | null> {
  return cratesGlbLoader.load();
}

export function preloadBarrelGlb(): Promise<THREE.Group | null> {
  return barrelGlbLoader.load();
}

export function preloadPotGlb(): Promise<THREE.Group | null> {
  return potGlbLoader.load();
}

export function disposeMedievalPropsGlbAssets(): void {
  cratesGlbLoader.disposeCachedAsset();
  barrelGlbLoader.disposeCachedAsset();
  potGlbLoader.disposeCachedAsset();
}

/**
 * Hook para obtener la escena 3D oficial de cajas.glb
 */
export function useCratesGlbModel(disabled = false): THREE.Group | null {
  return useSharedGlbAsset(cratesGlbLoader, disabled);
}

/**
 * Hook para obtener la escena 3D oficial de barrel.glb
 */
export function useBarrelGlbModel(disabled = false): THREE.Group | null {
  return useSharedGlbAsset(barrelGlbLoader, disabled);
}

/**
 * Hook para obtener la escena 3D oficial de pot-v1.glb (maceta)
 */
export function usePotGlbModel(disabled = false): THREE.Group | null {
  return useSharedGlbAsset(potGlbLoader, disabled);
}

/**
 * Renderizador por lotes con InstancedMesh para todos los barriles de la ciudad.
 */
export function InstancedMedievalBarrels({
  instances,
}: {
  instances: InstancedTransformItem[];
}) {
  const isMobile = isMobileOptimizationTarget();
  const glbScene = useBarrelGlbModel(false);

  const activeTemplate = useMemo(() => {
    if (glbScene) return glbScene;
    return getLowPolyBarrelTemplate();
  }, [glbScene]);

  return (
    <InstancedGlbGroup
      template={activeTemplate}
      instances={instances}
      castShadow={!isMobile}
      receiveShadow={!isMobile}
    />
  );
}

/**
 * Renderizador por lotes con InstancedMesh para todas las cajas de provisiones de la ciudad.
 */
export function InstancedMedievalCrates({
  instances,
}: {
  instances: InstancedTransformItem[];
}) {
  const isMobile = isMobileOptimizationTarget();
  const glbScene = useCratesGlbModel(false);

  const activeTemplate = useMemo(() => {
    if (glbScene) return glbScene;
    return getLowPolyCrateTemplate();
  }, [glbScene]);

  return (
    <InstancedGlbGroup
      template={activeTemplate}
      instances={instances}
      castShadow={!isMobile}
      receiveShadow={!isMobile}
    />
  );
}

/**
 * Renderizador por lotes con InstancedMesh para los sacos de provisiones.
 */
export function InstancedProvisionSacks({
  instances,
}: {
  instances: InstancedTransformItem[];
}) {
  const isMobile = isMobileOptimizationTarget();
  const template = useMemo(() => getSackTemplate(), []);

  return (
    <InstancedGlbGroup
      template={template}
      instances={instances}
      castShadow={!isMobile}
      receiveShadow={false}
    />
  );
}

/**
 * Renderizador por lotes con InstancedMesh para todos los maceteros ornamentales (8 -> 1 lote).
 */
export function InstancedMedievalPlanters({
  instances,
}: {
  instances: InstancedTransformItem[];
}) {
  const isMobile = isMobileOptimizationTarget();
  const potGlb = usePotGlbModel(false);

  const activeTemplate = useMemo(() => {
    if (potGlb) return potGlb;
    return getLowPolyPlanterTemplate();
  }, [potGlb]);

  return (
    <InstancedGlbGroup
      template={activeTemplate}
      instances={instances}
      castShadow={!isMobile}
      receiveShadow={!isMobile}
    />
  );
}

/**
 * Renderizador por lotes con InstancedMesh para todos los robles medievales (64 draw calls -> 4).
 */
export function InstancedMedievalOakTrees({
  instances,
}: {
  instances: InstancedTransformItem[];
}) {
  const isMobile = isMobileOptimizationTarget();
  const template = useMemo(() => getOakTreeTemplate(), []);

  return (
    <InstancedGlbGroup
      template={template}
      instances={instances}
      castShadow={!isMobile}
      receiveShadow={!isMobile}
    />
  );
}

/**
 * Macetero ornamental con flores y follaje
 * Utiliza el modelo 3D GLB oficial 'pot-v1.glb' si está disponible,
 * o el fallback procedural detallado con flores.
 */
export function MedievalPlanter({
  position = [0, 0, 0],
  scale = 1.0,
  flowerColor = '#f59e0b',
}: {
  position?: [number, number, number];
  scale?: number;
  flowerColor?: string;
}) {
  const isMobile = isMobileOptimizationTarget();
  const potGlb = usePotGlbModel(false);

  const clonedPot = useMemo(() => {
    if (!potGlb) return null;
    return potGlb.clone(true);
  }, [potGlb]);

  const flowerMat = useMemo(() => getPlanterFlowerMat(flowerColor), [flowerColor]);

  return (
    <group position={position} scale={[scale, scale, scale]}>
      {clonedPot && <primitive object={clonedPot} />}

      {/* Maceta de base y follaje siempre presente o de respaldo */}
      {!clonedPot && (
        <group>
          {/* Maceta de terracota o piedra labrada */}
          <mesh geometry={propGeos.planterPot} material={propMats.planterClay} position={[0, 0.45, 0]} castShadow={!isMobile} receiveShadow={!isMobile} />
          <mesh geometry={propGeos.planterRim} material={propMats.planterRim} position={[0, 0.88, 0]} />
          {/* Tierra húmeda */}
          <mesh geometry={propGeos.planterSoil} material={propMats.planterSoil} position={[0, 0.86, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          {/* Follaje denso */}
          <mesh geometry={propGeos.planterFoliageMain} material={propMats.planterLeafDark} position={[0, 1.25, 0]} castShadow={!isMobile} />
          <mesh geometry={propGeos.planterFoliageTop} material={propMats.planterLeafLight} position={[0.2, 1.45, 0.1]} castShadow={!isMobile} scale={0.7} />
          {/* Flores coloridas */}
          {[-0.25, 0.2, 0].map((fx, idx) => (
            <mesh key={idx} geometry={propGeos.planterFlower} material={flowerMat} position={[fx, 1.6, idx * 0.15 - 0.05]} castShadow={!isMobile} />
          ))}
        </group>
      )}
    </group>
  );
}

/**
 * Árbol medieval estilizado (Roble / Broadleaf Tree)
 * Geometrías y materiales cacheados a nivel de módulo.
 */
export function MedievalOakTree({
  position = [0, 0, 0],
  scale = 1.0,
  tint = '#2e5c1e',
}: {
  position?: [number, number, number];
  scale?: number;
  tint?: string;
}) {
  const isMobile = isMobileOptimizationTarget();
  const canopyTintMat = useMemo(() => getOakTintMat(tint), [tint]);

  return (
    <group position={position} scale={[scale, scale, scale]}>
      {/* Tronco de roble estilizado */}
      <mesh geometry={propGeos.oakTrunk} material={propMats.oakBark} position={[0, 2.0, 0]} castShadow={!isMobile} receiveShadow={!isMobile} />
      {/* Raíces salientes en la base */}
      <mesh geometry={propGeos.oakRoots} material={propMats.oakRoots} position={[0, 0.25, 0]} receiveShadow={!isMobile} />
      {/* Ramas principales */}
      <mesh geometry={propGeos.oakBranch} material={propMats.oakBranch} position={[0.5, 3.4, 0]} rotation={[0, 0, 0.45]} castShadow={!isMobile} />
      <mesh geometry={propGeos.oakBranch} material={propMats.oakBranch} position={[-0.5, 3.3, 0]} rotation={[0, 0, -0.45]} castShadow={!isMobile} />
      {/* Copa escalonada con geometría dodecaédrica flatShading */}
      <group position={[0, 5.2, 0]}>
        <mesh geometry={propGeos.oakCanopyMain} material={canopyTintMat} position={[0, 0, 0]} castShadow={!isMobile} />
        <mesh geometry={propGeos.oakCanopySide} material={propMats.oakLeafDark} position={[-1.4, -0.5, 0.3]} scale={[0.85, 0.85, 0.85]} castShadow={!isMobile} />
        <mesh geometry={propGeos.oakCanopySide} material={propMats.oakLeafDark} position={[1.4, -0.4, -0.3]} scale={[0.85, 0.85, 0.85]} castShadow={!isMobile} />
        <mesh geometry={propGeos.oakCanopyTop} material={propMats.oakLeafLight} position={[0, 1.3, -0.2]} scale={[0.85, 0.9, 0.85]} castShadow={!isMobile} />
      </group>
    </group>
  );
}
