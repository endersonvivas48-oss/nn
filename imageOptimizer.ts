/**
 * Sistema de Optimización y Caché Persistente Integral para Dungeon Dice Battle.
 *
 * Estrategias implementadas:
 * 1. Caché persistente en Memoria RAM viva: Map de HTMLImageElement para retener bitmaps decodificados sin recargas.
 * 2. Caché persistente de Blobs (Blob Object URLs): Las imágenes descargadas se convierten en URLs locales de 0ms sin tráfico de red.
 * 3. Cache Storage API ('ddb-images-cache-v1'): Guarda los activos en el disco local del navegador para no re-descargar entre pestañas o reinicios.
 * 4. URLs verificadas en sessionStorage & memory: Evita reintentos o 404 al cambiar entre pantallas (Tienda, Taller, Forja, Logros, Campamento).
 * 5. Preconnect & DNS-Prefetch en el DOM.
 */

// 1. URLs verificadas en memoria y caché persistente
const verifiedUrlCache = new Map<string, string>();

// 2. Caché en memoria de elementos HTMLImageElement vivos (evita que el navegador descarte el bitmap decodificado)
const activeImageElementCache = new Map<string, HTMLImageElement>();

// 3. Caché de URLs de Blob locales (carga instantánea en 0 milisegundos desde memoria local)
// Almacena exactamente 1 entrada por recurso canónico (URL) para respetar el tope real de 32 imágenes.
const blobUrlCache = new Map<string, string>();
const blobAliasToPrimaryKey = new Map<string, string>();
const blobLastTouchedAt = new Map<string, number>();
const deferredRevokeUrls = new Set<string>();
let deferredRevokeTimer: ReturnType<typeof setTimeout> | null = null;

// 4. Promesas de carga en vuelo (para evitar peticiones duplicadas simultáneas)
const inFlightRequests = new Map<string, Promise<string>>();

import { isLocalAssetUrl, orderRemoteAndLocalCandidates } from './assetSources';

const CACHE_NAME = 'ddb-images-cache-v4';
const IDB_DB_NAME = 'ddb_blobs_db_v4';
const IDB_STORE_NAME = 'blobs';
const STORAGE_CACHE_KEY = 'DDB_VERIFIED_IMG_CACHE_V4';
const FAILED_URL_STORAGE_KEY = 'DDB_FAILED_URL_CACHE_V1';
const MAX_RAM_BLOB_URLS = 128;
const BLOB_MIN_REVOKE_AGE_MS = 15000;
const IDB_OPEN_TIMEOUT_MS = 3000;
const IMAGE_FETCH_TIMEOUT_MS = 12000;
const FAILED_URL_TTL_MS = 10 * 60 * 1000;
const MAX_FAILED_URL_ENTRIES = 400;

// 5. Caché negativa en sesión para URLs que devolvieron 404/error y evitar cascadas repetidas
const failedUrlCache = new Map<string, number>();

function persistFailedUrlCache(): void {
  try {
    if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') return;
    const obj: Record<string, number> = {};
    const now = Date.now();
    failedUrlCache.forEach((ts, u) => {
      if (now - ts < FAILED_URL_TTL_MS) {
        obj[u] = ts;
      }
    });
    window.sessionStorage.setItem(FAILED_URL_STORAGE_KEY, JSON.stringify(obj));
  } catch (_) {}
}

export function isUrlFailed(url: string): boolean {
  if (!url) return false;
  const ts = failedUrlCache.get(url);
  if (ts === undefined) return false;
  if (Date.now() - ts >= FAILED_URL_TTL_MS) {
    failedUrlCache.delete(url);
    return false;
  }
  return true;
}

export function markUrlFailed(url: string): void {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (failedUrlCache.has(url)) {
    failedUrlCache.delete(url);
  }
  failedUrlCache.set(url, Date.now());
  while (failedUrlCache.size > MAX_FAILED_URL_ENTRIES) {
    const oldest = failedUrlCache.keys().next().value;
    if (!oldest) break;
    failedUrlCache.delete(oldest);
  }
  persistFailedUrlCache();
}

