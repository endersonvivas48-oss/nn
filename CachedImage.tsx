import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  saveVerifiedUrl,
  invalidateVerifiedUrl,
  markUrlFailed,
  optimizeCandidateUrls,
} from './imageOptimizer';

export interface CachedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  cacheKey: string;
  candidateUrls: string[];
  fallbackPlaceholder?: React.ReactNode;
}

function buildOrderedUrls(cacheKey: string, candidateUrls: string[]): string[] {
  const sanitizedCandidates = Array.isArray(candidateUrls)
    ? candidateUrls.filter((u) => Boolean(u) && !u.startsWith('blob:'))
    : [];
  return optimizeCandidateUrls(cacheKey, sanitizedCandidates);
}

/**
 * Componente unificado para renderizar imágenes remotas con caché verificada
 * y soporte determinista de cascada de fallback sin peticiones 404 repetidas.
 */
export const CachedImage: React.FC<CachedImageProps> = React.memo(({
  cacheKey,
  candidateUrls,
  fallbackPlaceholder,
  alt = '',
  className = '',
  style,
  onError: userOnError,
  onLoad: userOnLoad,
  src: _ignoredSrc,
  loading = 'eager',
  decoding = 'async',
  ...restProps
}) => {
  const urlsKey = useMemo(
    () => (Array.isArray(candidateUrls) ? candidateUrls.filter(Boolean).join('|') : ''),
    [candidateUrls]
  );

  const [urlsToTry, setUrlsToTry] = useState<string[]>(() =>
    buildOrderedUrls(cacheKey, candidateUrls)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const prevCacheKeyRef = useRef(cacheKey);
  const loadedSrcRef = useRef<string>('');
  const currentSrcRef = useRef<string>('');
  const candidateUrlsRef = useRef(candidateUrls);
  candidateUrlsRef.current = candidateUrls;

  useEffect(() => {
    const nextUrls = buildOrderedUrls(cacheKey, candidateUrlsRef.current);
    const cacheKeyChanged = prevCacheKeyRef.current !== cacheKey;
    prevCacheKeyRef.current = cacheKey;

    if (cacheKeyChanged) {
      loadedSrcRef.current = '';
      setUrlsToTry(nextUrls);
      setCurrentIdx(0);
      setFailed(nextUrls.length === 0);
      return;
    }

    const activeSrc = loadedSrcRef.current;
    const preservedIdx = activeSrc ? nextUrls.indexOf(activeSrc) : -1;

    setUrlsToTry(nextUrls);
    if (preservedIdx !== -1) {
      setCurrentIdx(preservedIdx);
      setFailed(false);
    } else {
      loadedSrcRef.current = '';
      setCurrentIdx(0);
      setFailed(nextUrls.length === 0);
    }
  }, [cacheKey, urlsKey]);

  const currentSrc = urlsToTry[currentIdx] || '';
  currentSrcRef.current = currentSrc;

  const handleError = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
      if (loadedSrcRef.current === currentSrc) {
        loadedSrcRef.current = '';
      }
      if (currentSrc) {
        invalidateVerifiedUrl(cacheKey, currentSrc);
        markUrlFailed(currentSrc);
      }

      if (currentIdx < urlsToTry.length - 1) {
        setCurrentIdx((prev) => prev + 1);
        return;
      }

      setFailed(true);
      userOnError?.(e);
    },
    [cacheKey, currentSrc, currentIdx, urlsToTry.length, userOnError]
  );

  const handleLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
      if (currentSrc) {
        loadedSrcRef.current = currentSrc;
        if (!currentSrc.startsWith('blob:') && !currentSrc.startsWith('data:')) {
          saveVerifiedUrl(cacheKey, currentSrc);
        }
      }
      userOnLoad?.(e);
    },
    [cacheKey, currentSrc, userOnLoad]
  );

  if (failed || !currentSrc) {
    if (fallbackPlaceholder) {
      return <>{fallbackPlaceholder}</>;
    }
    return (
      <div className={`flex items-center justify-center bg-slate-900 text-slate-500 text-xs font-serif ${className}`}>
        <span>{alt || 'Sin imagen'}</span>
      </div>
    );
  }

  return (
    <img
      {...restProps}
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      className={className}
      style={style}
      onError={handleError}
      onLoad={handleLoad}
    />
  );
});

CachedImage.displayName = 'CachedImage';

export default CachedImage;
