import React, { useEffect, useState, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

/**
 * Construye una escena ligera de iluminación de estudio (equivalente a `RoomEnvironment`)
 * usando únicamente primitivas de `three`, compatible con Playground y `tsc --noEmit`.
 */
export function createStudioRoomEnvironment(): THREE.Scene {
  const scene = new THREE.Scene();

  const mainLight = new THREE.PointLight(0xffffff, 420, 28, 2);
  mainLight.position.set(4.184, 16.163, 4.062);
  scene.add(mainLight);

  const boxGeometry = new THREE.BoxGeometry();
  const roomMaterial = new THREE.MeshStandardMaterial({
    color: 0x000000,
    roughness: 0.85,
    side: THREE.BackSide,
  });
  const room = new THREE.Mesh(boxGeometry, roomMaterial);
  room.position.set(-0.757, 13.219, 0.717);
  room.scale.set(31.713, 28.305, 28.591);
  scene.add(room);

  const panelSpecs: Array<{
    color: [number, number, number];
    pos: [number, number, number];
    scale: [number, number, number];
  }> = [
    { color: [0.95, 0.95, 0.98], pos: [0, 12.8, 0], scale: [18, 0.2, 18] },
    { color: [1.0, 0.9, 0.78], pos: [-10.9, 5.2, 2.2], scale: [0.5, 6.2, 10.5] },
    { color: [0.76, 0.88, 1.0], pos: [11.2, 5.6, -2.0], scale: [0.5, 6.0, 10.5] },
    { color: [0.95, 0.95, 1.0], pos: [0.2, 5.4, 11.4], scale: [10.5, 5.2, 0.5] },
    { color: [0.72, 0.78, 0.92], pos: [-0.4, 4.8, -11.2], scale: [10.0, 4.6, 0.5] },
    { color: [0.48, 0.44, 0.4], pos: [0, -0.4, 0], scale: [24, 0.2, 24] },
  ];

  const panelGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const spec of panelSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.color[0] * 1.45, spec.color[1] * 1.45, spec.color[2] * 1.45),
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    mesh.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
    scene.add(mesh);
  }

  return scene;
}

/**
 * Crea un temporizador compatible con `THREE.Timer` (reemplazo moderno de `THREE.Clock`)
 * con respaldo seguro si el runtime no expone `THREE.Timer`.
 */
export class SceneTimer {
  private timer: any = null;
  private startMs = 0;
  private lastMs = 0;
  private elapsed = 0;
  private hasDeltaMode = false;

  constructor() {
    const ThreeAny = THREE as any;
    if (typeof ThreeAny.Timer === 'function') {
      this.timer = new ThreeAny.Timer();
    } else {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.startMs = now;
      this.lastMs = now;
    }
  }

