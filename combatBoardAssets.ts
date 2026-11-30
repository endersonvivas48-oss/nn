import { useEffect, useState } from 'react';
import * as THREE from 'three';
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
import { mergeStaticCreatureParts } from './DetailedCreatures';
import {
  getBrushedMetalRoughnessMap,
  getClothWeaveBumpMap,
  getStoneGrainBumpMap,
  getContactShadowTexture,
  disposeCombatTransientTextures,
} from './battleTextures';
import {
  getDieFaceCanvasTexture,
  disposeDiceFaceTextures,
} from './proceduralDiceTextures';
import {
  markAsSharedAsset,
  markGeometryAsShared,
  markMaterialAsShared,
  disposeObject3DResources,
} from './ThreeSceneCleanup';
import { HEX_RADIUS } from './hexGrid';

const TABLERO_GLB_CANDIDATES = [
  `${MAIN_CDN}/tablero.glb`,
  `${MAIN_RAW}/tablero.glb`,
];

let cachedTableroGlb: THREE.Group | null = null;
let tableroLoadingPromise: Promise<THREE.Group | null> | null = null;
let tableroLoadSettled = false;
let tableroEpoch = 0;
let tableroAbortController: AbortController | null = null;

export function isCombatEnvironmentModelReady(): boolean {
  return cachedTableroGlb !== null;
}

export function isCombatEnvironmentLoadSettled(): boolean {
  return tableroLoadSettled && cachedTableroGlb !== null;
}

export function preloadCombatEnvironmentModel(): Promise<THREE.Group | null> {
  if (cachedTableroGlb) {
    tableroLoadSettled = true;
    return Promise.resolve(cachedTableroGlb);
  }
  if (tableroLoadingPromise) return tableroLoadingPromise;

  tableroLoadSettled = false;
  const loadEpoch = tableroEpoch;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  tableroAbortController = controller;

  const glbCacheKey = `glb_tablero_${isMobileOptimizationTarget() ? 'm' : 'd'}`;
  const effectiveUrls = getOrderedGlbUrlsForKey(TABLERO_GLB_CANDIDATES, glbCacheKey);

  let promise: Promise<THREE.Group | null> | null = null;
  promise = (async (): Promise<THREE.Group | null> => {
    for (const url of effectiveUrls) {
      if (loadEpoch !== tableroEpoch || controller?.signal.aborted) {
        return null;
      }
      try {
        const gltf = await loadGltfFromUrl(url, controller?.signal);

        if (loadEpoch !== tableroEpoch || controller?.signal.aborted) {
          if (gltf?.scene) disposeObject3DResources(gltf.scene, true);
          return null;
        }

        if (gltf && gltf.scene) {
          const rawScene = gltf.scene as THREE.Group;
          const scene = await optimizeGlbSceneAsync(rawScene, 'BOARD', {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          if (loadEpoch !== tableroEpoch || controller?.signal.aborted) {
            disposeObject3DResources(scene, true);
            if (scene !== rawScene) disposeObject3DResources(rawScene, true);
            return null;
          }

          markGlbUrlResult(glbCacheKey, url, true);

          scene.traverse((child: any) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m: any) => {
                if (m) m.roughness = Math.max(0.3, m.roughness ?? 0.5);
              });
            }
          });

          const rawBox = new THREE.Box3().setFromObject(scene);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          const rawCenter = rawBox.getCenter(new THREE.Vector3());

          scene.position.x = -rawCenter.x;
          scene.position.z = -rawCenter.z;

          const scaleFactor = 23.5 / Math.max(rawSize.x, rawSize.z);
          scene.scale.set(scaleFactor, scaleFactor, scaleFactor);

          const scaledBox = new THREE.Box3().setFromObject(scene);
          const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
          scene.position.x = -scaledCenter.x;
          scene.position.z = -scaledCenter.z;
          scene.position.y = -scaledBox.max.y - 0.25;

          markAsSharedAsset(scene);
          cachedTableroGlb = scene;
          tableroLoadSettled = true;
          return scene;
        }
      } catch (e) {
        if (loadEpoch !== tableroEpoch || isGlbLoadAbortError(e) || controller?.signal.aborted) {
          return null;
        }
        markGlbUrlResult(glbCacheKey, url, false);
      }
    }
    if (loadEpoch === tableroEpoch) {
      tableroLoadSettled = false;
    }
    return null;
  })().finally(() => {
    if (tableroLoadingPromise === promise) {
      tableroLoadingPromise = null;
    }
    if (tableroAbortController === controller) {
      tableroAbortController = null;
    }
  });

  tableroLoadingPromise = promise;
  return promise;
}

