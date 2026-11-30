import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { HEX_MAP } from './hexGrid';
import { createInitialMasters } from './useCombatController';
import { HouseTutorialLesson } from './houseTutorialsData';
import {
  AlleyOpponent,
  GladiatorDuelHandicap,
  TournamentContender,
} from './campaignData';
import {
  BattleCombatStats,
  ColiseumDifficulty,
  FloatingText,
  SpecialHexRune,
  SpellVFX,
  UnitData,
} from './types';
import { EmergentGladiatorBark } from './useCombatResolution';
import { useTacticalBattleState } from './tacticalStateModules';
import { INITIAL_BATTLE_COMBAT_STATS } from './classicAchievementsData';
import { useCampaignPlayer } from './CampaignPlayerContext';

export interface TutorialCompletionModalData {
  lessonTitle: string;
  residentName: string;
  residentTopic: string;
  residentColor: string;
  residentIcon: string;
  totalCompleted: number;
  exitPos: [number, number, number] | null;
}

export interface CombatSessionReducerState {
  tutorialCompletionModal: TutorialCompletionModalData | null;
  activeHouseTutorial: HouseTutorialLesson | null;
  tutorialCurrentStep: number;
  isCombatActionLocked: boolean;
  units: UnitData[];
  fichas: { J1: Record<number, number>; J2: Record<number, number> };
  mana: { J1: number; J2: number };
  jugadorActivo: 1 | 2;
  isSurvivalMode: boolean;
  survivalOriginScreen: 'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR';
  survivalDifficulty: ColiseumDifficulty;
  survivalWave: number;
  isGladiatorDuelMode: boolean;
  gladiatorDuelRival: TournamentContender | null;
  gladiatorDuelHandicap: GladiatorDuelHandicap;
  justCrownedChampion: boolean;
  activeTournamentContender: TournamentContender | null;
  pendingTournamentContender: TournamentContender | null;
  activeAlleyOpponent: AlleyOpponent | null;
  lastPlayerMoveAction: { unitId: string; fromHex: number; toHex: number } | null;
  selectedUnitId: string | null;
  cellMov: number[];
  cellAtq: number[];
  specialRunes: SpecialHexRune[];
  hechizoEnEspera: string | null;
  battleCombatStats: BattleCombatStats;
  floatingTexts: FloatingText[];
  spellVFXList: SpellVFX[];
  emergentGladiatorBark: EmergentGladiatorBark | null;
  currentOpponentId: string;
}

type CombatSessionAction = {
  type: 'SET_FIELD';
  key: keyof CombatSessionReducerState;
  value: CombatSessionReducerState[keyof CombatSessionReducerState];
};

function createInitialCombatSessionState(): CombatSessionReducerState {
  return {
    tutorialCompletionModal: null,
    activeHouseTutorial: null,
    tutorialCurrentStep: 1,
    isCombatActionLocked: false,
    units: createInitialMasters(),
    fichas: {
      J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    },
    mana: { J1: 0, J2: 0 },
    jugadorActivo: 1,
    isSurvivalMode: false,
    survivalOriginScreen: 'COLISEUM_INTERIOR',
    survivalDifficulty: 'NORMAL',
    survivalWave: 1,
    isGladiatorDuelMode: false,
    gladiatorDuelRival: null,
    gladiatorDuelHandicap: 'NORMAL',
    justCrownedChampion: false,
    activeTournamentContender: null,
    pendingTournamentContender: null,
    activeAlleyOpponent: null,
    lastPlayerMoveAction: null,
    selectedUnitId: null,
    cellMov: [],
    cellAtq: [],
    specialRunes: [],
    hechizoEnEspera: null,
    battleCombatStats: INITIAL_BATTLE_COMBAT_STATS,
    floatingTexts: [],
    spellVFXList: [],
    emergentGladiatorBark: null,
    currentOpponentId: 'default',
  };
}

