import React, { useState, useRef, useCallback, useEffect } from 'react';
import { gameAudio } from './utils';
import { getConfig } from './constants';
import {
  DieData,
  Orb,
  UnitData,
  ColiseumDifficulty,
  AchievementProgression,
} from './types';
import { RARIDADES } from './gameCatalogData';
import { DailyContract } from './TavernInterior';
import {
  getOrRotateDailyContracts,
  getTodayDateKey,
  sanitizeDailyContractsForCampaigns,
} from './dailyContractSystem';
import { MasterCustomizationData } from './MasterPieceModal';
import { Achievement } from './TrophyModal';
import {
  INITIAL_TIERED_ACHIEVEMENTS,
  mergeTieredAchievementsWithDefaults,
} from './AchievementsModal';
import {
  evaluateClassicAchievements,
  evaluateTieredAchievements,
  syncMutualAchievementClaims,
} from './achievementEvaluator';
import { evaluateSovereignUnlocks } from './sovereignPassives';
import {
  savePlayerProgressToStorage,
  loadPlayerProgressFromStorageAsync,
  CampaignProgressData,
  TournamentRollbackSnapshot,
} from './playerPersistenceStore';

export type CampaignExecutionStatus = 'INACTIVA' | 'EN_PROGRESO' | 'PAUSADA' | 'FINALIZADA';

export interface CampaignRngState {
  seed: number;
  rollCount: number;
  luckModifier: number;
}

export function createInitialForgeInventory(): Record<string, number> {
  return {
    obsidiana_sombras: 0,
    polvo_astral: 0,
    lingote_runico: 0,
    chispa_vacio: 0,
    cristal_eterio: 0,
    lagrima_fenix: 0,
    piedra_filosofal_astral: 0,
    nucleo_adamantio_puro: 0,
    esencia_del_titan_belico: 0,
    orbe_de_ranura_ancestral: 0,
  };
}

export function createDefaultDeckPresets(): { name: string; dieIds: string[] }[] {
  return [
    { name: 'Mazo Principal (Equilibrado)', dieIds: [] },
    { name: 'Mazo Furia (Agresivo)', dieIds: [] },
    { name: 'Mazo Bastión (Defensivo)', dieIds: [] },
  ];
}

export function createInitialCampaignRng(): Record<number, CampaignRngState> {
  return {
    0: { seed: 849201, rollCount: 0, luckModifier: 1.0 },
    1: { seed: 624103, rollCount: 0, luckModifier: 1.0 },
    2: { seed: 395817, rollCount: 0, luckModifier: 1.0 },
    3: { seed: 918274, rollCount: 0, luckModifier: 1.0 },
  };
}

export function createInitialCampaignsProgress(
  allUnlocked = false
): Record<number, CampaignProgressData> {
  return {
    0: {
      status: 'EN_PROGRESO',
      phase: 'ALLEY',
      fight: 1,
      defeated: [],
      round: 1,
      completed: false,
      completionsCount: 0,
      claimedReward: false,
      campaignLosses: 0,
      rngState: { seed: 849201, rollCount: 0, luckModifier: 1.0 },
    },
    1: {
      status: allUnlocked ? 'EN_PROGRESO' : 'INACTIVA',
      phase: 'ALLEY',
      fight: 1,
      defeated: [],
      round: 1,
      completed: false,
      completionsCount: 0,
      claimedReward: false,
      campaignLosses: 0,
      rngState: { seed: 624103, rollCount: 0, luckModifier: 1.0 },
    },
    2: {
      status: allUnlocked ? 'EN_PROGRESO' : 'INACTIVA',
      phase: 'ALLEY',
      fight: 1,
      defeated: [],
      round: 1,
      completed: false,
      completionsCount: 0,
      claimedReward: false,
      campaignLosses: 0,
      rngState: { seed: 395817, rollCount: 0, luckModifier: 1.0 },
    },
    3: {
      status: allUnlocked ? 'EN_PROGRESO' : 'INACTIVA',
      phase: 'ALLEY',
      fight: 1,
      defeated: [],
      round: 1,
      completed: false,
      completionsCount: 0,
      claimedReward: false,
      campaignLosses: 0,
      rngState: { seed: 918274, rollCount: 0, luckModifier: 1.0 },
    },
  };
}

export function stepCampaignRng(
  current: CampaignRngState | undefined,
  fallbackSeed: number
): { value: number; nextState: CampaignRngState } {
  const base = current || {
    seed: fallbackSeed,
    rollCount: 0,
    luckModifier: 1.0,
  };
  let s = base.seed;

  s = (s ^ (s >>> 13)) >>> 0;
  s = (Math.imul(s, 1597334677) + 1013904223) >>> 0;
  s = (s ^ (s >>> 16)) >>> 0;
  if (s === 0) s = fallbackSeed;

  return {
    value: (s >>> 0) / 4294967296,
    nextState: {
      seed: s,
      rollCount: base.rollCount + 1,
      luckModifier: base.luckModifier || 1.0,
    },
  };
}

export function generateNewCampaignDeck(randomFn: () => number = Math.random): {
  deck: DieData[];
  hasEpic: boolean;
  hasLegendary: boolean;
} {
  const deck: DieData[] = [];
  const hasLegendary = randomFn() < 0.1;
  const hasEpic = randomFn() < 0.5;

  const legendaryIdx = hasLegendary ? Math.floor(randomFn() * 24) + 1 : -1;
  let epicIdx = -1;
  if (hasEpic) {
    do {
      epicIdx = Math.floor(randomFn() * 24) + 1;
    } while (epicIdx === legendaryIdx);
  }

  for (let i = 1; i <= 24; i++) {
    const isLegendary = i === legendaryIdx;
    const isEpic = i === epicIdx;

    let rarity = RARIDADES.NORMAL;
    let name = `Dado ${i}`;

    if (isLegendary) {
      rarity = RARIDADES.LEGENDARIO;
      name = `Dado Legendario ${i}`;
    } else if (isEpic) {
      rarity = RARIDADES.EPICO;
      name = `Dado Épico ${i}`;
    }

    deck.push({
      id: 'd_' + i,
      name,
      rarity,
      level: 1,
      attachedOrbs: [],
      enMazo: true,
    });
  }

  return { deck, hasEpic, hasLegendary };
}