export function disposeCombatBoardAsset(force = false): void {
  if (!force) return;
  tableroEpoch += 1;
  if (tableroAbortController) {
    try {
      tableroAbortController.abort();
    } catch (_) {}
    tableroAbortController = null;
  }
  if (cachedTableroGlb) {
    disposeObject3DResources(cachedTableroGlb, true);
    cachedTableroGlb = null;
  }
  tableroLoadingPromise = null;
  tableroLoadSettled = false;
}

export function useTableroGlbModel() {
  const [model, setModel] = useState<THREE.Group | null>(cachedTableroGlb);

  useEffect(() => {
    if (cachedTableroGlb) {
      setModel(cachedTableroGlb);
      return;
    }

    let isMounted = true;
    preloadCombatEnvironmentModel()
      .then((res) => {
        if (isMounted && res) {
          setModel(res);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return { model };
}

export const actionRingGeometry = (() => {
  const geom = new THREE.RingGeometry(0.74, 0.86, 6);
  markGeometryAsShared(geom);
  return geom;
})();

function createKingRobeLatheGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.22),
    new THREE.Vector2(0.49, -0.22),
    new THREE.Vector2(0.42, -0.08),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.27, 0.34),
    new THREE.Vector2(0.01, 0.34),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return markGeometryAsShared(geo);
}

function createKingCuirassLatheGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.28),
    new THREE.Vector2(0.27, -0.26),
    new THREE.Vector2(0.24, -0.06),
    new THREE.Vector2(0.36, 0.14),
    new THREE.Vector2(0.37, 0.28),
    new THREE.Vector2(0.22, 0.38),
    new THREE.Vector2(0.01, 0.4),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return markGeometryAsShared(geo);
}

function createKingImperialCrownGeo(): THREE.BufferGeometry {
  const circletPts = [
    new THREE.Vector2(0.19, -0.04),
    new THREE.Vector2(0.215, -0.04),
    new THREE.Vector2(0.245, 0.07),
    new THREE.Vector2(0.215, 0.085),
    new THREE.Vector2(0.18, 0.05),
    new THREE.Vector2(0.185, -0.04),
  ];
  const rawCirclet = new THREE.LatheGeometry(circletPts, 20);
  const rawMainSpike = new THREE.ConeGeometry(0.055, 0.17, 6);
  const rawSideSpike = new THREE.ConeGeometry(0.042, 0.13, 6);

  const spikeParts = [0, 1, 2, 3, 4, 5].map((i) => {
    const ang = (i * Math.PI * 2) / 6;
    const isMajor = i % 2 === 0;
    return {
      geo: isMajor ? rawMainSpike : rawSideSpike,
      pos: [Math.sin(ang) * 0.215, isMajor ? 0.13 : 0.11, Math.cos(ang) * 0.215] as [
        number,
        number,
        number,
      ],
      rot: [0.12 * Math.cos(ang), 0, -0.12 * Math.sin(ang)] as [number, number, number],
    };
  });

  const merged = mergeStaticCreatureParts([{ geo: rawCirclet }, ...spikeParts]);
  rawCirclet.dispose();
  rawMainSpike.dispose();
  rawSideSpike.dispose();
  return merged;
}

function createKingCapeGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0);
  s.lineTo(0.24, 0);
  s.quadraticCurveTo(0.32, -0.45, 0.42, -0.98);
  s.lineTo(0, -1.04);
  s.lineTo(-0.42, -0.98);
  s.quadraticCurveTo(-0.32, -0.45, -0.24, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  geo.computeVertexNormals();
  return markGeometryAsShared(geo);
}

function createRoyalBladeGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0);
  s.lineTo(-0.052, 0.45);
  s.lineTo(-0.03, 0.68);
  s.lineTo(0, 0.82);
  s.lineTo(0.03, 0.68);
  s.lineTo(0.052, 0.45);
  s.lineTo(0.04, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.009);
  geo.computeVertexNormals();
  return markGeometryAsShared(geo);
}

function createKingSwordHiltGeo(): THREE.BufferGeometry {
  const guard = new THREE.CapsuleGeometry(0.028, 0.22, 6, 10);
  const grip = new THREE.CylinderGeometry(0.025, 0.028, 0.22, 8);
  const pommel = new THREE.SphereGeometry(0.044, 10, 10);
  const merged = mergeStaticCreatureParts([
    { geo: guard, pos: [0, -0.02, 0], rot: [0, 0, Math.PI / 2] },
    { geo: grip, pos: [0, -0.12, 0] },
    { geo: pommel, pos: [0, -0.24, 0] },
  ]);
  guard.dispose();
  grip.dispose();
  pommel.dispose();
  return merged;
}

export const unitPawnGeos = {
  hitbox: markGeometryAsShared(new THREE.CylinderGeometry(0.85, 0.85, 1.8, 12)),
  contactShadow: markGeometryAsShared(new THREE.PlaneGeometry(1.52, 1.52)),
  pedestal: markGeometryAsShared(new THREE.CylinderGeometry(0.55, 0.6, 0.12, 16)),
  kingRobe: createKingRobeLatheGeo(),
  kingTorso: createKingCuirassLatheGeo(),
  kingCape: createKingCapeGeo(),
  kingChestGem: markGeometryAsShared(new THREE.SphereGeometry(0.18, 14, 14)),
  kingHead: markGeometryAsShared(new THREE.SphereGeometry(0.22, 18, 18)),
  kingCrown: createKingImperialCrownGeo(),
  kingCrownGem: markGeometryAsShared(new THREE.SphereGeometry(0.055, 10, 10)),
  kingSwordBlade: createRoyalBladeGeo(),
  kingSwordHilt: createKingSwordHiltGeo(),
  arcaneShield: markGeometryAsShared(new THREE.SphereGeometry(1.25, 16, 16)),
  gravityRing: markGeometryAsShared(new THREE.TorusGeometry(1.45, 0.06, 8, 24)),
  sovereignHaloRing: markGeometryAsShared(new THREE.TorusGeometry(0.62, 0.036, 10, 32)),
  sovereignHaloFloorRing: markGeometryAsShared(new THREE.RingGeometry(0.76, 0.88, 28)),
  selectionDisc: markGeometryAsShared(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 24)),
  orbParticle: markGeometryAsShared(new THREE.SphereGeometry(0.09, 8, 8)),
  dieBox: markGeometryAsShared(new THREE.BoxGeometry(0.88, 0.88, 0.88)),
};