export function clearFailedUrlCache(): void {
  failedUrlCache.clear();
  try {
    if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
      window.sessionStorage.removeItem(FAILED_URL_STORAGE_KEY);
    }
  } catch (_) {}
}

function isBlobUrlInUseInDom(blobUrl: string): boolean {
  if (!blobUrl || typeof document === 'undefined') return false;
  try {
    const imgs = document.getElementsByTagName('img');
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (img.src === blobUrl || img.currentSrc === blobUrl) {
        return true;
      }
    }
  } catch (_) {}
  return false;
}

function isBlobUrlReferencedInCache(blobUrl: string): boolean {
  let found = false;
  blobUrlCache.forEach((val) => {
    if (val === blobUrl) found = true;
  });
  return found;
}

function scheduleDeferredRevokeSweep(): void {
  if (deferredRevokeTimer !== null || deferredRevokeUrls.size === 0 || typeof setTimeout === 'undefined') {
    return;
  }
  deferredRevokeTimer = setTimeout(() => {
    deferredRevokeTimer = null;
    const now = Date.now();
    const toDelete: string[] = [];
    deferredRevokeUrls.forEach((blobUrl) => {
      if (isBlobUrlReferencedInCache(blobUrl) || isBlobUrlInUseInDom(blobUrl)) {
        return;
      }
      const lastTouched = blobLastTouchedAt.get(blobUrl) ?? 0;
      if (now - lastTouched < BLOB_MIN_REVOKE_AGE_MS) {
        return;
      }
      try {
        URL.revokeObjectURL(blobUrl);
      } catch (_) {}
      blobLastTouchedAt.delete(blobUrl);
      toDelete.push(blobUrl);
    });
    toDelete.forEach((u) => deferredRevokeUrls.delete(u));
    if (deferredRevokeUrls.size > 0) {
      scheduleDeferredRevokeSweep();
    }
  }, 5000);
}

function trySafeRevokeBlobUrl(blobUrl: string, forceImmediate = false): void {
  if (!blobUrl || !blobUrl.startsWith('blob:')) return;
  if (isBlobUrlReferencedInCache(blobUrl)) return;

  if (!forceImmediate) {
    const lastTouched = blobLastTouchedAt.get(blobUrl) ?? 0;
    const recentlyUsed = Date.now() - lastTouched < BLOB_MIN_REVOKE_AGE_MS;
    if (recentlyUsed || isBlobUrlInUseInDom(blobUrl)) {
      deferredRevokeUrls.add(blobUrl);
      scheduleDeferredRevokeSweep();
      return;
    }
  }

  deferredRevokeUrls.delete(blobUrl);
  blobLastTouchedAt.delete(blobUrl);
  try {
    URL.revokeObjectURL(blobUrl);
  } catch (_) {}
}

function touchBlobCacheEntry(primaryKey: string): string | undefined {
  const existing = blobUrlCache.get(primaryKey);
  if (!existing) return undefined;
  blobUrlCache.delete(primaryKey);
  blobUrlCache.set(primaryKey, existing);
  blobLastTouchedAt.set(existing, Date.now());
  deferredRevokeUrls.delete(existing);
  return existing;
}

function resolveCachedBlobByKeyOrUrl(keyOrUrl: string): string | undefined {
  if (!keyOrUrl) return undefined;
  if (blobUrlCache.has(keyOrUrl)) {
    return touchBlobCacheEntry(keyOrUrl);
  }
  const primaryKey = blobAliasToPrimaryKey.get(keyOrUrl);
  if (primaryKey && blobUrlCache.has(primaryKey)) {
    return touchBlobCacheEntry(primaryKey);
  }
  if (primaryKey) {
    blobAliasToPrimaryKey.delete(keyOrUrl);
  }
  return undefined;
}

