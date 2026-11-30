import React, { useEffect, useState, useMemo } from 'react';
import * as THREE from 'three';
import { Html } from './SafeHtml';
import {
  markAsSharedAsset,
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
import { mergeStaticGeometries } from './InstancedGlbGroup';

// URLs candidatas oficiales del modelo 3D GLB de la Capilla / Iglesia
const CHURCH_GLB_URLS = [
  `${MAIN_CDN}/iglesis.glb`,
  `${MAIN_RAW}/iglesis.glb`,
];

let cachedChurchScene: THREE.Group | null = null;
let isChurchLoading = false;
let hasChurchLoadSettled = false;
let hasChurchLoadAttempted = false;
let churchEpoch = 0;
let churchAbortController: AbortController | null = null;
const churchListeners: Array<(scene: THREE.Group | null) => void> = [];

export function isChurchGlbSettled(): boolean {
  return (hasChurchLoadSettled && cachedChurchScene !== null) || hasChurchLoadAttempted;
}

export function preloadChurchGlb(): Promise<THREE.Group | null> {
  if (cachedChurchScene) {
    hasChurchLoadSettled = true;
    return Promise.resolve(cachedChurchScene);
  }
  return new Promise((resolve) => {
    loadChurchModel((scene) => resolve(scene));
  });
}

function loadChurchModel(onLoaded: (scene: THREE.Group | null) => void) {
  if (cachedChurchScene) {
    hasChurchLoadSettled = true;
    onLoaded(cachedChurchScene);
    return;
  }

  churchListeners.push(onLoaded);
  if (isChurchLoading) return;
  isChurchLoading = true;

  const loadEpoch = churchEpoch;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  churchAbortController = controller;

  const glbCacheKey = `glb_church_${isMobileOptimizationTarget() ? 'm' : 'd'}`;
  const effectiveUrls = getOrderedGlbUrlsForKey(CHURCH_GLB_URLS, glbCacheKey);

  const flushListeners = (scene: THREE.Group | null) => {
    const pending = churchListeners.splice(0, churchListeners.length);
    pending.forEach((l) => l(scene));
  };

  const tryUrl = (idx: number) => {
    if (loadEpoch !== churchEpoch || controller?.signal.aborted) {
      if (churchAbortController === controller) churchAbortController = null;
      return;
    }

    if (idx >= effectiveUrls.length) {
      if (loadEpoch === churchEpoch) {
        isChurchLoading = false;
        hasChurchLoadSettled = false;
        if (!controller?.signal.aborted) {
          hasChurchLoadAttempted = true;
        }
        if (churchAbortController === controller) churchAbortController = null;
        flushListeners(null);
      }
      return;
    }

    const url = effectiveUrls[idx];
    loadGltfFromUrl(url, controller?.signal)
      .then(async (gltf) => {
        if (loadEpoch !== churchEpoch || controller?.signal.aborted) {
          if (gltf?.scene) disposeObject3DResources(gltf.scene, true);
          return;
        }
        if (gltf && gltf.scene) {
          const rawScene = gltf.scene as THREE.Group;
          const root = await optimizeGlbSceneAsync(rawScene, 'HERO_BUILDING', {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          if (loadEpoch !== churchEpoch || controller?.signal.aborted) {
            disposeObject3DResources(root, true);
            if (root !== rawScene) disposeObject3DResources(rawScene, true);
            return;
          }

          markGlbUrlResult(glbCacheKey, url, true);

          root.traverse((child: any) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((mat: any) => {
                if (mat && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) {
                  mat.roughness = Math.min(mat.roughness ?? 0.8, 0.85);
                  mat.metalness = Math.min(mat.metalness ?? 0.1, 0.15);
                }
              });
            }
          });

          const bbox = new THREE.Box3().setFromObject(root);
          const size = bbox.getSize(new THREE.Vector3());
          const center = bbox.getCenter(new THREE.Vector3());

          const maxDim = Math.max(size.x, size.y, size.z);
          const targetSize = 22.0;
          const scale = maxDim > 0.1 ? targetSize / maxDim : 1.0;

          root.position.set(-center.x * scale, -bbox.min.y * scale, -center.z * scale);
          root.scale.set(scale, scale, scale);
          root.rotation.set(0, Math.PI / 2, 0);

          const wrapper = new THREE.Group();
          wrapper.add(root);

          markAsSharedAsset(wrapper);

          cachedChurchScene = wrapper;
          isChurchLoading = false;
          hasChurchLoadSettled = true;
          hasChurchLoadAttempted = true;
          if (churchAbortController === controller) churchAbortController = null;
          flushListeners(cachedChurchScene);
        } else {
          tryUrl(idx + 1);
        }
      })
      .catch((err) => {
        if (loadEpoch !== churchEpoch || isGlbLoadAbortError(err) || controller?.signal.aborted) {
          return;
        }
        markGlbUrlResult(glbCacheKey, url, false);
        tryUrl(idx + 1);
      });
  };

  tryUrl(0);
}

export function disposeChurchGlbAsset(): void {
  churchEpoch += 1;
  if (churchAbortController) {
    try {
      churchAbortController.abort();
    } catch (_) {}
    churchAbortController = null;
  }
  if (cachedChurchScene) {
    disposeObject3DResources(cachedChurchScene, true);
    cachedChurchScene = null;
  }
  isChurchLoading = false;
  hasChurchLoadSettled = false;
  hasChurchLoadAttempted = false;
  const pending = churchListeners.splice(0, churchListeners.length);
  pending.forEach((l) => l(null));
}

interface MedievalChurchProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  isModalActive?: boolean;
  onBlessing?: () => void;
}

