import { useCallback, useRef } from 'react';

/**
 * Devuelve una referencia de función estable que siempre invoca la versión más reciente
 * de `fn`, evitando invalidar `React.memo` en hijos profundos ante cambios de estado.
 */
export function useStableCallback<T extends (...args: any[]) => any>(fn: T): T {
  const fnRef = useRef<T>(fn);
  fnRef.current = fn;

  return useCallback(
    ((...args: Parameters<T>): ReturnType<T> => fnRef.current(...args)) as T,
    []
  );
}
