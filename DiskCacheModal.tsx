import React, { useEffect, useMemo, useRef, useState } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { saveVerifiedUrl } from './imageOptimizer';
import { UniversalAssetCache } from './UniversalAssetCache';
import { cacheDracoDecodersToDisk, clearDracoDecodersCache } from './gltfLoaderSingleton';
import {
  CRITICAL_ASSET_MANIFEST,
  AssetDownloadItem,
  buildCanonicalSpriteDiskItems,
  buildSpriteDiskItemsFromRepoPaths,
} from './assetManifest';
import { getRepoSpriteFilesAsync, isDedicatedSpriteRepoPath } from './spriteCharacterRenderer';

const CACHE_NAME = 'torneo-campeones-disk-cache-v1';

function hasCacheStorageSupport(): boolean {
  try {
    return typeof window !== 'undefined' && 'caches' in window && Boolean(window.caches);
  } catch {
    return false;
  }
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  parentSignal?: AbortSignal
): Promise<Response | null> {
  if (parentSignal?.aborted) return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let onParentAbort: (() => void) | null = null;
  if (controller && parentSignal) {
    onParentAbort = () => controller.abort();
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, {
      mode: 'cors',
      cache: 'default',
      signal: controller ? controller.signal : undefined,
    });
    return res;
  } catch (_) {
    return null;
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (parentSignal && onParentAbort) {
      parentSignal.removeEventListener('abort', onParentAbort);
    }
  }
}

function registerVerifiedItemUrl(item: AssetDownloadItem, url: string): void {
  saveVerifiedUrl(item.id, url);
  if (item.extraCacheKeys) {
    item.extraCacheKeys.forEach((k) => saveVerifiedUrl(k, url));
  }
}

function isPoisonedContentType(contentType: string, isGlb: boolean): boolean {
  if (!contentType) return false;
  const ct = contentType.toLowerCase();
  if (
    ct.includes('text/html') ||
    ct.includes('application/xhtml') ||
    ct.includes('text/xml') ||
    ct.includes('application/xml') ||
    ct.includes('application/json') ||
    ct.includes('text/javascript') ||
    ct.includes('application/javascript') ||
    ct.includes('text/css') ||
    ct.includes('text/plain')
  ) {
    return true;
  }
  if (isGlb) {
    if (ct.startsWith('image/') || ct.startsWith('text/')) return true;
  } else {
    if (ct.startsWith('text/') || ct.startsWith('model/')) return true;
  }
  return false;
}

function hasValidMagicHeader(bytes: Uint8Array, isGlb: boolean): boolean {
  if (!bytes || bytes.length < 4) return false;

  // Descartar de inmediato HTML, XML, JSON o scripts disfrazados con 200 OK (portales cautivos / fallbacks SPA)
  let firstNonWs = 0;
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    firstNonWs = 3;
  }
  while (
    firstNonWs < bytes.length &&
    (bytes[firstNonWs] === 0x20 ||
      bytes[firstNonWs] === 0x09 ||
      bytes[firstNonWs] === 0x0a ||
      bytes[firstNonWs] === 0x0d)
  ) {
    firstNonWs++;
  }
  if (firstNonWs < bytes.length) {
    const ch = bytes[firstNonWs];
    if (ch === 0x3c || ch === 0x7b || ch === 0x5b) {
      return false;
    }
  }

  if (isGlb) {
    // Cabecera binaria glTF v2: "glTF" (0x67 0x6C 0x54 0x46) + versión uint32 LE = 2
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x67 &&
      bytes[1] === 0x6c &&
      bytes[2] === 0x54 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x02 &&
      bytes[5] === 0x00 &&
      bytes[6] === 0x00 &&
      bytes[7] === 0x00
    );
  }

  // WebP: "RIFF" .... "WEBP"
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  if (isWebp) return true;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (isPng) return true;

  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg) return true;

  // GIF: "GIF8"
  const isGif =
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38;
  if (isGif) return true;

  // AVIF / HEIF: "....ftyp"
  const isIsoBmff =
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70;
  if (isIsoBmff) return true;

  return false;
}

