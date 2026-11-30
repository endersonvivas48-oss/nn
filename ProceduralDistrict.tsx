import React, { useMemo, useState, useEffect } from 'react';
import * as THREE from 'three';
import { Html } from './SafeHtml';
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
  getRepoGlbFilesAsync,
} from './gltfLoaderSingleton';
import {
  optimizeGlbSceneAsync,
  isMobileOptimizationTarget,
  isPreoptimizedMobileGlbUrl,
} from './glbRuntimeOptimizer';
import { mergeStaticGeometries } from './InstancedGlbGroup';

interface ProceduralDistrictProps {
  id: string;
  name: string;
  label: string;
  type: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN';
  position: [number, number, number];
  rotationY?: number;
  isModalActive?: boolean;
  isEditorMode?: boolean;
  onEditorSelect?: () => void;
  onEnterBuilding?: () => void;
}

// URLs de modelos 3D GLB oficiales
const DISTRICT_GLB_URLS: Record<string, string[]> = {
  TAVERN: [
    `${MAIN_CDN}/taverna.glb`,
    `${MAIN_RAW}/taverna.glb`,
    `${MAIN_CDN}/taberna.glb`,
    `${MAIN_RAW}/taberna.glb`,
    `${MAIN_CDN}/tavern.glb`,
    `${MAIN_RAW}/tavern.glb`,
  ],
  FORGE: [
    `${MAIN_CDN}/forja.glb`,
    `${MAIN_RAW}/forja.glb`,
    `${MAIN_CDN}/forge.glb`,
    `${MAIN_RAW}/forge.glb`,
  ],
  SHOP: [
    `${MAIN_CDN}/temd.glb`,
    `${MAIN_RAW}/temd.glb`,
    `${MAIN_CDN}/tienda.glb`,
    `${MAIN_RAW}/tienda.glb`,
  ],
  ARENA: [
    `${MAIN_CDN}/coli.glb`,
    `${MAIN_RAW}/coli.glb`,
    `${MAIN_CDN}/coliseo.glb`,
    `${MAIN_RAW}/coliseo.glb`,
  ],
};

const DISTRICT_DISCOVERY_TOKENS: Record<'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN', string[]> = {
  TAVERN: ['tavern', 'tabern', 'posada', 'meson'],
  FORGE: ['forja', 'forge', 'taller', 'herrer'],
  SHOP: ['temd', 'tienda', 'shop', 'bazar'],
  ARENA: ['coli', 'arena', 'coliseo'],
};

const DISTRICT_TARGET_SIZES: Record<string, number> = {
  TAVERN: 20.0,
  FORGE: 19.0,
  SHOP: 22.0,
  ARENA: 32.0,
};

const cachedGlbScenes: Record<string, THREE.Group | null> = {};
const glbLoadPromises: Record<string, Promise<THREE.Group | null> | null> = {};
const districtSettledMap: Record<string, boolean> = {};
const districtAttemptedMap: Record<string, boolean> = {};
const districtEpochs: Record<string, number> = {};
const districtAbortControllers: Record<string, AbortController | null> = {};

export function isDistrictGlbSettled(type: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'): boolean {
  return Boolean((districtSettledMap[type] && cachedGlbScenes[type]) || districtAttemptedMap[type]);
}

