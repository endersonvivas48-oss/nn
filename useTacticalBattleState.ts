import { useCallback, useEffect, useRef, useState } from 'react';
import { triggerHapticVibrate } from './utils';
import {
  BattleToast,
  CombatLogEntry,
  useBattleFeedbackActions,
  useBattleLog,
  useBattleToast,
} from './BattleFeedbackContext';

export type { BattleToast, CombatLogEntry };

/**
 * Hook desacoplado para estado de bloqueos de acción en combate.
 * Los mensajes y el registro de batalla (`battleMessage`, `combatLog`, `isLogOpen`)
 * viven en `BattleFeedbackContext` para que emitir toasts o abrir el historial
 * NO re-renderice el árbol principal ni la escena 3D.
 */
export function useTacticalBattleState() {
  const {
    setBattleMessage,
    setCombatLog,
    setIsLogOpen,
    setHapticEnabled,
    triggerHapticFeedback,
    triggerBattleMessage,
    clearBattleToast,
  } = useBattleFeedbackActions();

  const [isActionLocked, setIsActionLocked] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const actionLockRef = useRef(false);

  const setActionLock = useCallback((locked: boolean) => {
    actionLockRef.current = locked;
    setIsActionLocked(locked);
  }, []);

  return {
    setBattleMessage,
    setCombatLog,
    setIsLogOpen,
    setHapticEnabled,
    triggerHapticFeedback,
    triggerBattleMessage,
    clearBattleToast,
    isActionLocked,
    setIsActionLocked: setActionLock,
    actionLockRef,
    isAnimating,
    setIsAnimating,
  };
}

/**
 * Hook de respaldo por si algún módulo aislado se usa fuera de BattleFeedbackProvider.
 */
export function useStandaloneBattleFeedback() {
  const [battleMessage, setBattleMessage] = useState<BattleToast | null>(null);
  const [combatLog, setCombatLog] = useState<CombatLogEntry[]>([]);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    };
  }, []);

  const triggerHapticFeedback = useCallback(
    (duration: number | number[] = 20) => {
      if (!hapticEnabled) return;
      triggerHapticVibrate(duration);
    },
    [hapticEnabled]
  );

  const triggerBattleMessage = useCallback((text: string, color = '#f59e0b') => {
    if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    setBattleMessage({ text, color });
    const now = new Date();
    const timeStr = `${now.getMinutes().toString().padStart(2, '0')}:${now
      .getSeconds()
      .toString()
      .padStart(2, '0')}`;
    setCombatLog((prev) => [
      { id: Math.random().toString(), text, color, time: timeStr },
      ...prev.slice(0, 19),
    ]);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      setBattleMessage(null);
    }, 2200);
  }, []);

  return {
    battleMessage,
    setBattleMessage,
    combatLog,
    setCombatLog,
    isLogOpen,
    setIsLogOpen,
    triggerHapticFeedback,
    triggerBattleMessage,
  };
}

export { useBattleToast, useBattleLog };