  update(deltaSeconds?: number): number {
    if (typeof deltaSeconds === 'number' && Number.isFinite(deltaSeconds)) {
      this.hasDeltaMode = true;
      this.elapsed += Math.min(Math.max(0, deltaSeconds), 0.1);
      return this.elapsed;
    }
    if (this.timer && typeof this.timer.update === 'function') {
      this.timer.update();
      return typeof this.timer.getElapsed === 'function' ? this.timer.getElapsed() : 0;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.lastMs = now;
    return (now - this.startMs) * 0.001;
  }

  getElapsed(): number {
    if (this.hasDeltaMode) {
      return this.elapsed;
    }
    if (this.timer && typeof this.timer.getElapsed === 'function') {
      return this.timer.getElapsed();
    }
    return this.elapsed || ((this.lastMs - this.startMs) * 0.001);
  }

  dispose(): void {
    if (this.timer && typeof this.timer.dispose === 'function') {
      try {
        this.timer.dispose();
      } catch (_) {}
    }
    this.timer = null;
  }
}

export function useSceneTimer(): React.MutableRefObject<SceneTimer> {
  const timerRef = useRef<SceneTimer | null>(null);
  if (!timerRef.current) {
    timerRef.current = new SceneTimer();
  }

  useEffect(() => {
    if (!timerRef.current) {
      timerRef.current = new SceneTimer();
    }
    return () => {
      if (timerRef.current) {
        timerRef.current.dispose();
        timerRef.current = null;
      }
    };
  }, []);

  return timerRef as React.MutableRefObject<SceneTimer>;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'gradientMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

function isProtectedAsset(asset: any): boolean {
  return Boolean(asset?.userData?.sharedAsset || asset?.userData?.isGlobalCache);
}

function markSingleMaterialAsShared(mat: any): void {
  if (!mat) return;
  mat.userData = mat.userData || {};
  mat.userData.sharedAsset = true;

  MATERIAL_TEXTURE_KEYS.forEach((key) => {
    const tex = mat[key];
    if (tex) {
      tex.userData = tex.userData || {};
      tex.userData.sharedAsset = true;
    }
  });

  Object.keys(mat).forEach((key) => {
    const val = mat[key];
    if (val && typeof val === 'object' && val.isTexture) {
      val.userData = val.userData || {};
      val.userData.sharedAsset = true;
    }
  });
}

function disposeMaterialAndTextures(
  mat: any,
  disposedAssets: Set<any>,
  forceDispose = false
): void {
  if (!mat || (!forceDispose && isProtectedAsset(mat)) || disposedAssets.has(mat)) return;
  disposedAssets.add(mat);

  MATERIAL_TEXTURE_KEYS.forEach((key) => {
    const tex = mat[key];
    if (
      tex &&
      (forceDispose || !isProtectedAsset(tex)) &&
      !disposedAssets.has(tex) &&
      typeof tex.dispose === 'function'
    ) {
      disposedAssets.add(tex);
      try {
        if (typeof ImageBitmap !== 'undefined' && tex.image instanceof ImageBitmap) {
          tex.image.close();
        }
      } catch (_) {}
      try {
        tex.dispose();
      } catch (_) {}
    }
  });

  if (typeof mat.dispose === 'function') {
    try {
      mat.dispose();
    } catch (_) {}
  }
}

/**
 * Libera explícitamente las geometrías, materiales, texturas e ImageBitmaps propios de una jerarquía
 * Object3D pesada (usado en móvil al salir de la Ciudad o Combate para recuperar VRAM/RAM).
 * Por defecto respeta los activos compartidos (`sharedAsset` / `isGlobalCache`); usar `forceSharedCleanup = true`
 * únicamente cuando se purga deliberadamente la caché global completa.
 */
export function disposeObject3DResources(
  root: THREE.Object3D | null | undefined,
  forceSharedCleanup = false
): void {
  if (!root || typeof root.traverse !== 'function') return;
  const disposedAssets = new Set<any>();

  root.traverse((object: any) => {
    if (!forceSharedCleanup && isProtectedAsset(object)) {
      return;
    }

    if (
      object.geometry &&
      (forceSharedCleanup || !isProtectedAsset(object.geometry)) &&
      !disposedAssets.has(object.geometry) &&
      typeof object.geometry.dispose === 'function'
    ) {
      disposedAssets.add(object.geometry);
      try {
        object.geometry.dispose();
      } catch (_) {}
    }

    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((mat: any) => disposeMaterialAndTextures(mat, disposedAssets, forceSharedCleanup));
    }

    if (object.customDepthMaterial) {
      disposeMaterialAndTextures(object.customDepthMaterial, disposedAssets, forceSharedCleanup);
    }

    if (object.customDistanceMaterial) {
      disposeMaterialAndTextures(object.customDistanceMaterial, disposedAssets, forceSharedCleanup);
    }
  });
}

/**
 * Marca un Object3D / Group y toda su descendencia (nodos, geometrías, materiales y texturas)
 * como activo compartido de caché global para que ThreeSceneCleanup NUNCA los destruya en VRAM.
 */
export function markAsSharedAsset<T extends THREE.Object3D>(root: T): T {
  if (!root) return root;
  const obj = root as any;
  obj.userData = obj.userData || {};
  obj.userData.sharedAsset = true;

  if (typeof obj.traverse === 'function') {
    obj.traverse((child: any) => {
      child.userData = child.userData || {};
      child.userData.sharedAsset = true;

      if (child.geometry) {
        child.geometry.userData = child.geometry.userData || {};
        child.geometry.userData.sharedAsset = true;
      }

      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(markSingleMaterialAsShared);
      }

      if (child.customDepthMaterial) {
        markSingleMaterialAsShared(child.customDepthMaterial);
      }

      if (child.customDistanceMaterial) {
        markSingleMaterialAsShared(child.customDistanceMaterial);
      }
    });
  }

  return root;
}

/**
 * Marca una BufferGeometry compartida de módulo como protegida frente a dispose().
 */
export function markGeometryAsShared<T extends THREE.BufferGeometry>(geo: T): T {
  if (!geo) return geo;
  geo.userData = geo.userData || {};
  geo.userData.sharedAsset = true;
  return geo;
}