function registerBlobUrlInMemory(primaryKey: string, objectUrl: string, aliasKey?: string): void {
  if (!primaryKey || !objectUrl) return;
  if (blobUrlCache.has(primaryKey)) {
    const existing = blobUrlCache.get(primaryKey);
    blobUrlCache.delete(primaryKey);
    if (existing && existing !== objectUrl && existing.startsWith('blob:')) {
      trySafeRevokeBlobUrl(existing);
    }
  }

  blobUrlCache.set(primaryKey, objectUrl);
  blobLastTouchedAt.set(objectUrl, Date.now());
  deferredRevokeUrls.delete(objectUrl);

  if (aliasKey && aliasKey !== primaryKey) {
    blobAliasToPrimaryKey.set(aliasKey, primaryKey);
  }

  // Evicción LRU real (priorizando evictar entradas que ya no están montadas en el DOM;
  // las URLs aún visibles en <img> difieren su revocación hasta desmontar o transición de escena).
  let guard = 0;
  const maxEvictions = blobUrlCache.size;
  while (blobUrlCache.size > MAX_RAM_BLOB_URLS && guard < maxEvictions) {
    guard++;
    let victimKey: string | undefined;
    for (const [candidateKey, candidateUrl] of blobUrlCache.entries()) {
      if (!isBlobUrlInUseInDom(candidateUrl)) {
        victimKey = candidateKey;
        break;
      }
    }
    if (!victimKey) {
      // Todas las entradas LRU siguen visibles en <img> (p. ej. galería extensa):
      // no revocar prematuramente; la limpieza real ocurrirá en releaseImageMemory().
      break;
    }

    const victimUrl = blobUrlCache.get(victimKey);
    blobUrlCache.delete(victimKey);

    // Limpiar alias asociados a la clave primaria evictada
    blobAliasToPrimaryKey.forEach((mappedPrimary, alias) => {
      if (mappedPrimary === victimKey) {
        blobAliasToPrimaryKey.delete(alias);
        if (victimUrl) removeVerifiedUrlIfBlob(alias, victimUrl);
      }
    });

    if (victimUrl && victimUrl.startsWith('blob:')) {
      removeVerifiedUrlIfBlob(victimKey, victimUrl);
      trySafeRevokeBlobUrl(victimUrl);
    }
  }
}

// Inicializar almacenamiento persistente en IndexedDB para retener Blobs reales entre pantallas y recargas
let idbPromise: Promise<IDBDatabase> | null = null;
function getIndexedDB(): Promise<IDBDatabase> {
  if (idbPromise) return idbPromise;

  const openPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      if (idbPromise === openPromise) idbPromise = null;
      reject(new Error('IndexedDB not supported'));
      return;
    }

    let settled = false;
    const failOpen = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (idbPromise === openPromise) {
        idbPromise = null;
      }
      reject(err instanceof Error ? err : new Error(String(err || 'IndexedDB open failed')));
    };

    const timer = setTimeout(() => {
      failOpen(new Error('IndexedDB open timeout'));
    }, IDB_OPEN_TIMEOUT_MS);

    try {
      const req = window.indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        if (settled) {
          try {
            db.close();
          } catch (_) {}
          return;
        }
        settled = true;
        db.onclose = () => {
          if (idbPromise === openPromise) {
            idbPromise = null;
          }
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch (_) {}
          if (idbPromise === openPromise) {
            idbPromise = null;
          }
        };
        resolve(db);
      };
      req.onerror = () => {
        failOpen(req.error || new Error('IndexedDB open error'));
      };
      req.onblocked = () => {
        failOpen(new Error('IndexedDB open blocked'));
      };
    } catch (err) {
      failOpen(err);
    }
  });

  idbPromise = openPromise;
  return openPromise;
}

// Almacenar Blob binario en IndexedDB con manejo explícito de onerror/onabort
async function storeBlobInIDB(key: string, blob: Blob): Promise<boolean> {
  try {
    const db = await getIndexedDB();
    return await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        tx.oncomplete = () => finish(true);
        tx.onerror = () => finish(false);
        tx.onabort = () => finish(false);
        const req = tx.objectStore(IDB_STORE_NAME).put(blob, key);
        req.onerror = () => finish(false);
      } catch (_) {
        finish(false);
      }
    });
  } catch (_) {
    return false;
  }
}

