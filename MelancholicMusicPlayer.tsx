import React, { useEffect, useRef, useState } from 'react';
import BackgroundMusic, {
  BackgroundMusicProps,
  createSeamlessLoopBuffer,
  SeamlessLoopResult,
} from './utils/BackgroundMusic';
import {
  extractProceduralTrackId,
  isProceduralMusicUrl,
  synthesizeProceduralMusicPcmAsync,
} from './melancholicMusicSynth';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const DEFAULT_VOLUME = 0.15;
const FADE_IN_SEC = 0.16;
const VOLUME_TIME_CONSTANT_SEC = 0.02;
const MAX_CACHED_TRACKS = 2;

export const MelancholicMusicPlayer: React.FC<BackgroundMusicProps> = ({
  url,
  isPlaying,
  isMuted = false,
  volume = DEFAULT_VOLUME,
}) => {
  const isProcedural = isProceduralMusicUrl(url);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const trackGainRef = useRef<GainNode | null>(null);
  const loopResultRef = useRef<SeamlessLoopResult | null>(null);
  const cacheRef = useRef<Map<string, SeamlessLoopResult>>(new Map());
  const isMountedRef = useRef(true);
  const hasUserGestureRef = useRef(false);
  const trackRequestSeqRef = useRef(0);
  const inFlightUrlRef = useRef<string | null>(null);

  const isPlayingRef = useRef(isPlaying);
  const activeUrlRef = useRef(url);
  const isProceduralRef = useRef(isProcedural);
  activeUrlRef.current = url;
  isProceduralRef.current = isProcedural;

  const [platformMuted, setPlatformMuted] = useState(false);

  const effectiveMuted = isMuted || platformMuted;
  const effectiveMutedRef = useRef(effectiveMuted);
  effectiveMutedRef.current = effectiveMuted;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const handlePlatformMute = (e: Event) => {
      const customEvent = e as CustomEvent<{ muted?: boolean }>;
      if (typeof customEvent.detail?.muted === 'boolean') {
        setPlatformMuted(customEvent.detail.muted);
      }
    };
    window.addEventListener('playground-mute', handlePlatformMute);
    return () => {
      window.removeEventListener('playground-mute', handlePlatformMute);
    };
  }, []);

  const getCachedLoop = (trackUrl: string): SeamlessLoopResult | undefined => {
    const existing = cacheRef.current.get(trackUrl);
    if (!existing) return undefined;
    // Refrescar orden LRU
    cacheRef.current.delete(trackUrl);
    cacheRef.current.set(trackUrl, existing);
    return existing;
  };

  const setCachedLoop = (trackUrl: string, loopResult: SeamlessLoopResult): void => {
    if (cacheRef.current.has(trackUrl)) {
      cacheRef.current.delete(trackUrl);
    } else if (cacheRef.current.size >= MAX_CACHED_TRACKS) {
      const oldestKey = cacheRef.current.keys().next().value;
      if (oldestKey !== undefined) {
        cacheRef.current.delete(oldestKey);
      }
    }
    cacheRef.current.set(trackUrl, loopResult);
  };

  const getOrCreateContext = (allowCreate = false): AudioContext | null => {
    if (typeof window === 'undefined' || !isMountedRef.current) return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      return audioCtxRef.current;
    }
    if (!allowCreate && !hasUserGestureRef.current) {
      return null;
    }

    const AudioContextClass =
      window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      const ctx = new AudioContextClass();
      const masterGain = ctx.createGain();
      const targetGain = effectiveMutedRef.current
        ? 0
        : Math.max(0, Math.min(1, volumeRef.current));
      masterGain.gain.setValueAtTime(targetGain, ctx.currentTime);
      masterGain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;
      return ctx;
    } catch {
      return null;
    }
  };

  const stopSource = (): void => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch (_) {}
      sourceNodeRef.current = null;
    }
    if (trackGainRef.current) {
      try {
        trackGainRef.current.disconnect();
      } catch (_) {}
      trackGainRef.current = null;
    }
  };

  const startLoop = (): void => {
    const ctx = getOrCreateContext(false);
    const loopResult = loopResultRef.current;
    const masterGain = masterGainRef.current;
    if (!ctx || ctx.state === 'closed' || !loopResult || !masterGain) return;

    stopSource();

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const source = ctx.createBufferSource();
    source.buffer = loopResult.buffer;
    source.loop = true;
    source.loopStart = loopResult.loopStartSec;
    source.loopEnd = loopResult.loopEndSec;

    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0, ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN_SEC);

    source.connect(trackGain);
    trackGain.connect(masterGain);

    source.onended = () => {
      try {
        source.disconnect();
        trackGain.disconnect();
      } catch (_) {}
    };

    source.start(0);
    sourceNodeRef.current = source;
    trackGainRef.current = trackGain;
  };

  const prepareProceduralTrack = async (trackUrl: string): Promise<void> => {
    if (!trackUrl || !isProceduralMusicUrl(trackUrl)) return;
    const ctx = getOrCreateContext(false);
    if (!ctx || ctx.state === 'closed') return;

    const cached = getCachedLoop(trackUrl);
    if (cached) {
      loopResultRef.current = cached;
      if (isPlayingRef.current && activeUrlRef.current === trackUrl) {
        startLoop();
      }
      return;
    }

    if (inFlightUrlRef.current === trackUrl) {
      return;
    }

    const requestId = ++trackRequestSeqRef.current;
    inFlightUrlRef.current = trackUrl;

    try {
      const trackId = extractProceduralTrackId(trackUrl);
      const isCancelled = () =>
        !isMountedRef.current ||
        trackRequestSeqRef.current !== requestId ||
        activeUrlRef.current !== trackUrl;

      const pcm = await synthesizeProceduralMusicPcmAsync(trackId, ctx.sampleRate || 44100, isCancelled);
      if (!pcm || isCancelled()) return;

      const liveCtx = audioCtxRef.current;
      if (!liveCtx || liveCtx.state === 'closed') return;

      const rawBuffer = liveCtx.createBuffer(2, pcm.totalSamples, pcm.sampleRate);
      rawBuffer.getChannelData(0).set(pcm.left);
      rawBuffer.getChannelData(1).set(pcm.right);

      const loopResult = createSeamlessLoopBuffer(
        liveCtx,
        rawBuffer,
        { startSample: 0, endSample: rawBuffer.length },
        0.5
      );
      setCachedLoop(trackUrl, loopResult);

      if (isCancelled()) return;
      loopResultRef.current = loopResult;
      if (isPlayingRef.current) {
        startLoop();
      }
    } finally {
      if (inFlightUrlRef.current === trackUrl) {
        inFlightUrlRef.current = null;
      }
    }
  };

  // Pre-armar desbloqueo de AudioContext únicamente ante la primera interacción del usuario
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let listenersRemoved = false;

    const removeUnlockListeners = () => {
      if (listenersRemoved) return;
      listenersRemoved = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };

    const handleAfterUnlock = (ctx: AudioContext) => {
      if (!isMountedRef.current) return;
      if (ctx.state === 'running') {
        removeUnlockListeners();
      }
      if (isProceduralRef.current && activeUrlRef.current && isPlayingRef.current && !effectiveMutedRef.current) {
        if (loopResultRef.current) {
          if (!sourceNodeRef.current) {
            startLoop();
          }
        } else {
          void prepareProceduralTrack(activeUrlRef.current);
        }
      }
    };

    const unlock = () => {
      hasUserGestureRef.current = true;
      const ctx = getOrCreateContext(true);
      if (!ctx) return;

      if (ctx.state === 'running') {
        handleAfterUnlock(ctx);
        return;
      }

      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            handleAfterUnlock(ctx);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    return () => {
      removeUnlockListeners();
    };
  }, []);

  // Sintetizar de forma no bloqueante y preparar pista procedural cuando cambie URL (solo tras gesto de usuario y reproducción activa)
  useEffect(() => {
    trackRequestSeqRef.current += 1;
    inFlightUrlRef.current = null;
    stopSource();
    loopResultRef.current = null;

    if (!isProcedural || !url) return;

    if (
      isPlayingRef.current &&
      !effectiveMutedRef.current &&
      (hasUserGestureRef.current || (audioCtxRef.current && audioCtxRef.current.state !== 'closed'))
    ) {
      void prepareProceduralTrack(url);
    }

    return () => {
      trackRequestSeqRef.current += 1;
      inFlightUrlRef.current = null;
      stopSource();
      loopResultRef.current = null;
    };
  }, [url, isProcedural]);

  // Manejar pausa / reanudación real
  useEffect(() => {
    if (!isProcedural) {
      stopSource();
      return;
    }
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state === 'closed') return;

    if (isPlaying && !effectiveMuted) {
      if (ctx.state === 'suspended' && hasUserGestureRef.current) {
        void ctx.resume().catch(() => {});
      }
      if (loopResultRef.current) {
        if (!sourceNodeRef.current) {
          startLoop();
        }
      } else if (url) {
        void prepareProceduralTrack(url);
      }
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => {});
    }
  }, [isPlaying, effectiveMuted, isProcedural, url]);

  // Pausar al ocultar pestaña y reanudar al volver
  useEffect(() => {
    const handleVisibility = () => {
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state === 'closed' || !isProcedural) return;
      if (document.hidden) {
        if (ctx.state === 'running') {
          void ctx.suspend().catch(() => {});
        }
      } else if (isPlayingRef.current && ctx.state === 'suspended' && hasUserGestureRef.current) {
        void ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isProcedural]);

  // Sincronizar volumen y silencio
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const masterGain = masterGainRef.current;
    if (ctx && masterGain && ctx.state !== 'closed') {
      const targetGain = effectiveMuted ? 0 : Math.max(0, Math.min(1, volume));
      masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, VOLUME_TIME_CONSTANT_SEC);
    }
  }, [effectiveMuted, volume]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      trackRequestSeqRef.current += 1;
      inFlightUrlRef.current = null;
      stopSource();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        masterGainRef.current = null;
      }
      cacheRef.current.clear();
      loopResultRef.current = null;
    };
  }, []);

  if (!isProcedural) {
    return (
      <BackgroundMusic
        url={url}
        isPlaying={isPlaying}
        isMuted={isMuted}
        volume={volume}
      />
    );
  }

  return null;
};

export default MelancholicMusicPlayer;
