/**
 * Capa de abstracción IndexedDB tipo Dexie / Promise-based Database Engine
 * Provee transacciones asíncronas basadas en promesas, cero bloqueos en el hilo principal
 * y soporte resiliente offline para inventario de dados, orbes, progresos y personalización.
 * Incluye gestión de cuota (QuotaExceededError), limpieza selectiva de cachés temporales
 * y doble capa de respaldo (LocalStorage / Memoria Volátil) sin borrar partidas guardadas.
 */

const DB_NAME = 'TorneoCampeonesDB';
const DB_VERSION = 1;

export interface DBRecord<T = unknown> {
  key: string;
  data: T;
  updatedAt: number;
}

class TacticalDexieDB {
  private dbPromise: Promise<IDBDatabase> | null = null;
  // Estrategia de respaldo 3 en memoria por si IndexedDB y LocalStorage fallan simultáneamente
  private memoryFallback: Map<string, unknown> = new Map();

  private isQuotaExceededError(err: any): boolean {
    if (!err) return false;
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }

  private isClosedConnectionError(err: any): boolean {
    if (!err) return false;
    const msg = String(err.message || '').toLowerCase();
    return (
      err.name === 'InvalidStateError' ||
      msg.includes('closing') ||
      msg.includes('closed')
    );
  }

