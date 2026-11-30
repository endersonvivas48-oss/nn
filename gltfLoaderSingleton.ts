import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three-stdlib';
import { markAsSharedAsset, disposeObject3DResources } from './ThreeSceneCleanup';
import {
  getCachedVerifiedUrl,
  saveVerifiedUrl,
  invalidateVerifiedUrl,
  isUrlFailed,
  markUrlFailed,
} from './imageOptimizer';
import {
  optimizeGlbSceneAsync,
  GlbOptimizationProfile,
  resolveMobileGlbUrls,
  isPreoptimizedMobileGlbUrl,
  isMobileOptimizationTarget,
} from './glbRuntimeOptimizer';

const DRACO_LOCAL_DECODER_PATHS = ['./draco/', '/draco/'];
const DRACO_REMOTE_DECODER_MIRRORS = [
  'https://www.gstatic.com/draco/versioned/decoders/1.5.7/',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/',
];
const DRACO_CANONICAL_CACHE_BASE = 'https://torneo-campeones.local/draco/';
const DRACO_IDB_NAME = 'ddb_draco_decoders_v1';
const DRACO_IDB_STORE = 'decoders';
const DRACO_FILES = {
  wasmWrapper: 'draco_wasm_wrapper.js',
  wasmBinary: 'draco_decoder.wasm',
  jsFallback: 'draco_decoder.js',
} as const;
type DracoFileName = (typeof DRACO_FILES)[keyof typeof DRACO_FILES];

const DISK_CACHE_NAMES = ['torneo-campeones-disk-cache-v1', 'torneo-campeones-universal-v1'];
const PRIMARY_DISK_CACHE = 'torneo-campeones-disk-cache-v1';
const GLB_FETCH_TIMEOUT_MS = 28000;
const DRACO_FETCH_TIMEOUT_MS = 6000;

let cachedRepoGlbFiles: string[] | null = null;
let repoGlbFilesPromise: Promise<string[]> | null = null;

export async function getRepoGlbFilesAsync(): Promise<string[]> {
  if (cachedRepoGlbFiles !== null) return cachedRepoGlbFiles;
  if (repoGlbFilesPromise) return repoGlbFilesPromise;

  repoGlbFilesPromise = (async (): Promise<string[]> => {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = controller ? setTimeout(() => controller.abort(), 6500) : null;
      const res = await fetch(
        'https://api.github.com/repos/endersonvivas48-oss/main/git/trees/main?recursive=1',
        { mode: 'cors', cache: 'no-store', signal: controller?.signal }
      );
      if (tid) clearTimeout(tid);
      if (res.ok) {
        const json = (await res.json()) as { tree?: Array<{ path?: string; type?: string }> };
        if (Array.isArray(json.tree)) {
          const files = json.tree
            .filter((entry) => entry.type === 'blob' && entry.path && /\.glb$/i.test(entry.path))
            .map((entry) => entry.path!.replace(/^\/+/, ''));
          cachedRepoGlbFiles = files;
          return files;
        }
      }
    } catch (_) {}

    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = controller ? setTimeout(() => controller.abort(), 7000) : null;
      const res = await fetch(
        'https://data.jsdelivr.com/v1/packages/gh/endersonvivas48-oss/main@main/flat',
        { mode: 'cors', signal: controller?.signal }
      );
      if (tid) clearTimeout(tid);
      if (res.ok) {
        const json = (await res.json()) as { files?: Array<{ name?: string }> };
        if (Array.isArray(json.files)) {
          const files = json.files
            .map((f) => (f.name || '').replace(/^\/+/, ''))
            .filter((p) => p && /\.glb$/i.test(p));
          cachedRepoGlbFiles = files;
          return files;
        }
      }
    } catch (_) {}

    return [];
  })().finally(() => {
    repoGlbFilesPromise = null;
  });

  return repoGlbFilesPromise;
}

let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let dracoManager: THREE.LoadingManager | null = null;
let resolvedDracoDecoderPath = DRACO_LOCAL_DECODER_PATHS[0];
let activeDracoDecoderMode: 'wasm' | 'js' = 'wasm';
let dracoReadyPromise: Promise<'wasm' | 'js' | 'none'> | null = null;
const dracoBlobUrlMap = new Map<string, string>();

function getDracoLoadingManager(): THREE.LoadingManager {
  if (!dracoManager) {
    dracoManager = new THREE.LoadingManager();
    dracoManager.setURLModifier((requestedUrl: string) => {
      const cleanName = requestedUrl.split('/').pop()?.split('?')[0] || '';
      return dracoBlobUrlMap.get(cleanName) || requestedUrl;
    });
  }
  return dracoManager;
}