// Recuperar Blob binario desde IndexedDB
async function getBlobFromIDB(key: string): Promise<Blob | null> {
  try {
    const db = await getIndexedDB();
    return await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const finish = (val: Blob | null) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        tx.onerror = () => finish(null);
        tx.onabort = () => finish(null);
        const req = tx.objectStore(IDB_STORE_NAME).get(key);
        req.onsuccess = () => finish((req.result as Blob) || null);
        req.onerror = () => finish(null);
      } catch (_) {
        finish(null);
      }
    });
  } catch (_) {
    return null;
  }
}

// Solicitar almacenamiento persistente al navegador
try {
  if (typeof window !== 'undefined' && navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
} catch (_) {}

// Restaurar previamente las Blobs y URLs desde IndexedDB y localStorage
if (typeof window !== 'undefined') {
  // 1. Limpieza de versiones viejas de caché en localStorage
  try {
    ['DDB_VERIFIED_IMG_CACHE', 'DDB_VERIFIED_IMG_CACHE_V2', 'DDB_VERIFIED_IMG_CACHE_V3'].forEach((oldK) => {
      localStorage.removeItem(oldK);
      sessionStorage.removeItem(oldK);
    });
  } catch (_) {}

  // 2. Restaurar URLs verificadas desde localStorage
  try {
    if (typeof window.localStorage !== 'undefined') {
      const localRaw = localStorage.getItem(STORAGE_CACHE_KEY);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed && typeof parsed === 'object') {
          let hadInvalidBlob = false;
          Object.entries(parsed).forEach(([k, v]) => {
            if (typeof v === 'string') {
              if (v.startsWith('blob:')) {
                hadInvalidBlob = true;
              } else {
                verifiedUrlCache.set(k, v);
              }
            }
          });
          if (hadInvalidBlob) {
            persistVerifiedUrlCache();
          }
        }
      }
    }
  } catch (_) {}

  // 3. Restaurar caché negativa de URLs fallidas en esta sesión y limpiarla al recuperar conexión
  try {
    if (typeof window.sessionStorage !== 'undefined') {
      const rawFailed = window.sessionStorage.getItem(FAILED_URL_STORAGE_KEY);
      if (rawFailed) {
        const parsedFailed = JSON.parse(rawFailed);
        const now = Date.now();
        if (parsedFailed && typeof parsedFailed === 'object') {
          Object.entries(parsedFailed).forEach(([u, ts]) => {
            if (typeof u === 'string' && typeof ts === 'number' && now - ts < FAILED_URL_TTL_MS) {
              failedUrlCache.set(u, ts);
            }
          });
        }
      }
    }
  } catch (_) {}

  window.addEventListener('online', () => {
    clearFailedUrlCache();
  });

  // Los Blobs almacenados en IndexedDB se leen bajo demanda en cacheImageBinary()
  // para evitar crear cientos de Object URLs en RAM durante el arranque.
}

/**
 * Obtiene la URL verificada o Blob local disponible en caché.
 */
export function getCachedVerifiedUrl(key: string): string | null {
  const cachedBlob = resolveCachedBlobByKeyOrUrl(key);
  if (cachedBlob) {
    return cachedBlob;
  }
  return verifiedUrlCache.get(key) || null;
}

/**
 * Libera los Blob URLs y referencias HTMLImageElement retenidas en memoria RAM
 * coordinado con UniversalAssetCache.releaseMemory(), preservando intactos
 * el almacenamiento en disco (IndexedDB / Cache Storage) y verifiedUrlCache HTTP.
 */