function combatSessionReducer(
  state: CombatSessionReducerState,
  action: CombatSessionAction
): CombatSessionReducerState {
  switch (action.type) {
    case 'SET_FIELD':
      if (Object.is(state[action.key], action.value)) {
        return state;
      }
      return {
        ...state,
        [action.key]: action.value,
      };
    default:
      return state;
  }
}

export interface CombatSessionContextValue extends CombatSessionReducerState {
  isAppMountedRef: React.MutableRefObject<boolean>;
  isTutorialBattleActiveRef: React.MutableRefObject<boolean>;
  activeHouseTutorialRef: React.MutableRefObject<HouseTutorialLesson | null>;
  tutorialSavedEquippedSpellsRef: React.MutableRefObject<string[] | null>;
  isCombatActionLockedRef: React.MutableRefObject<boolean>;
  unitsRef: React.MutableRefObject<UnitData[]>;
  playerKingTookDamageRef: React.MutableRefObject<boolean>;
  fichasRef: React.MutableRefObject<{ J1: Record<number, number>; J2: Record<number, number> }>;
  manaRef: React.MutableRefObject<{ J1: number; J2: number }>;
  jugadorActivoRef: React.MutableRefObject<1 | 2>;
  isAiRunningRef: React.MutableRefObject<boolean>;
  isSurvivalModeRef: React.MutableRefObject<boolean>;
  combatOriginScreenRef: React.MutableRefObject<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'COLISEUM_INTERIOR'
  >;
  survivalDifficultyRef: React.MutableRefObject<ColiseumDifficulty>;
  lastPlayedSurvivalDifficultyRef: React.MutableRefObject<ColiseumDifficulty>;
  survivalWaveRef: React.MutableRefObject<number>;
  activeAlleyOpponentRef: React.MutableRefObject<AlleyOpponent | null>;
  selectedUnitIdRef: React.MutableRefObject<string | null>;
  cellMovRef: React.MutableRefObject<number[]>;
  cellAtqRef: React.MutableRefObject<number[]>;
  battleCombatStatsRef: React.MutableRefObject<BattleCombatStats>;
  hasTriggeredGladiatorBarkRef: React.MutableRefObject<boolean>;
  lastChallengedNpcCoordRef: React.MutableRefObject<[number, number, number] | null>;
  aiTimeoutsRef: React.MutableRefObject<number[]>;
  setTutorialCompletionModal: React.Dispatch<
    React.SetStateAction<TutorialCompletionModalData | null>
  >;
  setActiveHouseTutorial: React.Dispatch<React.SetStateAction<HouseTutorialLesson | null>>;
  setTutorialCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  setCombatLock: (locked: boolean) => void;
  setUnits: React.Dispatch<React.SetStateAction<UnitData[]>>;
  updateUnitsSync: (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])) => UnitData[];
  setFichas: React.Dispatch<
    React.SetStateAction<{ J1: Record<number, number>; J2: Record<number, number> }>
  >;
  setMana: React.Dispatch<React.SetStateAction<{ J1: number; J2: number }>>;
  updateManaSync: (
    updater:
      | { J1: number; J2: number }
      | ((prev: { J1: number; J2: number }) => { J1: number; J2: number })
  ) => { J1: number; J2: number };
  setJugadorActivo: React.Dispatch<React.SetStateAction<1 | 2>>;
  setIsSurvivalMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSurvivalOriginScreen: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR'>
  >;
  setSurvivalDifficulty: React.Dispatch<React.SetStateAction<ColiseumDifficulty>>;
  setSurvivalWave: React.Dispatch<React.SetStateAction<number>>;
  setIsGladiatorDuelMode: React.Dispatch<React.SetStateAction<boolean>>;
  setGladiatorDuelRival: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  setGladiatorDuelHandicap: React.Dispatch<React.SetStateAction<GladiatorDuelHandicap>>;
  setJustCrownedChampion: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTournamentContender: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  setPendingTournamentContender: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  setActiveAlleyOpponent: React.Dispatch<React.SetStateAction<AlleyOpponent | null>>;
  setLastPlayerMoveAction: React.Dispatch<
    React.SetStateAction<{ unitId: string; fromHex: number; toHex: number } | null>
  >;
  setSelectedUnitId: React.Dispatch<React.SetStateAction<string | null>>;
  setCellMov: React.Dispatch<React.SetStateAction<number[]>>;
  setCellAtq: React.Dispatch<React.SetStateAction<number[]>>;
  setSpecialRunes: React.Dispatch<React.SetStateAction<SpecialHexRune[]>>;
  setHechizoEnEspera: React.Dispatch<React.SetStateAction<string | null>>;
  setBattleCombatStats: React.Dispatch<React.SetStateAction<BattleCombatStats>>;
  recordBattleCombatStat: (delta: Partial<BattleCombatStats>) => void;
  setFloatingTexts: React.Dispatch<React.SetStateAction<FloatingText[]>>;
  setSpellVFXList: React.Dispatch<React.SetStateAction<SpellVFX[]>>;
  setEmergentGladiatorBark: React.Dispatch<React.SetStateAction<EmergentGladiatorBark | null>>;
  setCurrentOpponentId: React.Dispatch<React.SetStateAction<string>>;
  clearAiTimeouts: () => void;
  clearCombatFxTimeouts: () => void;
  scheduleCombatFxTimeout: (fn: () => void, delayMs: number) => void;
  spawnFloatingText: (text: string, hexId: number, color?: string) => void;
  triggerSpellVFX: (type: SpellVFX['type'], hexId: number, color?: string) => void;
  setCombatLog: React.Dispatch<React.SetStateAction<any[]>>;
  triggerHapticFeedback: (duration?: number | number[]) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
}