function getMeshTriangleCount(geom: THREE.BufferGeometry): number {
  const idx = geom.getIndex();
  if (idx) return Math.floor(idx.count / 3);
  const pos = geom.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function pruneOutlierMeshesAndVertices(rootScene: THREE.Group): void {
  rootScene.updateMatrixWorld(true);

  const meshEntries: Array<{
    mesh: THREE.Mesh;
    box: THREE.Box3;
    center: THREE.Vector3;
    size: THREE.Vector3;
    diag: number;
    tris: number;
  }> = [];

  rootScene.traverse((child: any) => {
    if (!child?.isMesh || !child.geometry) return;
    const pos = child.geometry.getAttribute?.('position');
    if (!pos || pos.count < 3) return;
    const box = new THREE.Box3().setFromObject(child);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const diag = size.length();
    if (!Number.isFinite(diag) || diag <= 1e-5) return;
    meshEntries.push({
      mesh: child as THREE.Mesh,
      box,
      center: box.getCenter(new THREE.Vector3()),
      size,
      diag,
      tris: Math.max(1, getMeshTriangleCount(child.geometry)),
    });
  });

  if (meshEntries.length === 0) return;

  // 1. Poda de sub-mallas atípicas pequeñas/desconectadas (p. ej. fragmentos o marcadores flotantes)
  if (meshEntries.length > 1) {
    const totalTris = meshEntries.reduce((acc, m) => acc + m.tris, 0);
    const maxTris = meshEntries.reduce((acc, m) => Math.max(acc, m.tris), 1);
    const anchor = [...meshEntries].sort(
      (a, b) => b.tris * Math.pow(b.diag, 0.75) - a.tris * Math.pow(a.diag, 0.75)
    )[0];

    const coreBox = anchor.box.clone();
    const expandedCore = anchor.box
      .clone()
      .expandByScalar(Math.max(anchor.diag * 0.75, 1e-3));

    const kept = new Set<THREE.Mesh>([anchor.mesh]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const entry of meshEntries) {
        if (kept.has(entry.mesh)) continue;
        const isSignificant = entry.tris >= maxTris * 0.14 || entry.diag >= anchor.diag * 0.45;
        if (expandedCore.intersectsBox(entry.box) || (isSignificant && entry.center.distanceTo(coreBox.getCenter(new THREE.Vector3())) <= anchor.diag * 1.65)) {
          kept.add(entry.mesh);
          coreBox.union(entry.box);
          expandedCore.copy(coreBox).expandByScalar(Math.max(coreBox.getSize(new THREE.Vector3()).length() * 0.65, 1e-3));
          changed = true;
        }
      }
    }

    for (const entry of meshEntries) {
      if (kept.has(entry.mesh)) continue;
      if (entry.tris < totalTris * 0.12 && !expandedCore.intersectsBox(entry.box)) {
        entry.mesh.visible = false;
        entry.mesh.removeFromParent();
      }
    }
  }

  // 2. Poda de triángulos/vértices atípicos aislados dentro de mallas fusionadas
  rootScene.updateMatrixWorld(true);
  const remainingMeshes: THREE.Mesh[] = [];
  rootScene.traverse((child: any) => {
    if (!child?.isMesh || !child.visible || !child.geometry) return;
    const pos = child.geometry.getAttribute?.('position');
    if (pos && pos.count >= 3) {
      remainingMeshes.push(child as THREE.Mesh);
    }
  });
  if (remainingMeshes.length === 0) return;

  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const tmpV = new THREE.Vector3();

  let totalVerts = 0;
  for (const m of remainingMeshes) {
    totalVerts += m.geometry.getAttribute('position').count;
  }
  const stride = Math.max(1, Math.floor(totalVerts / 18000));

  for (const m of remainingMeshes) {
    const pos = m.geometry.getAttribute('position');
    m.updateMatrixWorld(true);
    for (let i = 0; i < pos.count; i += stride) {
      tmpV.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld);
      if (Number.isFinite(tmpV.x) && Number.isFinite(tmpV.y) && Number.isFinite(tmpV.z)) {
        xs.push(tmpV.x);
        ys.push(tmpV.y);
        zs.push(tmpV.z);
      }
    }
  }

  if (xs.length < 24) return;
  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);
  zs.sort((a, b) => a - b);

  const q = (arr: number[], p: number) =>
    arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * p)))];

  const minX = xs[0];
  const maxX = xs[xs.length - 1];
  const p05X = q(xs, 0.05);
  const p95X = q(xs, 0.95);
  const spanX = Math.max(1e-4, p95X - p05X);

  const minY = ys[0];
  const maxY = ys[ys.length - 1];
  const p05Y = q(ys, 0.05);
  const p95Y = q(ys, 0.95);
  const spanY = Math.max(1e-4, p95Y - p05Y);

  const minZ = zs[0];
  const maxZ = zs[zs.length - 1];
  const p05Z = q(zs, 0.05);
  const p95Z = q(zs, 0.95);
  const spanZ = Math.max(1e-4, p95Z - p05Z);

  const trimLowX = p05X - minX > spanX * 0.75;
  const trimHighX = maxX - p95X > spanX * 0.75;
  const trimLowY = p05Y - minY > spanY * 0.65;
  const trimHighY = maxY - p95Y > spanY * 0.75;
  const trimLowZ = p05Z - minZ > spanZ * 0.75;
  const trimHighZ = maxZ - p95Z > spanZ * 0.75;

  if (!trimLowX && !trimHighX && !trimLowY && !trimHighY && !trimLowZ && !trimHighZ) {
    return;
  }

  const safeMinX = trimLowX ? p05X - spanX * 0.35 : -Infinity;
  const safeMaxX = trimHighX ? p95X + spanX * 0.35 : Infinity;
  const safeMinY = trimLowY ? p05Y - spanY * 0.25 : -Infinity;
  const safeMaxY = trimHighY ? p95Y + spanY * 0.35 : Infinity;
  const safeMinZ = trimLowZ ? p05Z - spanZ * 0.35 : -Infinity;
  const safeMaxZ = trimHighZ ? p95Z + spanZ * 0.35 : Infinity;

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();

  for (const m of remainingMeshes) {
    const geom = m.geometry;
    const pos = geom.getAttribute('position');
    if (!pos) continue;
    const idx = geom.getIndex();
    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    if (triCount === 0) continue;

    const keptIndices: number[] = [];
    let dropped = 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      vA.set(pos.getX(i0), pos.getY(i0), pos.getZ(i0)).applyMatrix4(m.matrixWorld);
      vB.set(pos.getX(i1), pos.getY(i1), pos.getZ(i1)).applyMatrix4(m.matrixWorld);
      vC.set(pos.getX(i2), pos.getY(i2), pos.getZ(i2)).applyMatrix4(m.matrixWorld);

      const cx = (vA.x + vB.x + vC.x) / 3;
      const cy = (vA.y + vB.y + vC.y) / 3;
      const cz = (vA.z + vB.z + vC.z) / 3;

      const inside =
        Number.isFinite(cx) &&
        Number.isFinite(cy) &&
        Number.isFinite(cz) &&
        cx >= safeMinX &&
        cx <= safeMaxX &&
        cy >= safeMinY &&
        cy <= safeMaxY &&
        cz >= safeMinZ &&
        cz <= safeMaxZ;

      if (inside) {
        keptIndices.push(i0, i1, i2);
      } else {
        dropped++;
      }
    }

    if (dropped > 0 && keptIndices.length >= 3 && dropped < triCount * 0.45) {
      const norm = geom.getAttribute('normal');
      const uv = geom.getAttribute('uv');
      const col = geom.getAttribute('color');
      const remap = new Map<number, number>();
      const outPos: number[] = [];
      const outNorm: number[] = [];
      const outUv: number[] = [];
      const outCol: number[] = [];
      const outIdx: number[] = [];

      for (const origIdx of keptIndices) {
        let mapped = remap.get(origIdx);
        if (mapped === undefined) {
          mapped = remap.size;
          remap.set(origIdx, mapped);
          outPos.push(pos.getX(origIdx), pos.getY(origIdx), pos.getZ(origIdx));
          if (norm) outNorm.push(norm.getX(origIdx), norm.getY(origIdx), norm.getZ(origIdx));
          if (uv) outUv.push(uv.getX(origIdx), uv.getY(origIdx));
          if (col) outCol.push(col.getX(origIdx), col.getY(origIdx), col.getZ(origIdx));
        }
        outIdx.push(mapped);
      }

      const nextGeom = new THREE.BufferGeometry();
      nextGeom.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
      if (norm) nextGeom.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
      else nextGeom.computeVertexNormals();
      if (uv) nextGeom.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
      if (col) nextGeom.setAttribute('color', new THREE.Float32BufferAttribute(outCol, 3));
      nextGeom.setIndex(outIdx);
      nextGeom.computeBoundingBox();
      nextGeom.computeBoundingSphere();
      m.geometry = nextGeom;
      if (!geom.userData?.sharedAsset && !geom.userData?.isGlobalCache) {
        try {
          geom.dispose();
        } catch (_) {}
      }
    }
  }
}