async function validateCachedResponse(res: Response, isGlb: boolean): Promise<boolean> {
  if (!res || !res.ok || res.status === 206) return false;
  const ct = res.headers.get('content-type') || '';
  if (isPoisonedContentType(ct, isGlb)) {
    try {
      await res.body?.cancel();
    } catch (_) {}
    return false;
  }

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    try {
      const headerBuf = new Uint8Array(16);
      let collected = 0;
      while (collected < 12) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        const take = Math.min(value.byteLength, 16 - collected);
        headerBuf.set(value.subarray(0, take), collected);
        collected += take;
      }
      return hasValidMagicHeader(headerBuf.subarray(0, collected), isGlb);
    } finally {
      try {
        await reader.cancel();
      } catch (_) {}
    }
  }

  try {
    const buf = await res.arrayBuffer();
    return hasValidMagicHeader(new Uint8Array(buf, 0, Math.min(16, buf.byteLength)), isGlb);
  } catch {
    return false;
  }
}

async function buildValidatedCacheResponse(res: Response, isGlb: boolean): Promise<Response | null> {
  if (!res || !res.ok || res.status === 206) {
    try {
      await res?.body?.cancel();
    } catch (_) {}
    return null;
  }

  const contentType = res.headers.get('content-type') || '';
  if (isPoisonedContentType(contentType, isGlb)) {
    try {
      await res.body?.cancel();
    } catch (_) {}
    return null;
  }

  if (!res.body || typeof res.body.getReader !== 'function' || typeof ReadableStream === 'undefined') {
    const buf = await res.arrayBuffer();
    const head = new Uint8Array(buf, 0, Math.min(16, buf.byteLength));
    if (!hasValidMagicHeader(head, isGlb)) {
      return null;
    }
    return new Response(buf, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  }

  const reader = res.body.getReader();
  const initialChunks: Uint8Array[] = [];
  let collected = 0;

  while (collected < 12) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      initialChunks.push(value);
      collected += value.byteLength;
    }
  }

  const headerBytes = new Uint8Array(Math.min(16, collected));
  let offset = 0;
  for (const chunk of initialChunks) {
    if (offset >= headerBytes.length) break;
    const take = Math.min(chunk.byteLength, headerBytes.length - offset);
    headerBytes.set(chunk.subarray(0, take), offset);
    offset += take;
  }

  if (!hasValidMagicHeader(headerBytes, isGlb)) {
    try {
      await reader.cancel();
    } catch (_) {}
    return null;
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of initialChunks) {
        controller.enqueue(chunk);
      }
    },
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        if (value) {
          controller.enqueue(value);
        }
      } catch (err) {
        controller.error(err);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });

  return new Response(stream, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { name?: string; code?: number; message?: string };
  const name = String(anyErr.name || '');
  const msg = String(anyErr.message || err || '');
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    anyErr.code === 22 ||
    anyErr.code === 1014 ||
    /quota/i.test(msg)
  );
}

/**
 * Descarga y transmite un asset directamente a Cache Storage (Disco) sin usar res.clone()
 * para evitar duplicar buffers en RAM, validando Content-Type y cabecera mágica antes de guardar.
 * Si `cache.put()` falla por QuotaExceededError, aborta inmediatamente los espejos CDN restantes.
 */