function createOrResetDracoLoader(mode: 'wasm' | 'js' = activeDracoDecoderMode): DRACOLoader {
  if (sharedDracoLoader) {
    try {
      sharedDracoLoader.dispose();
    } catch (_) {}
  }
  const workerLimit = isMobileOptimizationTarget() ? 1 : 2;
  const draco = new DRACOLoader(getDracoLoadingManager());
  draco.setDecoderPath(resolvedDracoDecoderPath);
  draco.setDecoderConfig({ type: mode });
  draco.setWorkerLimit(workerLimit);
  sharedDracoLoader = draco;
  activeDracoDecoderMode = mode;
  if (sharedGltfLoader) {
    sharedGltfLoader.setDRACOLoader(draco);
  }
  return draco;
}

function applyOptionalDecoders(loader: GLTFLoader): void {
  try {
    const rawDecoder: any = MeshoptDecoder;
    const dec = typeof rawDecoder === 'function' ? rawDecoder() : rawDecoder;
    if (dec && typeof dec === 'object' && 'supported' in dec) {
      loader.setMeshoptDecoder(dec);
    }
  } catch (_) {}
}

export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    const draco = createOrResetDracoLoader('wasm');
    sharedGltfLoader = new GLTFLoader();
    sharedGltfLoader.setDRACOLoader(draco);
    applyOptionalDecoders(sharedGltfLoader);
  }
  return sharedGltfLoader;
}

// Cola global serializada para evitar saturar sockets WiFi en móvil cuando varios componentes solicitan GLBs
let activeNetworkDownloads = 0;
const networkQueue: Array<() => void> = [];

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Aborted', 'AbortError');
  }
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

export function isGlbLoadAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

function acquireDownloadSlot(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  const maxConcurrent = isMobileOptimizationTarget() ? 1 : 2;
  if (activeNetworkDownloads < maxConcurrent) {
    activeNetworkDownloads += 1;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const entry = () => {
      if (settled) return;
      settled = true;
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
      if (signal?.aborted) {
        releaseDownloadSlot();
        reject(createAbortError());
        return;
      }
      activeNetworkDownloads += 1;
      resolve();
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      const idx = networkQueue.indexOf(entry);
      if (idx !== -1) networkQueue.splice(idx, 1);
      reject(createAbortError());
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    networkQueue.push(entry);
  });
}

function releaseDownloadSlot(): void {
  activeNetworkDownloads = Math.max(0, activeNetworkDownloads - 1);
  const next = networkQueue.shift();
  if (next) next();
}

const GLB_MAGIC_UINT32 = 0x46546c67; // 'glTF' en little-endian (0x67, 0x6C, 0x54, 0x46)

function isValidGlbBuffer(buffer: ArrayBuffer | null | undefined): buffer is ArrayBuffer {
  if (!buffer || buffer.byteLength < 12) return false;
  try {
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== GLB_MAGIC_UINT32) return false;
    const version = view.getUint32(4, true);
    if (version !== 1 && version !== 2) return false;
    const declaredLength = view.getUint32(8, true);
    if (declaredLength < 12 || declaredLength > buffer.byteLength) return false;
    return true;
  } catch (_) {
    return false;
  }
}

async function deleteUrlFromDiskCaches(url: string): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window) || !/^https?:\/\//i.test(url)) {
    return;
  }
  for (const cName of DISK_CACHE_NAMES) {
    try {
      const cache = await window.caches.open(cName);
      await cache.delete(url);
    } catch (_) {}
  }
}

async function readBufferFromDiskCache(url: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !('caches' in window) || !/^https?:\/\//i.test(url)) {
    return null;
  }
  try {
    for (const cName of DISK_CACHE_NAMES) {
      const cache = await window.caches.open(cName);
      const cachedResp = await cache.match(url);
      if (cachedResp && cachedResp.ok) {
        const contentType = (cachedResp.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          await cache.delete(url).catch(() => {});
          continue;
        }
        const buffer = await cachedResp.arrayBuffer();
        if (isValidGlbBuffer(buffer)) {
          return buffer;
        }
        // Limpiar entrada truncada, HTML o corrupta envenenada previamente
        await cache.delete(url).catch(() => {});
      }
    }
  } catch (_) {}
  return null;
}