function buildSafeNormalizedDistrictWrapper(
  rawScene: THREE.Group,
  targetSize: number,
  type?: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'
): THREE.Group | null {
  const innerGroup = new THREE.Group();
  innerGroup.add(rawScene);
  pruneOutlierMeshesAndVertices(innerGroup);
  innerGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(innerGroup);
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const footprintMax = Math.max(size.x, size.z);
  const maxDim = Math.max(size.x, size.y, size.z);
  const normDim =
    type === 'TAVERN' && footprintMax > 0.01
      ? Math.max(footprintMax, size.y * 0.72)
      : maxDim;

  if (
    !Number.isFinite(normDim) ||
    normDim <= 0.001 ||
    !Number.isFinite(center.x) ||
    !Number.isFinite(box.min.y) ||
    !Number.isFinite(center.z)
  ) {
    return null;
  }

  const scale = targetSize / normDim;
  innerGroup.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
  innerGroup.scale.set(scale, scale, scale);
  const wrapper = new THREE.Group();
  wrapper.add(innerGroup);
  markAsSharedAsset(wrapper);
  return wrapper;
}

// Carga bajo demanda perezosa unificada (sin descargar modelos al importar el archivo)
export function loadDistrictGlbModel(type: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'): Promise<THREE.Group | null> {
  if (cachedGlbScenes[type]) {
    districtSettledMap[type] = true;
    districtAttemptedMap[type] = true;
    return Promise.resolve(cachedGlbScenes[type]);
  }
  if (glbLoadPromises[type]) {
    return glbLoadPromises[type]!;
  }

  const loadEpoch = districtEpochs[type] || 0;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  districtAbortControllers[type] = controller;

  const glbCacheKey = `glb_district_v2_${type}_${isMobileOptimizationTarget() ? 'm' : 'd'}`;
  const rawCandidateUrls = DISTRICT_GLB_URLS[type] || [];
  // En Android, para la Taberna priorizamos la versión canónica optimizada en runtime si el sufijo _mobile tuviera escala anómala
  const urls =
    type === 'TAVERN'
      ? getOrderedGlbUrlsForKey(rawCandidateUrls, glbCacheKey)
      : getOrderedGlbUrlsForKey(rawCandidateUrls, glbCacheKey);
  const targetSize = DISTRICT_TARGET_SIZES[type] || 32.0;

  const tryLoadFromUrlList = async (candidateUrls: string[]): Promise<THREE.Group | null> => {
    for (const url of candidateUrls) {
      if (loadEpoch !== (districtEpochs[type] || 0) || controller?.signal.aborted) {
        return null;
      }
      try {
        const gltf = await loadGltfFromUrl(url, controller?.signal);

        if (loadEpoch !== (districtEpochs[type] || 0) || controller?.signal.aborted) {
          if (gltf?.scene) disposeObject3DResources(gltf.scene, true);
          return null;
        }

        if (gltf && gltf.scene) {
          const rawScene = gltf.scene as THREE.Group;
          pruneOutlierMeshesAndVertices(rawScene);
          let root: THREE.Group = rawScene;
          try {
            const optimized = await optimizeGlbSceneAsync(rawScene, 'HERO_BUILDING', {
              preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
            });
            if (optimized && optimized.children.length > 0) {
              root = optimized;
            }
          } catch (_) {
            root = rawScene;
          }

          if (loadEpoch !== (districtEpochs[type] || 0) || controller?.signal.aborted) {
            disposeObject3DResources(root, true);
            if (root !== rawScene) disposeObject3DResources(rawScene, true);
            return null;
          }

          let wrapper = buildSafeNormalizedDistrictWrapper(root, targetSize, type);
          if (!wrapper && root !== rawScene) {
            disposeObject3DResources(root, true);
            wrapper = buildSafeNormalizedDistrictWrapper(rawScene, targetSize, type);
          }

          if (!wrapper) {
            disposeObject3DResources(rawScene, true);
            continue;
          }

          markGlbUrlResult(glbCacheKey, url, true);
          cachedGlbScenes[type] = wrapper;
          districtSettledMap[type] = true;
          districtAttemptedMap[type] = true;
          return wrapper;
        }
      } catch (err) {
        if (
          loadEpoch !== (districtEpochs[type] || 0) ||
          isGlbLoadAbortError(err) ||
          controller?.signal.aborted
        ) {
          return null;
        }
        markGlbUrlResult(glbCacheKey, url, false);
      }
    }
    return null;
  };

  let promise: Promise<THREE.Group | null> | null = null;
  promise = (async (): Promise<THREE.Group | null> => {
    const loadedPrimary = await tryLoadFromUrlList(urls);
    if (loadedPrimary) return loadedPrimary;
    if (loadEpoch !== (districtEpochs[type] || 0) || controller?.signal.aborted) {
      return null;
    }

    // Descubrimiento en vivo en el repositorio si las rutas canónicas fallaron (ej. cambio de nombre o subcarpeta)
    const repoGlbs = await getRepoGlbFilesAsync().catch(() => [] as string[]);
    if (loadEpoch !== (districtEpochs[type] || 0) || controller?.signal.aborted) {
      return null;
    }
    if (repoGlbs.length > 0) {
      const tokens = DISTRICT_DISCOVERY_TOKENS[type] || [];
      const seen = new Set(urls);
      const discoveredUrls: string[] = [];
      for (const relPath of repoGlbs) {
        const lower = relPath.toLowerCase();
        if (tokens.some((tok) => lower.includes(tok))) {
          const clean = relPath.replace(/^\/+/, '');
          for (const candidate of [`${MAIN_CDN}/${clean}`, `${MAIN_RAW}/${clean}`]) {
            if (!seen.has(candidate)) {
              seen.add(candidate);
              discoveredUrls.push(candidate);
            }
          }
        }
      }
      if (discoveredUrls.length > 0) {
        const loadedDiscovered = await tryLoadFromUrlList(
          getOrderedGlbUrlsForKey(discoveredUrls, glbCacheKey)
        );
        if (loadedDiscovered) return loadedDiscovered;
      }
    }

    if (loadEpoch === (districtEpochs[type] || 0)) {
      districtSettledMap[type] = false;
      districtAttemptedMap[type] = true;
    }
    return null;
  })().finally(() => {
    if (glbLoadPromises[type] === promise) {
      glbLoadPromises[type] = null;
    }
    if (districtAbortControllers[type] === controller) {
      districtAbortControllers[type] = null;
    }
  });

  glbLoadPromises[type] = promise;
  return promise;
}