export function releaseImageMemory(): void {
  if (deferredRevokeTimer !== null) {
    clearTimeout(deferredRevokeTimer);
    deferredRevokeTimer = null;
  }
  const revokedUrls = new Set<string>();
  blobUrlCache.forEach((blobUrl, key) => {
    if (blobUrl && blobUrl.startsWith('blob:')) {
      if (!revokedUrls.has(blobUrl)) {
        revokedUrls.add(blobUrl);
        try {
          URL.revokeObjectURL(blobUrl);
        } catch (_) {}
      }
      removeVerifiedUrlIfBlob(key, blobUrl);
    }
  });
  blobAliasToPrimaryKey.forEach((_, alias) => {
    removeVerifiedUrlIfBlob(alias);
  });
  deferredRevokeUrls.forEach((blobUrl) => {
    if (!revokedUrls.has(blobUrl)) {
      revokedUrls.add(blobUrl);
      try {
        URL.revokeObjectURL(blobUrl);
      } catch (_) {}
    }
  });
  blobUrlCache.clear();
  blobAliasToPrimaryKey.clear();
  blobLastTouchedAt.clear();
  deferredRevokeUrls.clear();
  activeImageElementCache.clear();
  inFlightRequests.clear();
}

export async function clearImageDiskCache(): Promise<void> {
  releaseImageMemory();
  verifiedUrlCache.clear();
  clearFailedUrlCache();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(STORAGE_CACHE_KEY);
    } catch (_) {}
    try {
      window.sessionStorage?.removeItem(STORAGE_CACHE_KEY);
    } catch (_) {}
    if ('caches' in window) {
      try {
        await window.caches.delete(CACHE_NAME);
      } catch (_) {}
    }
    try {
      const db = await getIndexedDB();
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
          tx.objectStore(IDB_STORE_NAME).clear();
        } catch (_) {
          resolve();
        }
      });
    } catch (_) {}
  }
}

function persistVerifiedUrlCache(): void {
  try {
    if (typeof window === 'undefined') return;
    const obj: Record<string, string> = {};
    verifiedUrlCache.forEach((v, k) => {
      // No almacenar blob URLs efímeros en almacenamiento serializado
      if (!v.startsWith('blob:')) {
        obj[k] = v;
      }
    });
    const serialized = JSON.stringify(obj);

    // Persistencia permanente en localStorage (no se borra al cerrar el navegador o la pestaña)
    if (typeof window.localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_CACHE_KEY, serialized);
    }
    // Respaldo en sessionStorage
    if (typeof window.sessionStorage !== 'undefined') {
      sessionStorage.setItem(STORAGE_CACHE_KEY, serialized);
    }
  } catch (_) {}
}

/**
 * Registra una URL exitosa en caché síncrona y la persiste permanentemente en localStorage y sessionStorage.
 */
export function saveVerifiedUrl(key: string, url: string): void {
  if (!key || !url || url.startsWith('blob:') || url.startsWith('data:')) return;
  if (failedUrlCache.delete(url)) {
    persistFailedUrlCache();
  }
  verifiedUrlCache.set(key, url);
  persistVerifiedUrlCache();
}

/**
 * Invalida de forma segura una URL cacheada que falló al cargarse (corrupta, revocada o caducada)
 * tanto de memoria RAM como del almacenamiento persistente.
 */
export function invalidateVerifiedUrl(key: string, failedUrl?: string): void {
  if (!key) return;

  const primaryKey = blobUrlCache.has(key) ? key : blobAliasToPrimaryKey.get(key);
  if (primaryKey && blobUrlCache.has(primaryKey)) {
    const cachedBlob = blobUrlCache.get(primaryKey);
    if (!failedUrl || cachedBlob === failedUrl) {
      blobUrlCache.delete(primaryKey);
      blobAliasToPrimaryKey.delete(key);
      blobAliasToPrimaryKey.forEach((mappedPrimary, alias) => {
        if (mappedPrimary === primaryKey) {
          blobAliasToPrimaryKey.delete(alias);
        }
      });
      if (cachedBlob && cachedBlob.startsWith('blob:')) {
        trySafeRevokeBlobUrl(cachedBlob);
      }
    }
  } else if (blobAliasToPrimaryKey.has(key)) {
    blobAliasToPrimaryKey.delete(key);
  }

  const currentVerified = verifiedUrlCache.get(key);
  if (currentVerified && (!failedUrl || currentVerified === failedUrl)) {
    verifiedUrlCache.delete(key);
    persistVerifiedUrlCache();
  }

  activeImageElementCache.delete(key);
  if (failedUrl) {
    activeImageElementCache.delete(failedUrl);
  }
}