let cachedLowPolyChurchTemplate: THREE.Group | null = null;

function getLowPolyChurchTemplate(): THREE.Group {
  if (cachedLowPolyChurchTemplate) return cachedLowPolyChurchTemplate;

  const isMobile = isMobileOptimizationTarget();
  const group = new THREE.Group();

  const stoneGeo = mergeStaticGeometries([
    { geometry: new THREE.BoxGeometry(17.5, 0.8, 28.0), position: [0, 0.4, 0] },
    { geometry: new THREE.BoxGeometry(14.5, 11.0, 24.0), position: [0, 6.3, 0] },
    { geometry: new THREE.BoxGeometry(24.0, 9.5, 9.5), position: [0, 5.55, 1.5] },
    { geometry: new THREE.BoxGeometry(6.5, 19.0, 6.5), position: [0, 9.9, -9.5] },
  ]);
  const roofGeo = mergeStaticGeometries([
    { geometry: new THREE.CylinderGeometry(0.2, 10.6, 5.5, 4), position: [0, 14.5, 0], rotation: [0, Math.PI / 4, 0] },
    { geometry: new THREE.ConeGeometry(5.2, 7.5, 4), position: [0, 23.1, -9.5], rotation: [0, Math.PI / 4, 0] },
  ]);
  const portalGlowGeo = mergeStaticGeometries([
    { geometry: new THREE.BoxGeometry(4.2, 6.2, 0.8), position: [0, 3.5, -12.8] },
    { geometry: new THREE.OctahedronGeometry(0.95), position: [0, 27.6, -9.5] },
  ]);

  const stoneMat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 }));
  const roofMat = markMaterialAsShared(new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.6 }));
  const goldMat = markMaterialAsShared(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.55,
      metalness: 0.75,
      roughness: 0.25,
    })
  );

  [
    new THREE.Mesh(stoneGeo, stoneMat),
    new THREE.Mesh(roofGeo, roofMat),
    new THREE.Mesh(portalGlowGeo, goldMat),
  ].forEach((m) => {
    m.castShadow = !isMobile;
    m.receiveShadow = !isMobile;
    group.add(m);
  });

  cachedLowPolyChurchTemplate = markAsSharedAsset(group);
  return cachedLowPolyChurchTemplate;
}

export function MedievalChurch({
  position = [0, 0, 48],
  rotation = [0, 0, 0],
  isModalActive = false,
  onBlessing,
}: MedievalChurchProps) {
  const [model, setModel] = useState<THREE.Group | null>(() => cachedChurchScene);

  useEffect(() => {
    let isMounted = true;
    loadChurchModel((scene) => {
      if (isMounted && scene) {
        setModel(scene);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const instanceClone = useMemo(() => {
    const src = model || getLowPolyChurchTemplate();
    return src.clone(true);
  }, [model]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={instanceClone} />

      {/* Rótulo interactivo y cartel de la Capilla sobre la entrada frontal orientada hacia el bulevar */}
      {!isModalActive && (
        <Html position={[0, 5.4, -7.2]} center distanceFactor={22}>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (onBlessing) onBlessing();
            }}
            className="px-4 py-1.5 rounded-full bg-slate-950/95 border-2 border-amber-300 text-amber-300 font-serif font-black text-xs sm:text-sm whitespace-nowrap shadow-[0_0_25px_rgba(251,191,36,0.9)] hover:scale-105 active:scale-95 transition transform cursor-pointer pointer-events-auto flex items-center gap-1.5"
          >
            <span>⛪</span>
            <span>SANTUARIO Y CAPILLA ASTRAL</span>
          </button>
        </Html>
      )}
    </group>
  );
}
