import { preloadCityFloorGlb, isCityFloorGlbSettled, disposeCityFloorGlbAsset } from './CityFloor3D';
import { getFloorRenderMode } from './floorSpriteRenderer';
import { preloadMedievalHouseGlb, isMedievalHouseGlbSettled, disposeMedievalHouseGlbAsset } from './MedievalHouse';
import { preloadChurchGlb, isChurchGlbSettled, disposeChurchGlbAsset } from './MedievalChurch';
import { loadDistrictGlbModel, isDistrictGlbSettled, disposeDistrictGlbAssets } from './ProceduralDistrict';
import {
  preloadMedievalStallGlb,
  preloadMedievalFountainGlb,
  preloadMedievalLampGlb,
  isMedievalStallGlbSettled,
  isMedievalFountainGlbSettled,
  isMedievalLampGlbSettled,
  isCityAtmosphereGlbsSettled,
  disposeCityAtmosphereGlbAssets,
} from './MedievalCityAtmosphere';
import {
  preloadCratesGlb,
  preloadBarrelGlb,
  preloadPotGlb,
  isCratesGlbSettled,
  isBarrelGlbSettled,
  isPotGlbSettled,
  isMedievalPropsGlbsSettled,
  disposeMedievalPropsGlbAssets,
} from './MedievalProps';
import { disposeLazyGlbCache } from './gltfLoaderSingleton';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { getRepoSpriteFilesAsync } from './spriteCharacterRenderer';

export type CityPreloadProgressCallback = (loaded: number, total: number, currentLabel: string) => void;

let cityPreloadPromise: Promise<void> | null = null;
let cityPreloadEpoch = 0;
let cityLoadSettled = false;
let lastSettledCount = 0;
let lastTotalCount = 12;
let lastProgressLabel = 'Cargando modelos 3D de la Ciudadela...';
const progressListeners = new Set<CityPreloadProgressCallback>();

function isMobileClient(): boolean {
  return isMobileOptimizationTarget();
}

export function isCityEnvironmentLoadSettled(): boolean {
  const allModulesSettled =
    isCityFloorGlbSettled() &&
    isChurchGlbSettled() &&
    isDistrictGlbSettled('TAVERN') &&
    isDistrictGlbSettled('FORGE') &&
    isDistrictGlbSettled('SHOP') &&
    isDistrictGlbSettled('ARENA') &&
    isMedievalHouseGlbSettled() &&
    isCityAtmosphereGlbsSettled() &&
    isMedievalPropsGlbsSettled();

  cityLoadSettled = allModulesSettled;
  return cityLoadSettled;
}

export function getCityPreloadProgress(): { loaded: number; total: number; currentLabel: string } {
  return {
    loaded: lastSettledCount,
    total: lastTotalCount,
    currentLabel: lastProgressLabel,
  };
}

export function cancelCityEnvironmentPreload(): void {
  cityPreloadEpoch += 1;
  cityPreloadPromise = null;
  progressListeners.clear();
  cityLoadSettled = false;
}

