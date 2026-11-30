/**
 * UniversalAssetCache.ts
 * Gestor unificado de almacenamiento y recuperación de assets (Texturas, Modelos .glb, Imágenes).
 * Diseñado específicamente para entornos web modernos, iframes aislados de Google Playground
 * y dispositivos móviles Android con cuotas dinámicas de almacenamiento.
 *
 * Correcciones críticas aplicadas:
 * 1. Deduplicación de peticiones concurrentes (in-flight request deduplication) para evitar memory leaks.
 * 2. Revocación segura de Blob URLs y sincronización de ciclo de vida con verifiedUrlCache.
 * 3. Manejo seguro de response.clone() y esquemas no soportados por Cache API (file:, data:, etc.).
 * 4. Validación estricta de candidateUrls (evita TypeError si es nulo, undefined o no iterable).
 * 5. Detección segura de Cache API en modo incógnito e iframes con sandbox restrictivo.
 */

import {
  removeVerifiedUrlIfBlob,
  releaseImageMemory,
  clearImageDiskCache,
  isUrlFailed,
  markUrlFailed,
  saveVerifiedUrl,
} from './imageOptimizer';
import { isLocalAssetUrl } from './assetSources';

const CACHE_NAME = 'torneo-campeones-universal-v1';
const DISK_PRELOAD_CACHE_NAME = 'torneo-campeones-disk-cache-v1';
const ASSET_FETCH_TIMEOUT_MS = 14000;
const GLB_MAGIC_UINT32 = 0x46546c67; // 'glTF' little-endian

class UniversalAssetCacheManager {
  private memoryBlobUrls: Map<string, string> = new Map();
  private resolvedSourceUrls: Map<string, string> = new Map();
  private inFlightRequests: Map<string, Promise<string | null>> = new Map();
  private cacheAvailable: boolean | null = null;
  private memoryEpoch = 0;

  /**
   * Comprueba de manera segura si la Cache API es realmente accesible y no está bloqueada
   * por restricciones de Incógnito, Safari ITP o iframes con sandbox de seguridad (Google Playground).
   */
  private async isCacheUsable(): Promise<boolean> {
    if (this.cacheAvailable !== null) {
      return this.cacheAvailable;
    }
    if (typeof window === 'undefined' || !('caches' in window)) {
      this.cacheAvailable = false;
      return false;
    }
    try {
      const testCache = await caches.open('ddb-probe-cache-test');
      await testCache.keys();
      await caches.delete('ddb-probe-cache-test').catch(() => {});
      this.cacheAvailable = true;
    } catch (_) {
      // Modo incógnito estricto o iframe restringido (SecurityError: Access to Storage is denied)
      this.cacheAvailable = false;
    }
    return this.cacheAvailable;
  }

  /**
   * Determina si una URL posee un esquema seguro y compatible con Cache API (http / https).
   * Los esquemas locales como file:, blob:, data: lanzan TypeError al llamar a cache.put.
   */
  private isCacheableScheme(url: string): boolean {
    return /^https?:\/\//i.test(url);
  }