export function disposeDistrictGlbAssets(): void {
  (['ARENA', 'SHOP', 'FORGE', 'TAVERN'] as const).forEach((type) => {
    districtEpochs[type] = (districtEpochs[type] || 0) + 1;
    const controller = districtAbortControllers[type];
    if (controller) {
      try {
        controller.abort();
      } catch (_) {}
      districtAbortControllers[type] = null;
    }
    const cached = cachedGlbScenes[type];
    if (cached) {
      disposeObject3DResources(cached, true);
    }
    cachedGlbScenes[type] = null;
    glbLoadPromises[type] = null;
    districtSettledMap[type] = false;
    districtAttemptedMap[type] = false;
  });
}

function useDistrictModel(type: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'): THREE.Group | null {
  const [model, setModel] = useState<THREE.Group | null>(() => cachedGlbScenes[type] || null);

  useEffect(() => {
    let isMounted = true;
    if (cachedGlbScenes[type]) {
      setModel(cachedGlbScenes[type]);
      return;
    }

    loadDistrictGlbModel(type).then((scene) => {
      if (isMounted && scene) {
        setModel(scene);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [type]);

  return model;
}

// Caché perezosa por tipo de distrito: se construye solo si un edificio necesita fallback mientras carga o tras fallo de CDN
const districtFallbackCache: Partial<Record<'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN', THREE.Group>> = {};

function getDistrictFallbackTemplate(type: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'): THREE.Group {
  const cached = districtFallbackCache[type];
  if (cached) return cached;

  const isMobile = isMobileOptimizationTarget();
  const group = new THREE.Group();

  const stoneMat = markMaterialAsShared(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 })
  );
  const goldMat = markMaterialAsShared(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.85, roughness: 0.25 })
  );

  if (type === 'ARENA') {
    const wallGeo = mergeStaticGeometries([
      { geometry: new THREE.CylinderGeometry(23.5, 25.0, 1.2, 16), position: [0, 0.6, 0] },
      { geometry: new THREE.CylinderGeometry(21.0, 22.0, 10.5, 16), position: [0, 6.45, 0] },
      { geometry: new THREE.TorusGeometry(21.4, 0.8, 6, 16), position: [0, 11.9, 0], rotation: [Math.PI / 2, 0, 0] },
      { geometry: new THREE.BoxGeometry(9.0, 9.5, 4.5), position: [0, 4.75, 20.5] },
    ]);
    const roofGeo = mergeStaticGeometries([
      { geometry: new THREE.CylinderGeometry(22.2, 22.5, 1.4, 16), position: [0, 12.7, 0] },
      { geometry: new THREE.ConeGeometry(4.5, 4.0, 8), position: [-9.0, 13.5, 18.0] },
      { geometry: new THREE.ConeGeometry(4.5, 4.0, 8), position: [9.0, 13.5, 18.0] },
    ]);
    const portalGeo = markGeometryAsShared(new THREE.BoxGeometry(4.6, 6.2, 1.2));
    portalGeo.translate(0, 3.1, 22.6);

    const roofMat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.6 }));
    const portalMat = markMaterialAsShared(
      new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#ef4444', emissiveIntensity: 0.35 })
    );

    [
      new THREE.Mesh(wallGeo, stoneMat),
      new THREE.Mesh(roofGeo, roofMat),
      new THREE.Mesh(portalGeo, portalMat),
    ].forEach((m) => {
      m.castShadow = !isMobile;
      m.receiveShadow = !isMobile;
      group.add(m);
    });
  } else {
    const isTavern = type === 'TAVERN';
    const isForge = type === 'FORGE';
    const w = type === 'SHOP' ? 24 : 21;
    const d = type === 'SHOP' ? 22 : 19;
    const h = type === 'SHOP' ? 10 : 8.5;
    const doorZ = isTavern ? -d / 2 - 0.3 : d / 2 + 0.3;

    const wallColor = isTavern ? '#78350f' : isForge ? '#334155' : '#3b2d54';
    const roofColor = isTavern ? '#92400e' : isForge ? '#0369a1' : '#581c87';

    const bodyGeo = mergeStaticGeometries([
      { geometry: new THREE.BoxGeometry(w + 2.2, 0.9, d + 2.2), position: [0, 0.45, 0] },
      { geometry: new THREE.BoxGeometry(w, h, d), position: [0, h / 2 + 0.9, 0] },
      { geometry: new THREE.CylinderGeometry(2.8, 3.0, h + 3.2, 10), position: [-w / 2 + 1.4, (h + 3.2) / 2, d / 2 - 1.4] },
      { geometry: new THREE.CylinderGeometry(2.8, 3.0, h + 3.2, 10), position: [w / 2 - 1.4, (h + 3.2) / 2, d / 2 - 1.4] },
    ]);
    const roofGeo = mergeStaticGeometries([
      {
        geometry: new THREE.ConeGeometry(Math.max(w, d) * 0.78, 6.8, 4),
        position: [0, h + 4.3, 0],
        rotation: [0, Math.PI / 4, 0],
      },
      { geometry: new THREE.ConeGeometry(3.3, 3.6, 10), position: [-w / 2 + 1.4, h + 5.0, d / 2 - 1.4] },
      { geometry: new THREE.ConeGeometry(3.3, 3.6, 10), position: [w / 2 - 1.4, h + 5.0, d / 2 - 1.4] },
    ]);
    const trimGeo = mergeStaticGeometries([
      { geometry: new THREE.BoxGeometry(3.8, 5.2, 0.8), position: [0, 3.0, doorZ] },
      { geometry: new THREE.SphereGeometry(0.65, 8, 8), position: [0, h + 7.9, 0] },
    ]);

    const bodyMat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82 }));
    const roofMat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 }));

    [
      new THREE.Mesh(bodyGeo, bodyMat),
      new THREE.Mesh(roofGeo, roofMat),
      new THREE.Mesh(trimGeo, goldMat),
    ].forEach((m) => {
      m.castShadow = !isMobile;
      m.receiveShadow = !isMobile;
      group.add(m);
    });
  }

  districtFallbackCache[type] = markAsSharedAsset(group);
  return districtFallbackCache[type]!;
}