export const unitPawnMats = {
  invisibleHitbox: markMaterialAsShared(new THREE.MeshBasicMaterial({ visible: false })),
  contactShadow: markMaterialAsShared(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  ),
  pedestalMaster: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.65,
      roughness: 0.3,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.2,
    })
  ),
  pedestalJ1: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      metalness: 0.6,
      roughness: 0.32,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.15,
    })
  ),
  pedestalJ2: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      metalness: 0.6,
      roughness: 0.32,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.15,
    })
  ),
  kingRobeJ1: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.8,
      metalness: 0.15,
      bumpMap: getClothWeaveBumpMap(),
      bumpScale: 0.018,
    })
  ),
  kingRobeJ2: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#271b1d',
      roughness: 0.8,
      metalness: 0.15,
      bumpMap: getClothWeaveBumpMap(),
      bumpScale: 0.018,
    })
  ),
  kingCapeJ1: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#0369a1',
      roughness: 0.72,
      metalness: 0.15,
      bumpMap: getClothWeaveBumpMap(),
      bumpScale: 0.02,
      side: THREE.DoubleSide,
    })
  ),
  kingCapeJ2: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#881337',
      roughness: 0.72,
      metalness: 0.15,
      bumpMap: getClothWeaveBumpMap(),
      bumpScale: 0.02,
      side: THREE.DoubleSide,
    })
  ),
  kingTorsoJ1: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#0284c7',
      roughness: 0.34,
      metalness: 0.75,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.25,
    })
  ),
  kingTorsoJ2: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#be123c',
      roughness: 0.34,
      metalness: 0.75,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.25,
    })
  ),
  kingChestJ1: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.82,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.3,
    })
  ),
  kingChestJ2: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#e11d48',
      emissive: '#9f1239',
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.82,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.3,
    })
  ),
  kingSkin: markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#fed7aa', roughness: 0.7 })),
  kingCrown: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      metalness: 0.95,
      roughness: 0.18,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.35,
    })
  ),
  kingBladeSteel: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.94,
      roughness: 0.18,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.35,
    })
  ),
  arcaneShield: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.4,
      wireframe: true,
    })
  ),
  gravityRing: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#818cf8',
      emissive: '#6366f1',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.85,
    })
  ),
  selectionDisc: markMaterialAsShared(
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 })
  ),
};

const orbParticleMatCache = new Map<string, THREE.MeshStandardMaterial>();
export function getOrbParticleMat(color: string, emissive: string): THREE.MeshStandardMaterial {
  const key = `${color}|${emissive}`;
  let mat = orbParticleMatCache.get(key);
  if (!mat) {
    mat = markMaterialAsShared(
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 3.0 })
    );
    orbParticleMatCache.set(key, mat);
  }
  return mat;
}

const sovereignHaloMatCache = new Map<string, THREE.MeshStandardMaterial>();
export function getSovereignHaloMat(color: string): THREE.MeshStandardMaterial {
  const norm = color.toLowerCase();
  let mat = sovereignHaloMatCache.get(norm);
  if (!mat) {
    mat = markMaterialAsShared(
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.85,
        roughness: 0.18,
        metalness: 0.75,
        transparent: true,
        opacity: 0.9,
      })
    );
    sovereignHaloMatCache.set(norm, mat);
  }
  return mat;
}

function createHexPrismGeometry(radius = 0.88, height = 0.12) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();

  return new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: false,
  });
}

export const hexGridRingGeometry = markGeometryAsShared(
  new THREE.RingGeometry(HEX_RADIUS * 0.9, HEX_RADIUS * 0.96, 6)
);
export const hexTilePrismGeometry = markGeometryAsShared(
  createHexPrismGeometry(HEX_RADIUS * 0.94, 0.08)
);
export const hexGridLineMaterial = markMaterialAsShared(
  new THREE.MeshBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.45 })
);
export const targetImpactRingGeometry = markGeometryAsShared(new THREE.RingGeometry(0.7, 0.9, 16));
export const targetImpactRingMaterial = markMaterialAsShared(
  new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.8 })
);
export const floatingIndicatorSphereGeo = markGeometryAsShared(new THREE.SphereGeometry(0.24, 10, 10));
export const floatingIndicatorRingGeo = markGeometryAsShared(new THREE.RingGeometry(0.2, 0.6, 12));

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export type OrbVisualElementType =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'poison'
  | 'dark'
  | 'cosmic'
  | 'light'
  | 'wind'
  | 'earth'
  | 'metal'
  | 'arcane';