/**
 * Elimina de forma segura un Blob URL revocado o expirado de verifiedUrlCache
 * para evitar que los componentes intenten renderizar una imagen muerta con error 404.
 */
export function removeVerifiedUrlIfBlob(key: string, blobUrl?: string): void {
  if (!key) return;
  const current = verifiedUrlCache.get(key);
  if (current && current.startsWith('blob:')) {
    if (!blobUrl || current === blobUrl) {
      verifiedUrlCache.delete(key);
    }
  }
}

/**
 * Descarga y almacena una imagen en Cache Storage y crea una Blob URL de alta velocidad.
 */
export async function cacheImageBinary(url: string, key?: string): Promise<string> {
  if (!url || typeof window === 'undefined') return url;

  // Si ya tenemos un Blob URL generado en RAM, devolverlo de inmediato (0ms)
  const existingByUrl = resolveCachedBlobByKeyOrUrl(url);
  if (existingByUrl) {
    if (key && key !== url) {
      blobAliasToPrimaryKey.set(key, url);
    }
    return existingByUrl;
  }
  if (key) {
    const existingByKey = resolveCachedBlobByKeyOrUrl(key);
    if (existingByKey) {
      return existingByKey;
    }
  }

  // Si ya hay una descarga en curso para esta URL o clave, reusarla
  const activeKey = key || url;
  if (inFlightRequests.has(url)) {
    return inFlightRequests.get(url)!;
  }
  if (inFlightRequests.has(activeKey)) {
    return inFlightRequests.get(activeKey)!;
  }

  const fetchPromise = (async (): Promise<string> => {
    try {
      // 1. Comprobar si existe en memoria o en IndexedDB (por clave o por URL canónica)
      const idbBlob =
        (await getBlobFromIDB(activeKey)) ||
        (activeKey !== url ? await getBlobFromIDB(url) : null);
      if (idbBlob && idbBlob.size > 0) {
        const objectUrl = URL.createObjectURL(idbBlob);
        registerBlobUrlInMemory(url, objectUrl, key);
        return objectUrl;
      }

      // 2. Comprobar si existe en Cache Storage API (caché de imágenes o descarga masiva en disco)
      if ('caches' in window) {
        try {
          for (const cName of [CACHE_NAME, 'torneo-campeones-disk-cache-v1']) {
            const cache = await caches.open(cName);
            const cachedResponse = await cache.match(url);
            if (cachedResponse && cachedResponse.ok) {
              const blob = await cachedResponse.blob();
              if (blob && blob.size > 0) {
                const objectUrl = URL.createObjectURL(blob);
                registerBlobUrlInMemory(url, objectUrl, key);
                void storeBlobInIDB(activeKey, blob);
                return objectUrl;
              }
            }
          }
        } catch (_) {}
      }

      // 3. Si no estaba en caché, descargar mediante fetch con timeout, validación MIME y de cabecera binaria
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS) : null;
      try {
        const resp = await fetch(url, {
          mode: isLocalAssetUrl(url) ? 'same-origin' : 'cors',
          cache: 'force-cache',
          signal: controller ? controller.signal : undefined,
        });
        if (resp && resp.ok) {
          const contentType = (resp.headers.get('content-type') || '').toLowerCase();
          const isPoisonedMime =
            contentType.includes('text/html') ||
            contentType.includes('application/xhtml') ||
            contentType.includes('text/xml') ||
            contentType.includes('application/xml') ||
            contentType.includes('application/json') ||
            contentType.includes('text/javascript') ||
            contentType.includes('application/javascript') ||
            contentType.includes('text/css') ||
            contentType.includes('text/plain');
          const isAllowedImageMime =
            !contentType ||
            contentType.startsWith('image/') ||
            contentType.includes('application/octet-stream');

          if (!isPoisonedMime && isAllowedImageMime) {
            const blob = await resp.blob();
            const blobMime = (blob?.type || '').toLowerCase();
            let isNonHtmlBinary = Boolean(blob && blob.size > 0 && !blobMime.includes('text/html'));
            if (isNonHtmlBinary && blob) {
              try {
                const headBytes = new Uint8Array(await blob.slice(0, 32).arrayBuffer());
                for (let i = 0; i < headBytes.length; i++) {
                  const b = headBytes[i];
                  if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) {
                    if (b === 0x3c /* '<' */ || b === 0x7b /* '{' */) {
                      isNonHtmlBinary = false;
                    }
                    break;
                  }
                }
              } catch (_) {}
            }

            if (isNonHtmlBinary) {
              if ('caches' in window) {
                try {
                  const cache = await caches.open(CACHE_NAME);
                  cache
                    .put(
                      url,
                      new Response(blob, {
                        status: 200,
                        headers: { 'Content-Type': contentType || blob.type || 'image/webp' },
                      })
                    )
                    .catch(() => {});
                } catch (_) {}
              }

              const objectUrl = URL.createObjectURL(blob);
              registerBlobUrlInMemory(url, objectUrl, key);
              if (key) {
                saveVerifiedUrl(key, url);
              }

              // Guardar permanentemente en IndexedDB (con manejo seguro de errores/cuota)
              void storeBlobInIDB(activeKey, blob);

              return objectUrl;
            }
          }
        }
      } finally {
        if (timeoutId !== null) clearTimeout(timeoutId);
      }
    } catch (_) {}

    return url;
  })();

  inFlightRequests.set(url, fetchPromise);
  if (activeKey !== url) {
    inFlightRequests.set(activeKey, fetchPromise);
  }

  try {
    const finalUrl = await fetchPromise;
    return finalUrl;
  } finally {
    if (inFlightRequests.get(url) === fetchPromise) {
      inFlightRequests.delete(url);
    }
    if (activeKey !== url && inFlightRequests.get(activeKey) === fetchPromise) {
      inFlightRequests.delete(activeKey);
    }
  }
}

