import React, { useState, useEffect, useRef } from 'react';
import { loadingManagerBridge } from './loadingManagerBridge';
import { CachedImage } from './CachedImage';
import { isAndroidDevice } from './utils';
import {
  preloadCombatEnvironmentModel,
  isCombatEnvironmentLoadSettled,
} from './Game';
import { LOADING_TIPS_AND_TRIVIA, pickInitialTipIndex } from './loadingTipsData';

import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';

export interface CombatPreloaderScreenProps {
  isOpen: boolean;
  encounterTitle: string;
  encounterSubtitle?: string;
  accentColor?: string;
  bgUrl?: string;
  bgCandidates?: string[];
  onBoardReady?: () => void;
  onCancel?: () => void;
  onLoaded: () => void;
}

export const CombatPreloaderScreen: React.FC<CombatPreloaderScreenProps> = ({
  isOpen,
  encounterTitle,
  encounterSubtitle = 'Preparando el campo de batalla...',
  accentColor = '#f59e0b',
  bgUrl,
  bgCandidates,
  onBoardReady,
  onCancel,
  onLoaded,
}) => {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [tipIndex, setTipIndex] = useState(() => pickInitialTipIndex());
  const [isSlowNetwork, setIsSlowNetwork] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const onBoardReadyRef = useRef(onBoardReady);
  onBoardReadyRef.current = onBoardReady;
  const isLoadedDispatchedRef = useRef(false);
  const isBoardReadyDispatchedRef = useRef(false);

  const fallbackCandidateUrls: string[] = [
    `${MAIN_CDN_BASE}/coliseo_normal.webp`,
    `${MAIN_RAW_BASE}/coliseo_normal.webp`,
    `${MAIN_CDN_BASE}/coliseo.webp`,
    `${MAIN_RAW_BASE}/coliseo.webp`,
  ];

  const candidateList = (
    bgCandidates && bgCandidates.length > 0
      ? [...bgCandidates, ...fallbackCandidateUrls]
      : bgUrl
      ? [bgUrl, bgUrl.replace(`${MAIN_CDN_BASE}/`, `${MAIN_RAW_BASE}/`), ...fallbackCandidateUrls]
      : fallbackCandidateUrls
  ).filter(Boolean);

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
      setIsSlowNetwork(false);
      setLoadFailed(false);
      isLoadedDispatchedRef.current = false;
      isBoardReadyDispatchedRef.current = false;
      return;
    }

    isLoadedDispatchedRef.current = false;
    isBoardReadyDispatchedRef.current = false;
    setIsSlowNetwork(false);
    setLoadFailed(false);
    let cancelled = false;
    let completed = false;
    let hasFailed = false;
    let hasRealLoadingActivity = false;
    let hasManagerOnLoadFired = false;
    let isBoardSettled = isCombatEnvironmentLoadSettled();
    let lastActivityTimestamp = Date.now();
    const openTimestamp = Date.now();
    const SLOW_NETWORK_NOTICE_MS = 12000;
    let dispatchTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const notifyBoardReady = () => {
      if (cancelled) return;
      if (!isBoardReadyDispatchedRef.current) {
        isBoardReadyDispatchedRef.current = true;
        onBoardReadyRef.current?.();
      }
    };

    const dispatchLoaded = () => {
      if (cancelled || completed || isLoadedDispatchedRef.current) return;
      const boardReadyOrSettled = isBoardSettled || isCombatEnvironmentLoadSettled();

      if (!boardReadyOrSettled) {
        return;
      }

      notifyBoardReady();
      completed = true;
      isLoadedDispatchedRef.current = true;
      setIsSlowNetwork(false);
      setProgress(100);
      if (dispatchTimeoutId) clearTimeout(dispatchTimeoutId);
      dispatchTimeoutId = setTimeout(() => {
        if (!cancelled) {
          onLoadedRef.current();
        }
      }, 160);
    };

    if (isBoardSettled) {
      notifyBoardReady();
    } else {
      preloadCombatEnvironmentModel()
        .then((loadedBoard) => {
          if (cancelled) return;
          if (!loadedBoard && !isCombatEnvironmentLoadSettled()) {
            isBoardSettled = false;
            hasFailed = true;
            setLoadFailed(true);
            setIsSlowNetwork(false);
            setStatusText(
              typeof navigator !== 'undefined' && navigator.onLine === false
                ? 'Sin conexión WiFi/red al preparar la arena.'
                : 'No se pudo completar la carga de la arena. Revisa tu conexión.'
            );
            return;
          }
          isBoardSettled = true;
          hasFailed = false;
          setLoadFailed(false);
          notifyBoardReady();
          if (hasManagerOnLoadFired || !hasRealLoadingActivity) {
            dispatchLoaded();
          }
        })
        .catch(() => {
          if (cancelled) return;
          isBoardSettled = false;
          hasFailed = true;
          setLoadFailed(true);
          setIsSlowNetwork(false);
          setStatusText('Error de red al preparar la arena. Reintenta cuando tengas conexión.');
        });
    }

    const handleOnline = () => {
      if (!cancelled && !completed && !isCombatEnvironmentLoadSettled()) {
        setLoadFailed(false);
        setIsSlowNetwork(false);
        setStatusText('');
        setRetryTrigger((n) => n + 1);
      }
    };
    window.addEventListener('online', handleOnline);

    const unsubscribe = loadingManagerBridge.subscribe({
      onProgress: (_url, itemsLoaded, itemsTotal) => {
        if (cancelled) return;
        hasRealLoadingActivity = true;
        lastActivityTimestamp = Date.now();
        if (!completed) {
          const pct = Math.min(92, Math.round((itemsLoaded / Math.max(1, itemsTotal)) * 100));
          setProgress(pct);
        }
      },
      onLoad: () => {
        if (cancelled) return;
        hasManagerOnLoadFired = true;
        const boardReadyOrSettled = isBoardSettled || isCombatEnvironmentLoadSettled();
        if (boardReadyOrSettled) {
          dispatchLoaded();
        }
      },
    });

    const checkInterval = setInterval(() => {
      if (cancelled || completed) {
        clearInterval(checkInterval);
        return;
      }
      if (hasFailed) {
        return;
      }

      const elapsed = Date.now() - openTimestamp;
      const timeSinceLastActivity = Date.now() - lastActivityTimestamp;
      const boardReadyOrSettled = isBoardSettled || isCombatEnvironmentLoadSettled();

      if (!boardReadyOrSettled) {
        setProgress((prev) => Math.min(90, prev + (prev < 60 ? 8 : 2)));
        if (elapsed >= SLOW_NETWORK_NOTICE_MS) {
          setIsSlowNetwork(true);
        }
        return;
      }

      if (hasManagerOnLoadFired) {
        clearInterval(checkInterval);
        dispatchLoaded();
        return;
      }

      if (hasRealLoadingActivity) {
        if (timeSinceLastActivity > 4000) {
          clearInterval(checkInterval);
          dispatchLoaded();
        }
        return;
      }

      if (elapsed > 260) {
        setProgress((prev) => {
          const next = prev + 25;
          if (next >= 100) {
            clearInterval(checkInterval);
            dispatchLoaded();
            return 100;
          }
          return next;
        });
      }
    }, 120);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      clearInterval(checkInterval);
      if (dispatchTimeoutId) clearTimeout(dispatchTimeoutId);
      unsubscribe();
    };
  }, [isOpen, retryTrigger]);

  if (!isOpen) return null;

  const currentTip = LOADING_TIPS_AND_TRIVIA[tipIndex % LOADING_TIPS_AND_TRIVIA.length];
  const primaryBgKey = candidateList[0] || 'default';
  const isAndroid = isAndroidDevice();
  const panelBlur = isAndroid ? '' : 'backdrop-blur-md';
  const combatIconCandidates = [
    `${MAIN_CDN_BASE}/icono_coliseo.webp`,
    `${MAIN_RAW_BASE}/icono_coliseo.webp`,
    `${MAIN_CDN_BASE}/iconos/icono_coliseo.webp`,
    `${MAIN_RAW_BASE}/iconos/icono_coliseo.webp`,
  ];

  return (
    <div className="fixed inset-0 z-[260] overflow-hidden touch-none select-none bg-[#020617] flex flex-col items-center justify-between p-3 sm:p-6">
      {/* Fondo panorámico inmersivo temático de la arena */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
        <CachedImage
          key={`preloader_bg_${primaryBgKey}`}
          cacheKey={`combat_preloader_bg_${primaryBgKey}`}
          candidateUrls={candidateList}
          alt="Fondo Batalla"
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
          className={`flex flex-col text-left px-3.5 py-2 sm:px-4 rounded-2xl bg-[#040b1a]/92 ${panelBlur} border border-cyan-400/45 shadow-[0_0_26px_rgba(2,6,23,0.85)]`}
        >
          <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase drop-shadow">
            ENTRANDO A COMBATE
          </span>
          <h2 className="text-lg sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] uppercase text-white">
            {encounterTitle}
          </h2>
        </div>

        <div
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border border-cyan-400/45 shrink-0 ${panelBlur}`}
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

      {/* CENTRO DESPEJADO PARA LUCIR LA ARENA */}
      <div className="flex-1 pointer-events-none" />

      {/* PIE DE PANTALLA: PANEL INFORMATIVO CON ICONO LUMINOSO Y BARRA DE PROGRESO */}
      <div className="relative z-10 w-full max-w-3xl flex flex-col items-center pb-2 sm:pb-4">
        <div
          className={`w-full px-4 sm:px-6 py-3.5 rounded-2xl bg-[#040b1a]/94 ${panelBlur} border border-cyan-400/45 shadow-[0_0_45px_rgba(2,6,23,0.95),0_0_24px_rgba(6,182,212,0.2)] flex items-center gap-3.5 sm:gap-4`}
        >
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center p-1.5 relative overflow-hidden shrink-0 ${panelBlur}`}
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
              cacheKey="combat_loading_icon_coliseum"
              candidateUrls={combatIconCandidates}
              alt="Combate"
              loading="eager"
              className="w-full h-full object-contain filter brightness-115 contrast-110 relative z-10"
              style={{ mixBlendMode: 'screen' }}
              fallbackPlaceholder={
                <span className="text-xl relative z-10" style={{ color: accentColor }}>
                  ⚔️
                </span>
              }
            />
          </div>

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

            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 px-0.5">
              <span className="truncate">
                {isSlowNetwork && !loadFailed
                  ? 'Conexión lenta detectada, preparando combate...'
                  : encounterSubtitle || 'Preparando el campo de batalla...'}
              </span>
              <span className="text-cyan-300/90 uppercase tracking-wider shrink-0">Arena 3D</span>
            </div>

            {(isSlowNetwork || loadFailed) && (
              <div className="flex items-center justify-end gap-2 pt-1.5">
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-[11px] font-serif font-bold transition active:scale-95 cursor-pointer"
                  >
                    VOLVER
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsSlowNetwork(false);
                    setLoadFailed(false);
                    setProgress(0);
                    setStatusText('');
                    setRetryTrigger((n) => n + 1);
                  }}
                  className="px-3.5 py-1 rounded-xl text-black text-[11px] font-serif font-black tracking-wider transition active:scale-95 cursor-pointer shadow-lg"
                  style={{ backgroundColor: accentColor }}
                >
                  REINTENTAR
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CombatPreloaderScreen;