export interface UseCampaignPersistenceParams {
  isAppMountedRef: React.MutableRefObject<boolean>;
  currentScreenRef: React.MutableRefObject<string>;
  isTutorialBattleActiveRef: React.MutableRefObject<boolean>;
  tutorialSavedEquippedSpellsRef: React.MutableRefObject<string[] | null>;
  achievements: Achievement[];
  setAchievements: React.Dispatch<React.SetStateAction<Achievement[]>>;
  setAchievementsInternal: React.Dispatch<React.SetStateAction<Achievement[]>>;
  tieredAchievements: AchievementProgression[];
  setTieredAchievements: React.Dispatch<React.SetStateAction<AchievementProgression[]>>;
  tieredAchievementsRef: React.MutableRefObject<AchievementProgression[]>;
  claimingTierKeysRef: React.MutableRefObject<Set<string>>;
  claimingTrophyIdsRef: React.MutableRefObject<Set<string>>;
  units: UnitData[];
  unitsRef: React.MutableRefObject<UnitData[]>;
  fichas: { J1: Record<number, number>; J2: Record<number, number> };
  setFichas: React.Dispatch<
    React.SetStateAction<{ J1: Record<number, number>; J2: Record<number, number> }>
  >;
  manaRef: React.MutableRefObject<{ J1: number; J2: number }>;
  isSurvivalMode: boolean;
  setIsSurvivalMode: React.Dispatch<React.SetStateAction<boolean>>;
  survivalWave: number;
  survivalDifficulty: ColiseumDifficulty;
  lastPlayedSurvivalDifficultyRef: React.MutableRefObject<ColiseumDifficulty>;
  isGladiatorDuelMode: boolean;
  setIsGladiatorDuelMode: React.Dispatch<React.SetStateAction<boolean>>;
  setGladiatorDuelRival: (rival: any) => void;
  setPendingTournamentContender: (contender: any) => void;
  activeTournamentContender: any;
  activeAlleyOpponent: any;
  activeHouseTutorial: any;
  currentScreen: string;
  justCrownedChampion: boolean;
  triggerBattleMessage: (text: string, color?: string) => void;
  triggerHapticFeedback: (pattern?: number | number[]) => void;
  onNavigateScreen: (screen: 'CAMPAIGN_HUB' | 'TITLE') => void;
  getLiveCombatSnapshot?: () => {
    units: UnitData[];
    fichas: { J1: Record<number, number>; J2: Record<number, number> };
    isSurvivalMode: boolean;
    isGladiatorDuelMode: boolean;
    survivalWave: number;
    survivalDifficulty: ColiseumDifficulty;
    activeTournamentContender: any;
    activeAlleyOpponent: any;
    activeHouseTutorial: any;
    justCrownedChampion: boolean;
  };
}