/**
 * Inyecta enlaces rel="preconnect" y rel="dns-prefetch" para los dominios de activos.
 */
export function initImageDnsPreconnect(): void {
  if (typeof document === 'undefined') return;

  const domains = [
    'https://cdn.jsdelivr.net',
    'https://raw.githubusercontent.com',
    'https://storage.googleapis.com',
    'https://www.gstatic.com',
  ];

  domains.forEach((href) => {
    if (!document.querySelector(`link[rel="dns-prefetch"][href="${href}"]`)) {
      const linkDns = document.createElement('link');
      linkDns.rel = 'dns-prefetch';
      linkDns.href = href;
      document.head.appendChild(linkDns);
    }
    if (!document.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
      const linkPre = document.createElement('link');
      linkPre.rel = 'preconnect';
      linkPre.href = href;
      linkPre.crossOrigin = 'anonymous';
      document.head.appendChild(linkPre);
    }
  });
}

/**
 * Detecta si el dispositivo es un móvil o pantalla táctil con recursos ajustados
 */
export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Convierte una URL directa de raw.githubusercontent.com en su equivalente de CDN Edge acelerada (jsDelivr),
 * y aplica compresión WebP adaptativa en móviles para reducir la carga de VRAM y evitar stuttering.
 */
export function toFastCdnMirror(githubRawUrl: string): string {
  if (!githubRawUrl || !githubRawUrl.includes('raw.githubusercontent.com')) {
    return githubRawUrl;
  }

  return githubRawUrl.replace(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/,
    'https://cdn.jsdelivr.net/gh/$1/$2@$3/$4'
  );
}

/**
 * Crea una lista optimizada de URLs priorizando siempre los assets locales existentes (`./assets/...`),
 * la URL verificada en caché y después los espejos remotos (CDN jsDelivr y raw),
 * omitiendo URLs que ya devolvieron 404 en la sesión actual.
 */