const CombatSessionContext: React.Context<CombatSessionContextValue | null> =
  createContext<CombatSessionContextValue | null>(null);

export const CombatSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { registerCombatBridge } = useCampaignPlayer();
  const {
    setCombatLog,
    triggerHapticFeedback,
    triggerBattleMessage,
    setIsActionLocked: setTacticalActionLock,
    setIsAnimating: setCombatAnimating,
  } = useTacticalBattleState();

  const [state, dispatch] = useReducer(
    combatSessionReducer,
    undefined,
    createInitialCombatSessionState
  );
  const stateRef = useRef<CombatSessionReducerState>(state);
  stateRef.current = state;

  const isAppMountedRef = useRef<boolean>(true);
  const isTutorialBattleActiveRef = useRef<boolean>(false);
  const activeHouseTutorialRef = useRef<HouseTutorialLesson | null>(state.activeHouseTutorial);
  activeHouseTutorialRef.current = state.activeHouseTutorial;
  const tutorialSavedEquippedSpellsRef = useRef<string[] | null>(null);
  const isCombatActionLockedRef = useRef<boolean>(state.isCombatActionLocked);
  isCombatActionLockedRef.current = state.isCombatActionLocked;
  const unitsRef = useRef<UnitData[]>(state.units);
  unitsRef.current = state.units;
  const playerKingTookDamageRef = useRef<boolean>(false);
  const fichasRef = useRef(state.fichas);
  fichasRef.current = state.fichas;
  const manaRef = useRef(state.mana);
  manaRef.current = state.mana;
  const jugadorActivoRef = useRef<1 | 2>(state.jugadorActivo);
  jugadorActivoRef.current = state.jugadorActivo;
  const isAiRunningRef = useRef<boolean>(false);
  const isSurvivalModeRef = useRef<boolean>(state.isSurvivalMode);
  isSurvivalModeRef.current = state.isSurvivalMode;
  const combatOriginScreenRef = useRef<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'COLISEUM_INTERIOR'>(
    'CAMPAIGN_HUB'
  );
  const survivalDifficultyRef = useRef<ColiseumDifficulty>(state.survivalDifficulty);
  survivalDifficultyRef.current = state.survivalDifficulty;
  const lastPlayedSurvivalDifficultyRef = useRef<ColiseumDifficulty>('NORMAL');
  const survivalWaveRef = useRef<number>(state.survivalWave);
  survivalWaveRef.current = state.survivalWave;
  const activeAlleyOpponentRef = useRef<AlleyOpponent | null>(state.activeAlleyOpponent);
  activeAlleyOpponentRef.current = state.activeAlleyOpponent;
  const selectedUnitIdRef = useRef<string | null>(state.selectedUnitId);
  selectedUnitIdRef.current = state.selectedUnitId;
  const cellMovRef = useRef<number[]>(state.cellMov);
  cellMovRef.current = state.cellMov;
  const cellAtqRef = useRef<number[]>(state.cellAtq);
  cellAtqRef.current = state.cellAtq;
  const battleCombatStatsRef = useRef<BattleCombatStats>(state.battleCombatStats);
  battleCombatStatsRef.current = state.battleCombatStats;
  const hasTriggeredGladiatorBarkRef = useRef<boolean>(false);
  const lastChallengedNpcCoordRef = useRef<[number, number, number] | null>(null);

  const makeSetter = useCallback(
    <K extends keyof CombatSessionReducerState>(
      key: K
    ): React.Dispatch<React.SetStateAction<CombatSessionReducerState[K]>> => {
      return (value) => {
        const prev = stateRef.current[key];
        const next =
          typeof value === 'function'
            ? (
                value as (
                  p: CombatSessionReducerState[K]
                ) => CombatSessionReducerState[K]
              )(prev)
            : value;
        if (Object.is(prev, next)) return;
        stateRef.current = { ...stateRef.current, [key]: next };
        if (key === 'units') unitsRef.current = next as UnitData[];
        else if (key === 'fichas') fichasRef.current = next as CombatSessionReducerState['fichas'];
        else if (key === 'mana') manaRef.current = next as { J1: number; J2: number };
        else if (key === 'jugadorActivo') jugadorActivoRef.current = next as 1 | 2;
        else if (key === 'isSurvivalMode') isSurvivalModeRef.current = next as boolean;
        else if (key === 'survivalDifficulty') survivalDifficultyRef.current = next as ColiseumDifficulty;
        else if (key === 'survivalWave') survivalWaveRef.current = next as number;
        else if (key === 'activeHouseTutorial')
          activeHouseTutorialRef.current = next as HouseTutorialLesson | null;
        else if (key === 'activeAlleyOpponent')
          activeAlleyOpponentRef.current = next as AlleyOpponent | null;
        else if (key === 'selectedUnitId') selectedUnitIdRef.current = next as string | null;
        else if (key === 'cellMov') cellMovRef.current = next as number[];
        else if (key === 'cellAtq') cellAtqRef.current = next as number[];
        else if (key === 'battleCombatStats')
          battleCombatStatsRef.current = next as BattleCombatStats;
        else if (key === 'isCombatActionLocked')
          isCombatActionLockedRef.current = next as boolean;
        dispatch({ type: 'SET_FIELD', key, value: next });
      };
    },
    []
  );

  const setters = useMemo(
    () => ({
      setTutorialCompletionModal: makeSetter('tutorialCompletionModal'),
      setActiveHouseTutorial: makeSetter('activeHouseTutorial'),
      setTutorialCurrentStep: makeSetter('tutorialCurrentStep'),
      setIsCombatActionLocked: makeSetter('isCombatActionLocked'),
      setUnits: makeSetter('units'),
      setFichas: makeSetter('fichas'),
      setMana: makeSetter('mana'),
      setJugadorActivo: makeSetter('jugadorActivo'),
      setIsSurvivalMode: makeSetter('isSurvivalMode'),
      setSurvivalOriginScreen: makeSetter('survivalOriginScreen'),
      setSurvivalDifficulty: makeSetter('survivalDifficulty'),
      setSurvivalWave: makeSetter('survivalWave'),
      setIsGladiatorDuelMode: makeSetter('isGladiatorDuelMode'),
      setGladiatorDuelRival: makeSetter('gladiatorDuelRival'),
      setGladiatorDuelHandicap: makeSetter('gladiatorDuelHandicap'),
      setJustCrownedChampion: makeSetter('justCrownedChampion'),
      setActiveTournamentContender: makeSetter('activeTournamentContender'),
      setPendingTournamentContender: makeSetter('pendingTournamentContender'),
      setActiveAlleyOpponent: makeSetter('activeAlleyOpponent'),
      setLastPlayerMoveAction: makeSetter('lastPlayerMoveAction'),
      setSelectedUnitId: makeSetter('selectedUnitId'),
      setCellMov: makeSetter('cellMov'),
      setCellAtq: makeSetter('cellAtq'),
      setSpecialRunes: makeSetter('specialRunes'),
      setHechizoEnEspera: makeSetter('hechizoEnEspera'),
      setBattleCombatStats: makeSetter('battleCombatStats'),
      setFloatingTexts: makeSetter('floatingTexts'),
      setSpellVFXList: makeSetter('spellVFXList'),
      setEmergentGladiatorBark: makeSetter('emergentGladiatorBark'),
      setCurrentOpponentId: makeSetter('currentOpponentId'),
    }),
    [makeSetter]
  );

  const setCombatLock = useCallback(
    (locked: boolean) => {
      isCombatActionLockedRef.current = locked;
      setters.setIsCombatActionLocked(locked);
      setTacticalActionLock(locked);
      setCombatAnimating(locked);
    },
    [setCombatAnimating, setTacticalActionLock, setters]
  );

  const updateUnitsSync = useCallback(
    (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])): UnitData[] => {
      const prevPlayerKing = unitsRef.current.find((u) => u.dueño === 1 && u.esMaestra);
      const nextUnits = typeof updater === 'function' ? updater(unitsRef.current) : updater;
      const nextPlayerKing = nextUnits.find((u) => u.dueño === 1 && u.esMaestra);
      if (prevPlayerKing && nextPlayerKing && nextPlayerKing.hpActual < prevPlayerKing.hpActual) {
        playerKingTookDamageRef.current = true;
      }
      unitsRef.current = nextUnits;
      setters.setUnits(nextUnits);
      return nextUnits;
    },
    [setters]
  );

  const updateManaSync = useCallback(
    (
      updater:
        | { J1: number; J2: number }
        | ((prev: { J1: number; J2: number }) => { J1: number; J2: number })
    ): { J1: number; J2: number } => {
      const nextMana = typeof updater === 'function' ? updater(manaRef.current) : updater;
      manaRef.current = nextMana;
      setters.setMana(nextMana);
      return nextMana;
    },
    [setters]
  );

  const recordBattleCombatStat = useCallback(
    (delta: Partial<BattleCombatStats>) => {
      const prev = battleCombatStatsRef.current;
      const next: BattleCombatStats = {
        damageDealt: prev.damageDealt + (delta.damageDealt || 0),
        minionsSummoned: prev.minionsSummoned + (delta.minionsSummoned || 0),
        spellsCast: prev.spellsCast + (delta.spellsCast || 0),
        enemiesDefeated: prev.enemiesDefeated + (delta.enemiesDefeated || 0),
        turnsPlayed: prev.turnsPlayed + (delta.turnsPlayed || 0),
      };
      battleCombatStatsRef.current = next;
      setters.setBattleCombatStats(next);
    },
    [setters]
  );

  const aiTimeoutsRef = useRef<number[]>([]);
  const clearAiTimeouts = useCallback(() => {
    aiTimeoutsRef.current.forEach((t) => clearTimeout(t));
    aiTimeoutsRef.current = [];
    isAiRunningRef.current = false;
  }, []);

  const combatFxTimeoutsRef = useRef<number[]>([]);
  const clearCombatFxTimeouts = useCallback(() => {
    combatFxTimeoutsRef.current.forEach((t) => clearTimeout(t));
    combatFxTimeoutsRef.current = [];
  }, []);

  const scheduleCombatFxTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      combatFxTimeoutsRef.current = combatFxTimeoutsRef.current.filter((t) => t !== id);
      if (!isAppMountedRef.current) return;
      fn();
    }, delayMs);
    combatFxTimeoutsRef.current.push(id);
  }, []);

  useEffect(() => {
    isAppMountedRef.current = true;
    return () => {
      isAppMountedRef.current = false;
      clearAiTimeouts();
      clearCombatFxTimeouts();
    };
  }, [clearAiTimeouts, clearCombatFxTimeouts]);

  const floatingSpawnTrackerRef = useRef<Map<number, { count: number; lastAt: number }>>(new Map());
  const spawnFloatingText = useCallback(
    (text: string, hexId: number, color = '#f87171') => {
      const coord = HEX_MAP[hexId];
      if (!coord) return;
      const now = Date.now();
      const prevTrack = floatingSpawnTrackerRef.current.get(hexId);
      const slot = prevTrack && now - prevTrack.lastAt < 750 ? prevTrack.count + 1 : 0;
      floatingSpawnTrackerRef.current.set(hexId, { count: slot, lastAt: now });
      const stackLevel = slot % 5;
      const xOffset = stackLevel === 0 ? 0 : stackLevel % 2 === 1 ? 0.32 : -0.32;
      const yOffset = stackLevel * 0.56;
      const item: FloatingText = {
        id: Math.random().toString(),
        text,
        color,
        position: [coord.worldX + xOffset, 1.8 + yOffset, coord.worldZ],
        life: 1.5,
      };
      setters.setFloatingTexts((prev) => [...prev, item]);
      scheduleCombatFxTimeout(() => {
        setters.setFloatingTexts((prev) => prev.filter((t) => t.id !== item.id));
      }, 1200);
    },
    [scheduleCombatFxTimeout, setters]
  );

  const triggerSpellVFX = useCallback(
    (type: SpellVFX['type'], hexId: number, color = '#38bdf8') => {
      const c = HEX_MAP[hexId];
      if (!c) return;
      const vfx: SpellVFX = {
        id: Math.random().toString(),
        type,
        origin: [c.worldX, 0.1, c.worldZ],
        color,
        startTime: Date.now() / 1000,
      };
      setters.setSpellVFXList((prev) => [...prev, vfx]);
      scheduleCombatFxTimeout(() => {
        setters.setSpellVFXList((prev) => prev.filter((item) => item.id !== vfx.id));
      }, 900);
    },
    [scheduleCombatFxTimeout, setters]
  );

  registerCombatBridge({
    isTutorialBattleActiveRef,
    tutorialSavedEquippedSpellsRef,
    units: state.units,
    unitsRef,
    fichas: state.fichas,
    fichasRef,
    setFichas: setters.setFichas,
    manaRef,
    isSurvivalMode: state.isSurvivalMode,
    isSurvivalModeRef,
    setIsSurvivalMode: setters.setIsSurvivalMode,
    survivalWave: state.survivalWave,
    survivalWaveRef,
    survivalDifficulty: state.survivalDifficulty,
    survivalDifficultyRef,
    lastPlayedSurvivalDifficultyRef,
    isGladiatorDuelMode: state.isGladiatorDuelMode,
    setIsGladiatorDuelMode: setters.setIsGladiatorDuelMode,
    setGladiatorDuelRival: setters.setGladiatorDuelRival,
    setPendingTournamentContender: setters.setPendingTournamentContender,
    activeTournamentContender: state.activeTournamentContender,
    activeAlleyOpponent: state.activeAlleyOpponent,
    activeHouseTutorial: state.activeHouseTutorial,
    justCrownedChampion: state.justCrownedChampion,
  });

  const value = useMemo<CombatSessionContextValue>(
    () => ({
      ...state,
      isAppMountedRef,
      isTutorialBattleActiveRef,
      activeHouseTutorialRef,
      tutorialSavedEquippedSpellsRef,
      isCombatActionLockedRef,
      unitsRef,
      playerKingTookDamageRef,
      fichasRef,
      manaRef,
      jugadorActivoRef,
      isAiRunningRef,
      isSurvivalModeRef,
      combatOriginScreenRef,
      survivalDifficultyRef,
      lastPlayedSurvivalDifficultyRef,
      survivalWaveRef,
      activeAlleyOpponentRef,
      selectedUnitIdRef,
      cellMovRef,
      cellAtqRef,
      battleCombatStatsRef,
      hasTriggeredGladiatorBarkRef,
      lastChallengedNpcCoordRef,
      aiTimeoutsRef,
      setTutorialCompletionModal: setters.setTutorialCompletionModal,
      setActiveHouseTutorial: setters.setActiveHouseTutorial,
      setTutorialCurrentStep: setters.setTutorialCurrentStep,
      setCombatLock,
      setUnits: setters.setUnits,
      updateUnitsSync,
      setFichas: setters.setFichas,
      setMana: setters.setMana,
      updateManaSync,
      setJugadorActivo: setters.setJugadorActivo,
      setIsSurvivalMode: setters.setIsSurvivalMode,
      setSurvivalOriginScreen: setters.setSurvivalOriginScreen,
      setSurvivalDifficulty: setters.setSurvivalDifficulty,
      setSurvivalWave: setters.setSurvivalWave,
      setIsGladiatorDuelMode: setters.setIsGladiatorDuelMode,
      setGladiatorDuelRival: setters.setGladiatorDuelRival,
      setGladiatorDuelHandicap: setters.setGladiatorDuelHandicap,
      setJustCrownedChampion: setters.setJustCrownedChampion,
      setActiveTournamentContender: setters.setActiveTournamentContender,
      setPendingTournamentContender: setters.setPendingTournamentContender,
      setActiveAlleyOpponent: setters.setActiveAlleyOpponent,
      setLastPlayerMoveAction: setters.setLastPlayerMoveAction,
      setSelectedUnitId: setters.setSelectedUnitId,
      setCellMov: setters.setCellMov,
      setCellAtq: setters.setCellAtq,
      setSpecialRunes: setters.setSpecialRunes,
      setHechizoEnEspera: setters.setHechizoEnEspera,
      setBattleCombatStats: setters.setBattleCombatStats,
      recordBattleCombatStat,
      setFloatingTexts: setters.setFloatingTexts,
      setSpellVFXList: setters.setSpellVFXList,
      setEmergentGladiatorBark: setters.setEmergentGladiatorBark,
      setCurrentOpponentId: setters.setCurrentOpponentId,
      clearAiTimeouts,
      clearCombatFxTimeouts,
      scheduleCombatFxTimeout,
      spawnFloatingText,
      triggerSpellVFX,
      setCombatLog,
      triggerHapticFeedback,
      triggerBattleMessage,
    }),
    [
      state,
      setters,
      setCombatLock,
      updateUnitsSync,
      updateManaSync,
      recordBattleCombatStat,
      clearAiTimeouts,
      clearCombatFxTimeouts,
      scheduleCombatFxTimeout,
      spawnFloatingText,
      triggerSpellVFX,
      setCombatLog,
      triggerHapticFeedback,
      triggerBattleMessage,
    ]
  );

  return (
    <CombatSessionContext.Provider value={value}>{children}</CombatSessionContext.Provider>
  );
};

export function useCombatSession(): CombatSessionContextValue {
  const ctx = useContext(CombatSessionContext) as CombatSessionContextValue | null;
  if (!ctx) {
    throw new Error('useCombatSession must be used inside CombatSessionProvider');
  }
  return ctx;
}
