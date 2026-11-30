import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { triggerHapticVibrate } from './utils';

export interface BattleToast {
  text: string;
  color: string;
}

export interface CombatLogEntry {
  id: string;
  text: string;
  color: string;
  time: string;
}

export interface BattleFeedbackActions {
  setBattleMessage: React.Dispatch<React.SetStateAction<BattleToast | null>>;
  setCombatLog: React.Dispatch<React.SetStateAction<CombatLogEntry[]>>;
  setIsLogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setHapticEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  triggerHapticFeedback: (duration?: number | number[]) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
  clearBattleToast: () => void;
}

export interface BattleLogState {
  combatLog: CombatLogEntry[];
  isLogOpen: boolean;
}

const BattleToastStateContext: React.Context<BattleToast | null> = createContext<BattleToast | null>(
  null
);
const BattleLogStateContext: React.Context<BattleLogState> = createContext<BattleLogState>({
  combatLog: [],
  isLogOpen: false,
});
const BattleFeedbackActionsContext: React.Context<BattleFeedbackActions | null> =
  createContext<BattleFeedbackActions | null>(null);

export const BattleFeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [battleMessage, setBattleMessage] = useState<BattleToast | null>(null);
  const [combatLog, setCombatLog] = useState<CombatLogEntry[]>([]);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const hapticEnabledRef = useRef(hapticEnabled);
  hapticEnabledRef.current = hapticEnabled;

  const battleMessageTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (battleMessageTimeoutRef.current !== null) {
        clearTimeout(battleMessageTimeoutRef.current);
        battleMessageTimeoutRef.current = null;
      }
    };
  }, []);

  const triggerHapticFeedback = useCallback((duration: number | number[] = 20) => {
    if (!hapticEnabledRef.current) return;
    triggerHapticVibrate(duration);
  }, []);

  const triggerBattleMessage = useCallback((text: string, color = '#f59e0b') => {
    if (battleMessageTimeoutRef.current !== null) {
      clearTimeout(battleMessageTimeoutRef.current);
      battleMessageTimeoutRef.current = null;
    }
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
    battleMessageTimeoutRef.current = setTimeout(() => {
      battleMessageTimeoutRef.current = null;
      setBattleMessage(null);
    }, 2200);
  }, []);

  const clearBattleToast = useCallback(() => {
    if (battleMessageTimeoutRef.current !== null) {
      clearTimeout(battleMessageTimeoutRef.current);
      battleMessageTimeoutRef.current = null;
    }
    setBattleMessage(null);
  }, []);

  const logValue = useMemo(
    () => ({ combatLog, isLogOpen }),
    [combatLog, isLogOpen]
  );

  const actionsValue = useMemo<BattleFeedbackActions>(
    () => ({
      setBattleMessage,
      setCombatLog,
      setIsLogOpen,
      setHapticEnabled,
      triggerHapticFeedback,
      triggerBattleMessage,
      clearBattleToast,
    }),
    [triggerHapticFeedback, triggerBattleMessage, clearBattleToast]
  );

  return (
    <BattleFeedbackActionsContext.Provider value={actionsValue}>
      <BattleLogStateContext.Provider value={logValue}>
        <BattleToastStateContext.Provider value={battleMessage}>
          {children}
        </BattleToastStateContext.Provider>
      </BattleLogStateContext.Provider>
    </BattleFeedbackActionsContext.Provider>
  );
};

export function useBattleToast(): BattleToast | null {
  return useContext(BattleToastStateContext) as BattleToast | null;
}

export function useBattleLog(): BattleLogState {
  return useContext(BattleLogStateContext) as BattleLogState;
}

export function useBattleFeedbackActions(): BattleFeedbackActions {
  const ctx = useContext(BattleFeedbackActionsContext) as BattleFeedbackActions | null;
  if (!ctx) {
    throw new Error('useBattleFeedbackActions must be used inside BattleFeedbackProvider');
  }
  return ctx;
}