async function fetchGlbBufferWithTimeout(url: string, externalSignal?: AbortSignal): Promise<ArrayBuffer> {
  if (externalSignal?.aborted) {
    throw createAbortError();
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: no network connection');
  }

  await acquireDownloadSlot(externalSignal);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => {
    controller?.abort();
  };
  if (externalSignal && controller) {
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), GLB_FETCH_TIMEOUT_MS)
    : null;

  try {
    if (externalSignal?.aborted) {
      throw createAbortError();
    }
    const response = await fetch(url, {
      mode: 'cors',
      cache: 'default',
      signal: controller ? controller.signal : undefined,
    });

    if (!response || !response.ok) {
      try {
        await response?.body?.cancel();
      } catch (_) {}
      throw new Error(`HTTP ${response?.status || 0} loading ${url}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml') ||
      contentType.includes('application/json')
    ) {
      try {
        await response.body?.cancel();
      } catch (_) {}
      throw new Error(`Invalid GLB Content-Type (${contentType}) from ${url}`);
    }

    const buffer = await response.arrayBuffer();
    if (externalSignal?.aborted) {
      throw createAbortError();
    }
    if (!isValidGlbBuffer(buffer)) {
      throw new Error(`Invalid or truncated GLB magic header from ${url}`);
    }

    // Guardar en CacheStorage únicamente si el buffer superó la validación de cabecera GLB
    if (typeof window !== 'undefined' && 'caches' in window && /^https?:\/\//i.test(url)) {
      try {
        const cache = await window.caches.open(PRIMARY_DISK_CACHE);
        await cache.put(
          url,
          new Response(buffer, {
            status: 200,
            headers: { 'Content-Type': 'model/gltf-binary' },
          })
        );
      } catch (_) {}
    }

    return buffer;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    if (externalSignal && controller) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
    releaseDownloadSlot();
  }
}

async function parseGlbBuffer(loader: GLTFLoader, buffer: ArrayBuffer): Promise<any> {
  return await new Promise<any>((resolve, reject) => {
    // Clonar un slice mínimo en caso de que el worker transfiera el buffer en retry JS fallback
    loader.parse(buffer.slice(0), '', resolve, reject);
  });
}

function disposeParsedGltfScene(gltf: any): void {
  if (gltf?.scene instanceof THREE.Object3D) {
    disposeObject3DResources(gltf.scene, true);
  }
}

function isValidDracoPayload(fileName: DracoFileName, buffer: ArrayBuffer): boolean {
  if (!buffer || buffer.byteLength < 64) return false;
  const bytes = new Uint8Array(buffer, 0, Math.min(64, buffer.byteLength));
  if (fileName.endsWith('.wasm')) {
    // Cabecera mágica WebAssembly: \0asm (0x00 0x61 0x73 0x6D)
    return bytes[0] === 0x00 && bytes[1] === 0x61 && bytes[2] === 0x73 && bytes[3] === 0x6d;
  }
  // Rechazar HTML/XML/JSON devueltos como fallback SPA con HTTP 200
  let i = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    i = 3;
  }
  while (i < bytes.length && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)) {
    i++;
  }
  if (i < bytes.length && (bytes[i] === 0x3c || bytes[i] === 0x7b)) {
    return false;
  }
  return true;
}

function getDracoMimeType(fileName: DracoFileName): string {
  return fileName.endsWith('.wasm') ? 'application/wasm' : 'application/javascript';
}

function registerDracoBlob(fileName: DracoFileName, buffer: ArrayBuffer): string {
  const prev = dracoBlobUrlMap.get(fileName);
  if (prev) return prev;
  const blob = new Blob([buffer], { type: getDracoMimeType(fileName) });
  const blobUrl = URL.createObjectURL(blob);
  dracoBlobUrlMap.set(fileName, blobUrl);
  return blobUrl;
}

function openDracoIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(db);
    };
    const timer = window.setTimeout(() => finish(null), 2000);
    try {
      const req = window.indexedDB.open(DRACO_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DRACO_IDB_STORE)) {
          db.createObjectStore(DRACO_IDB_STORE);
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        finish(req.result);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null);
      };
    } catch (_) {
      clearTimeout(timer);
      finish(null);
    }
  });
}

async function readDracoFileFromIdb(fileName: DracoFileName): Promise<ArrayBuffer | null> {
  const db = await openDracoIdb();
  if (!db) return null;
  try {
    return await new Promise<ArrayBuffer | null>((resolve) => {
      let settled = false;
      const finish = (buf: ArrayBuffer | null) => {
        if (settled) return;
        settled = true;
        try {
          db.close();
        } catch (_) {}
        resolve(buf);
      };
      try {
        const tx = db.transaction(DRACO_IDB_STORE, 'readonly');
        tx.onerror = () => finish(null);
        tx.onabort = () => finish(null);
        const req = tx.objectStore(DRACO_IDB_STORE).get(fileName);
        req.onsuccess = async () => {
          const val = req.result;
          if (val instanceof ArrayBuffer) {
            finish(isValidDracoPayload(fileName, val) ? val : null);
          } else if (val instanceof Blob) {
            try {
              const buf = await val.arrayBuffer();
              finish(isValidDracoPayload(fileName, buf) ? buf : null);
            } catch (_) {
              finish(null);
            }
          } else {
            finish(null);
          }
        };
        req.onerror = () => finish(null);
      } catch (_) {
        finish(null);
      }
    });
  } catch (_) {
    try {
      db.close();
    } catch (_) {}
    return null;
  }
}

async function writeDracoFileToIdb(fileName: DracoFileName, buffer: ArrayBuffer): Promise<void> {
  const db = await openDracoIdb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        try {
          db.close();
        } catch (_) {}
        resolve();
      };
      try {
        const tx = db.transaction(DRACO_IDB_STORE, 'readwrite');
        tx.oncomplete = () => finish();
        tx.onerror = () => finish();
        tx.onabort = () => finish();
        const blob = new Blob([buffer], { type: getDracoMimeType(fileName) });
        tx.objectStore(DRACO_IDB_STORE).put(blob, fileName);
      } catch (_) {
        finish();
      }
    });
  } catch (_) {
    try {
      db.close();
    } catch (_) {}
  }
}

async function readDracoFileFromLocalStorageCaches(fileName: DracoFileName): Promise<ArrayBuffer | null> {
  const candidateCacheKeys = [
    `${DRACO_CANONICAL_CACHE_BASE}${fileName}`,
    ...DRACO_REMOTE_DECODER_MIRRORS.map((base) => `${base}${fileName}`),
  ];
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      for (const cName of DISK_CACHE_NAMES) {
        const cache = await window.caches.open(cName);
        for (const keyUrl of candidateCacheKeys) {
          const match = await cache.match(keyUrl);
          if (match && match.ok) {
            const buf = await match.arrayBuffer();
            if (isValidDracoPayload(fileName, buf)) {
              return buf;
            }
            await cache.delete(keyUrl).catch(() => {});
          }
        }
      }
    } catch (_) {}
  }
  return await readDracoFileFromIdb(fileName);
}

async function persistDracoFileLocally(fileName: DracoFileName, buffer: ArrayBuffer): Promise<void> {
  const canonicalUrl = `${DRACO_CANONICAL_CACHE_BASE}${fileName}`;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(PRIMARY_DISK_CACHE);
      await cache.put(
        canonicalUrl,
        new Response(buffer, {
          status: 200,
          headers: { 'Content-Type': getDracoMimeType(fileName) },
        })
      );
    } catch (_) {}
  }
  await writeDracoFileToIdb(fileName, buffer);
}

async function fetchDracoFileFromBase(
  basePath: string,
  fileName: DracoFileName,
  signal?: AbortSignal,
  timeoutMs = DRACO_FETCH_TIMEOUT_MS
): Promise<ArrayBuffer | null> {
  if (signal?.aborted) return null;
  const fullUrl = `${basePath}${fileName}`;
  const isLocal = !/^https?:\/\//i.test(basePath);
  if (!isLocal && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onAbort = () => controller?.abort();
  if (signal && controller) {
    signal.addEventListener('abort', onAbort, { once: true });
  }
  const timerId = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(fullUrl, {
      mode: isLocal ? 'same-origin' : 'cors',
      cache: 'default',
      signal: controller ? controller.signal : undefined,
    });
    if (!res || !res.ok) {
      try {
        await res?.body?.cancel();
      } catch (_) {}
      return null;
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/xhtml') || ct.includes('application/json')) {
      try {
        await res.body?.cancel();
      } catch (_) {}
      return null;
    }
    const buf = await res.arrayBuffer();
    if (!isValidDracoPayload(fileName, buf)) {
      return null;
    }
    return buf;
  } catch (_) {
    return null;
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    if (signal && controller) {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

async function hydrateOrFetchDracoFile(
  fileName: DracoFileName,
  signal?: AbortSignal
): Promise<boolean> {
  if (dracoBlobUrlMap.has(fileName)) return true;

  const cached = await readDracoFileFromLocalStorageCaches(fileName);
  if (cached) {
    registerDracoBlob(fileName, cached);
    return true;
  }

  // 1. Probar rutas locales auto-hospedadas (`./draco/` o `/draco/` de `public/draco/`)
  for (const localBase of DRACO_LOCAL_DECODER_PATHS) {
    const buf = await fetchDracoFileFromBase(localBase, fileName, signal, 2200);
    if (buf) {
      resolvedDracoDecoderPath = localBase;
      registerDracoBlob(fileName, buf);
      await persistDracoFileLocally(fileName, buf);
      return true;
    }
  }

  // 2. Fallback a espejos CDN y persistencia inmediata en CacheStorage + IndexedDB para modo offline
  for (const remoteBase of DRACO_REMOTE_DECODER_MIRRORS) {
    const buf = await fetchDracoFileFromBase(remoteBase, fileName, signal, DRACO_FETCH_TIMEOUT_MS);
    if (buf) {
      registerDracoBlob(fileName, buf);
      await persistDracoFileLocally(fileName, buf);
      return true;
    }
  }

  return false;
}

/**
 * Garantiza que los decoders Draco (WASM/JS) estén disponibles en memoria/caché local
 * (`public/draco/`, CacheStorage o IndexedDB) para parsear GLBs comprimidos incluso offline.
 */
export async function ensureDracoDecodersReady(): Promise<'wasm' | 'js' | 'none'> {
  if (
    dracoBlobUrlMap.has(DRACO_FILES.wasmWrapper) &&
    dracoBlobUrlMap.has(DRACO_FILES.wasmBinary)
  ) {
    return 'wasm';
  }
  if (dracoReadyPromise) {
    return dracoReadyPromise;
  }

  let promise: Promise<'wasm' | 'js' | 'none'> | null = null;
  promise = (async (): Promise<'wasm' | 'js' | 'none'> => {
    const [hasWrapper, hasWasm] = await Promise.all([
      hydrateOrFetchDracoFile(DRACO_FILES.wasmWrapper),
      hydrateOrFetchDracoFile(DRACO_FILES.wasmBinary),
    ]);
    if (hasWrapper && hasWasm) {
      resolvedDracoDecoderPath = DRACO_CANONICAL_CACHE_BASE;
      if (sharedDracoLoader && activeDracoDecoderMode !== 'wasm') {
        createOrResetDracoLoader('wasm');
      } else if (sharedDracoLoader) {
        sharedDracoLoader.setDecoderPath(resolvedDracoDecoderPath);
      }
      // Pre-cachear también el fallback JS en segundo plano si estamos online
      void hydrateOrFetchDracoFile(DRACO_FILES.jsFallback).catch(() => {});
      return 'wasm';
    }

    const hasJsFallback = await hydrateOrFetchDracoFile(DRACO_FILES.jsFallback);
    if (hasJsFallback) {
      resolvedDracoDecoderPath = DRACO_CANONICAL_CACHE_BASE;
      createOrResetDracoLoader('js');
      return 'js';
    }

    return 'none';
  })().finally(() => {
    if (dracoReadyPromise === promise) {
      dracoReadyPromise = null;
    }
  });

  dracoReadyPromise = promise;
  return promise;
}

/**
 * Descarga y persiste explícitamente los decoders Draco en disco (CacheStorage + IndexedDB).
 */
export async function cacheDracoDecodersToDisk(signal?: AbortSignal): Promise<boolean> {
  const results = await Promise.all([
    hydrateOrFetchDracoFile(DRACO_FILES.wasmWrapper, signal),
    hydrateOrFetchDracoFile(DRACO_FILES.wasmBinary, signal),
    hydrateOrFetchDracoFile(DRACO_FILES.jsFallback, signal),
  ]);
  return (results[0] && results[1]) || results[2];
}

export async function clearDracoDecodersCache(): Promise<void> {
  dracoReadyPromise = null;
  dracoBlobUrlMap.forEach((blobUrl) => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch (_) {}
  });
  dracoBlobUrlMap.clear();
  if (typeof window !== 'undefined' && window.indexedDB) {
    try {
      window.indexedDB.deleteDatabase(DRACO_IDB_NAME);
    } catch (_) {}
  }
  if (sharedDracoLoader) {
    createOrResetDracoLoader('wasm');
  }
}

async function parseGlbWithDracoFallback(
  loader: GLTFLoader,
  buffer: ArrayBuffer,
  signal?: AbortSignal
): Promise<{ parsed: any; decoderMode: 'wasm' | 'js' | 'none' }> {
  const decoderMode = await ensureDracoDecodersReady();
  if (signal?.aborted) {
    throw createAbortError();
  }
  try {
    const parsed = await parseGlbBuffer(loader, buffer);
    return { parsed, decoderMode };
  } catch (err) {
    if (isGlbLoadAbortError(err) || signal?.aborted) {
      throw err;
    }
    // Si falló WASM (o un decoderPending cacheado previamente), intentar fallback JS con DRACOLoader limpio
    const hasJs = await hydrateOrFetchDracoFile(DRACO_FILES.jsFallback, signal);
    if (hasJs) {
      createOrResetDracoLoader('js');
      const parsed = await parseGlbBuffer(loader, buffer);
      return { parsed, decoderMode: 'js' };
    }
    createOrResetDracoLoader(activeDracoDecoderMode);
    throw err;
  }
}

/**
 * Carga un archivo GLB usando CacheStorage en disco primero (con validación de cabecera mágica),
 * o descarga HTTP acotada por timeout en cola serializada (1 a la vez en móvil para no saturar WiFi),
 * purgando automáticamente entradas corruptas si falla el parseo.
 */
export async function loadGltfFromUrl(url: string, signal?: AbortSignal): Promise<any> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  const primaryLoader = getSharedGltfLoader();
  const cachedBuffer = await readBufferFromDiskCache(url);
  if (signal?.aborted) {
    throw createAbortError();
  }

  if (cachedBuffer) {
    try {
      const { parsed } = await parseGlbWithDracoFallback(primaryLoader, cachedBuffer, signal);
      if (signal?.aborted) {
        disposeParsedGltfScene(parsed);
        throw createAbortError();
      }
      return parsed;
    } catch (err) {
      if (isGlbLoadAbortError(err) || signal?.aborted) {
        throw err;
      }
      // Si el buffer cacheado falló al parsearse y tenemos decoder/red, purgar caché corrupta y reintentar por red
      const hasDecoderAvailable =
        dracoBlobUrlMap.has(DRACO_FILES.wasmBinary) || dracoBlobUrlMap.has(DRACO_FILES.jsFallback);
      if (hasDecoderAvailable && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        await deleteUrlFromDiskCaches(url);
      } else {
        throw err;
      }
    }
  }

  const networkBuffer = await fetchGlbBufferWithTimeout(url, signal);
  if (signal?.aborted) {
    throw createAbortError();
  }
  try {
    const { parsed } = await parseGlbWithDracoFallback(primaryLoader, networkBuffer, signal);
    if (signal?.aborted) {
      disposeParsedGltfScene(parsed);
      throw createAbortError();
    }
    return parsed;
  } catch (err) {
    if (isGlbLoadAbortError(err) || signal?.aborted) {
      throw err;
    }
    await deleteUrlFromDiskCaches(url);
    throw err;
  }
}

export interface SharedGlbAssetHandle<T = THREE.Group> {
  load: () => Promise<T | null>;
  getCached: () => T | null;
  isSettled: () => boolean;
  isSettledOrAttempted: () => boolean;
  disposeCachedAsset: () => void;
}

/**
 * Factoría única basada en promesas para carga perezosa, deduplicación de peticiones,
 * respaldo secuencial entre URLs candidatas, optimización de malla/texturas y caché compartida.
 */
function deriveGlbVerifiedCacheKey(urls: string[], logTag?: string): string {
  const first = urls.find(Boolean) || logTag || 'model';
  const filePart = first.split('/').pop()?.split('?')[0] || first;
  const mobileSuffix = isMobileOptimizationTarget() ? '_m' : '_d';
  return `glb_${logTag || filePart}${mobileSuffix}`;
}

export function getOrderedGlbUrlsForKey(urls: string[], cacheKey: string): string[] {
  const mobileResolved = resolveMobileGlbUrls(urls);
  const verified = getCachedVerifiedUrl(cacheKey);
  const ordered =
    verified && !verified.startsWith('blob:')
      ? [verified, ...mobileResolved.filter((u) => u !== verified)]
      : mobileResolved;
  const nonFailed = ordered.filter((u) => !isUrlFailed(u));
  return nonFailed.length > 0 ? nonFailed : ordered;
}

export function markGlbUrlResult(cacheKey: string, url: string, ok: boolean): void {
  if (ok) {
    saveVerifiedUrl(cacheKey, url);
  } else {
    invalidateVerifiedUrl(cacheKey, url);
    markUrlFailed(url);
  }
}

export function createSharedGlbAssetLoader<T = THREE.Group>(
  urls: string[],
  processScene: (rootScene: THREE.Group, url: string) => T | null,
  logTag?: string,
  optimizationProfile?: GlbOptimizationProfile
): SharedGlbAssetHandle<T> {
  let cachedAsset: T | null = null;
  let inFlightPromise: Promise<T | null> | null = null;
  let settled = false;
  let attempted = false;
  let assetEpoch = 0;
  let activeAbortController: AbortController | null = null;

  const disposeUnknownAsset = (asset: unknown): void => {
    if (asset instanceof THREE.Object3D) {
      disposeObject3DResources(asset, true);
    } else if ((asset as any)?.scene instanceof THREE.Object3D) {
      disposeObject3DResources((asset as any).scene, true);
    }
  };

  const load = (): Promise<T | null> => {
    if (cachedAsset !== null) {
      settled = true;
      return Promise.resolve(cachedAsset);
    }
    if (inFlightPromise) {
      return inFlightPromise;
    }

    const loadEpoch = assetEpoch;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    activeAbortController = controller;

    let promise: Promise<T | null> | null = null;
    promise = (async (): Promise<T | null> => {
      try {
        const glbCacheKey = deriveGlbVerifiedCacheKey(urls, logTag);
        const effectiveUrls = getOrderedGlbUrlsForKey(urls, glbCacheKey);
        for (const url of effectiveUrls) {
          if (loadEpoch !== assetEpoch || controller?.signal.aborted) {
            return null;
          }
          try {
            const gltf = await loadGltfFromUrl(url, controller?.signal);

            if (loadEpoch !== assetEpoch || controller?.signal.aborted) {
              disposeParsedGltfScene(gltf);
              return null;
            }

            if (gltf && gltf.scene) {
              const rawScene = gltf.scene as THREE.Group;
              const preparedScene = optimizationProfile
                ? await optimizeGlbSceneAsync(rawScene, optimizationProfile, {
                    preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
                  })
                : rawScene;

              if (loadEpoch !== assetEpoch || controller?.signal.aborted) {
                disposeObject3DResources(preparedScene, true);
                if (preparedScene !== rawScene) {
                  disposeObject3DResources(rawScene, true);
                }
                return null;
              }

              const processed = processScene(preparedScene, url);
              if (loadEpoch !== assetEpoch || controller?.signal.aborted) {
                disposeUnknownAsset(processed);
                disposeObject3DResources(preparedScene, true);
                if (preparedScene !== rawScene) {
                  disposeObject3DResources(rawScene, true);
                }
                return null;
              }

              if (processed !== null) {
                markAsSharedAsset(preparedScene);
                if (processed instanceof THREE.Object3D) {
                  markAsSharedAsset(processed);
                } else if ((processed as any)?.scene instanceof THREE.Object3D) {
                  markAsSharedAsset((processed as any).scene);
                }
                saveVerifiedUrl(glbCacheKey, url);
                cachedAsset = processed;
                settled = true;
                attempted = true;
                return processed;
              }
            }
          } catch (err) {
            if (loadEpoch !== assetEpoch || isGlbLoadAbortError(err) || controller?.signal.aborted) {
              return null;
            }
            invalidateVerifiedUrl(glbCacheKey, url);
            markUrlFailed(url);
            if (logTag) {
              console.warn(`[${logTag}] Error cargando modelo desde ${url}:`, err);
            }
          }
        }

        if (loadEpoch === assetEpoch) {
          settled = false;
          if (!controller?.signal.aborted) {
            attempted = true;
          }
        }
        return null;
      } finally {
        if (inFlightPromise === promise) {
          inFlightPromise = null;
        }
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
      }
    })();

    inFlightPromise = promise;
    return promise;
  };

  const disposeCachedAsset = () => {
    assetEpoch += 1;
    if (activeAbortController) {
      try {
        activeAbortController.abort();
      } catch (_) {}
      activeAbortController = null;
    }
    inFlightPromise = null;
    disposeUnknownAsset(cachedAsset);
    cachedAsset = null;
    settled = false;
    attempted = false;
  };

  return {
    load,
    getCached: () => cachedAsset,
    isSettled: () => settled && cachedAsset !== null,
    isSettledOrAttempted: () => (settled && cachedAsset !== null) || attempted,
    disposeCachedAsset,
  };
}

/**
 * Hook seguro ante desmontaje para consumir un SharedGlbAssetHandle en componentes R3F.
 */
export function useSharedGlbAsset<T = THREE.Group>(
  handle: SharedGlbAssetHandle<T>,
  disabled = false
): T | null {
  const [asset, setAsset] = useState<T | null>(() => (disabled ? null : handle.getCached()));

  useEffect(() => {
    if (disabled) {
      setAsset(null);
      return;
    }

    const cached = handle.getCached();
    if (cached !== null) {
      setAsset(cached);
      return;
    }

    let isMounted = true;
    handle
      .load()
      .then((loaded) => {
        if (isMounted && loaded !== null) {
          setAsset(loaded);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [handle, disabled]);

  return asset;
}

const glbCache: Record<string, THREE.Group> = {};
const glbPromises = new Map<string, Promise<THREE.Group | null>>();
let lazyCacheEpoch = 0;
let lazyEpochAbortController: AbortController | null = null;

function getLazyEpochAbortSignal(): AbortSignal | undefined {
  if (typeof AbortController === 'undefined') return undefined;
  if (!lazyEpochAbortController || lazyEpochAbortController.signal.aborted) {
    lazyEpochAbortController = new AbortController();
  }
  return lazyEpochAbortController.signal;
}

export function loadGlbModelLazy(
  urls: string[],
  targetSize?: number,
  optimizationProfile: GlbOptimizationProfile = 'PROP'
): Promise<THREE.Group | null> {
  const normalizedUrls = Array.isArray(urls) ? urls.filter(Boolean) : [];
  if (normalizedUrls.length === 0) {
    return Promise.resolve(null);
  }

  const sizeKey = targetSize !== undefined && targetSize > 0 ? String(targetSize) : 'auto';
  const cacheKey = `${normalizedUrls.join('|')}::size:${sizeKey}::prof:${optimizationProfile}`;

  if (glbCache[cacheKey]) {
    return Promise.resolve(glbCache[cacheKey].clone(true));
  }

  const requestEpoch = lazyCacheEpoch;
  const existing = glbPromises.get(cacheKey);
  if (existing) {
    return existing.then((cachedRoot) =>
      requestEpoch === lazyCacheEpoch && cachedRoot ? cachedRoot.clone(true) : null
    );
  }

  const signal = getLazyEpochAbortSignal();

  let promise: Promise<THREE.Group | null> | null = null;
  promise = (async (): Promise<THREE.Group | null> => {
    const glbCacheKey = deriveGlbVerifiedCacheKey(normalizedUrls);
    const effectiveUrls = getOrderedGlbUrlsForKey(normalizedUrls, glbCacheKey);
    for (const url of effectiveUrls) {
      if (requestEpoch !== lazyCacheEpoch || signal?.aborted) {
        return null;
      }
      try {
        const gltf = await loadGltfFromUrl(url, signal);

        if (requestEpoch !== lazyCacheEpoch || signal?.aborted) {
          disposeParsedGltfScene(gltf);
          return null;
        }

        if (gltf && gltf.scene) {
          const rawScene = gltf.scene as THREE.Group;
          const root = await optimizeGlbSceneAsync(rawScene, optimizationProfile, {
            preoptimizedMobile: isPreoptimizedMobileGlbUrl(url),
          });

          if (requestEpoch !== lazyCacheEpoch || signal?.aborted) {
            disposeObject3DResources(root, true);
            if (root !== rawScene) {
              disposeObject3DResources(rawScene, true);
            }
            return null;
          }

          if (targetSize && targetSize > 0) {
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = maxDim > 0 ? targetSize / maxDim : 1.0;
            root.scale.set(scale, scale, scale);
          }

          saveVerifiedUrl(glbCacheKey, url);
          markAsSharedAsset(root);
          glbCache[cacheKey] = root;
          return root;
        }
      } catch (err) {
        if (requestEpoch !== lazyCacheEpoch || isGlbLoadAbortError(err) || signal?.aborted) {
          return null;
        }
        invalidateVerifiedUrl(glbCacheKey, url);
        markUrlFailed(url);
      }
    }
    return null;
  })().finally(() => {
    if (glbPromises.get(cacheKey) === promise) {
      glbPromises.delete(cacheKey);
    }
  });

  glbPromises.set(cacheKey, promise);
  return promise.then((cachedRoot) =>
    requestEpoch === lazyCacheEpoch && cachedRoot ? cachedRoot.clone(true) : null
  );
}

export function disposeLazyGlbCache(): void {
  lazyCacheEpoch += 1;
  if (lazyEpochAbortController) {
    try {
      lazyEpochAbortController.abort();
    } catch (_) {}
    lazyEpochAbortController = null;
  }
  glbPromises.clear();
  Object.keys(glbCache).forEach((key) => {
    const asset = glbCache[key];
    if (asset) {
      disposeObject3DResources(asset, true);
    }
    delete glbCache[key];
  });
}