export function resolveOrbVisualEffect(o: { element?: string; name?: string; color?: string }): {
  type: OrbVisualElementType;
  color: string;
  emissive: string;
} {
  const el = `${o.element || ''} ${o.name || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    el.includes('fuego') ||
    el.includes('magma') ||
    el.includes('igneo') ||
    el.includes('ignea') ||
    el.includes('fenix') ||
    el.includes('llama')
  ) {
    return { type: 'fire', color: '#f97316', emissive: '#ea580c' };
  }
  if (el.includes('hielo') || el.includes('escarcha') || el.includes('glacial')) {
    return { type: 'ice', color: '#38bdf8', emissive: '#0284c7' };
  }
  if (
    el.includes('rayo') ||
    el.includes('trueno') ||
    el.includes('electr') ||
    el.includes('relampago') ||
    el.includes('chispa')
  ) {
    return { type: 'lightning', color: '#facc15', emissive: '#eab308' };
  }
  if (el.includes('venen') || el.includes('corrosivo') || el.includes('miasma') || el.includes('toxic')) {
    return { type: 'poison', color: '#4ade80', emissive: '#22c55e' };
  }
  if (
    el.includes('oscur') ||
    el.includes('sombra') ||
    el.includes('vampir') ||
    el.includes('abisal') ||
    el.includes('sangre')
  ) {
    return { type: 'dark', color: '#e11d48', emissive: '#9f1239' };
  }
  if (el.includes('cosmic') || el.includes('singular') || el.includes('astral')) {
    return { type: 'cosmic', color: '#c084fc', emissive: '#a855f7' };
  }
  if (el.includes('luz') || el.includes('solar') || el.includes('sagrad') || el.includes('gracia') || el.includes('alba')) {
    return { type: 'light', color: '#fde047', emissive: '#f59e0b' };
  }
  if (el.includes('viento') || el.includes('aire') || el.includes('cefiro')) {
    return { type: 'wind', color: '#2dd4bf', emissive: '#0d9488' };
  }
  if (el.includes('tierra') || el.includes('roca') || el.includes('diamante') || el.includes('granito') || el.includes('bastion')) {
    return { type: 'earth', color: '#84cc16', emissive: '#4d7c0f' };
  }
  if (el.includes('metal') || el.includes('acero') || el.includes('adamantio')) {
    return { type: 'metal', color: '#e2e8f0', emissive: '#94a3b8' };
  }
  return { type: 'arcane', color: '#38bdf8', emissive: '#0284c7' };
}

export const starFieldGeometry = (() => {
  const starCount = 350;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.85);
    const rad = 75 + Math.random() * 15;
    positions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = rad * Math.cos(phi) - 4;
    positions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  markGeometryAsShared(geom);
  return geom;
})();

export const fallbackBoardGeos = {
  upperDeck: markGeometryAsShared(new THREE.CylinderGeometry(7.7, 8.2, 0.52, 6)),
  lowerPlinth: markGeometryAsShared(new THREE.CylinderGeometry(9.2, 10.1, 0.9, 6)),
  runicRim: markGeometryAsShared(new THREE.TorusGeometry(8.05, 0.14, 8, 6)),
  outerRim: markGeometryAsShared(new THREE.TorusGeometry(9.35, 0.18, 8, 12)),
  pillar: markGeometryAsShared(new THREE.CylinderGeometry(0.42, 0.56, 1.55, 8)),
  pillarOrb: markGeometryAsShared(new THREE.OctahedronGeometry(0.32)),
};

export const fallbackBoardMats = {
  stoneDeck: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.72,
      metalness: 0.28,
      bumpMap: getStoneGrainBumpMap(),
      bumpScale: 0.03,
    })
  ),
  obsidianPlinth: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.82,
      metalness: 0.24,
      bumpMap: getStoneGrainBumpMap(),
      bumpScale: 0.035,
    })
  ),
  brassTrim: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#b45309',
      roughness: 0.32,
      metalness: 0.82,
      roughnessMap: getBrushedMetalRoughnessMap(),
      envMapIntensity: 1.25,
    })
  ),
  runeGlowDay: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    })
  ),
  runeGlowSunset: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f97316',
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  ),
  runeGlowNight: markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#c084fc',
      emissive: '#7c3aed',
      emissiveIntensity: 1.7,
      roughness: 0.25,
    })
  ),
};

export const arenaEnvGeos = {
  skyDome: markGeometryAsShared(new THREE.SphereGeometry(95, 32, 24)),
  horizonNebula: markGeometryAsShared(new THREE.CylinderGeometry(90, 92, 40, 32, 1, true)),
  abyssMist: markGeometryAsShared(new THREE.PlaneGeometry(140, 140)),
};

const realisticDieMaterialCache: Record<string, THREE.MeshStandardMaterial[]> = {};
const dieSparkMatCache = new Map<string, THREE.MeshStandardMaterial>();

export const rollingDiceGeos = {
  sparkNormal: markGeometryAsShared(new THREE.SphereGeometry(0.065, 8, 8)),
  sparkFire: markGeometryAsShared(new THREE.SphereGeometry(0.08, 8, 8)),
  shadowSide: markGeometryAsShared(new THREE.CircleGeometry(0.55, 16)),
  shadowCenter: markGeometryAsShared(new THREE.CircleGeometry(0.6, 16)),
  shockRing: markGeometryAsShared(new THREE.RingGeometry(0.8, 1.1, 24)),
  summonRing: markGeometryAsShared(new THREE.RingGeometry(2.2, 2.35, 32)),
};

export const rollingDiceMats = {
  shadowSide: markMaterialAsShared(
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.65 })
  ),
  shadowCenter: markMaterialAsShared(
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.7 })
  ),
  summonRing: markMaterialAsShared(
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 })
  ),
};

export function getDieSparkMat(color: string, emissive: string): THREE.MeshStandardMaterial {
  const key = `${color}|${emissive}`;
  let mat = dieSparkMatCache.get(key);
  if (!mat) {
    mat = markMaterialAsShared(
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 3.5,
        transparent: true,
        opacity: 0.9,
      })
    );
    dieSparkMatCache.set(key, mat);
  }
  return mat;
}

export function getCachedRealisticDieMaterials(
  theme: 'arcane' | 'gold' | 'crimson'
): THREE.MeshStandardMaterial[] {
  if (realisticDieMaterialCache[theme]) {
    return realisticDieMaterialCache[theme];
  }
  const facePips = [3, 4, 2, 5, 1, 6];
  const mats = facePips.map((pip) => {
    const tex = getDieFaceCanvasTexture(theme, pip);
    if (tex) {
      tex.userData = tex.userData || {};
      tex.userData.sharedAsset = true;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.35,
      metalness: 0.2,
    });
    mat.userData = mat.userData || {};
    mat.userData.sharedAsset = true;
    return mat;
  });
  realisticDieMaterialCache[theme] = mats;
  return mats;
}

export const spellVfxGeos = {
  rayo: markGeometryAsShared(new THREE.CylinderGeometry(0.18, 0.35, 8, 8)),
  escudo: markGeometryAsShared(new THREE.SphereGeometry(1.2, 16, 16)),
  gravedad: markGeometryAsShared(new THREE.TorusGeometry(1.9, 0.12, 10, 28)),
  defaultOrb: markGeometryAsShared(new THREE.OctahedronGeometry(0.8)),
};

/**
 * Libera texturas y materiales dinámicos transitorios de la escena de combate
 * (caras de dados, mapa rúnico hexagonal, materiales de chispas/aureolas/orbes y,
 * opcionalmente, el modelo `tablero.glb` en móviles o al regresar al título).
 */
export function disposeCombatTransientResources(options?: { disposeBoardGlb?: boolean }): void {
  Object.keys(realisticDieMaterialCache).forEach((themeKey) => {
    const mats = realisticDieMaterialCache[themeKey];
    if (Array.isArray(mats)) {
      mats.forEach((m) => {
        if (m && typeof m.dispose === 'function') {
          try {
            m.dispose();
          } catch (_) {}
        }
      });
    }
    delete realisticDieMaterialCache[themeKey];
  });

  orbParticleMatCache.forEach((m) => {
    try {
      m.dispose();
    } catch (_) {}
  });
  orbParticleMatCache.clear();

  sovereignHaloMatCache.forEach((m) => {
    try {
      m.dispose();
    } catch (_) {}
  });
  sovereignHaloMatCache.clear();

  dieSparkMatCache.forEach((m) => {
    try {
      m.dispose();
    } catch (_) {}
  });
  dieSparkMatCache.clear();

  disposeDiceFaceTextures();
  disposeCombatTransientTextures();

  if (options?.disposeBoardGlb) {
    disposeCombatBoardAsset(true);
  }
}