/**
 * Marca un Material compartido de módulo (y sus mapas de textura) como protegido frente a dispose().
 */
export function markMaterialAsShared<T extends THREE.Material>(mat: T): T {
  if (!mat) return mat;
  markSingleMaterialAsShared(mat);
  return mat;
}

/**
 * ThreeSceneCleanup
 * Componente de limpieza segura y estricta en useEffect para escenas 3D de Three.js / React Three Fiber:
 * 1. Recorre toda la jerarquía de la escena (scene.traverse) para liberar geometrías, materiales
 *    (incluidos customDepthMaterial y customDistanceMaterial) y texturas GPU.
 * 2. EXCLUSIÓN VITAL: Excluye de dispose() los recursos compartidos en caché global marcados con `userData.sharedAsset = true`
 *    o `userData.isGlobalCache = true` pertenecientes a modelos GLB o cachés reutilizables entre montajes.
 * 3. Libera las listas internas de renderizado (`gl.renderLists.dispose()`) para evitar referencias retenidas en VRAM.
 */
export const ThreeSceneCleanup: React.FC = () => {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    return () => {
      const disposedAssets = new Set<any>();

      // Liberación selectiva y segura de geometrías, materiales y mapas de texturas
      if (scene) {
        scene.traverse((object: any) => {
          // Si el objeto o su nodo están marcados como compartidos, no destruir su jerarquía
          if (isProtectedAsset(object)) {
            return;
          }

          if (
            object.geometry &&
            !isProtectedAsset(object.geometry) &&
            !disposedAssets.has(object.geometry) &&
            typeof object.geometry.dispose === 'function'
          ) {
            disposedAssets.add(object.geometry);
            try {
              object.geometry.dispose();
            } catch (_) {}
          }

          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((mat: any) => disposeMaterialAndTextures(mat, disposedAssets));
          }

          if (object.customDepthMaterial) {
            disposeMaterialAndTextures(object.customDepthMaterial, disposedAssets);
          }

          if (object.customDistanceMaterial) {
            disposeMaterialAndTextures(object.customDistanceMaterial, disposedAssets);
          }

          // Liberar buffers propios de InstancedMesh (instanceMatrix / instanceColor) sin tocar geometría/material compartidos
          if (object.isInstancedMesh && typeof object.dispose === 'function') {
            try {
              object.dispose();
            } catch (_) {}
          }
        });

        const bg: any = scene.background;
        if (bg && bg.isTexture && !isProtectedAsset(bg) && typeof bg.dispose === 'function') {
          try {
            bg.dispose();
          } catch (_) {}
        }
        scene.background = null;

        const env: any = scene.environment;
        if (env && env.isTexture && !isProtectedAsset(env) && typeof env.dispose === 'function') {
          try {
            env.dispose();
          } catch (_) {}
        }
        scene.environment = null;
      }

      // Vaciar las renderLists de Three.js para que no retengan referencias a mallas o materiales desmontados
      if (gl && (gl as any).renderLists && typeof (gl as any).renderLists.dispose === 'function') {
        try {
          (gl as any).renderLists.dispose();
        } catch (_) {}
      }
      if (gl && (gl as any).info && typeof (gl as any).info.reset === 'function') {
        try {
          (gl as any).info.reset();
        } catch (_) {}
      }
    };
  }, [gl, scene, camera]);

  return null;
};

/**
 * Hook reutilizable para registrar listeners de recuperación de contexto WebGL
 * (`webglcontextlost` / `webglcontextrestored`) en el `onCreated` de `<Canvas>`,
 * previniendo la pérdida permanente del contexto y limpiando los listeners al desmontar.
 */
export function useWebglContextRecovery() {
  const [isContextLost, setIsContextLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  const resetContextLost = useCallback(() => {
    setIsContextLost(false);
  }, []);

  const handleCanvasCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }

    setIsContextLost(false);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.84;

    const domElement = gl.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setIsContextLost(true);
      console.warn('WebGL context lost, awaiting auto-restore...');
    };
    const handleContextRestored = () => {
      setIsContextLost(false);
      try {
        if (typeof (gl as any).resetState === 'function') {
          (gl as any).resetState();
        }
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.84;
      } catch (_) {}
      console.info('WebGL context restored.');
    };

    domElement.addEventListener('webglcontextlost', handleContextLost, false);
    domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    cleanupRef.current = () => {
      domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
    };
  }, []);

  return { isContextLost, handleCanvasCreated, resetContextLost };
}

export default ThreeSceneCleanup;
