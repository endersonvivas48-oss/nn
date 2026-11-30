import React, { useState, useEffect, useRef } from 'react';
import { loadingManagerBridge } from './loadingManagerBridge';
import {
  preloadCityEnvironmentModels,
  isCityEnvironmentLoadSettled,
  getCityPreloadProgress,
} from './cityEnvironmentPreloader';
import { getCampaignImageCandidateUrls } from './campaignImageMap';
import { CachedImage } from './CachedImage';
import { LOADING_TIPS_AND_TRIVIA, pickInitialTipIndex } from './loadingTipsData';

import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';

const SCENE_AUTO_RETRY_MS = 4500;
const SCENE_READY_TIMEOUT_MS = 10000;

export interface CampaignLoadingScreenProps {
  isOpen: boolean;
  campaignTitle: string;
  campaignNumber: number;
  accentColor: string;
  bgUrl?: string;
  isSceneReady?: boolean;
  sceneError?: string | null;
  onModelsReady?: () => void;
  onRetryScene?: () => void;
  onCancel?: () => void;
  onLoaded: () => void;
}

export const CampaignLoadingScreen: React.FC<CampaignLoadingScreenProps> = ({
  isOpen,
  campaignTitle,
  campaignNumber,
  accentColor,
  bgUrl,
  isSceneReady = true,
  sceneError = null,
  onModelsReady,
  onRetryScene,
  onCancel,
  onLoaded,
}) => {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [tipIndex, setTipIndex] = useState(() => pickInitialTipIndex());
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const onModelsReadyRef = useRef(onModelsReady);
  onModelsReadyRef.current = onModelsReady;
  const onRetrySceneRef = useRef(onRetryScene);
  onRetrySceneRef.current = onRetryScene;
  const isSceneReadyRef = useRef(isSceneReady);
  isSceneReadyRef.current = isSceneReady;
  const sceneErrorRef = useRef(sceneError);
  sceneErrorRef.current = sceneError;
  const isLoadedDispatchedRef = useRef(false);
  const isModelsReadyDispatchedRef = useRef(false);
  const triggerDispatchCheckRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTipIndex(pickInitialTipIndex());
    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % LOADING_TIPS_AND_TRIVIA.length);
    }, 3800);
    return () => clearInterval(tipTimer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      setStatusText('');
      setLoadFailed(false);
      isLoadedDispatchedRef.current = false;
      isModelsReadyDispatchedRef.current = false;
      triggerDispatchCheckRef.current = null;
      return;
    }

    isLoadedDispatchedRef.current = false;
    isModelsReadyDispatchedRef.current = false;
    setLoadFailed(false);
    setStatusText('');
    let cancelled = false;
    let completed = false;
    let sceneWatchdogArmed = false;
    let sceneAutoRetryDone = false;
    let dispatchTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let sceneAutoRetryTimerId: ReturnType<typeof setTimeout> | null = null;
    let sceneTimeoutTimerId: ReturnType<typeof setTimeout> | null = null;

    const clearSceneWatchdog = () => {
      if (sceneAutoRetryTimerId) {
        clearTimeout(sceneAutoRetryTimerId);
        sceneAutoRetryTimerId = null;
      }
      if (sceneTimeoutTimerId) {
        clearTimeout(sceneTimeoutTimerId);
        sceneTimeoutTimerId = null;
      }
      sceneWatchdogArmed = false;
    };

    const armSceneWatchdog = () => {
      if (sceneWatchdogArmed || cancelled || completed || isSceneReadyRef.current) return;
      sceneWatchdogArmed = true;

      if (onRetrySceneRef.current && !sceneAutoRetryDone) {
        sceneAutoRetryTimerId = setTimeout(() => {
          if (cancelled || completed || isSceneReadyRef.current || sceneAutoRetryDone) return;
          sceneAutoRetryDone = true;
          setStatusText('Reintentando inicializar la escena 3D...');
          onRetrySceneRef.current?.();
        }, SCENE_AUTO_RETRY_MS);
      }

      sceneTimeoutTimerId = setTimeout(() => {
        if (cancelled || completed || isSceneReadyRef.current) return;
        setLoadFailed(true);
        setStatusText(
          sceneErrorRef.current ||
            'La escena 3D tardó demasiado en inicializarse (WebGL). Puedes reintentar o volver al campamento.'
        );
      }, SCENE_READY_TIMEOUT_MS);
    };

    const notifyModelsReady = () => {
      if (!isModelsReadyDispatchedRef.current) {
        isModelsReadyDispatchedRef.current = true;
        onModelsReadyRef.current?.();
      }
    };

    const tryDispatchLoaded = () => {
      if (cancelled || completed || isLoadedDispatchedRef.current) return;
      const settled = isCityEnvironmentLoadSettled();
      if (!settled) return;

      notifyModelsReady();
      const sceneMounted = isSceneReadyRef.current;

      if (!sceneMounted) {
        setProgress((prev) => Math.max(prev, 94));
        if (sceneErrorRef.current) {
          clearSceneWatchdog();
          setLoadFailed(true);
          setStatusText(sceneErrorRef.current);
        } else {
          armSceneWatchdog();
        }
        return;
      }

      clearSceneWatchdog();
      completed = true;
      isLoadedDispatchedRef.current = true;
      setLoadFailed(false);
      setStatusText('');
      setProgress(100);
      if (dispatchTimeoutId) clearTimeout(dispatchTimeoutId);
      dispatchTimeoutId = setTimeout(() => {
        if (!cancelled) {
          onLoadedRef.current();
        }
      }, 160);
    };

    triggerDispatchCheckRef.current = tryDispatchLoaded;

    const runPreloadStrictly = async () => {
      await preloadCityEnvironmentModels((loaded, total) => {
        if (cancelled || completed) return;
        const pct = Math.min(90, Math.round((loaded / Math.max(1, total)) * 90));
        setProgress((prev) => Math.max(prev, pct));
      }).catch(() => null);

      if (cancelled || completed) return;

      if (!isCityEnvironmentLoadSettled()) {
        const snapshot = getCityPreloadProgress();
        setLoadFailed(true);
        setStatusText(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? `Sin conexión WiFi/red (${snapshot.loaded}/${snapshot.total}).`
            : `No se pudo completar la carga (${snapshot.loaded}/${snapshot.total}). Revisa tu conexión.`
        );
        return;
      }

      setLoadFailed(false);
      notifyModelsReady();
      setProgress((prev) => Math.max(prev, 94));
      tryDispatchLoaded();
    };

    if (!isCityEnvironmentLoadSettled()) {
      runPreloadStrictly();
    } else {
      notifyModelsReady();
      setProgress(94);
      tryDispatchLoaded();
    }

    const handleOnline = () => {
      if (!cancelled && !completed && !isCityEnvironmentLoadSettled()) {
        setRetryTrigger((n) => n + 1);
      }
    };
    window.addEventListener('online', handleOnline);

    const unsubscribe = loadingManagerBridge.subscribe({
      onProgress: (_url, itemsLoaded, itemsTotal) => {
        if (completed) return;
        const currentPreload = getCityPreloadProgress();
        if (currentPreload.loaded > 0 && currentPreload.total > 0) {
          const assetPct = Math.round((currentPreload.loaded / currentPreload.total) * 90);
          setProgress((prev) => Math.max(prev, Math.min(90, assetPct)));
        } else if (itemsTotal > 0) {
          const fallbackPct = Math.round((itemsLoaded / itemsTotal) * 45);
          setProgress((prev) => Math.max(prev, Math.min(45, fallbackPct)));
        }
      },
      onLoad: () => {
        tryDispatchLoaded();
      },
    });

    const checkInterval = setInterval(() => {
      if (completed) {
        clearInterval(checkInterval);
        return;
      }
      tryDispatchLoaded();
    }, 150);

    return () => {
      cancelled = true;
      triggerDispatchCheckRef.current = null;
      window.removeEventListener('online', handleOnline);
      clearInterval(checkInterval);
      clearSceneWatchdog();
      if (dispatchTimeoutId) clearTimeout(dispatchTimeoutId);
      unsubscribe();
    };
  }, [isOpen, retryTrigger]);

  useEffect(() => {
    if (!isOpen || !isSceneReady || isLoadedDispatchedRef.current) return;
    triggerDispatchCheckRef.current?.();
  }, [isOpen, isSceneReady]);

  useEffect(() => {
    if (!isOpen || !sceneError || isSceneReady || isLoadedDispatchedRef.current) return;
    setLoadFailed(true);
    setStatusText(sceneError);
  }, [isOpen, sceneError, isSceneReady]);

  if (!isOpen) return null;

  const campaignIdx = Math.max(0, campaignNumber - 1);
  const campaignBgCandidates = getCampaignImageCandidateUrls(campaignIdx);
  const resolvedBgCandidates = (
    bgUrl
      ? [bgUrl, ...campaignBgCandidates.filter((u) => u !== bgUrl)]
      : campaignBgCandidates
  ).filter(Boolean);

  const currentTip = LOADING_TIPS_AND_TRIVIA[tipIndex % LOADING_TIPS_AND_TRIVIA.length];

  const cityIconCandidates = [
    `${MAIN_CDN_BASE}/iconos/icono_reanudar.webp`,
    `${MAIN_RAW_BASE}/iconos/icono_reanudar.webp`,
    `${MAIN_CDN_BASE}/iconos/icono_campana.webp`,
    `${MAIN_RAW_BASE}/iconos/icono_campana.webp`,
    `${MAIN_CDN_BASE}/icono_campana.webp`,
    `${MAIN_RAW_BASE}/icono_campana.webp`,
  ];

  return (
    <div className="fixed inset-0 z-[250] overflow-hidden touch-none select-none bg-[#020617] flex flex-col items-center justify-between p-3 sm:p-6">
      {/* Fondo panorámico completo sin blur sobre WebGL */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
        <CachedImage
          key={`camp_loading_bg_${campaignIdx}_${bgUrl || ''}`}
          cacheKey={`camp_bg_${campaignIdx}`}
          candidateUrls={resolvedBgCandidates}
          alt={`Cargando Campaña ${campaignNumber}`}
          loading="eager"
          className="w-full h-full object-cover object-center filter brightness-75 contrast-115 scale-100 pointer-events-none select-none"
          fallbackPlaceholder={
            <div
              className="w-full h-full"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${accentColor}35 0%, #090d16 65%, #020617 100%)`,
              }}
            />
          }
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#020617]/82 via-blue-950/42 to-cyan-900/18 pointer-events-none" />
        <div className="absolute inset-0 bg-radial-vignette from-transparent via-[#020617]/30 to-[#020617]/85 pointer-events-none" />
      </div>

      {/* BARRA SUPERIOR */}
      <div className="relative z-10 w-full max-w-5xl flex items-center justify-between pt-1 gap-2">
        <div
          className="flex flex-col text-left px-3.5 py-2 sm:px-4 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/45 shadow-[0_0_26px_rgba(2,6,23,0.85)]"
        >
          <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase drop-shadow">
            CAMPAÑA {campaignNumber} • EXPLORACIÓN 3D
          </span>
          <h2 className="text-lg sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] uppercase text-white">
            {campaignTitle}
          </h2>
        </div>

        {/* Medallón luminoso superior derecho con porcentaje */}
        <div
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-cyan-400/45 shrink-0"
          style={{
            backgroundColor: 'rgba(4, 11, 26, 0.9)',
            boxShadow: `0 0 24px rgba(6, 182, 212, 0.28), inset 0 0 12px ${accentColor}22`,
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 10px ${accentColor}`,
            }}
          />
          <span className="font-mono font-black text-xs sm:text-sm tracking-wider text-cyan-200">
            {progress}%
          </span>
        </div>
      </div>

      {/* CENTRO DESPEJADO PARA LUCIR LA ILUSTRACIÓN PANORÁMICA */}
      <div className="flex-1 pointer-events-none" />

      {/* PIE DE PANTALLA: PANEL INFORMATIVO CON ICONO LUMINOSO Y BARRA DE PROGRESO */}
      <div className="relative z-10 w-full max-w-3xl flex flex-col items-center pb-2 sm:pb-4">
        <div
          className="w-full px-4 sm:px-6 py-3.5 rounded-2xl bg-[#040b1a]/94 border border-cyan-400/45 shadow-[0_0_45px_rgba(2,6,23,0.95),0_0_24px_rgba(6,182,212,0.2)] flex items-center gap-3.5 sm:gap-4"
        >
          {/* Icono oficial con halo radial estilo Campamento */}
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center p-1.5 relative overflow-hidden shrink-0"
            style={{
              backgroundColor: `${accentColor}25`,
              boxShadow: `0 0 28px ${accentColor}65, inset 0 0 14px ${accentColor}45`,
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at center, ${accentColor}60 0%, transparent 80%)`,
              }}
            />
            <CachedImage
              cacheKey="camp_loading_icon_city"
              candidateUrls={cityIconCandidates}
              alt="Ciudadela"
              loading="eager"
              className="w-full h-full object-contain filter brightness-115 contrast-110 relative z-10"
              style={{ mixBlendMode: 'screen' }}
              fallbackPlaceholder={
                <span className="text-xl relative z-10" style={{ color: accentColor }}>
                  🎲
                </span>
              }
            />
          </div>

          {/* Barra de progreso y consejo/trivia del juego */}
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs sm:text-sm font-serif font-bold text-slate-100 leading-snug drop-shadow flex-1 min-w-0">
                {loadFailed && statusText ? (
                  <span className="text-rose-300">⚠️ {statusText}</span>
                ) : (
                  <>
                    <span
                      className="font-mono text-[10px] sm:text-xs font-black uppercase tracking-wider mr-1.5"
                      style={{ color: accentColor }}
                    >
                      {currentTip.icon} {currentTip.category}:
                    </span>
                    <span className="text-slate-100">{currentTip.text}</span>
                  </>
                )}
              </div>
              <span
                className="text-xs font-mono font-black shrink-0 pt-0.5"
                style={{ color: accentColor }}
              >
                {progress}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-950/90 border border-slate-700/80 overflow-hidden p-0.5 relative">
              <div
                className="h-full rounded-full transition-all duration-150 ease-out"
                style={{
                  width: `${progress}%`,
                  backgroundColor: accentColor,
                  boxShadow: `0 0 14px ${accentColor}`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
              <span>
                {progress >= 100
                  ? '¡Ciudadela lista!'
                  : !loadFailed && statusText
                  ? statusText
                  : 'Preparando reino...'}
              </span>
              <span className="text-cyan-300/90 uppercase tracking-wider">Ciudadela 3D</span>
            </div>

            {loadFailed && (
              <div className="flex items-center justify-end gap-2 pt-1.5">
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-serif font-bold transition active:scale-95 cursor-pointer"
                  >
                    VOLVER
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLoadFailed(false);
                    setStatusText('');
                    onRetrySceneRef.current?.();
                    setRetryTrigger((n) => n + 1);
                  }}
                  className="px-4 py-1.5 rounded-xl text-black text-xs font-serif font-black tracking-wider transition active:scale-95 cursor-pointer shadow-lg"
                  style={{ backgroundColor: accentColor }}
                >
                  REINTENTAR CARGA
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CampaignLoadingScreen;