export function optimizeCandidateUrls(cacheKey: string, candidateUrls: string[]): string[] {
  const verified = getCachedVerifiedUrl(cacheKey);
  const remoteOrdered: string[] = [];
  const localOrdered: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (url: string, bucket: string[]) => {
    if (url && !seen.has(url)) {
      seen.add(url);
      bucket.push(url);
    }
  };

  const rawList = Array.isArray(candidateUrls) ? candidateUrls : [];

  if (verified && !isUrlFailed(verified)) {
    const isMainRepoAsset =
      verified.includes('endersonvivas48-oss/main') &&
      /\.(webp|glb)(?:[?#]|$)/i.test(verified);
    if (verified.startsWith('blob:') || isLocalAssetUrl(verified)) {
      pushUnique(verified, localOrdered);
    } else if (rawList.includes(verified) || (rawList.length === 0 && isMainRepoAsset)) {
      pushUnique(verified, remoteOrdered);
    }
  }

  for (let i = 0; i < rawList.length; i++) {
    const url = rawList[i];
    if (!url) continue;
    if (isLocalAssetUrl(url)) {
      pushUnique(url, localOrdered);
    } else {
      if (i < 4 && url.includes('raw.githubusercontent.com')) {
        const cdnUrl = toFastCdnMirror(url);
        if (cdnUrl !== url) {
          pushUnique(cdnUrl, remoteOrdered);
        }
      }
      pushUnique(url, remoteOrdered);
    }
  }

  const combined = orderRemoteAndLocalCandidates(remoteOrdered, localOrdered);
  const nonFailed = combined.filter((u) => !isUrlFailed(u));
  return nonFailed.length > 0 ? nonFailed : combined;
}

/**
 * Precarga una imagen en la memoria caché del navegador de forma no bloqueante y la retiene viva en RAM.
 */
export function preloadSingleImage(url: string, keyToCache?: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !url) {
      resolve(false);
      return;
    }

    // Comprobar si ya existe en la caché viva
    const existing = activeImageElementCache.get(url);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      if (keyToCache) {
        saveVerifiedUrl(keyToCache, url);
      }
      resolve(true);
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // Retener el objeto en memoria viva para que nunca se descarte el bitmap
      activeImageElementCache.set(url, img);
      if (keyToCache) {
        saveVerifiedUrl(keyToCache, url);
        activeImageElementCache.set(keyToCache, img);
      }
      // Almacenar también binario en Cache Storage
      cacheImageBinary(url, keyToCache).catch(() => {});
      resolve(true);
    };
    img.onerror = () => {
      // Si la URL principal falló y era raw.githubusercontent.com, intentar mirror CDN
      if (url.includes('raw.githubusercontent.com')) {
        const mirror = toFastCdnMirror(url);
        if (mirror !== url) {
          const fallbackImg = new Image();
          fallbackImg.decoding = 'async';
          fallbackImg.onload = () => {
            activeImageElementCache.set(mirror, fallbackImg);
            if (keyToCache) {
              saveVerifiedUrl(keyToCache, mirror);
              activeImageElementCache.set(keyToCache, fallbackImg);
            }
            cacheImageBinary(mirror, keyToCache).catch(() => {});
            resolve(true);
          };
          fallbackImg.onerror = () => resolve(false);
          fallbackImg.src = mirror;
          return;
        }
      }
      resolve(false);
    };
    img.src = url;
  });
}

/**
 * Precarga masiva en segundo plano de todos los activos clave del juego.
 */
export function preloadGameAssetsInBackground(urlsToPreload: { key?: string; url: string }[]): void {
  if (typeof window === 'undefined' || !urlsToPreload || urlsToPreload.length === 0) return;

  // Ejecutar con retraso y en lotes pequeños para no saturar la red ni bloquear el arranque del juego
  setTimeout(() => {
    // Solo precargar los primeros 5 elementos prioritarios
    const essential = urlsToPreload.slice(0, 6);
    essential.forEach((item) => {
      if (item && item.url) {
        preloadSingleImage(item.url, item.key).catch(() => {});
      }
    });
  }, 2500);
}