  /**
   * Elimina ÚNICAMENTE claves efímeras de caché o fallback en localStorage,
   * preservando intactas las partidas guardadas (dungeon_dice_save, campañas, presets y tutoriales).
   */
  private purgeLocalStorageCacheKeys(excludeKey?: string): number {
    if (typeof window === 'undefined' || !window.localStorage) return 0;

    const keysToRemove: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k === excludeKey) continue;
        if (
          k.startsWith('cache_') ||
          k.startsWith('temp_') ||
          k.startsWith('asset_candidate_') ||
          k.startsWith('idb_fallback_')
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch (_) {}
      });
    } catch (_) {}

    return keysToRemove.length;
  }

  private getDB(): Promise<IDBDatabase> {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return Promise.reject(new Error('IndexedDB not supported in this environment'));
    }

    if (this.dbPromise) {
      return this.dbPromise;
    }

    const openPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let settled = false;
      const failOpen = (err: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (this.dbPromise === openPromise) {
          this.dbPromise = null;
        }
        reject(err instanceof Error ? err : new Error(String(err || 'IndexedDB open failed')));
      };

      const timer = setTimeout(() => {
        failOpen(new Error('IndexedDB open timeout'));
      }, 3500);

      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;

          // Stores organizados para consultas complejas y alto rendimiento
          if (!db.objectStoreNames.contains('gameProgress')) {
            db.createObjectStore('gameProgress', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('inventory')) {
            db.createObjectStore('inventory', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('customization')) {
            db.createObjectStore('customization', { keyPath: 'key' });
          }
        };

        request.onsuccess = () => {
          clearTimeout(timer);
          const db = request.result;
          if (settled) {
            try {
              db.close();
            } catch (_) {}
            return;
          }
          settled = true;

          db.onclose = () => {
            if (this.dbPromise === openPromise) {
              this.dbPromise = null;
            }
          };
          db.onversionchange = () => {
            try {
              db.close();
            } catch (_) {}
            if (this.dbPromise === openPromise) {
              this.dbPromise = null;
            }
          };

          resolve(db);
        };

        request.onerror = () => {
          failOpen(request.error || new Error('IndexedDB open error'));
        };

        request.onblocked = () => {
          failOpen(new Error('IndexedDB open blocked'));
        };
      } catch (err) {
        failOpen(err);
      }
    });

    this.dbPromise = openPromise;
    return openPromise;
  }

  private async runWithRecoverableDB<R>(op: (db: IDBDatabase) => Promise<R>): Promise<R> {
    const db = await this.getDB();
    try {
      return await op(db);
    } catch (err) {
      if (this.isClosedConnectionError(err)) {
        this.dbPromise = null;
        const freshDb = await this.getDB();
        return await op(freshDb);
      }
      throw err;
    }
  }

  /**
   * Purga el almacén IndexedDB de blobs binarios de imágenes (`ddb_blobs_db_v4`)
   * y cachés HTTP de imágenes efímeras para liberar espacio real de cuota sin tocar partidas guardadas.
   */
  private async purgeExternalImageBlobCaches(): Promise<void> {
    if (typeof window === 'undefined') return;

    // 1. Limpiar almacén de blobs binarios de imágenes en IndexedDB ('ddb_blobs_db_v4' / legacy)
    if (window.indexedDB) {
      const idbAny = window.indexedDB as any;
      if (typeof idbAny.databases === 'function') {
        try {
          const dbs: Array<{ name?: string }> = await idbAny.databases();
          const legacyBlobDbs = dbs
            .map((d) => d.name)
            .filter((name): name is string =>
              Boolean(name && /^ddb_blobs_db_v[1-3]$/.test(name))
            );
          await Promise.all(
            legacyBlobDbs.map(
              (name) =>
                new Promise<void>((resolve) => {
                  try {
                    const delReq = window.indexedDB.deleteDatabase(name);
                    delReq.onsuccess = () => resolve();
                    delReq.onerror = () => resolve();
                    delReq.onblocked = () => resolve();
                  } catch (_) {
                    resolve();
                  }
                })
            )
          );
        } catch (_) {}
      }

      try {
        await new Promise<void>((resolve) => {
          const req = window.indexedDB.open('ddb_blobs_db_v4', 1);
          req.onupgradeneeded = () => {
            const blobDb = req.result;
            if (!blobDb.objectStoreNames.contains('blobs')) {
              blobDb.createObjectStore('blobs');
            }
          };
          req.onsuccess = () => {
            const blobDb = req.result;
            try {
              if (blobDb.objectStoreNames.contains('blobs')) {
                const tx = blobDb.transaction('blobs', 'readwrite');
                tx.objectStore('blobs').clear();
                tx.oncomplete = () => {
                  try {
                    blobDb.close();
                  } catch (_) {}
                  resolve();
                };
                tx.onerror = () => {
                  try {
                    blobDb.close();
                  } catch (_) {}
                  resolve();
                };
              } else {
                blobDb.close();
                resolve();
              }
            } catch (_) {
              try {
                blobDb.close();
              } catch (__) {}
              resolve();
            }
          };
          req.onerror = () => resolve();
        });
      } catch (_) {}
    }

    // 2. Limpiar Cache Storage transitoria de imágenes (preservando la descarga manual offline si no es necesario)
    if ('caches' in window && window.caches) {
      try {
        await window.caches.delete('ddb-images-cache-v4');
      } catch (_) {}
    }
  }

  /**
   * Limpieza de emergencia por cuota de almacenamiento agotada (QuotaExceededError).
   * Inspecciona los 3 objectStores ('gameProgress', 'inventory', 'customization'),
   * elimina cachés, claves obsoletas/desconocidas y espejos redundantes de slots cuando
   * existe `main_save`, además de purgar blobs binarios cacheados (`ddb_blobs_db_v4`)
   * y claves temporales de LocalStorage.
   */
  async purgeStaleCache(options?: {
    aggressive?: boolean;
    excludeStore?: 'gameProgress' | 'inventory' | 'customization';
    excludeKey?: string;
  }): Promise<void> {
    const aggressive = Boolean(options?.aggressive);
    const protectedKeysByStore: Record<'gameProgress' | 'inventory' | 'customization', Set<string>> = {
      gameProgress: new Set([
        'main_save',
        'campaign_0_slot',
        'campaign_1_slot',
        'campaign_2_slot',
        'campaign_3_slot',
      ]),
      inventory: new Set(['player_deck', 'player_orbs', 'forge_inventory']),
      customization: new Set(['master_piece', 'tiered_achievements']),
    };

    try {
      const db = await this.getDB();

      // Verificar si existe main_save íntegro para saber si los slots/espejos son redundantes
      let mainSaveUpdatedAt: number | null = null;
      try {
        const mainRecord = await new Promise<DBRecord<any> | undefined>((resolve) => {
          const tx = db.transaction('gameProgress', 'readonly');
          const req = tx.objectStore('gameProgress').get('main_save');
          req.onsuccess = () => resolve(req.result as DBRecord<any> | undefined);
          req.onerror = () => resolve(undefined);
        });
        if (mainRecord?.data && typeof mainRecord.data === 'object' && mainRecord.data.playerName) {
          mainSaveUpdatedAt = mainRecord.updatedAt || mainRecord.data.timestamp || Date.now();
        }
      } catch (_) {}

      const storeNames: Array<'gameProgress' | 'inventory' | 'customization'> = [
        'gameProgress',
        'inventory',
        'customization',
      ];
      const now = Date.now();

      for (const sName of storeNames) {
        try {
          await new Promise<void>((resolve) => {
            const tx = db.transaction(sName, 'readwrite');
            const store = tx.objectStore(sName);
            const req = store.openCursor();

            req.onsuccess = (e) => {
              const cursor = (e.target as IDBRequest<IDBCursorWithValue>).result;
              if (cursor) {
                const record = cursor.value as DBRecord<any>;
                const key = record?.key;
                const isExcluded = sName === options?.excludeStore && key === options?.excludeKey;

                if (key && !isExcluded) {
                  const isTempOrCachePrefix =
                    key.startsWith('temp_') ||
                    key.startsWith('cache_') ||
                    key.startsWith('asset_candidate_') ||
                    key.startsWith('idb_fallback_') ||
                    key.startsWith('stale_');
                  const isUnrecognizedKey = !protectedKeysByStore[sName].has(key);
                  const expiresAt =
                    record?.data && typeof record.data === 'object' ? Number((record.data as any).expiresAt) : NaN;
                  const isExpiredRecord = Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt < now;

                  // En gameProgress, los campaign_*_slot antiguos/inactivos ya cubiertos por main_save pueden purgarse
                  const isSupersededCampaignSlot =
                    sName === 'gameProgress' &&
                    key !== 'main_save' &&
                    key.startsWith('campaign_') &&
                    mainSaveUpdatedAt !== null &&
                    (aggressive ||
                      (record.updatedAt || 0) <= mainSaveUpdatedAt ||
                      (record.data && record.data.status === 'INACTIVA' && !record.data.completed));

                  // En modo agresivo (cuando la cuota sigue agotada al escribir main_save), liberar espejos redundantes ya embebidos en main_save
                  const isRedundantMirror =
                    aggressive &&
                    mainSaveUpdatedAt !== null &&
                    (sName === 'inventory' || sName === 'customization');

                  if (
                    isTempOrCachePrefix ||
                    isUnrecognizedKey ||
                    isExpiredRecord ||
                    isSupersededCampaignSlot ||
                    isRedundantMirror
                  ) {
                    cursor.delete();
                  }
                }
                cursor.continue();
              }
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          });
        } catch (_) {}
      }
    } catch (_) {}

    // Liberar espacio real de blobs binarios de imágenes en IndexedDB y Cache Storage
    await this.purgeExternalImageBlobCaches();

    // Limpieza selectiva en LocalStorage de entradas no críticas
    this.purgeLocalStorageCacheKeys();
  }

  async set<T>(storeName: 'gameProgress' | 'inventory' | 'customization', key: string, data: T): Promise<boolean> {
    const memoryKey = `${storeName}_${key}`;
    this.memoryFallback.set(memoryKey, data);

    const writeToIdb = async (): Promise<void> => {
      await this.runWithRecoverableDB(
        (db) =>
          new Promise<void>((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const record: DBRecord<T> = { key, data, updatedAt: Date.now() };
            let settled = false;

            const finishReject = (err: unknown) => {
              if (settled) return;
              settled = true;
              reject(err || new Error('IndexedDB transaction failed'));
            };

            tx.oncomplete = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            tx.onabort = () => finishReject(tx.error || new Error('IndexedDB transaction aborted'));
            tx.onerror = () => finishReject(tx.error || new Error('IndexedDB transaction error'));

            const req = store.put(record);
            req.onerror = () => finishReject(req.error);
          })
      );
    };

    try {
      await writeToIdb();
      return true;
    } catch (err: any) {
      // Si la cuota de disco se agotó, purgar cachés temporales y reintentar
      if (this.isQuotaExceededError(err)) {
        try {
          await this.purgeStaleCache({ excludeStore: storeName, excludeKey: key });
          await writeToIdb();
          return true;
        } catch (retryErr: any) {
          if (this.isQuotaExceededError(retryErr)) {
            try {
              await this.purgeStaleCache({
                aggressive: true,
                excludeStore: storeName,
                excludeKey: key,
              });
              await writeToIdb();
              return true;
            } catch (_) {}
          }
        }
      }

      // Fallback 1: LocalStorage con protección selectiva ante fallo de cuota
      const fallbackKey = `idb_fallback_${storeName}_${key}`;
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(fallbackKey, JSON.stringify(data));
          return true;
        }
      } catch (lsErr: any) {
        // Si localStorage también se llena, purgar ÚNICAMENTE cachés y fallbacks obsoletos (nunca localStorage.clear())
        if (this.isQuotaExceededError(lsErr)) {
          try {
            const removed = this.purgeLocalStorageCacheKeys(fallbackKey);
            if (removed > 0) {
              localStorage.setItem(fallbackKey, JSON.stringify(data));
              return true;
            }
          } catch (_) {}
        }
      }

      return false;
    }
  }

  async get<T>(storeName: 'gameProgress' | 'inventory' | 'customization', key: string): Promise<T | null> {
    try {
      const result = await this.runWithRecoverableDB(
        (db) =>
          new Promise<T | null>((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const req = store.get(key);

            req.onsuccess = () => {
              const res = req.result as DBRecord<T> | undefined;
              resolve(res ? res.data : null);
            };
            req.onerror = () => reject(req.error);
          })
      );

      if (result !== null) {
        return result;
      }
    } catch (_) {}

    // Fallback 1: LocalStorage
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = localStorage.getItem(`idb_fallback_${storeName}_${key}`);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}

    // Fallback 2: Memoria volátil
    const mem = this.memoryFallback.get(`${storeName}_${key}`) as T | undefined;
    return mem !== undefined ? mem : null;
  }

  async delete(storeName: 'gameProgress' | 'inventory' | 'customization', key: string): Promise<void> {
    this.memoryFallback.delete(`${storeName}_${key}`);

    try {
      await this.runWithRecoverableDB(
        (db) =>
          new Promise<void>((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const req = store.delete(key);

            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
          })
      );
    } catch (_) {}

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(`idb_fallback_${storeName}_${key}`);
      }
    } catch (_) {}
  }
}

export const dexieStorage = new TacticalDexieDB();