const DISTRICT_DISPLAY_CONFIG: Record<
  'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN',
  {
    rotationY: number;
    labelPos: [number, number, number];
    isArena?: boolean;
  }
> = {
  TAVERN: { rotationY: Math.PI, labelPos: [0, 5.6, -7.5] },
  FORGE: { rotationY: -Math.PI / 2, labelPos: [0, 5.6, 7.5] },
  SHOP: { rotationY: Math.PI / 2, labelPos: [0, 6.2, 8.0] },
  ARENA: { rotationY: 0, labelPos: [0, 3.2, 13.5], isArena: true },
};

export function ProceduralDistrict({
  label,
  type,
  position,
  rotationY,
  isModalActive = false,
  isEditorMode = false,
  onEditorSelect,
  onEnterBuilding,
}: ProceduralDistrictProps) {
  const districtModel = useDistrictModel(type);
  const displayMesh = useMemo(() => {
    const src = districtModel || getDistrictFallbackTemplate(type);
    return src.clone(true);
  }, [districtModel, type]);

  const cfg = DISTRICT_DISPLAY_CONFIG[type];
  const effectiveRotY = typeof rotationY === 'number' ? rotationY : cfg.rotationY;

  return (
    <group
      position={position}
      rotation={[0, effectiveRotY, 0]}
      onPointerDown={(e) => {
        if (!isEditorMode || isModalActive || !onEditorSelect) return;
        e.stopPropagation();
        onEditorSelect();
      }}
    >
      <primitive object={displayMesh} />
      {!isModalActive && (
        <Html position={cfg.labelPos} center distanceFactor={22}>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (isEditorMode && onEditorSelect) {
                onEditorSelect();
                return;
              }
              if (onEnterBuilding) onEnterBuilding();
            }}
            className={
              cfg.isArena
                ? 'px-4 py-2 rounded-full bg-black/95 border-2 border-red-500 text-amber-300 font-serif font-black text-xs sm:text-sm whitespace-nowrap shadow-[0_0_25px_rgba(239,68,68,0.95)] hover:scale-105 active:scale-95 transition transform cursor-pointer pointer-events-auto flex items-center gap-1.5'
                : 'px-3.5 py-1.5 rounded-full bg-black/95 border-2 border-amber-400 text-amber-300 font-serif font-black text-xs sm:text-sm whitespace-nowrap shadow-[0_0_20px_rgba(245,158,11,0.9)] hover:scale-105 active:scale-95 transition transform cursor-pointer pointer-events-auto'
            }
          >
            {cfg.isArena && <span>⚔️</span>}
            <span>{label}</span>
          </button>
        </Html>
      )}
    </group>
  );
}