export function useCampaignPersistence({
  isAppMountedRef,
  currentScreenRef,
  isTutorialBattleActiveRef,
  tutorialSavedEquippedSpellsRef,
  achievements,
  setAchievements,
  setAchievementsInternal,
  tieredAchievements,
  setTieredAchievements,
  tieredAchievementsRef,
  claimingTierKeysRef,
  claimingTrophyIdsRef,
  units,
  unitsRef,
  fichas,
  setFichas,
  manaRef,
  isSurvivalMode,
  setIsSurvivalMode,
  survivalWave,
  survivalDifficulty,
  lastPlayedSurvivalDifficultyRef,
  isGladiatorDuelMode,
  setIsGladiatorDuelMode,
  setGladiatorDuelRival,
  setPendingTournamentContender,
  activeTournamentContender,
  activeAlleyOpponent,
  activeHouseTutorial,
  currentScreen,
  justCrownedChampion,
  triggerBattleMessage,
  triggerHapticFeedback,
  onNavigateScreen,
  getLiveCombatSnapshot,
}: UseCampaignPersistenceParams) {
  const [forgeInventory, setForgeInventory] = useState<Record<string, number>>(
    createInitialForgeInventory
  );
  const forgeInventoryRef = useRef<Record<string, number>>(forgeInventory);
  forgeInventoryRef.current = forgeInventory;

  const [activeDeckPresetIndex, setActiveDeckPresetIndex] = useState<number | null>(null);
  const [deckPresets, setDeckPresets] = useState<{ name: string; dieIds: string[] }[]>(
    createDefaultDeckPresets
  );

  const campaignRngRef = useRef<Record<number, CampaignRngState>>(createInitialCampaignRng());

  const [playerDeck, setPlayerDeckInternal] = useState<DieData[]>(() => {
    const initialRand = () => {
      const { value, nextState } = stepCampaignRng(campaignRngRef.current[0], 849201);
      campaignRngRef.current[0] = nextState;
      return value;
    };
    return generateNewCampaignDeck(initialRand).deck;
  });
  const playerDeckRef = useRef<DieData[]>(playerDeck);
  const setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>> = useCallback((action) => {
    const next = typeof action === 'function' ? action(playerDeckRef.current) : action;
    playerDeckRef.current = next;
    setPlayerDeckInternal(next);
  }, []);

  const [orbBank, setOrbBankInternal] = useState<Orb[]>([]);
  const orbBankRef = useRef<Orb[]>(orbBank);
  const setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>> = useCallback((action) => {
    const next = typeof action === 'function' ? action(orbBankRef.current) : action;
    orbBankRef.current = next;
    setOrbBankInternal(next);
  }, []);

  const [unlockedSpells, setUnlockedSpells] = useState<string[]>(['rayo', 'escudo']);
  const unlockedSpellsRef = useRef<string[]>(unlockedSpells);
  unlockedSpellsRef.current = unlockedSpells;
  const [maxSpellSlots, setMaxSpellSlots] = useState<number>(1);
  const maxSpellSlotsRef = useRef<number>(maxSpellSlots);
  maxSpellSlotsRef.current = maxSpellSlots;
  const [equippedSpells, setEquippedSpells] = useState<string[]>([]);

  const [forgeMasteryLevel, setForgeMasteryLevel] = useState<number>(1);
  const forgeMasteryLevelRef = useRef<number>(forgeMasteryLevel);
  forgeMasteryLevelRef.current = forgeMasteryLevel;
  const [forgeMasteryExp, setForgeMasteryExp] = useState<number>(0);
  const [forgeTotalAttempts, setForgeTotalAttempts] = useState<number>(0);
  const [forgeTotalSuccesses, setForgeTotalSuccesses] = useState<number>(0);

  const [playerName, setPlayerName] = useState<string>('Viajero');
  const [playerGold, setPlayerGold] = useState<number>(() => getConfig('startingGold'));
  const [playerExp, setPlayerExp] = useState<number>(0);
  const [playerLevel, setPlayerLevel] = useState<number>(1);
  const playerLevelRef = useRef<number>(playerLevel);
  playerLevelRef.current = playerLevel;
  const [maxPlayerHp, setMaxPlayerHp] = useState<number>(() => getConfig('masterMaxHp'));
  const [masterAtkBonus, setMasterAtkBonus] = useState<number>(0);
  const [masterStartingManaBonus, setMasterStartingManaBonus] = useState<number>(0);
  const [masterShieldChargeLevel, setMasterShieldChargeLevel] = useState<number>(0);

  const [masterCustomization, setMasterCustomization] = useState<MasterCustomizationData>(() => ({
    title: '',
    avatarColor: '',
    attachedOrbs: [],
    unlockedTitles: [],
    unlockedHalos: [],
  }));
  const masterCustomizationRef = useRef<MasterCustomizationData>(masterCustomization);
  masterCustomizationRef.current = masterCustomization;

  const [activeCampaignIndex, setActiveCampaignIndex] = useState<number>(0);
  const activeCampaignIndexRef = useRef<number>(activeCampaignIndex);
  activeCampaignIndexRef.current = activeCampaignIndex;
  const [selectedCampaignIndex, setSelectedCampaignIndex] = useState(0);
  const [unlockedCampaigns, setUnlockedCampaigns] = useState<number[]>([0]);
  const unlockedCampaignsRef = useRef<number[]>(unlockedCampaigns);
  unlockedCampaignsRef.current = unlockedCampaigns;

  const [campaignsProgress, setCampaignsProgress] = useState<Record<number, CampaignProgressData>>(
    () => createInitialCampaignsProgress(false)
  );
  const campaignsProgressRef = useRef<Record<number, CampaignProgressData>>(campaignsProgress);
  campaignsProgressRef.current = campaignsProgress;

  const [campaignPhase, setCampaignPhase] = useState<'ALLEY' | 'TOURNAMENT'>('ALLEY');
  const [alleyCurrentFight, setAlleyCurrentFight] = useState<number>(1);
  const [tournamentRound, setTournamentRound] = useState<1 | 2 | 3>(1);
  const [defeatedAlleyOpponents, setDefeatedAlleyOpponents] = useState<string[]>([]);
  const defeatedAlleyOpponentsRef = useRef<string[]>(defeatedAlleyOpponents);
  defeatedAlleyOpponentsRef.current = defeatedAlleyOpponents;
  const [defeatedTournamentContenders, setDefeatedTournamentContenders] = useState<string[]>([]);
  const [campaign1LossCount, setCampaign1LossCount] = useState<number>(0);
  const [tournamentSavedSnapshot, setTournamentSavedSnapshot] =
    useState<TournamentRollbackSnapshot | null>(null);

  const [statsWon, setStatsWon] = useState<number>(0);
  const statsWonRef = useRef<number>(statsWon);
  statsWonRef.current = statsWon;
  const [statsCampaignLosses, setStatsCampaignLosses] = useState<number>(0);
  const [statsColiseumLosses, setStatsColiseumLosses] = useState<number>(0);
  const [statsMinionsSummoned, setStatsMinionsSummoned] = useState<number>(0);
  const [statsTitansAwakened, setStatsTitansAwakened] = useState<number>(0);

  const [survivalHighScore, setSurvivalHighScore] = useState<number>(0);
  const survivalHighScoreRef = useRef<number>(survivalHighScore);
  survivalHighScoreRef.current = survivalHighScore;
  const [survivalHighScoresByDifficulty, setSurvivalHighScoresByDifficulty] = useState<
    Record<ColiseumDifficulty, number>
  >({ NORMAL: 0, HEROICO: 0, PESADILLA: 0 });
  const survivalHighScoresByDifficultyRef = useRef<Record<ColiseumDifficulty, number>>(
    survivalHighScoresByDifficulty
  );
  survivalHighScoresByDifficultyRef.current = survivalHighScoresByDifficulty;

  const [completedHouseTutorials, setCompletedHouseTutorials] = useState<string[]>([]);
  const completedHouseTutorialsRef = useRef<string[]>(completedHouseTutorials);
  completedHouseTutorialsRef.current = completedHouseTutorials;

  const [dailyContracts, setDailyContractsInternal] = useState<DailyContract[]>(() =>
    getOrRotateDailyContracts([0], 1, { persist: false, ignoreStorage: true })
  );
  const dailyContractsRef = useRef<DailyContract[]>(dailyContracts);
  dailyContractsRef.current = dailyContracts;
  const dailyContractsDateRef = useRef<string>(getTodayDateKey());

  const setDailyContracts: React.Dispatch<React.SetStateAction<DailyContract[]>> = useCallback(
    (action) => {
      if (isTutorialBattleActiveRef.current) {
        return;
      }
      setDailyContractsInternal(action);
    },
    [isTutorialBattleActiveRef]
  );

  const syncDailyContractsForToday = useCallback(() => {
    const todayKey = getTodayDateKey();
    if (dailyContractsDateRef.current !== todayKey) {
      dailyContractsDateRef.current = todayKey;
      setDailyContractsInternal(
        getOrRotateDailyContracts(unlockedCampaignsRef.current, playerLevelRef.current, {
          persist: false,
          ignoreStorage: true,
        })
      );
      return;
    }
    setDailyContractsInternal((prev) => {
      if (!prev || prev.length === 0) {
        return getOrRotateDailyContracts(unlockedCampaignsRef.current, playerLevelRef.current, {
          persist: false,
          ignoreStorage: true,
        });
      }
      const sanitized = sanitizeDailyContractsForCampaigns(prev, unlockedCampaignsRef.current);
      const changed = sanitized.some((c, idx) => c.id !== prev[idx]?.id);
      return changed ? sanitized : prev;
    });
  }, []);

  // Cola y modal de subida de nivel de héroe
  const [levelUpChoiceModal, setLevelUpChoiceModalState] = useState<{
    newLevel: number;
  } | null>(null);
  const levelUpChoiceModalRef = useRef<{ newLevel: number } | null>(null);
  const setLevelUpChoiceModal = useCallback((val: { newLevel: number } | null) => {
    levelUpChoiceModalRef.current = val;
    setLevelUpChoiceModalState(val);
  }, []);

  const [pendingLevelUpQueue, setPendingLevelUpQueueState] = useState<number[]>([]);
  const pendingLevelUpQueueRef = useRef<number[]>([]);
  const setPendingLevelUpQueue = useCallback((val: number[]) => {
    pendingLevelUpQueueRef.current = val;
    setPendingLevelUpQueueState(val);
  }, []);

  const applyHeroExpAndComputeLevelUps = useCallback(
    (currentExp: number, currentLevel: number, gainedExp: number) => {
      let nextExp = currentExp + gainedExp;
      let nextLevel = currentLevel;
      const gainedLevels: number[] = [];

      while (nextLevel < 20 && nextExp >= nextLevel * 180) {
        nextExp -= nextLevel * 180;
        nextLevel += 1;
        gainedLevels.push(nextLevel);
      }

      return {
        nextExp,
        nextLevel,
        hasLeveledUp: gainedLevels.length > 0,
        gainedLevels,
      };
    },
    []
  );

  const enqueueLevelUps = useCallback(
    (levels: number[]) => {
      if (!levels || levels.length === 0) return;
      if (!levelUpChoiceModalRef.current) {
        setLevelUpChoiceModal({ newLevel: levels[0] });
        if (levels.length > 1) {
          setPendingLevelUpQueue([...pendingLevelUpQueueRef.current, ...levels.slice(1)]);
        }
      } else {
        setPendingLevelUpQueue([...pendingLevelUpQueueRef.current, ...levels]);
      }
    },
    [setLevelUpChoiceModal, setPendingLevelUpQueue]
  );

  const advanceLevelUpModal = useCallback(
    (expectedLevel?: number) => {
      if (
        expectedLevel !== undefined &&
        levelUpChoiceModalRef.current?.newLevel !== expectedLevel
      ) {
        return;
      }
      const queue = pendingLevelUpQueueRef.current;
      if (queue.length > 0) {
        const [nextLevel, ...rest] = queue;
        setPendingLevelUpQueue(rest);
        setLevelUpChoiceModal({ newLevel: nextLevel });
        gameAudio.playLevelUpStinger();
      } else {
        setLevelUpChoiceModal(null);
      }
    },
    [setLevelUpChoiceModal, setPendingLevelUpQueue]
  );

  const [hasStartedAnyCampaign, setHasStartedAnyCampaign] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(() => {
    try {
      if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
      const raw = localStorage.getItem('dungeon_dice_save');
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && typeof parsed === 'object' && parsed.playerName);
    } catch {
      return false;
    }
  });
  const [hasEnteredCampaignSession, setHasEnteredCampaignSession] = useState(false);
  const hasIndexedDbSaveRef = useRef<boolean>(false);
  const loadProgressEpochRef = useRef<number>(0);
  const isSavingGameRef = useRef<boolean>(false);
  const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);

  const checkHasActualSavedGame = useCallback((): boolean => {
    try {
      if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('dungeon_dice_save');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && parsed.playerName) {
            return true;
          }
        }
      }
      return hasIndexedDbSaveRef.current;
    } catch {
      return hasIndexedDbSaveRef.current;
    }
  }, []);

  // Sincronización automática de activeDeckPresetIndex cuando cambia el mazo activo o los preajustes
  useEffect(() => {
    if (activeDeckPresetIndex === null) return;
    const activePreset = deckPresets[activeDeckPresetIndex];
    if (!activePreset || !activePreset.dieIds || activePreset.dieIds.length === 0) {
      setActiveDeckPresetIndex(null);
      return;
    }
    const currentActiveIds = playerDeck.filter((d) => d.enMazo).map((d) => d.id);
    const presetSet = new Set(activePreset.dieIds);
    const stillMatches =
      currentActiveIds.length === presetSet.size &&
      currentActiveIds.every((id) => presetSet.has(id));
    if (!stillMatches) {
      setActiveDeckPresetIndex(null);
    }
  }, [playerDeck, deckPresets, activeDeckPresetIndex]);

  // Verificar partida guardada al montar (localStorage + IndexedDB fallback recovery)
  useEffect(() => {
    let isMounted = true;
    let foundLocal = false;

    try {
      const saved =
        typeof localStorage !== 'undefined' ? localStorage.getItem('dungeon_dice_save') : null;
      if (saved) {
        const data = JSON.parse(saved);
        if (data && typeof data === 'object' && data.playerName) {
          foundLocal = true;
          setHasSavedGame(true);
          const mountClaimed = Array.isArray(data.claimedAchievements)
            ? data.claimedAchievements
            : [];
          const mountUnlocked = Array.isArray(data.unlockedAchievements)
            ? data.unlockedAchievements
            : [];
          const mountProg =
            data.achievementProgress && typeof data.achievementProgress === 'object'
              ? data.achievementProgress
              : {};
          if (
            mountClaimed.length > 0 ||
            mountUnlocked.length > 0 ||
            Object.keys(mountProg).length > 0
          ) {
            setAchievementsInternal((prev) =>
              prev.map((a) => {
                const isClaimed = mountClaimed.includes(a.id);
                const isUnlocked = isClaimed || mountUnlocked.includes(a.id);
                const savedProg = typeof mountProg[a.id] === 'number' ? mountProg[a.id] : 0;
                const restoredProgress =
                  isUnlocked && typeof a.maxProgress === 'number' && a.maxProgress > 0
                    ? Math.max(savedProg, a.maxProgress)
                    : savedProg;
                return { ...a, isClaimed, isUnlocked, progress: restoredProgress };
              })
            );
          }
        }
      }
    } catch (_) {}

    if (!foundLocal) {
      setHasSavedGame(false);
      setHasStartedAnyCampaign(false);
    }

    loadPlayerProgressFromStorageAsync()
      .then((asyncData) => {
        if (!isMounted || !asyncData || !asyncData.playerName) return;
        hasIndexedDbSaveRef.current = true;
        setHasSavedGame(true);
        const asyncClaimedIds = Array.isArray(asyncData.claimedAchievements)
          ? asyncData.claimedAchievements
          : [];
        const asyncUnlockedIds = Array.isArray(asyncData.unlockedAchievements)
          ? asyncData.unlockedAchievements
          : [];
        const asyncProg =
          asyncData.achievementProgress && typeof asyncData.achievementProgress === 'object'
            ? asyncData.achievementProgress
            : {};
        if (
          asyncClaimedIds.length > 0 ||
          asyncUnlockedIds.length > 0 ||
          Object.keys(asyncProg).length > 0
        ) {
          setAchievementsInternal((prev) =>
            prev.map((a) => {
              const isClaimed = asyncClaimedIds.includes(a.id);
              const isUnlocked = isClaimed || asyncUnlockedIds.includes(a.id);
              const savedProg = typeof asyncProg[a.id] === 'number' ? asyncProg[a.id] : 0;
              const restoredProgress =
                isUnlocked && typeof a.maxProgress === 'number' && a.maxProgress > 0
                  ? Math.max(savedProg, a.maxProgress)
                  : savedProg;
              return { ...a, isClaimed, isUnlocked, progress: restoredProgress };
            })
          );
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [setAchievementsInternal]);

  const nextCampaignRandom = useCallback((campIdx?: number): number => {
    const resolvedIdx = campIdx !== undefined ? campIdx : activeCampaignIndexRef.current;
    const { value, nextState } = stepCampaignRng(
      campaignRngRef.current[resolvedIdx],
      849201 + resolvedIdx * 1000
    );
    campaignRngRef.current[resolvedIdx] = nextState;
    return value;
  }, []);

  const rollDieWithCampaignRng = useCallback(
    (campIdx?: number): number => {
      const r = nextCampaignRandom(campIdx);
      return Math.floor(r * 6) + 1;
    },
    [nextCampaignRandom]
  );

  const syncCampaignRngToProgress = (campIdx = activeCampaignIndex) => {
    const liveRng = campaignRngRef.current[campIdx];
    if (!liveRng) return;
    setCampaignsProgress((prev) => {
      const current = prev[campIdx];
      if (!current) return prev;
      if (
        current.rngState &&
        current.rngState.seed === liveRng.seed &&
        current.rngState.rollCount === liveRng.rollCount &&
        current.rngState.luckModifier === liveRng.luckModifier
      ) {
        return prev;
      }
      return {
        ...prev,
        [campIdx]: {
          ...current,
          rngState: { ...liveRng },
        },
      };
    });
  };

  const saveCurrentDeckToPreset = (presetIdx: number) => {
    const liveDeck = playerDeckRef.current;
    const activeDieIds = liveDeck.filter((d) => d.enMazo).map((d) => d.id);
    if (activeDieIds.length !== 24) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        `⚠️ Tu mazo debe tener exactamente 24 dados equipados para guardarlo en un preajuste (actual: ${activeDieIds.length}/24).`,
        '#f59e0b'
      );
      return;
    }

    const presetName = deckPresets[presetIdx]?.name || `Preajuste #${presetIdx + 1}`;
    setDeckPresets((prev) =>
      prev.map((preset, idx) =>
        idx === presetIdx ? { ...preset, dieIds: activeDieIds } : preset
      )
    );
    setActiveDeckPresetIndex(presetIdx);
    gameAudio.playPowerupChime();
    triggerBattleMessage(
      `💾 ¡Preajuste #${presetIdx + 1} (${presetName}) actualizado en el Taller!`,
      '#38bdf8'
    );
  };

  const loadDeckFromPreset = (presetIdx: number) => {
    const preset = deckPresets[presetIdx];
    if (!preset || !preset.dieIds || preset.dieIds.length === 0) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        `⚠️ El Preajuste #${presetIdx + 1} está vacío. Configura tu mazo y pulsa "Guardar Preajuste".`,
        '#f59e0b'
      );
      return;
    }

    const liveDeck = playerDeckRef.current;
    const existingIds = new Set(preset.dieIds.filter((id) => liveDeck.some((d) => d.id === id)));
    let didAutoComplete = false;
    if (existingIds.size < 24) {
      const otherDice = liveDeck.filter((d) => !existingIds.has(d.id));
      for (const d of otherDice) {
        if (existingIds.size >= 24) break;
        existingIds.add(d.id);
        didAutoComplete = true;
      }
    }

    const presetSet = new Set(preset.dieIds);
    const matchesExactPreset =
      !didAutoComplete &&
      existingIds.size === presetSet.size &&
      preset.dieIds.every((id) => existingIds.has(id));

    const nextDeck = liveDeck.map((d) => ({
      ...d,
      enMazo: existingIds.has(d.id),
    }));
    playerDeckRef.current = nextDeck;

    setPlayerDeck((prev) =>
      prev.map((d) => ({
        ...d,
        enMazo: existingIds.has(d.id),
      }))
    );
    setActiveDeckPresetIndex(matchesExactPreset ? presetIdx : null);
    gameAudio.playConfirmSelect();
    triggerBattleMessage(
      matchesExactPreset
        ? `⚔️ ¡Preajuste #${presetIdx + 1} (${preset.name}) cargado al combate!`
        : `⚔️ ¡Preajuste #${presetIdx + 1} (${preset.name}) cargado y completado con dados de reserva!`,
      '#fbbf24'
    );
  };

  const fuseDice = (diceIds: string[], targetRarity: 'RARO' | 'EPICO' | 'LEGENDARIO') => {
    const uniqueSelectedIds = Array.from(new Set(diceIds));
    if (uniqueSelectedIds.length !== 3) return;
    const liveDeck = playerDeckRef.current;
    const selectedDice = liveDeck.filter((d) => uniqueSelectedIds.includes(d.id));
    if (selectedDice.length !== 3) return;

    if (selectedDice.some((d) => d.enMazo)) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ Solo puedes fusionar dados que estén en la Reserva (fuera del mazo).',
        '#ef4444'
      );
      return;
    }

    const expectedSourceRarityName =
      targetRarity === 'RARO'
        ? RARIDADES.NORMAL.name
        : targetRarity === 'EPICO'
        ? RARIDADES.RARO.name
        : RARIDADES.EPICO.name;

    if (selectedDice.some((d) => (d.rarity?.name || 'Normal') !== expectedSourceRarityName)) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        `⚠️ Para forjar un Dado ${targetRarity}, los 3 dados deben ser de rareza ${expectedSourceRarityName}.`,
        '#ef4444'
      );
      return;
    }

    const affectedPresetNumbers = deckPresets
      .map((preset, idx) =>
        preset.dieIds && preset.dieIds.some((id) => uniqueSelectedIds.includes(id)) ? idx + 1 : null
      )
      .filter((num): num is number => num !== null);

    const orbsToRecover: Orb[] = [];
    selectedDice.forEach((d) => {
      if (d.attachedOrbs && d.attachedOrbs.length > 0) {
        orbsToRecover.push(...d.attachedOrbs);
      }
    });

    const rarityObj = RARIDADES[targetRarity] || RARIDADES.RARO;
    const uniqueId = `d_fused_${targetRarity.toLowerCase()}_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 5)}`;
    const newFusedDie: DieData = {
      id: uniqueId,
      name: `Dado ${rarityObj.name}`,
      rarity: rarityObj,
      level: 1,
      attachedOrbs: [],
      enMazo: false,
    };

    if (orbsToRecover.length > 0) {
      setOrbBank((prev) => {
        const existingIds = new Set(prev.map((o) => o.id).filter(Boolean));
        const normalized = orbsToRecover.map((o, idx) => {
          if (!o.id || existingIds.has(o.id)) {
            const freshId = `o_fuse_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
            existingIds.add(freshId);
            return {
              ...o,
              templateId: o.templateId || o.id,
              id: freshId,
            };
          }
          existingIds.add(o.id);
          return o;
        });
        return [...prev, ...normalized];
      });
    }

    setPlayerDeck((prev) => {
      const stillPresent = prev.filter((d) => uniqueSelectedIds.includes(d.id));
      if (stillPresent.length !== 3) return prev;
      return [...prev.filter((d) => !uniqueSelectedIds.includes(d.id)), newFusedDie];
    });
    gameAudio.playVictoryFanfare();
    triggerHapticFeedback([40, 60, 40]);
    const orbsNote =
      orbsToRecover.length > 0 ? ` (+${orbsToRecover.length} orbe(s) devueltos al cofre)` : '';
    const presetsNote =
      affectedPresetNumbers.length > 0
        ? ` (Preajuste ${affectedPresetNumbers.map((n) => `#${n}`).join(', ')} requerirá autocompletado)`
        : '';
    const slotsCount = rarityObj.slots;
    const accentColor =
      targetRarity === 'LEGENDARIO'
        ? '#f59e0b'
        : targetRarity === 'EPICO'
        ? '#c084fc'
        : '#38bdf8';
    triggerBattleMessage(
      `✨ ¡FUSIÓN EXITOSA! 3 dados transmutados en: Dado ${rarityObj.name} (${slotsCount} ${
        slotsCount === 1 ? 'Ranura' : 'Ranuras'
      })${orbsNote}${presetsNote}`,
      accentColor
    );
  };

  const isUnresolvedTournament = Boolean(
    campaignPhase === 'TOURNAMENT' &&
      !justCrownedChampion &&
      (tournamentRound > 1 || Boolean(tournamentSavedSnapshot))
  );
  const isSaveBlockedByTournament = Boolean(
    isUnresolvedTournament ||
      (campaignPhase === 'TOURNAMENT' &&
        currentScreen === 'COMBAT' &&
        !justCrownedChampion &&
        Boolean(activeTournamentContender) &&
        !isSurvivalMode &&
        !isGladiatorDuelMode &&
        !activeHouseTutorial &&
        !activeAlleyOpponent)
  );

  const saveProgress = (blockedOverride?: boolean) => {
    const liveSnap = getLiveCombatSnapshot ? getLiveCombatSnapshot() : null;
    const liveJustCrowned = liveSnap ? liveSnap.justCrownedChampion : justCrownedChampion;
    const liveUnresolved = Boolean(
      campaignPhase === 'TOURNAMENT' &&
        !liveJustCrowned &&
        (tournamentRound > 1 || Boolean(tournamentSavedSnapshot))
    );
    const computedBlocked = liveSnap
      ? Boolean(
          liveUnresolved ||
            (campaignPhase === 'TOURNAMENT' &&
              currentScreenRef.current === 'COMBAT' &&
              !liveJustCrowned &&
              Boolean(liveSnap.activeTournamentContender) &&
              !liveSnap.isSurvivalMode &&
              !liveSnap.isGladiatorDuelMode &&
              !liveSnap.activeHouseTutorial &&
              !liveSnap.activeAlleyOpponent)
        )
      : isSaveBlockedByTournament;
    const isBlocked = blockedOverride !== undefined ? blockedOverride : computedBlocked;
    if (isBlocked) {
      triggerBattleMessage(
        '¡TORNEO EN CURSO! No puedes guardar hasta finalizar la Gran Final.',
        '#ef4444'
      );
      gameAudio.playErrorBuzz();
      return;
    }
    setShowSaveConfirmModal(true);
    gameAudio.playCrispClick();
  };

  const executeSaveGame = async () => {
    if (isSavingGameRef.current) return;
    isSavingGameRef.current = true;
    loadProgressEpochRef.current += 1;
    try {
      const syncedProgress: Record<number, CampaignProgressData> = { ...campaignsProgress };
      [0, 1, 2, 3].forEach((idx) => {
        if (syncedProgress[idx] && campaignRngRef.current[idx]) {
          syncedProgress[idx] = {
            ...syncedProgress[idx],
            rngState: { ...campaignRngRef.current[idx] },
          };
        }
      });

      const updatedCampaignsProgress = {
        ...syncedProgress,
        [activeCampaignIndex]: {
          status: (campaignsProgress[activeCampaignIndex]?.completed
            ? 'FINALIZADA'
            : 'PAUSADA') as CampaignExecutionStatus,
          phase: campaignPhase,
          fight: alleyCurrentFight,
          defeated: defeatedAlleyOpponents,
          round: justCrownedChampion ? 1 : tournamentRound,
          completed: campaignsProgress[activeCampaignIndex]?.completed || false,
          completionsCount: campaignsProgress[activeCampaignIndex]?.completionsCount || 0,
          claimedReward: campaignsProgress[activeCampaignIndex]?.claimedReward || false,
          campaignLosses: campaignsProgress[activeCampaignIndex]?.campaignLosses || 0,
          tournamentSavedSnapshot:
            campaignsProgress[activeCampaignIndex]?.tournamentSavedSnapshot ??
            tournamentSavedSnapshot ??
            null,
          rngState: campaignRngRef.current[activeCampaignIndex]
            ? { ...campaignRngRef.current[activeCampaignIndex] }
            : campaignsProgress[activeCampaignIndex]?.rngState || {
                seed: 849201,
                rollCount: 0,
                luckModifier: 1.0,
              },
        },
      };

      const liveSnap = getLiveCombatSnapshot ? getLiveCombatSnapshot() : null;
      const liveUnits =
        unitsRef.current.length > 0 ? unitsRef.current : liveSnap ? liveSnap.units : units;
      const liveFichas = liveSnap ? liveSnap.fichas : fichas;
      const liveIsSurvival = liveSnap ? liveSnap.isSurvivalMode : isSurvivalMode;
      const liveSurvivalWave = liveSnap ? liveSnap.survivalWave : survivalWave;
      const liveSurvivalDifficulty = liveSnap ? liveSnap.survivalDifficulty : survivalDifficulty;

      const evaluatedClassic = evaluateClassicAchievements(achievements, {
        completedHouseTutorialsCount: completedHouseTutorials.length,
        defeatedAlleyOpponentsCount: defeatedAlleyOpponents.length,
        campaignsProgress: updatedCampaignsProgress,
        playerDeck,
        maxSpellSlots,
        unlockedSpells,
        survivalHighScore,
        survivalWave: liveSurvivalWave,
        isSurvivalMode: liveIsSurvival,
        orbBank,
        masterOrbs: masterCustomization.attachedOrbs || [],
        forgeInventory,
        manaJ1: manaRef.current.J1,
        myMinionsCount: liveUnits.filter((u) => u.dueño === 1 && !u.esMaestra).length,
        totalBankedCount: Object.values(liveFichas.J1).reduce((acc, c) => acc + c, 0),
        isTutorialBattleActive: isTutorialBattleActiveRef.current,
      });
      const evaluatedTiered = isTutorialBattleActiveRef.current
        ? tieredAchievements
        : evaluateTieredAchievements(tieredAchievements, {
            statsWon,
            survivalHighScore,
            survivalHighScoresByDifficulty,
            survivalWave: liveSurvivalWave,
            isSurvivalMode: liveIsSurvival,
            survivalDifficulty: liveIsSurvival
              ? liveSurvivalDifficulty
              : lastPlayedSurvivalDifficultyRef.current,
            campaignsProgress: updatedCampaignsProgress,
            unlockedSpells,
            maxSpellSlots,
            playerDeck,
            forgeMasteryLevel,
          });
      const { nextClassic, nextTiered } = syncMutualAchievementClaims(
        evaluatedClassic,
        evaluatedTiered
      );
      setAchievements(nextClassic);
      setTieredAchievements(nextTiered);

      const success = await savePlayerProgressToStorage(
        {
          playerName,
          playerGold,
          playerDeck,
          orbBank,
          unlockedSpells,
          maxSpellSlots,
          equippedSpells:
            tutorialSavedEquippedSpellsRef.current !== null
              ? tutorialSavedEquippedSpellsRef.current
              : equippedSpells,
          activeCampaignIndex,
          unlockedCampaigns,
          campaignsProgress: updatedCampaignsProgress,
          campaignPhase,
          alleyCurrentFight,
          defeatedAlleyOpponents,
          campaign1LossCount,
          survivalHighScore,
          survivalHighScoresByDifficulty,
          statsWon,
          statsCampaignLosses,
          statsColiseumLosses,
          statsMinionsSummoned,
          statsTitansAwakened,
          playerExp,
          playerLevel,
          maxPlayerHp,
          masterAtkBonus,
          masterStartingManaBonus,
          masterShieldChargeLevel,
          tournamentRound,
          defeatedTournamentContenders,
          forgeInventory,
          forgeMasteryLevel,
          forgeMasteryExp,
          forgeTotalAttempts,
          forgeTotalSuccesses,
          masterCustomization,
          completedHouseTutorials,
          deckPresets,
          activeDeckPresetIndex,
          dailyContracts,
          dailyContractsDate: getTodayDateKey(),
        },
        nextClassic,
        nextTiered
      );

      if (!isAppMountedRef.current) return;

      if (success) {
        try {
          localStorage.setItem(
            'dungeon_dice_master_customization',
            JSON.stringify(masterCustomization)
          );
          localStorage.setItem('dungeon_dice_tiered_achievements', JSON.stringify(nextTiered));
        } catch (_) {}

        hasIndexedDbSaveRef.current = true;
        setCampaignsProgress(updatedCampaignsProgress);
        setHasSavedGame(true);
        setShowSaveConfirmModal(false);
        gameAudio.playPowerupChime();
        triggerBattleMessage('¡Progreso de campaña guardado con éxito!', '#10b981');
      } else {
        throw new Error('Save error');
      }
    } catch (e) {
      if (!isAppMountedRef.current) return;
      setShowSaveConfirmModal(false);
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        'No se pudo guardar la partida (almacenamiento lleno o bloqueado).',
        '#ef4444'
      );
    } finally {
      isSavingGameRef.current = false;
    }
  };

  const loadSavedProgress = async (options?: { targetScreen?: 'CAMPAIGN_HUB' | 'TITLE' }) => {
    const requestEpoch = ++loadProgressEpochRef.current;
    try {
      const targetScreen = options?.targetScreen ?? 'CAMPAIGN_HUB';
      const data = await loadPlayerProgressFromStorageAsync();
      if (!isAppMountedRef.current || requestEpoch !== loadProgressEpochRef.current) {
        return;
      }
      if (targetScreen === 'TITLE' && currentScreenRef.current !== 'TITLE') {
        return;
      }
      if (data) {
        hasIndexedDbSaveRef.current = true;
        setHasSavedGame(true);
        if (data.playerName) setPlayerName(data.playerName);
        if (data.playerGold !== undefined) setPlayerGold(data.playerGold);
        if (data.playerDeck) setPlayerDeck(data.playerDeck);
        if (data.orbBank) {
          const seenOrbIds = new Set<string>();
          const normalizedOrbs = data.orbBank.map((o: Orb, idx: number) => {
            if (!o.id || seenOrbIds.has(o.id)) {
              const freshId = `o_load_${Date.now()}_${idx}_${Math.random()
                .toString(36)
                .slice(2, 6)}`;
              seenOrbIds.add(freshId);
              return {
                ...o,
                templateId: o.templateId || o.id,
                id: freshId,
              };
            }
            seenOrbIds.add(o.id);
            return o;
          });
          orbBankRef.current = normalizedOrbs;
          setOrbBank(normalizedOrbs);
        }
        setFichas({
          J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
          J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        });
        if (data.unlockedSpells) setUnlockedSpells(data.unlockedSpells);
        if (data.maxSpellSlots) setMaxSpellSlots(data.maxSpellSlots);
        if (data.equippedSpells) setEquippedSpells(data.equippedSpells);
        const loadedCampIdx =
          data.activeCampaignIndex !== undefined ? data.activeCampaignIndex : 0;
        if (data.activeCampaignIndex !== undefined)
          setActiveCampaignIndex(data.activeCampaignIndex);
        setSelectedCampaignIndex(loadedCampIdx);
        if (data.unlockedCampaigns) setUnlockedCampaigns(data.unlockedCampaigns);
        const loadedProgress = data.campaignsProgress;
        if (loadedProgress) {
          setCampaignsProgress(loadedProgress);
          [0, 1, 2, 3].forEach((idx) => {
            const rngState = loadedProgress[idx]?.rngState;
            if (rngState) {
              campaignRngRef.current[idx] = { ...rngState };
            }
          });
        }
        const activeCampSlot = loadedProgress?.[loadedCampIdx];
        const resolvedPhase = activeCampSlot?.phase || data.campaignPhase;
        const resolvedFight = activeCampSlot?.fight ?? data.alleyCurrentFight;
        const resolvedDefeated = activeCampSlot?.defeated || data.defeatedAlleyOpponents;
        const resolvedRound = activeCampSlot?.round ?? data.tournamentRound;
        if (resolvedPhase) setCampaignPhase(resolvedPhase);
        if (resolvedFight !== undefined) setAlleyCurrentFight(resolvedFight);
        if (resolvedDefeated) setDefeatedAlleyOpponents(resolvedDefeated);
        if (data.survivalHighScore !== undefined) setSurvivalHighScore(data.survivalHighScore);
        const loadedScoresByDiff: Record<ColiseumDifficulty, number> = {
          NORMAL: data.survivalHighScoresByDifficulty?.NORMAL || 0,
          HEROICO: data.survivalHighScoresByDifficulty?.HEROICO || 0,
          PESADILLA: data.survivalHighScoresByDifficulty?.PESADILLA || 0,
        };
        survivalHighScoresByDifficultyRef.current = loadedScoresByDiff;
        setSurvivalHighScoresByDifficulty(loadedScoresByDiff);
        if (data.campaign1LossCount !== undefined) setCampaign1LossCount(data.campaign1LossCount);
        if (data.statsWon !== undefined) setStatsWon(data.statsWon);
        if (data.statsCampaignLosses !== undefined)
          setStatsCampaignLosses(data.statsCampaignLosses);
        else if (data.statsLost !== undefined) setStatsCampaignLosses(data.statsLost);
        if (data.statsColiseumLosses !== undefined)
          setStatsColiseumLosses(data.statsColiseumLosses);
        if (data.statsMinionsSummoned !== undefined)
          setStatsMinionsSummoned(data.statsMinionsSummoned);
        if (data.statsTitansAwakened !== undefined)
          setStatsTitansAwakened(data.statsTitansAwakened);
        setPendingLevelUpQueue([]);
        setLevelUpChoiceModal(null);
        if (data.playerExp !== undefined) setPlayerExp(data.playerExp);
        if (data.playerLevel !== undefined) setPlayerLevel(data.playerLevel);
        if (data.maxPlayerHp !== undefined) setMaxPlayerHp(data.maxPlayerHp);
        if (data.masterAtkBonus !== undefined) setMasterAtkBonus(data.masterAtkBonus);
        if (data.masterStartingManaBonus !== undefined)
          setMasterStartingManaBonus(data.masterStartingManaBonus);
        if (data.masterShieldChargeLevel !== undefined)
          setMasterShieldChargeLevel(data.masterShieldChargeLevel);
        setIsSurvivalMode(false);
        setIsGladiatorDuelMode(false);
        setGladiatorDuelRival(null);
        setTournamentSavedSnapshot(activeCampSlot?.tournamentSavedSnapshot ?? null);
        setPendingTournamentContender(null);
        if (resolvedRound) setTournamentRound(resolvedRound);
        if (data.defeatedTournamentContenders && Array.isArray(data.defeatedTournamentContenders)) {
          setDefeatedTournamentContenders(data.defeatedTournamentContenders);
        } else {
          setDefeatedTournamentContenders([]);
        }
        if (data.forgeInventory) setForgeInventory(data.forgeInventory);
        if (data.forgeMasteryLevel !== undefined) setForgeMasteryLevel(data.forgeMasteryLevel);
        if (data.forgeMasteryExp !== undefined) setForgeMasteryExp(data.forgeMasteryExp);
        if (data.forgeTotalAttempts !== undefined) setForgeTotalAttempts(data.forgeTotalAttempts);
        if (data.forgeTotalSuccesses !== undefined)
          setForgeTotalSuccesses(data.forgeTotalSuccesses);
        const loadedClaimedIds = Array.isArray(data.claimedAchievements)
          ? data.claimedAchievements
          : [];
        const loadedUnlockedIds = Array.isArray(data.unlockedAchievements)
          ? data.unlockedAchievements
          : [];
        const loadedTutorialsForUnlocks = Array.isArray(data.completedHouseTutorials)
          ? data.completedHouseTutorials
          : [];
        const loadedUntouchableWin =
          loadedClaimedIds.includes('ach_untouchable_king') ||
          loadedUnlockedIds.includes('ach_untouchable_king');

        const evaluatedLoadUnlocks = evaluateSovereignUnlocks({
          campaignsProgress: loadedProgress || campaignsProgressRef.current,
          completedHouseTutorialsCount: loadedTutorialsForUnlocks.length,
          statsTitansAwakened: data.statsTitansAwakened ?? 0,
          survivalHighScore: data.survivalHighScore ?? 0,
          survivalHighScoresByDifficulty: loadedScoresByDiff,
          unlockedSpellsCount: Array.isArray(data.unlockedSpells)
            ? data.unlockedSpells.length
            : unlockedSpells.length,
          hasUntouchableKingWin: loadedUntouchableWin,
          existingUnlockedTitles: Array.isArray(data.masterCustomization?.unlockedTitles)
            ? data.masterCustomization.unlockedTitles
            : [],
          existingUnlockedHalos: Array.isArray(data.masterCustomization?.unlockedHalos)
            ? data.masterCustomization.unlockedHalos
            : [],
        });

        const rawSavedTitle = data.masterCustomization?.title || '';
        const rawSavedHalo = data.masterCustomization?.avatarColor || '';
        const sanitizedTitle = evaluatedLoadUnlocks.unlockedTitles.includes(rawSavedTitle)
          ? rawSavedTitle
          : '';
        const sanitizedHalo = evaluatedLoadUnlocks.unlockedHalos.some(
          (h) => h.toLowerCase() === rawSavedHalo.toLowerCase()
        )
          ? rawSavedHalo
          : '';

        setMasterCustomization({
          title: sanitizedTitle,
          avatarColor: sanitizedHalo,
          attachedOrbs: Array.isArray(data.masterCustomization?.attachedOrbs)
            ? data.masterCustomization.attachedOrbs
            : [],
          ...(Array.isArray(data.masterCustomization?.orbSlots)
            ? { orbSlots: data.masterCustomization.orbSlots }
            : {}),
          unlockedTitles: evaluatedLoadUnlocks.unlockedTitles,
          unlockedHalos: evaluatedLoadUnlocks.unlockedHalos,
        });
        const loadedAchProgress =
          data.achievementProgress && typeof data.achievementProgress === 'object'
            ? data.achievementProgress
            : {};
        const loadedTutorials = loadedTutorialsForUnlocks;
        setCompletedHouseTutorials(loadedTutorials);
        setAchievementsInternal((prev) =>
          prev.map((a) => {
            const isClaimed = loadedClaimedIds.includes(a.id);
            if (a.id === 'ach_all_tutorials') {
              return {
                ...a,
                isClaimed,
                progress: Math.min(12, loadedTutorials.length),
                isUnlocked: loadedTutorials.length >= 12 || isClaimed,
              };
            }
            const savedProg =
              typeof loadedAchProgress[a.id] === 'number' ? loadedAchProgress[a.id] : 0;
            const isUnlocked = isClaimed || loadedUnlockedIds.includes(a.id);
            const restoredProgress =
              isUnlocked && typeof a.maxProgress === 'number' && a.maxProgress > 0
                ? Math.max(savedProg, a.maxProgress)
                : savedProg;
            return {
              ...a,
              isClaimed,
              isUnlocked,
              progress: restoredProgress,
            };
          })
        );
        claimingTierKeysRef.current.clear();
        claimingTrophyIdsRef.current.clear();
        loadedClaimedIds.forEach((id) => claimingTrophyIdsRef.current.add(id));
        if (data.tieredAchievements && Array.isArray(data.tieredAchievements)) {
          const mergedTiered = mergeTieredAchievementsWithDefaults(data.tieredAchievements);
          tieredAchievementsRef.current = mergedTiered;
          setTieredAchievements(mergedTiered);
        } else {
          tieredAchievementsRef.current = INITIAL_TIERED_ACHIEVEMENTS;
          setTieredAchievements(INITIAL_TIERED_ACHIEVEMENTS);
        }
        const nextLoadedPresets =
          Array.isArray(data.deckPresets) && data.deckPresets.length > 0
            ? data.deckPresets
            : createDefaultDeckPresets();
        setDeckPresets(nextLoadedPresets);
        if (typeof data.activeDeckPresetIndex === 'number' && data.activeDeckPresetIndex >= 0) {
          const loadedDeck = Array.isArray(data.playerDeck) ? data.playerDeck : playerDeck;
          const candidatePreset = nextLoadedPresets[data.activeDeckPresetIndex];
          const activeIds = new Set(loadedDeck.filter((d) => d.enMazo).map((d) => d.id));
          const presetIds = candidatePreset?.dieIds || [];
          const presetSet = new Set(presetIds);
          const matchesPreset =
            presetIds.length > 0 &&
            presetSet.size === activeIds.size &&
            presetIds.every((id) => activeIds.has(id));
          setActiveDeckPresetIndex(matchesPreset ? data.activeDeckPresetIndex : null);
        } else {
          setActiveDeckPresetIndex(null);
        }
        const todayKey = getTodayDateKey();
        dailyContractsDateRef.current = todayKey;
        if (
          Array.isArray(data.dailyContracts) &&
          data.dailyContracts.length > 0 &&
          data.dailyContractsDate === todayKey
        ) {
          setDailyContractsInternal(
            sanitizeDailyContractsForCampaigns(
              data.dailyContracts,
              data.unlockedCampaigns || [0]
            )
          );
        } else {
          setDailyContractsInternal(
            getOrRotateDailyContracts(data.unlockedCampaigns || [0], data.playerLevel || 1, {
              persist: false,
              ignoreStorage: true,
            })
          );
        }

        if (targetScreen === 'CAMPAIGN_HUB') {
          setHasStartedAnyCampaign(true);
          setHasEnteredCampaignSession(true);
          gameAudio.playConfirmSelect();
          onNavigateScreen('CAMPAIGN_HUB');
        } else {
          onNavigateScreen(targetScreen);
        }
      } else if (targetScreen === 'CAMPAIGN_HUB') {
        triggerBattleMessage('No se encontró ninguna partida guardada.', '#ef4444');
      } else if (targetScreen === 'TITLE') {
        setHasSavedGame(false);
        setHasStartedAnyCampaign(false);
        setHasEnteredCampaignSession(false);
      }
    } catch (e) {
      triggerBattleMessage('Error al cargar la partida guardada.', '#ef4444');
    }
  };

  return {
    forgeInventory,
    setForgeInventory,
    forgeInventoryRef,
    activeDeckPresetIndex,
    setActiveDeckPresetIndex,
    deckPresets,
    setDeckPresets,
    playerDeck,
    setPlayerDeck,
    playerDeckRef,
    orbBank,
    setOrbBank,
    orbBankRef,
    unlockedSpells,
    setUnlockedSpells,
    unlockedSpellsRef,
    maxSpellSlots,
    setMaxSpellSlots,
    maxSpellSlotsRef,
    equippedSpells,
    setEquippedSpells,
    forgeMasteryLevel,
    setForgeMasteryLevel,
    forgeMasteryLevelRef,
    forgeMasteryExp,
    setForgeMasteryExp,
    forgeTotalAttempts,
    setForgeTotalAttempts,
    forgeTotalSuccesses,
    setForgeTotalSuccesses,
    playerName,
    setPlayerName,
    playerGold,
    setPlayerGold,
    playerExp,
    setPlayerExp,
    playerLevel,
    setPlayerLevel,
    playerLevelRef,
    maxPlayerHp,
    setMaxPlayerHp,
    masterAtkBonus,
    setMasterAtkBonus,
    masterStartingManaBonus,
    setMasterStartingManaBonus,
    masterShieldChargeLevel,
    setMasterShieldChargeLevel,
    masterCustomization,
    setMasterCustomization,
    masterCustomizationRef,
    activeCampaignIndex,
    setActiveCampaignIndex,
    selectedCampaignIndex,
    setSelectedCampaignIndex,
    unlockedCampaigns,
    setUnlockedCampaigns,
    unlockedCampaignsRef,
    campaignsProgress,
    setCampaignsProgress,
    campaignsProgressRef,
    campaignRngRef,
    nextCampaignRandom,
    rollDieWithCampaignRng,
    syncCampaignRngToProgress,
    campaignPhase,
    setCampaignPhase,
    alleyCurrentFight,
    setAlleyCurrentFight,
    tournamentRound,
    setTournamentRound,
    defeatedAlleyOpponents,
    setDefeatedAlleyOpponents,
    defeatedAlleyOpponentsRef,
    defeatedTournamentContenders,
    setDefeatedTournamentContenders,
    campaign1LossCount,
    setCampaign1LossCount,
    tournamentSavedSnapshot,
    setTournamentSavedSnapshot,
    statsWon,
    setStatsWon,
    statsWonRef,
    statsCampaignLosses,
    setStatsCampaignLosses,
    statsColiseumLosses,
    setStatsColiseumLosses,
    statsMinionsSummoned,
    setStatsMinionsSummoned,
    statsTitansAwakened,
    setStatsTitansAwakened,
    survivalHighScore,
    setSurvivalHighScore,
    survivalHighScoreRef,
    survivalHighScoresByDifficulty,
    setSurvivalHighScoresByDifficulty,
    survivalHighScoresByDifficultyRef,
    completedHouseTutorials,
    setCompletedHouseTutorials,
    completedHouseTutorialsRef,
    dailyContracts,
    dailyContractsRef,
    dailyContractsDateRef,
    setDailyContracts,
    setDailyContractsInternal,
    syncDailyContractsForToday,
    levelUpChoiceModal,
    setLevelUpChoiceModal,
    pendingLevelUpQueue,
    setPendingLevelUpQueue,
    applyHeroExpAndComputeLevelUps,
    enqueueLevelUps,
    advanceLevelUpModal,
    hasStartedAnyCampaign,
    setHasStartedAnyCampaign,
    hasSavedGame,
    setHasSavedGame,
    hasEnteredCampaignSession,
    setHasEnteredCampaignSession,
    loadProgressEpochRef,
    checkHasActualSavedGame,
    showSaveConfirmModal,
    setShowSaveConfirmModal,
    saveCurrentDeckToPreset,
    loadDeckFromPreset,
    fuseDice,
    isUnresolvedTournament,
    isSaveBlockedByTournament,
    saveProgress,
    executeSaveGame,
    loadSavedProgress,
  };
}
