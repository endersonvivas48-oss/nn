import React, { useState, useEffect, useRef, useMemo } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { CachedImage } from './CachedImage';
import { useResolvedDialoguePortraitUrls } from './npcPortraitResolver';
import { resolveNpcSpriteProfileBySpeaker } from './npcSpriteRegistry';
import { renderNpcPortraitDataUrl } from './npcSpriteDrawer';

export interface TypewriterDialogueProps {
  speaker: string;
  role?: string;
  fullText: string;
  avatarIcon?: string;
  avatarImgUrl?: string;
  candidateAvatarUrls?: string[];
  color?: string;
  actionText?: string;
  onAction?: () => void;
  secondaryActionText?: string;
  onSecondaryAction?: () => void;
  onClose: () => void;
  voicePitch?: number; // pitch variation
}

export function TypewriterDialogue({
  speaker,
  role,
  fullText,
  avatarIcon = '💬',
  avatarImgUrl,
  candidateAvatarUrls,
  color = '#38bdf8',
  actionText,
  onAction,
  secondaryActionText,
  onSecondaryAction,
  onClose,
  voicePitch = 1,
}: TypewriterDialogueProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [isFinished, setIsFinished] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const textIndexRef = useRef(0);
  const fullTextRef = useRef(fullText);
  fullTextRef.current = fullText;
  const voicePitchRef = useRef(voicePitch);
  voicePitchRef.current = voicePitch;
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textScrollRef = useRef<HTMLDivElement | null>(null);
  const lastToneTimeRef = useRef<number>(0);
  const isAndroid = isAndroidDevice();

  const isFinishedRef = useRef(isFinished);
  isFinishedRef.current = isFinished;
  const actionRef = useRef({ actionText, onAction, onClose });
  actionRef.current = { actionText, onAction, onClose };

  const baseCandidates = (
    candidateAvatarUrls && candidateAvatarUrls.length > 0
      ? candidateAvatarUrls
      : avatarImgUrl
      ? [avatarImgUrl]
      : []
  ).filter(Boolean);

  const resolvedCandidates = useResolvedDialoguePortraitUrls(speaker, baseCandidates);

  const safeSpeakerKey = (speaker || 'speaker')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/gi, '_');
  const avatarCacheKey = `dialogue_portrait_v3_${safeSpeakerKey}`;

  const proceduralPortraitFallbackUrl = useMemo(() => {
    const profile = resolveNpcSpriteProfileBySpeaker(speaker);
    if (!profile) return '';
    return renderNpcPortraitDataUrl(profile, color);
  }, [speaker, color]);
  const isLongText = fullText.length > 130;

  useEffect(() => {
    setDisplayedText('');
    setIsFinished(false);
    setIsExpanded(false);
    textIndexRef.current = 0;
    if (timeoutIdRef.current) {
      clearTimeout(timeoutIdRef.current);
    }

    const tick = () => {
      if (textIndexRef.current < fullTextRef.current.length) {
        textIndexRef.current++;
        const nextChar = fullTextRef.current[textIndexRef.current - 1];
        setDisplayedText(fullTextRef.current.slice(0, textIndexRef.current));

        // Pequeño tintineo vocal con variación de tono (throttled en Android)
        const minToneIntervalMs = isAndroid ? 95 : 42;
        const stepModulo = isAndroid ? 3 : 2;
        if (textIndexRef.current % stepModulo === 0 && nextChar !== ' ') {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - lastToneTimeRef.current >= minToneIntervalMs) {
            lastToneTimeRef.current = now;
            try {
              gameAudio.playHoverMicroTone(voicePitchRef.current);
            } catch (_) {}
          }
        }

        const delay =
          nextChar === '.' || nextChar === '!' || nextChar === '?'
            ? 72
            : nextChar === ','
            ? 42
            : 22;
        timeoutIdRef.current = setTimeout(tick, delay);
      } else {
        setIsFinished(true);
      }
    };

    timeoutIdRef.current = setTimeout(tick, 35);

    return () => {
      if (timeoutIdRef.current) {
        clearTimeout(timeoutIdRef.current);
      }
    };
  }, [fullText, speaker, isAndroid]);

  useEffect(() => {
    if (!isFinished && textScrollRef.current) {
      textScrollRef.current.scrollTop = textScrollRef.current.scrollHeight;
    }
  }, [displayedText, isFinished]);

  const handleFastForward = () => {
    if (!isFinishedRef.current) {
      if (timeoutIdRef.current) {
        clearTimeout(timeoutIdRef.current);
      }
      textIndexRef.current = fullTextRef.current.length;
      setDisplayedText(fullTextRef.current);
      setIsFinished(true);
      gameAudio.playCrispClick();
    }
  };

  // Soporte de teclado (Enter / Espacio para acelerar o avanzar)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('button, input, textarea, select')) return;

      e.preventDefault();
      e.stopPropagation();

      if (!isFinishedRef.current) {
        handleFastForward();
      } else {
        const { actionText: actTxt, onAction: actCb, onClose: closeCb } = actionRef.current;
        gameAudio.playConfirmSelect();
        if (actTxt && actCb) {
          actCb();
        } else {
          closeCb();
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleBoxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isFinished) {
      handleFastForward();
    } else if (!actionText && !secondaryActionText) {
      gameAudio.playCrispClick();
      onClose();
    }
  };

  return (
    <div
      className="relative w-[96vw] max-w-4xl mb-2 sm:mb-4 pointer-events-auto select-none font-sans animate-fadeIn"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={handleBoxClick}
    >
      {/* --- PLACA DE IDENTIFICACIÓN DEL PERSONAJE (Superior Izquierda) --- */}
      <div
        className="relative sm:absolute sm:-top-5 left-2 sm:left-6 z-20 inline-flex items-baseline gap-2 bg-gradient-to-r from-blue-950 via-blue-700 to-blue-900 text-white px-4 sm:px-6 py-1 border-l-4 border-cyan-400 shadow-[0_6px_22px_rgba(37,99,235,0.55)] max-w-[90%] sm:max-w-[68%] -mb-1 sm:mb-0"
        style={{ clipPath: 'polygon(4% 0, 100% 0, 96% 100%, 0% 100%)' }}
      >
        <span className="text-sm sm:text-base md:text-lg font-black tracking-wider uppercase text-white drop-shadow truncate">
          {speaker}
        </span>
        {role && (
          <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-widest text-cyan-300 uppercase opacity-95 truncate shrink-0 max-w-[180px] sm:max-w-[260px]">
            {role}
          </span>
        )}
      </div>

      {/* --- BOTONES DE ACCIÓN EN EL BORDE SUPERIOR DERECHO --- */}
      <div
        className="sm:absolute sm:-top-4 right-2 sm:right-6 z-20 flex flex-wrap items-center justify-end gap-1.5 mb-1.5 sm:mb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {isLongText && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              gameAudio.playCrispClick();
              setIsExpanded((prev) => !prev);
            }}
            className="px-2.5 py-1 bg-[#040b1a]/95 hover:bg-slate-900 text-cyan-300 border border-cyan-400/60 text-[10px] font-mono font-bold transition active:scale-95 cursor-pointer whitespace-nowrap shadow-md"
            style={{ clipPath: 'polygon(8% 0, 100% 0, 92% 100%, 0% 100%)' }}
          >
            {isExpanded ? '▲ Contraer' : '▼ Ampliar'}
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            gameAudio.playConfirmSelect();
            if (actionText && onAction) {
              onAction();
            } else {
              onClose();
            }
          }}
          className="px-4 sm:px-5 py-1 sm:py-1.5 bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-600 hover:brightness-110 text-white font-black text-[11px] sm:text-xs tracking-wider uppercase border border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.5)] transition active:scale-95 cursor-pointer whitespace-nowrap"
          style={{ clipPath: 'polygon(7% 0, 100% 0, 93% 100%, 0% 100%)' }}
        >
          {actionText || 'Continuar'}
        </button>

        {secondaryActionText && onSecondaryAction && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              gameAudio.playConfirmSelect();
              onSecondaryAction();
            }}
            className="px-4 sm:px-5 py-1 sm:py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black text-[11px] sm:text-xs tracking-wider uppercase border border-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.5)] transition active:scale-95 cursor-pointer whitespace-nowrap"
            style={{ clipPath: 'polygon(7% 0, 100% 0, 93% 100%, 0% 100%)' }}
          >
            {secondaryActionText}
          </button>
        )}
      </div>

      {/* --- CAJA PRINCIPAL DE DIÁLOGO --- */}
      <div
        className={`relative bg-[#020617]/95 border-2 border-blue-500/80 px-4 sm:px-7 pt-5 sm:pt-7 pb-5 sm:pb-6 shadow-[0_12px_36px_rgba(0,0,0,0.9),0_0_26px_rgba(37,99,235,0.28)] flex flex-row items-center gap-3 sm:gap-5 ${
          isAndroid ? '' : 'backdrop-blur-md'
        }`}
        style={{ clipPath: 'polygon(1.5% 0, 100% 0, 98.5% 100%, 0% 100%)' }}
      >
        {/* Retrato Angular Izquierdo */}
        <div
          className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 overflow-hidden bg-slate-900 border-l-4 shadow-lg relative flex items-center justify-center"
          style={{
            borderColor: color || '#22d3ee',
            clipPath: 'polygon(14% 0, 100% 0, 86% 100%, 0% 100%)',
            boxShadow: `0 0 18px ${color || '#22d3ee'}45`,
          }}
        >
          <CachedImage
            key={`${avatarCacheKey}_${resolvedCandidates[0] || 'fallback'}`}
            cacheKey={avatarCacheKey}
            candidateUrls={resolvedCandidates}
            alt={speaker}
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-top scale-105 filter brightness-100"
            fallbackPlaceholder={
              proceduralPortraitFallbackUrl ? (
                <img
                  src={proceduralPortraitFallbackUrl}
                  alt={speaker}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="text-2xl sm:text-3xl animate-pulse">{avatarIcon}</span>
              )
            }
          />
        </div>

        {/* Texto del Diálogo con Scroll Seguro y Cursor Cian */}
        <div
          ref={textScrollRef}
          className={`flex-1 min-w-0 pr-7 ${
            isExpanded ? 'max-h-[42dvh] sm:max-h-[38dvh]' : 'max-h-28 sm:max-h-36'
          } overflow-y-auto touch-pan-y cursor-pointer [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden transition-all duration-200`}
        >
          <p className="text-white text-sm sm:text-lg md:text-xl font-medium tracking-wide drop-shadow min-h-[2.75rem] sm:min-h-[3.5rem] leading-relaxed whitespace-pre-wrap break-words">
            {displayedText}
            {!isFinished && (
              <span className="inline-block w-2 sm:w-2.5 h-4 sm:h-6 bg-cyan-400 ml-1 animate-pulse align-middle" />
            )}
          </p>
        </div>

        {/* --- FLECHA INDICADORA DE AVANCE (Derecha Inferior) --- */}
        {isFinished && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              gameAudio.playCrispClick();
              onClose();
            }}
            aria-label="Cerrar diálogo"
            className="absolute right-4 sm:right-6 bottom-2.5 sm:bottom-3.5 text-cyan-400 hover:text-cyan-200 animate-bounce cursor-pointer p-1"
          >
            <svg
              className="w-6 h-6 sm:w-7 sm:h-7 filter drop-shadow-[0_0_8px_rgba(34,211,238,0.85)]"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
