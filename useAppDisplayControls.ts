import React, { useEffect, useRef, useState, useCallback } from 'react';
import { gameAudio } from './utils';
import { getConfig } from './constants';
import { initImageDnsPreconnect } from './imageOptimizer';

function isRealMobileTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasAnyFinePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(any-pointer: fine)').matches;
  const hasTouch =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (navigator as any).msMaxTouchPoints > 0;
  const maxTouch = navigator.maxTouchPoints || (navigator as any).msMaxTouchPoints || 0;
  return uaMobile || (hasTouch && hasCoarsePointer && (!hasAnyFinePointer || maxTouch > 0));
}

export function useAppDisplayControls(
  isMobile: boolean,
  _isAppMountedRef: React.MutableRefObject<boolean>
) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(false);
  const [isPortraitDismissed, setIsPortraitDismissed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const isFullscreenPreferredRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.getElementById('root');
      if (root) {
        root.style.height = '100dvh';
        root.style.width = '100vw';
        root.style.overflow = 'hidden';
        if (root.firstElementChild) {
          (root.firstElementChild as HTMLElement).style.height = '100dvh';
          (root.firstElementChild as HTMLElement).style.width = '100vw';
          (root.firstElementChild as HTMLElement).style.overflow = 'hidden';
        }
      }
    }

    try {
      window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
    } catch (_) {}

    const handleParentPing = (e: MessageEvent) => {
      if (
        e.data &&
        (e.data.type === 'PING' || e.data.type === 'CHECK_READY' || e.data.type === 'PREVIEW_PING')
      ) {
        try {
          window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
        } catch (_) {}
      }
    };
    window.addEventListener('message', handleParentPing);

    gameAudio.setVolume(getConfig('defaultSfxVolume'));
    initImageDnsPreconnect();

    return () => window.removeEventListener('message', handleParentPing);
  }, []);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window ||
          navigator.maxTouchPoints > 0 ||
          (navigator as any).msMaxTouchPoints > 0 ||
          /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent
          ));
      setIsTouchDevice(Boolean(hasTouch || isMobile));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, [isMobile]);

  const requestAppFullscreen = useCallback(() => {
    isFullscreenPreferredRef.current = true;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dungeon_dice_fullscreen_pref', 'true');
      }
    } catch (_) {}

    try {
      const doc = document as any;
      const docEl = document.documentElement as any;
      if (!docEl) return;

      if (
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      ) {
        setIsFullscreen(true);
        return;
      }

      const requestFn =
        docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.mozRequestFullScreen ||
        docEl.msRequestFullscreen;

      if (typeof requestFn === 'function') {
        try {
          const res = requestFn.call(docEl, { navigationUI: 'hide' });
          if (res && typeof res.then === 'function') {
            res
              .then(() => {
                setIsFullscreen(true);
                if (isRealMobileTouchDevice()) {
                  const screenAny = window.screen as any;
                  if (screenAny?.orientation?.lock) {
                    screenAny.orientation.lock('landscape').catch(() => {});
                  }
                }
              })
              .catch(() => {});
          } else {
            setIsFullscreen(true);
          }
        } catch (_) {
          // Algunos navegadores o iframes sin allowfullscreen rechazan el argumento o fullscreen
        }
      }
    } catch (_) {}
  }, []);

  const exitAppFullscreen = useCallback(() => {
    isFullscreenPreferredRef.current = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dungeon_dice_fullscreen_pref', 'false');
      }
    } catch (_) {}

    try {
      const doc = document as any;
      const exit =
        doc.exitFullscreen ||
        doc.webkitExitFullscreen ||
        doc.webkitCancelFullScreen ||
        doc.mozCancelFullScreen ||
        doc.msExitFullscreen;

      if (exit) {
        const p = exit.call(doc);
        if (p && typeof p.then === 'function') {
          p.then(() => setIsFullscreen(false)).catch(() => {});
        } else {
          setIsFullscreen(false);
        }
      } else {
        setIsFullscreen(false);
      }
    } catch (_) {
      setIsFullscreen(false);
    }
  }, []);

  const toggleAppFullscreen = useCallback(() => {
    const doc = document as any;
    const isCurrentlyFs = Boolean(
      doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
    );

    if (isCurrentlyFs) {
      exitAppFullscreen();
    } else {
      requestAppFullscreen();
    }
  }, [exitAppFullscreen, requestAppFullscreen]);

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const savedPref = localStorage.getItem('dungeon_dice_fullscreen_pref');
        if (savedPref === 'true') {
          isFullscreenPreferredRef.current = true;
        }
      }
    } catch (_) {}

    const updateFsState = () => {
      const doc = document as any;
      const isFs = Boolean(
        doc.fullscreenElement ||
          doc.webkitFullscreenElement ||
          doc.mozFullScreenElement ||
          doc.msFullscreenElement
      );
      setIsFullscreen(isFs);
      if (isFs) {
        isFullscreenPreferredRef.current = true;
      }
    };

    const checkOrientation = () => {
      const isVertical = window.innerHeight > window.innerWidth;
      const mobileTouch = isRealMobileTouchDevice();
      if (!isVertical) {
        setIsPortraitDismissed(false);
      }
      setIsPortrait(isVertical && isMobile && mobileTouch);
      updateFsState();
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', updateFsState);
    document.addEventListener('webkitfullscreenchange', updateFsState);
    document.addEventListener('mozfullscreenchange', updateFsState);
    document.addEventListener('MSFullscreenChange', updateFsState);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', updateFsState);
      document.removeEventListener('webkitfullscreenchange', updateFsState);
      document.removeEventListener('mozfullscreenchange', updateFsState);
      document.removeEventListener('MSFullscreenChange', updateFsState);
    };
  }, [isMobile]);

  const dismissPortraitOverlay = useCallback(() => {
    setIsPortraitDismissed(true);
  }, []);

  return {
    isTouchDevice,
    isPortrait: isPortrait && !isPortraitDismissed,
    dismissPortraitOverlay,
    isFullscreen,
    requestAppFullscreen,
    exitAppFullscreen,
    toggleAppFullscreen,
  };
}