async function cacheAssetToDisk(
  item: AssetDownloadItem,
  cache: Cache,
  cachedUrlSet: Set<string>,
  abortSignal?: AbortSignal
): Promise<{ ok: boolean; quotaExceeded?: boolean }> {
  const timeoutMs = item.type === 'Modelo 3D' ? 25000 : 7000;

  for (const url of item.urls) {
    if (abortSignal?.aborted) return { ok: false };
    const isGlb = item.type === 'Modelo 3D' || /\.glb(?:[?#]|$)/i.test(url);

    if (cachedUrlSet.has(url)) {
      try {
        const existing = await cache.match(url);
        if (existing && (await validateCachedResponse(existing, isGlb))) {
          registerVerifiedItemUrl(item, url);
          return { ok: true };
        }
      } catch (_) {}
      // Purgar entrada corrupta o envenenada previa para volver a descargarla limpiamente
      cachedUrlSet.delete(url);
      try {
        await cache.delete(url);
      } catch (_) {}
    }

    try {
      const res = await fetchWithTimeout(url, timeoutMs, abortSignal);
      if (!res) continue;

      const validatedRes = await buildValidatedCacheResponse(res, isGlb);
      if (validatedRes) {
        try {
          await cache.put(url, validatedRes);
        } catch (putErr) {
          if (isQuotaExceededError(putErr)) {
            return { ok: false, quotaExceeded: true };
          }
          throw putErr;
        }
        cachedUrlSet.add(url);
        registerVerifiedItemUrl(item, url);
        return { ok: true };
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        return { ok: false, quotaExceeded: true };
      }
      // Intentar con la siguiente URL candidata ante fallos de red/validación
    }
  }

  return { ok: false };
}

export function DiskCacheModal({ onClose, isOpen = true }: { onClose: () => void; isOpen?: boolean }) {
  const [downloading, setDownloading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentFile, setCurrentFile] = useState('');
  const [successCount, setSuccessCount] = useState(0);
  const [alreadyCachedCount, setAlreadyCachedCount] = useState<number | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [missingAssets, setMissingAssets] = useState<AssetDownloadItem[]>([]);
  const [showMissingDetails, setShowMissingDetails] = useState(false);
  const [copiedMissing, setCopiedMissing] = useState(false);
  const [spriteDiskItems, setSpriteDiskItems] = useState<AssetDownloadItem[]>(() =>
    buildCanonicalSpriteDiskItems()
  );

  const isMountedRef = useRef(true);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const downloadAbortRef = useRef<AbortController | null>(null);
  const activeDownloadIdRef = useRef<number>(0);
  const isAndroid = isAndroidDevice();

  const fullAssetManifest = useMemo(
    () => [...CRITICAL_ASSET_MANIFEST, ...spriteDiskItems],
    [spriteDiskItems]
  );

  const categorySummary = useMemo(() => {
    let bgAndLogo = 0;
    let glbModels = 0;
    let dice = 0;
    let portraitsAndUnits = 0;
    let orbs = 0;
    let sprites = 0;
    let extras = 0;

    for (const item of fullAssetManifest) {
      if (item.type === 'Fondo' || item.type === 'Logo') bgAndLogo++;
      else if (item.type === 'Modelo 3D') glbModels++;
      else if (item.type === 'Dado') dice++;
      else if (item.type === 'Retrato' || item.type === 'Criatura' || item.type === 'Titán') portraitsAndUnits++;
      else if (item.type === 'Orbe') orbs++;
      else if (item.type === 'Sprite') sprites++;
      else extras++;
    }

    return { bgAndLogo, glbModels, dice, portraitsAndUnits, orbs, sprites, extras };
  }, [fullAssetManifest]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeDownloadIdRef.current += 1;
      downloadAbortRef.current?.abort();
      downloadAbortRef.current = null;
    };
  }, []);

  // Si se cierra o reabre el modal, abortar descargas pendientes y reiniciar todo el estado de descarga y errores
  useEffect(() => {
    if (!isOpen) {
      activeDownloadIdRef.current += 1;
      if (downloadAbortRef.current) {
        downloadAbortRef.current.abort();
        downloadAbortRef.current = null;
      }
      setDownloading(false);
      setCompleted(false);
      setProgress(0);
      setSuccessCount(0);
      setStorageError(null);
      setMissingAssets([]);
      setCurrentFile('');
      setShowMissingDetails(false);
      setCopiedMissing(false);
    } else if (!downloadAbortRef.current) {
      setDownloading(false);
      setCompleted(false);
      setProgress(0);
      setSuccessCount(0);
      setStorageError(null);
      setMissingAssets([]);
      setCurrentFile('');
      setShowMissingDetails(false);
      setCopiedMissing(false);
    }
  }, [isOpen]);

  // Sincronizar sprites reales del repositorio al abrir el modal
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    getRepoSpriteFilesAsync(false)
      .then((allFiles) => {
        if (cancelled || !isMountedRef.current) return;
        const dedicatedSprites = allFiles.filter((p) => isDedicatedSpriteRepoPath(p));
        if (dedicatedSprites.length > 0) {
          setSpriteDiskItems(buildSpriteDiskItemsFromRepoPaths(dedicatedSprites));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Comprobación O(1) en memoria usando una única llamada cache.keys() en lugar de cientos de cache.match()
  useEffect(() => {
    if (!isOpen || !hasCacheStorageSupport()) {
      setAlreadyCachedCount(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const cache = await window.caches.open(CACHE_NAME);
        const requests = await cache.keys();
        if (cancelled || !isMountedRef.current) return;

        const cachedUrlSet = new Set<string>();
        for (const req of requests) {
          cachedUrlSet.add(req.url);
        }

        let found = 0;
        for (const item of fullAssetManifest) {
          if (item.urls.some((u) => cachedUrlSet.has(u))) {
            found++;
          }
        }
        setAlreadyCachedCount(found);
      } catch (_) {}
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, fullAssetManifest]);

  if (!isOpen) return null;

  const isCacheSupported = hasCacheStorageSupport();
  const totalAssets = fullAssetManifest.length;

  const startDiskCache = async () => {
    if (downloading || downloadAbortRef.current) return;

    if (!isCacheSupported) {
      setStorageError(
        'Cache Storage API no está disponible en este navegador o contexto actual (requiere HTTPS o entorno compatible). No se almacenaron archivos en disco.'
      );
      setCompleted(false);
      setProgress(0);
      setSuccessCount(0);
      gameAudio.playErrorBuzz();
      return;
    }

    const runId = ++activeDownloadIdRef.current;
    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    downloadAbortRef.current = abortController;

    setStorageError(null);
    setDownloading(true);
    setCompleted(false);
    setProgress(0);
    setSuccessCount(0);
    setMissingAssets([]);
    setShowMissingDetails(false);
    setCopiedMissing(false);
    gameAudio.playPowerupChime();

    try {
      let cache: Cache;
      let cachedUrlSet = new Set<string>();
      try {
        cache = await window.caches.open(CACHE_NAME);
        const existingReqs = await cache.keys();
        cachedUrlSet = new Set(existingReqs.map((req) => req.url));
      } catch (_) {
        if (!isMountedRef.current || activeDownloadIdRef.current !== runId) return;
        setStorageError(
          'No se pudo abrir el almacenamiento local en disco (Cache Storage bloqueado o sin cuota disponible).'
        );
        setCompleted(false);
        setProgress(0);
        setSuccessCount(0);
        gameAudio.playErrorBuzz();
        return;
      }

      if (!isMountedRef.current || !isOpenRef.current || abortController?.signal.aborted || activeDownloadIdRef.current !== runId) {
        return;
      }

      let activeSpriteItems = spriteDiskItems;
      try {
        const latestFiles = await getRepoSpriteFilesAsync(true);
        const dedicated = latestFiles.filter((p) => isDedicatedSpriteRepoPath(p));
        if (dedicated.length > 0) {
          activeSpriteItems = buildSpriteDiskItemsFromRepoPaths(dedicated);
          if (isMountedRef.current) {
            setSpriteDiskItems(activeSpriteItems);
          }
        }
      } catch (_) {}

      const activeManifest = [...CRITICAL_ASSET_MANIFEST, ...activeSpriteItems];
      const total = activeManifest.length;
      const manifestIndexMap = new Map<string, number>();
      activeManifest.forEach((entry, idx) => manifestIndexMap.set(entry.id, idx));
      let loaded = 0;
      let successes = 0;
      let quotaHit = false;
      const processedIds = new Set<string>();
      const failedItems: AssetDownloadItem[] = [];

      // Separar archivos ligeros (lotes pequeños de 2 en Android / 4 en PC) de los modelos 3D GLB pesados (estrictamente secuencial 1 a 1)
      const lightItems = activeManifest.filter((item) => item.type !== 'Modelo 3D');
      const heavyGlbItems = activeManifest.filter((item) => item.type === 'Modelo 3D');

      const lightBatchSize = isAndroid ? 2 : 4;
      for (let i = 0; i < lightItems.length; i += lightBatchSize) {
        if (quotaHit) break;
        if (!isMountedRef.current || !isOpenRef.current || abortController?.signal.aborted || activeDownloadIdRef.current !== runId) return;

        const batch = lightItems.slice(i, i + lightBatchSize);
        const activeLabels = new Set(batch.map((item) => `[${item.type}] ${item.name}`));
        setCurrentFile(`Guardando (${loaded + 1}/${total}): ${batch[0]?.name || ''}`);

        await Promise.all(
          batch.map(async (item) => {
            const itemLabel = `[${item.type}] ${item.name}`;
            const result = await cacheAssetToDisk(item, cache, cachedUrlSet, abortController?.signal);
            if (!isMountedRef.current || !isOpenRef.current || activeDownloadIdRef.current !== runId) return;
            if (abortController?.signal.aborted && !quotaHit && !result.quotaExceeded) return;

            processedIds.add(item.id);
            activeLabels.delete(itemLabel);
            if (result.ok) {
              successes++;
              setSuccessCount(successes);
            } else {
              failedItems.push(item);
              if (result.quotaExceeded) {
                quotaHit = true;
                abortController?.abort();
              }
            }
            loaded++;
            setProgress(Math.min(100, Math.round((loaded / total) * 100)));

            if (activeLabels.size > 0) {
              setCurrentFile(`Descargando (${loaded}/${total}): ${Array.from(activeLabels)[0]}`);
            } else {
              setCurrentFile(`Guardado (${loaded}/${total}): ${itemLabel}`);
            }
          })
        );

        if (quotaHit) break;
        if (!isMountedRef.current || !isOpenRef.current || abortController?.signal.aborted || activeDownloadIdRef.current !== runId) return;
        await new Promise((r) => setTimeout(r, isAndroid ? 16 : 8));
      }

      // Pre-cachear decodificadores Draco (WASM + JS) para que los GLBs en disco funcionen 100% offline
      if (!quotaHit && !abortController?.signal.aborted && activeDownloadIdRef.current === runId) {
        setCurrentFile('Guardando decodificador 3D Draco offline...');
        await cacheDracoDecodersToDisk(abortController?.signal).catch(() => false);
        if (!isMountedRef.current || !isOpenRef.current || abortController?.signal.aborted || activeDownloadIdRef.current !== runId) {
          return;
        }
      }

      // Modelos 3D (.glb) pesados: estrictamente secuenciales (1 a la vez) para evitar picos de RAM/OOM en Android
      for (const item of heavyGlbItems) {
        if (quotaHit) break;
        if (!isMountedRef.current || !isOpenRef.current || abortController?.signal.aborted || activeDownloadIdRef.current !== runId) return;

        const itemLabel = `[${item.type}] ${item.name}`;
        setCurrentFile(`Descargando (${loaded + 1}/${total}): ${itemLabel}`);

        const result = await cacheAssetToDisk(item, cache, cachedUrlSet, abortController?.signal);
        if (!isMountedRef.current || !isOpenRef.current || activeDownloadIdRef.current !== runId) return;
        if (abortController?.signal.aborted && !quotaHit && !result.quotaExceeded) return;

        processedIds.add(item.id);
        if (result.ok) {
          successes++;
          setSuccessCount(successes);
        } else {
          failedItems.push(item);
          if (result.quotaExceeded) {
            quotaHit = true;
            abortController?.abort();
            break;
          }
        }
        loaded++;
        setProgress(Math.min(100, Math.round((loaded / total) * 100)));
        setCurrentFile(`Guardado (${loaded}/${total}): ${itemLabel}`);

        // Pausa breve entre GLBs grandes para permitir que el navegador libere el buffer nativo
        await new Promise((r) => setTimeout(r, isAndroid ? 48 : 16));
      }

      if (!isMountedRef.current || !isOpenRef.current || activeDownloadIdRef.current !== runId) return;
      if (abortController?.signal.aborted && !quotaHit) return;

      if (quotaHit) {
        for (const entry of activeManifest) {
          if (!processedIds.has(entry.id)) {
            failedItems.push(entry);
          }
        }
      }

      failedItems.sort(
        (a, b) => (manifestIndexMap.get(a.id) ?? 0) - (manifestIndexMap.get(b.id) ?? 0)
      );
      setMissingAssets(failedItems);
      setProgress(quotaHit ? Math.min(99, Math.round((loaded / total) * 100)) : 100);
      setCompleted(true);
      setAlreadyCachedCount(successes);
      if (quotaHit) {
        setStorageError(
          `Espacio de almacenamiento agotado (QuotaExceededError). Se guardaron ${successes}/${total} archivos antes de llenar la cuota del dispositivo.`
        );
        gameAudio.playErrorBuzz();
      } else if (successes === 0) {
        setStorageError('No se pudo descargar ningún archivo al almacenamiento en disco. Verifica tu conexión.');
        gameAudio.playErrorBuzz();
      } else {
        gameAudio.playVictoryFanfare();
      }
    } finally {
      if (activeDownloadIdRef.current === runId) {
        downloadAbortRef.current = null;
        if (isMountedRef.current) {
          setDownloading(false);
        }
      }
    }
  };

  const allSucceeded = completed && successCount === totalAssets;
  const partialSuccess = completed && successCount > 0 && successCount < totalAssets;
  const noneSucceeded = completed && successCount === 0;

  const getPrimaryAssetFileName = (item: AssetDownloadItem): string => {
    const firstUrl = item.urls[0] || '';
    try {
      const cleanPath = decodeURIComponent(new URL(firstUrl).pathname);
      const parts = cleanPath.split('/').filter(Boolean);
      return parts.slice(-2).join('/') || firstUrl;
    } catch {
      const parts = firstUrl.split('/').filter(Boolean);
      return parts.slice(-2).join('/') || item.id;
    }
  };

  const missingSummaryByType = missingAssets.reduce<Record<string, number>>((acc, item) => {
    acc[item.type] = (acc[item.type] || 0) + 1;
    return acc;
  }, {});

  const handleCopyMissingList = async () => {
    if (missingAssets.length === 0) return;
    const text = missingAssets
      .map((item, idx) => `${idx + 1}. [${item.type}] ${item.name} -> ${getPrimaryAssetFileName(item)}`)
      .join('\n');
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedMissing(true);
        gameAudio.playCrispClick();
      }
    } catch (_) {}
  };

  return (
    <div
      className={`fixed inset-0 z-50 overflow-y-auto touch-auto animate-fadeIn p-3 sm:p-5 md:p-6 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex items-center justify-center ${
        isAndroid ? 'bg-[#020617]/92' : 'bg-[#020617]/82 backdrop-blur-md'
      }`}
    >
      <div
        className="relative w-full max-w-xl bg-[#040b1a]/95 border border-cyan-400/50 rounded-2xl p-4 sm:p-6 shadow-[0_0_55px_rgba(2,6,23,0.95),0_0_28px_rgba(6,182,212,0.22)] flex flex-col text-slate-100 max-h-[92dvh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl opacity-80"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(34, 211, 238, 0.14) 0%, transparent 62%)',
          }}
        />

        {/* Cabecera */}
        <div className="relative z-10 flex items-start justify-between border-b border-cyan-500/25 pb-3 mb-3.5 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.25)] shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="block text-[9.5px] sm:text-[10px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase">
                CACHÉ OFFLINE • DISCO LOCAL
              </span>
              <h2 className="text-sm sm:text-base md:text-lg font-serif font-black tracking-wide text-white uppercase leading-tight mt-0.5">
                GUARDAR ASSETS EN DISCO
              </h2>
              <p className="text-[10px] sm:text-[11px] text-slate-400 leading-snug mt-0.5">
                Almacena los {totalAssets} archivos del juego en tu dispositivo sin consumir RAM
                {alreadyCachedCount !== null && alreadyCachedCount > 0 && !downloading && !completed
                  ? ` • En disco: ${alreadyCachedCount}/${totalAssets}`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              downloadAbortRef.current?.abort();
              gameAudio.playCrispClick();
              onClose();
            }}
            className="w-8 h-8 rounded-xl bg-slate-900/90 hover:bg-rose-950/80 text-slate-300 hover:text-rose-300 border border-slate-700/80 hover:border-rose-500/60 flex items-center justify-center text-xs sm:text-sm font-bold transition active:scale-95 cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        {/* Resumen del paquete de descarga */}
        <div className="relative z-10 bg-slate-900/65 border border-cyan-500/20 rounded-xl p-3 sm:p-4 mb-3 text-xs space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 text-slate-300 pb-2 border-b border-slate-800/90">
            <span className="text-[11px] sm:text-xs text-slate-300">
              Almacenamiento permanente:
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/12 border border-cyan-400/35 text-cyan-300 font-mono font-bold text-[10.5px] sm:text-xs">
              {isCacheSupported ? 'Cache Storage API' : 'No disponible'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[10.5px] sm:text-[11.5px] text-slate-300/90 leading-snug">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.bgAndLogo} Fondos, Campañas y Logo</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.glbModels} Modelos 3D GLB oficiales</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.dice} Dados Reales de Combate</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.portraitsAndUnits} Retratos, Criaturas y Titanes</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.orbs} Orbes Elementales</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.extras} Insignias, Hechizos, Forja e Iconos</span>
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
              <span>{categorySummary.sprites} Sprites de Personajes (Repositorio)</span>
            </div>
          </div>

          <div className="text-[10px] sm:text-[11px] text-emerald-300/95 bg-emerald-950/30 border border-emerald-500/25 rounded-lg px-3 py-2 leading-snug flex items-start gap-2">
            <span className="text-emerald-400 font-bold shrink-0">✓</span>
            <span>
              <strong className="text-emerald-300">Cero impacto en RAM:</strong> Los archivos se guardan secuencialmente en disco interno sin acumular buffers en memoria.
            </span>
          </div>
        </div>

        {(!isCacheSupported || storageError) && (
          <div className="relative z-10 bg-rose-950/60 border border-rose-500/55 rounded-xl p-3 mb-3 text-rose-200 text-[10.5px] sm:text-xs font-sans flex items-start gap-2 shrink-0 leading-snug">
            <span className="shrink-0">⚠️</span>
            <span>
              {storageError ||
                'Tu navegador o contexto actual no permite usar Cache Storage API (requiere conexión segura HTTPS o contexto compatible). La descarga offline en disco no está disponible aquí.'}
            </span>
          </div>
        )}

        {(downloading || completed) && (
          <div className="relative z-10 bg-slate-950/85 border border-cyan-500/25 rounded-xl p-3 mb-3 flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-slate-200 font-serif font-bold text-[10.5px] sm:text-xs truncate flex-1 min-w-0">
                {allSucceeded
                  ? '¡Todos los assets guardados en Disco Local!'
                  : partialSuccess
                  ? `Almacenados en Disco: ${successCount}/${totalAssets} archivos disponibles`
                  : noneSucceeded
                  ? 'No se pudieron guardar los archivos en Disco'
                  : currentFile}
              </span>
              <span className="text-cyan-300 font-mono font-bold text-xs shrink-0">{progress}%</span>
            </div>

            <div className="w-full h-2.5 bg-slate-900 rounded-lg overflow-hidden border border-slate-700/80 p-0.5 relative shadow-inner">
              <div
                className={`h-full rounded-md transition-all duration-150 ${
                  allSucceeded
                    ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)]'
                    : partialSuccess
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.7)]'
                    : noneSucceeded
                    ? 'bg-gradient-to-r from-rose-600 to-rose-400 shadow-[0_0_15px_rgba(244,63,94,0.7)]'
                    : 'bg-gradient-to-r from-blue-500 via-cyan-400 to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.8)]'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>

            {completed && allSucceeded && (
              <div className="flex items-center gap-1.5 mt-0.5 text-emerald-400 text-[10.5px] sm:text-xs font-serif font-bold animate-fadeIn leading-tight">
                <span>✓</span>
                <span>
                  ¡Completado! {successCount}/{totalAssets} archivos almacenados en disco listos para carga instantánea.
                </span>
              </div>
            )}

            {completed && partialSuccess && (
              <div className="flex flex-col gap-1.5 mt-0.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2 text-amber-300 text-[10px] sm:text-xs font-serif font-bold leading-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">⚠️</span>
                    <span>
                      Descarga finalizada: {successCount}/{totalAssets} archivos almacenados ({totalAssets - successCount} opcionales no publicados en origen).
                    </span>
                  </div>
                  {missingAssets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setShowMissingDetails((prev) => !prev);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-mono text-[9.5px] sm:text-[10px] shrink-0 cursor-pointer transition"
                    >
                      {showMissingDetails ? 'Ocultar lista ▲' : `Ver los ${missingAssets.length} ▼`}
                    </button>
                  )}
                </div>

                {showMissingDetails && missingAssets.length > 0 && (
                  <div className="bg-slate-950/90 border border-amber-500/40 rounded-xl p-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-800 pb-1">
                      <div className="flex items-center gap-1.5 flex-wrap text-[9px] sm:text-[10px] font-mono text-amber-200/90">
                        {Object.entries(missingSummaryByType).map(([type, count]) => (
                          <span
                            key={type}
                            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300"
                          >
                            {type}: <strong className="text-amber-300">{count}</strong>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyMissingList}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[9.5px] font-mono text-cyan-300 cursor-pointer transition shrink-0"
                      >
                        {copiedMissing ? '✓ Copiado' : 'Copiar lista'}
                      </button>
                    </div>

                    <div className="max-h-36 sm:max-h-44 overflow-y-auto touch-pan-y pr-1 space-y-1">
                      {missingAssets.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-[9.5px] sm:text-[10.5px] bg-slate-900/70 rounded-lg px-2 py-1 border border-slate-800/80"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-slate-500 font-mono shrink-0">{idx + 1}.</span>
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono text-[8.5px] shrink-0">
                              {item.type}
                            </span>
                            <span className="text-slate-200 font-sans truncate">{item.name}</span>
                          </div>
                          <span className="text-slate-400 font-mono text-[8.5px] sm:text-[9px] truncate max-w-[44%] shrink-0">
                            {getPrimaryAssetFileName(item)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {completed && noneSucceeded && (
              <div className="flex items-center gap-1.5 mt-0.5 text-rose-300 text-[10px] sm:text-xs font-serif font-bold animate-fadeIn leading-tight">
                <span>✕</span>
                <span>0/{totalAssets} archivos guardados en disco. Revisa tu conexión o permisos de almacenamiento.</span>
              </div>
            )}
          </div>
        )}

        {/* Barra inferior de acciones */}
        <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-800/80 mt-auto shrink-0">
          {!downloading && isCacheSupported && (alreadyCachedCount ?? 0) > 0 && (
            <button
              type="button"
              onClick={async () => {
                gameAudio.playCrispClick();
                await Promise.all([
                  UniversalAssetCache.clearDiskCache(),
                  clearDracoDecodersCache(),
                ]);
                setAlreadyCachedCount(0);
                setCompleted(false);
                setProgress(0);
                setSuccessCount(0);
                setMissingAssets([]);
                setCurrentFile('');
              }}
              className="py-2.5 px-4 rounded-xl font-serif font-bold text-xs tracking-wider bg-slate-900/90 hover:bg-rose-950/80 text-rose-300 border border-rose-500/50 transition transform active:scale-95 cursor-pointer text-center"
            >
              LIMPIAR CACHÉ
            </button>
          )}

          {!completed && (
            <button
              type="button"
              disabled={downloading || !isCacheSupported}
              onClick={startDiskCache}
              className={`flex-1 sm:flex-initial py-2.5 px-5 sm:px-6 rounded-xl font-serif font-black text-xs tracking-wider uppercase border transition transform active:scale-95 flex items-center justify-center gap-2 ${
                downloading || !isCacheSupported
                  ? 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 text-white border-cyan-300/75 shadow-[0_0_24px_rgba(37,99,235,0.5)] hover:brightness-110 cursor-pointer'
              }`}
            >
              <span>
                {!isCacheSupported
                  ? 'CACHE STORAGE NO DISPONIBLE'
                  : downloading
                  ? 'GUARDANDO EN DISCO...'
                  : storageError
                  ? 'REINTENTAR DESCARGA'
                  : `DESCARGAR ASSETS (${totalAssets} ARCHIVOS)`}
              </span>
            </button>
          )}

          {completed && (noneSucceeded || partialSuccess) && (
            <button
              type="button"
              disabled={downloading || !isCacheSupported}
              onClick={startDiskCache}
              className="py-2.5 px-5 rounded-xl font-serif font-black text-xs tracking-wider uppercase bg-amber-500/90 hover:bg-amber-400 text-slate-950 border border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.45)] transition transform active:scale-95 cursor-pointer text-center"
            >
              REINTENTAR
            </button>
          )}

          {completed && (
            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onClose();
              }}
              className="py-2.5 px-6 rounded-xl font-serif font-black text-xs tracking-wider uppercase bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 border border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.55)] hover:brightness-110 transition transform active:scale-95 cursor-pointer text-center"
            >
              CERRAR Y JUGAR
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