  /**
   * Valida el Content-Type de una respuesta HTTP antes de cachearla o convertirla en Blob URL,
   * descartando respuestas HTML/JSON/texto de fallback (ej. 200 OK de SPA o portales cautivos).
   */
  private isValidAssetContentType(url: string, contentType: string | null): boolean {
    if (!contentType) return true;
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
      return false;
    }
    const isModel = /\.(glb|gltf)(?:[?#]|$)/i.test(url);
    if (isModel) {
      return (
        ct.startsWith('model/') ||
        ct.includes('application/octet-stream') ||
        ct.includes('application/gltf') ||
        ct.includes('binary/octet-stream')
      );
    }
    return ct.startsWith('image/') || ct.includes('application/octet-stream');
  }

  /**
   * Valida la cabecera binaria real del Blob descargado/cacheado antes de aceptarlo o persistirlo:
   * - `.glb`: exige firma mágica `glTF` (0x46546C67), versión 1 o 2 y longitud coherente.
   * - Imágenes/otros: descarta payloads HTML/XML/JSON ocultos tras un HTTP 200.
   */
  private async isValidAssetBlob(url: string, blob: Blob | null | undefined): Promise<boolean> {
    if (!blob || blob.size <= 0) return false;
    const blobMime = (blob.type || '').toLowerCase();
    if (
      blobMime.includes('text/html') ||
      blobMime.includes('application/xhtml') ||
      blobMime.includes('application/json') ||
      blobMime.includes('text/plain')
    ) {
      return false;
    }

    try {
      const headerSlice = blob.slice(0, 64);
      const buf = await headerSlice.arrayBuffer();
      if (!buf || buf.byteLength === 0) return false;
      const bytes = new Uint8Array(buf);

      const isGlb = /\.glb(?:[?#]|$)/i.test(url);
      if (isGlb) {
        if (buf.byteLength < 12) return false;
        const view = new DataView(buf);
        const magic = view.getUint32(0, true);
        const version = view.getUint32(4, true);
        const declaredLen = view.getUint32(8, true);
        return (
          magic === GLB_MAGIC_UINT32 &&
          (version === 1 || version === 2) &&
          declaredLen >= 12 &&
          declaredLen <= blob.size
        );
      }

      const isGltf = /\.gltf(?:[?#]|$)/i.test(url);
      let firstNonWs = -1;
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) {
          firstNonWs = i;
          break;
        }
      }
      if (firstNonWs !== -1) {
        const ch = bytes[firstNonWs];
        if (isGltf) {
          return ch === 0x7b; // '{'
        }
        // Rechazar texto HTML/XML/SVG/JSON devuelto como falsa imagen binaria
        if (ch === 0x3c /* '<' */ || ch === 0x7b /* '{' */) {
          return false;
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Obtiene la URL utilizable de un asset con deduplicación en vuelo,
   * lectura desde Cache API de disco y descarga con almacenamiento persistente.
   */
  async getAssetUrl(id: string, candidateUrls: string[]): Promise<string | null> {
    if (!id || typeof id !== 'string') return null;

    if (!candidateUrls || !Array.isArray(candidateUrls) || candidateUrls.length === 0) {
      return null;
    }

    if (this.memoryBlobUrls.has(id)) {
      return this.memoryBlobUrls.get(id)!;
    }

    const existingRequest = this.inFlightRequests.get(id);
    if (existingRequest) {
      return existingRequest;
    }

    const requestEpoch = this.memoryEpoch;
    const requestPromise = this.fetchAndCacheAsset(id, candidateUrls, requestEpoch).finally(() => {
      if (this.inFlightRequests.get(id) === requestPromise) {
        this.inFlightRequests.delete(id);
      }
    });

    this.inFlightRequests.set(id, requestPromise);
    return requestPromise;
  }

  private async fetchAndCacheAsset(
    id: string,
    candidateUrls: string[],
    requestEpoch: number
  ): Promise<string | null> {
    // 4. Validación defensiva de candidateUrls (evita TypeError: candidateUrls is not iterable)
    if (!candidateUrls || !Array.isArray(candidateUrls) || candidateUrls.length === 0) {
      return null;
    }

    const usableCache = await this.isCacheUsable();
    if (requestEpoch !== this.memoryEpoch) return null;

    // 1. Revisar si ya está en la Cache API del navegador/sistema operativo (caché universal o descarga offline)
    if (usableCache) {
      try {
        const cacheNames = [CACHE_NAME, DISK_PRELOAD_CACHE_NAME];
        for (const cName of cacheNames) {
          const cache = await caches.open(cName);
          if (requestEpoch !== this.memoryEpoch) return null;
          for (const url of candidateUrls) {
            if (!url || typeof url !== 'string' || !this.isCacheableScheme(url)) continue;
            try {
              const cachedResponse = await cache.match(url);
              if (requestEpoch !== this.memoryEpoch) return null;
              if (cachedResponse && cachedResponse.ok) {
                const ct = cachedResponse.headers.get('content-type');
                if (!this.isValidAssetContentType(url, ct)) {
                  cache.delete(url).catch(() => {});
                  continue;
                }
                const blob = await cachedResponse.blob();
                if (requestEpoch !== this.memoryEpoch) return null;
                if (!(await this.isValidAssetBlob(url, blob))) {
                  cache.delete(url).catch(() => {});
                  continue;
                }
                if (requestEpoch !== this.memoryEpoch) return null;
                // Comprobar antes de crear un nuevo Blob URL si otro flujo ya lo registró
                if (this.memoryBlobUrls.has(id)) {
                  return this.memoryBlobUrls.get(id)!;
                }
                const blobUrl = URL.createObjectURL(blob);
                this.memoryBlobUrls.set(id, blobUrl);
                this.resolvedSourceUrls.set(id, url);
                return blobUrl;
              }
            } catch (_) {}
          }
        }
      } catch (_) {
        // En caso de modo incógnito o restricciones de seguridad en iframes, continuar al fetch
      }
    }

    // 2. Descarga desde la red iterando las réplicas CDN candidatas (saltando URLs marcadas 404 salvo que todas fallaran)
    const nonFailedUrls = candidateUrls.filter((u) => !isUrlFailed(u));
    const networkCandidates = nonFailedUrls.length > 0 ? nonFailedUrls : candidateUrls;
    for (const url of networkCandidates) {
      if (requestEpoch !== this.memoryEpoch) return null;
      if (!url || typeof url !== 'string') continue;

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId =
        controller && typeof window !== 'undefined'
          ? window.setTimeout(() => controller.abort(), ASSET_FETCH_TIMEOUT_MS)
          : controller
          ? setTimeout(() => controller.abort(), ASSET_FETCH_TIMEOUT_MS)
          : null;

      try {
        const response = await fetch(url, {
          mode: isLocalAssetUrl(url) ? 'same-origin' : 'cors',
          signal: controller ? controller.signal : undefined,
        });
        if (requestEpoch !== this.memoryEpoch) return null;
        if (response && response.ok) {
          const ct = response.headers.get('content-type');
          if (!this.isValidAssetContentType(url, ct)) {
            try {
              await response.body?.cancel();
            } catch (_) {}
            markUrlFailed(url);
            continue;
          }

          const blob = await response.blob();
          if (requestEpoch !== this.memoryEpoch) return null;
          if (!(await this.isValidAssetBlob(url, blob))) {
            markUrlFailed(url);
            continue;
          }
          if (requestEpoch !== this.memoryEpoch) return null;

          // 3. Persistir en Cache API únicamente tras validar MIME, tamaño > 0 y cabecera binaria
          if (usableCache && this.isCacheableScheme(url)) {
            try {
              const cache = await caches.open(CACHE_NAME);
              if (requestEpoch === this.memoryEpoch) {
                const cacheContentType =
                  ct ||
                  (/\.(glb)(?:[?#]|$)/i.test(url)
                    ? 'model/gltf-binary'
                    : blob.type || 'application/octet-stream');
                cache
                  .put(
                    url,
                    new Response(blob, {
                      status: 200,
                      headers: { 'Content-Type': cacheContentType },
                    })
                  )
                  .catch(() => {});
              }
            } catch (_) {}
          }

          // Si durante el await de la red ya se registró una URL para este id, limpiar la previa
          if (this.memoryBlobUrls.has(id)) {
            const old = this.memoryBlobUrls.get(id)!;
            try {
              if (old.startsWith('blob:')) URL.revokeObjectURL(old);
            } catch (_) {}
          }

          saveVerifiedUrl(id, url);
          const blobUrl = URL.createObjectURL(blob);
          this.memoryBlobUrls.set(id, blobUrl);
          this.resolvedSourceUrls.set(id, url);
          return blobUrl;
        } else if (response && response.status >= 400) {
          try {
            await response.body?.cancel();
          } catch (_) {}
          markUrlFailed(url);
        }
      } catch (_) {
        markUrlFailed(url);
      } finally {
        if (timeoutId !== null) {
          clearTimeout(timeoutId as ReturnType<typeof setTimeout>);
        }
      }
    }

    return null;
  }

  /**
   * Limpieza de memoria RAM entre escenas (ej. de CityOverworld a COMBAT o HouseInteriorScene).
   * Revoca los Blob URLs en memoria RAM viva para no saturar dispositivos móviles con poca memoria,
   * manteniendo los archivos seguros en la Cache API de disco.
   *
   * CRÍTICO: Incrementa memoryEpoch para descartar peticiones en vuelo obsoletas y remueve
   * la referencia del verifiedUrlCache de imageOptimizer.
   */
  releaseMemory() {
    this.memoryEpoch += 1;
    this.memoryBlobUrls.forEach((blobUrl, id) => {
      try {
        if (blobUrl && blobUrl.startsWith('blob:')) {
          URL.revokeObjectURL(blobUrl);
          removeVerifiedUrlIfBlob(id, blobUrl);
        }
      } catch (_) {}
    });
    this.memoryBlobUrls.clear();
    this.resolvedSourceUrls.clear();
    this.inFlightRequests.clear();

    // Coordinar la liberación de Blob URLs y bitmaps en RAM dentro de imageOptimizer
    // manteniendo intacta la caché persistente en disco (Cache Storage / IndexedDB).
    releaseImageMemory();
  }

  /**
   * Limpieza explícita y unificada de todas las cachés persistentes en disco
   * (Cache Storage universal, precarga offline y cachés de disco de imageOptimizer).
   */
  async clearDiskCache(): Promise<void> {
    this.releaseMemory();
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        await caches.delete(CACHE_NAME);
      } catch (_) {}
      try {
        await caches.delete(DISK_PRELOAD_CACHE_NAME);
      } catch (_) {}
    }
    await clearImageDiskCache();
  }

  /**
   * Devuelve la URL HTTP original resuelta para un asset (útil cuando getAssetUrl devuelve un blob:).
   */
  getResolvedSourceUrl(id: string): string | null {
    return this.resolvedSourceUrls.get(id) || null;
  }

  /**
   * Obtiene la cantidad de assets en memoria RAM viva
   */
  getMemoryCount(): number {
    return this.memoryBlobUrls.size;
  }
}

export const UniversalAssetCache = new UniversalAssetCacheManager();