export function preloadCityEnvironmentModels(
  onProgress?: CityPreloadProgressCallback
): Promise<void> {
  if (isCityEnvironmentLoadSettled()) {
    onProgress?.(lastTotalCount, lastTotalCount, 'Modelos 3D de la Ciudadela listos');
    return Promise.resolve();
  }

  if (onProgress) {
    progressListeners.add(onProgress);
    if (lastSettledCount > 0) {
      onProgress(lastSettledCount, lastTotalCount, lastProgressLabel);
    }
  }

  if (cityPreloadPromise) {
    return cityPreloadPromise.finally(() => {
      if (onProgress) progressListeners.delete(onProgress);
    });
  }

  const isMobile = isMobileClient();
  const preloadEpoch = cityPreloadEpoch;

  // Calentar en segundo plano el índice de sprites de personajes para la hibridación HD-2D + GLB
  void getRepoSpriteFilesAsync(false).catch(() => []);

  const tasks: Array<{ label: string; isDone: () => boolean; run: () => Promise<unknown> }> = [
    ...(getFloorRenderMode() === '3D'
      ? [{ label: 'Cargando suelo de la ciudadela...', isDone: isCityFloorGlbSettled, run: () => preloadCityFloorGlb() }]
      : []),
    { label: 'Descargando santuario y capilla...', isDone: isChurchGlbSettled, run: () => preloadChurchGlb() },
    { label: 'Descargando Taberna Astral...', isDone: () => isDistrictGlbSettled('TAVERN'), run: () => loadDistrictGlbModel('TAVERN') },
    { label: 'Descargando Forja de Dados...', isDone: () => isDistrictGlbSettled('FORGE'), run: () => loadDistrictGlbModel('FORGE') },
    { label: 'Descargando Tienda de Solomon...', isDone: () => isDistrictGlbSettled('SHOP'), run: () => loadDistrictGlbModel('SHOP') },
    { label: 'Descargando Gran Arena y Coliseo...', isDone: () => isDistrictGlbSettled('ARENA'), run: () => loadDistrictGlbModel('ARENA') },
    { label: 'Descargando fuente de la plaza...', isDone: isMedievalFountainGlbSettled, run: () => preloadMedievalFountainGlb() },
    { label: 'Descargando casas medievales...', isDone: isMedievalHouseGlbSettled, run: () => preloadMedievalHouseGlb() },
    { label: 'Descargando puestos del mercado...', isDone: isMedievalStallGlbSettled, run: () => preloadMedievalStallGlb() },
    { label: 'Descargando faroles de la avenida...', isDone: isMedievalLampGlbSettled, run: () => preloadMedievalLampGlb() },
    { label: 'Descargando cajas y provisiones...', isDone: isCratesGlbSettled, run: () => preloadCratesGlb() },
    { label: 'Descargando barriles medievales...', isDone: isBarrelGlbSettled, run: () => preloadBarrelGlb() },
    { label: 'Descargando maceteros ornamentales...', isDone: isPotGlbSettled, run: () => preloadPotGlb() },
  ];

  lastTotalCount = tasks.length;
  lastSettledCount = tasks.filter((t) => t.isDone()).length;

  // En móvil procesar estrictamente 1 GLB a la vez para no saturar WiFi/CPU/RAM
  const batchSize = isMobile ? 1 : 2;
  const pendingTasks = tasks.filter((t) => !t.isDone());

  let promise: Promise<void> | null = null;
  promise = (async () => {
    for (let i = 0; i < pendingTasks.length; i += batchSize) {
      if (preloadEpoch !== cityPreloadEpoch) {
        return;
      }

      const batch = pendingTasks.slice(i, i + batchSize);
      await Promise.all(
        batch.map((task) =>
          task
            .run()
            .catch(() => null)
            .finally(() => {
              if (preloadEpoch !== cityPreloadEpoch) {
                return;
              }
              lastSettledCount = Math.min(lastTotalCount, tasks.filter((t) => t.isDone()).length);
              lastProgressLabel = task.label;
              progressListeners.forEach((fn) => {
                try {
                  fn(lastSettledCount, lastTotalCount, lastProgressLabel);
                } catch (_) {}
              });
            })
        )
      );

      if (preloadEpoch !== cityPreloadEpoch) {
        return;
      }

      // Pausa breve entre modelos para liberar memoria temporal y no saturar WiFi en móvil
      if (i + batchSize < pendingTasks.length) {
        await new Promise((r) => setTimeout(r, isMobile ? 80 : 16));
        if (preloadEpoch !== cityPreloadEpoch) {
          return;
        }
      }
    }

    if (preloadEpoch === cityPreloadEpoch) {
      cityLoadSettled = tasks.every((t) => t.isDone());
    }
  })().finally(() => {
    if (cityPreloadPromise === promise) {
      cityPreloadPromise = null;
      progressListeners.clear();
    }
    if (onProgress) {
      progressListeners.delete(onProgress);
    }
  });

  cityPreloadPromise = promise;
  return promise;
}

/**
 * Libera los modelos GLB pesados de la Ciudadela únicamente cuando se fuerza de forma explícita
 * (por ejemplo, al regresar al menú principal/título o cancelar la pantalla de carga),
 * incrementando la generación (`epoch`) para descartar descargas u optimizaciones en curso.
 */
export function disposeUnusedCityAssets(force = false): void {
  if (!force) {
    return;
  }
  cityPreloadEpoch += 1;
  cityPreloadPromise = null;
  progressListeners.clear();

  disposeCityFloorGlbAsset();
  disposeChurchGlbAsset();
  disposeDistrictGlbAssets();
  disposeCityAtmosphereGlbAssets();
  disposeMedievalHouseGlbAsset();
  disposeMedievalPropsGlbAssets();
  disposeLazyGlbCache();
  cityLoadSettled = false;
  lastSettledCount = 0;
  lastProgressLabel = 'Cargando modelos 3D de la Ciudadela...';
}
