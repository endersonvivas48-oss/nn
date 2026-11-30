import { useRef } from 'react';
import { gameAudio, GameState } from './utils';
import { useStableCallback } from './useStableCallback';
import {
  getHexDistance,
  HEX_GRID,
  HEX_MAP,
  PLAYER_MASTER_START_HEX,
  AI_MASTER_START_HEX,
} from './hexGrid';
import { isCombatEnvironmentLoadSettled } from './Game';
import { ResidentialHouseData, getHouseSafeExitPos } from './MedievalHouse';
import {
  HOUSE_TUTORIAL_LESSONS,
  HouseTutorialLesson,
  isHouseBattleLesson,
} from './houseTutorialsData';
import { FORGE_MATERIALS } from './forgeSystemData';
import {
  generateCampaignThemedRewardDie,
  generateCampaignThemedRewardOrb,
} from './campaignThemeExclusives';
import {
  prepareCombatSetup,
  generateAiCustomDeckAndProfile,
} from './useCombatController';
import {
  BankedCrestItem,
  DieData,
  Orb,
  UnitData,
  ColiseumDifficulty,
  SpecialHexRune,
  BattleRewardModalData,
  BattleCombatStats,
  AchievementProgression,
  SpellVFX,
} from './types';
import {
  ALLEY_OPPONENTS_ROSTER,
  TOURNAMENT_CONTENDERS_ROSTER,
  DUNGEON_LORDS_QUALIFIERS_ROSTER,
  DUNGEON_LORDS_TOURNAMENT_ROSTER,
  RECRUIT_PRACTICE_ROSTER,
  RECRUIT_TOURNAMENT_ROSTER,
  SHADOW_THRONE_PURGE_ROSTER,
  SHADOW_THRONE_TOURNAMENT_ROSTER,
  AlleyOpponent,
  TournamentContender,
  GladiatorDuelHandicap,
  calculateGladiatorDuelRewards,
  calculateTournamentContenderExpReward,
} from './campaignData';
import { Achievement } from './TrophyModal';
import {
  CampaignProgressData,
  TournamentRollbackSnapshot,
} from './playerPersistenceStore';
import {
  CATALOG_ASCENDED_TITANS,
  CATALOG_CREATURES_J1,
  CATALOG_CREATURES_J2,
  CATALOG_GRIMOIRE_SPELLS,
  CATALOG_ELEMENT_ORBS,
  calculateCreatureStats,
  RARIDADES,
} from './gameCatalogData';
import { AiTactic } from './aiPlanner';
import { useCombatResolution, EmergentGladiatorBark } from './useCombatResolution';
import {
  calculateTitanEntryDirectDamageHp,
  computeReachableMoveHexes,
  consumeUnitShieldCharge,
  hasCadetManaOrb,
  hasSerenityRegenOrb,
  hasShieldOrb,
} from './tacticalCombatFormulas';
import {
  getUnitSovereignPassives,
  resolveSovereignPassiveStats,
} from './sovereignPassives';
import { runAiTurn } from './aiTurnRunner';
import { ClassicAchievementSnapshot, TieredAchievementSnapshot } from './achievementEvaluator';
import { DailyContract } from './TavernInterior';
import { CampaignExecutionStatus } from './useCampaignPersistence';
import { DeckPreset } from './WorkshopView';
import { AppScreen } from './classicAchievementsData';

export function getTournamentRosterForCampaign(campaignIdx: number): TournamentContender[] {
  if (campaignIdx === 1) return DUNGEON_LORDS_TOURNAMENT_ROSTER;
  if (campaignIdx === 2) return RECRUIT_TOURNAMENT_ROSTER;
  if (campaignIdx === 3) return SHADOW_THRONE_TOURNAMENT_ROSTER;
  return TOURNAMENT_CONTENDERS_ROSTER;
}

export function refreshUnitsForNextTurn(unitsList: UnitData[], startingPlayer?: 1 | 2): UnitData[] {
  return unitsList.map((u) => {
    const nextGravityTurns =
      startingPlayer !== undefined && u.dueño === startingPlayer && (u.gravityTurns || 0) > 0
        ? Math.max(0, (u.gravityTurns || 0) - 1)
        : u.gravityTurns;

    const currentFrozenTurns =
      u.frozenTurns !== undefined ? u.frozenTurns : u.isFrozen ? 1 : 0;

    if (startingPlayer === undefined || u.dueño === startingPlayer) {
      if (currentFrozenTurns > 0) {
        return {
          ...u,
          isFrozen: true,
          frozenTurns: currentFrozenTurns - 1,
          yaSeMovio: true,
          gravityTurns: nextGravityTurns,
        };
      }
      return {
        ...u,
        isFrozen: false,
        frozenTurns: 0,
        yaSeMovio: false,
        gravityTurns: nextGravityTurns,
      };
    }

    if (currentFrozenTurns <= 0 && u.isFrozen) {
      return {
        ...u,
        isFrozen: false,
        frozenTurns: 0,
        yaSeMovio: u.yaSeMovio,
        gravityTurns: nextGravityTurns,
      };
    }

    return u.isFrozen
      ? { ...u, isFrozen: true, yaSeMovio: true, gravityTurns: nextGravityTurns }
      : { ...u, yaSeMovio: u.yaSeMovio, gravityTurns: nextGravityTurns };
  });
}

export interface UseCombatFlowParams {
  sdk: any;
  currentScreen: AppScreen;
  currentScreenRef: React.MutableRefObject<AppScreen>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  gameStatusRef: React.MutableRefObject<GameState['status']>;
  victoryHandledRef: React.MutableRefObject<boolean>;
  cityTimeOfDay: 0 | 1 | 2;
  setLastCityPlayerPos: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  currentVisitedHouse: ResidentialHouseData | null;
  activeHouseTutorial: HouseTutorialLesson | null;
  setActiveHouseTutorial: React.Dispatch<React.SetStateAction<HouseTutorialLesson | null>>;
  tutorialCurrentStep: number;
  setTutorialCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  isTutorialBattleActiveRef: React.MutableRefObject<boolean>;
  tutorialSavedEquippedSpellsRef: React.MutableRefObject<string[] | null>;
  restoreTutorialEquippedSpells: () => void;
  setTutorialCompletionModal: React.Dispatch<
    React.SetStateAction<{
      lessonTitle: string;
      residentName: string;
      residentTopic: string;
      residentColor: string;
      residentIcon: string;
      totalCompleted: number;
      exitPos: [number, number, number] | null;
    } | null>
  >;
  units: UnitData[];
  setUnits: React.Dispatch<React.SetStateAction<UnitData[]>>;
  unitsRef: React.MutableRefObject<UnitData[]>;
  updateUnitsSync: (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])) => UnitData[];
  playerKingTookDamageRef: React.MutableRefObject<boolean>;
  fichas: { J1: Record<number, number>; J2: Record<number, number> };
  setFichas: React.Dispatch<
    React.SetStateAction<{ J1: Record<number, number>; J2: Record<number, number> }>
  >;
  fichasRef: React.MutableRefObject<{ J1: Record<number, number>; J2: Record<number, number> }>;
  manaRef: React.MutableRefObject<{ J1: number; J2: number }>;
  setMana: React.Dispatch<React.SetStateAction<{ J1: number; J2: number }>>;
  updateManaSync: (
    updater:
      | { J1: number; J2: number }
      | ((prev: { J1: number; J2: number }) => { J1: number; J2: number })
  ) => { J1: number; J2: number };
  jugadorActivoRef: React.MutableRefObject<1 | 2>;
  setJugadorActivo: React.Dispatch<React.SetStateAction<1 | 2>>;
  isAiRunningRef: React.MutableRefObject<boolean>;
  isCombatActionLockedRef: React.MutableRefObject<boolean>;
  setCombatLock: (locked: boolean) => void;
  isSurvivalMode: boolean;
  setIsSurvivalMode: React.Dispatch<React.SetStateAction<boolean>>;
  survivalOriginScreen: 'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR';
  combatOriginScreenRef: React.MutableRefObject<
    'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'COLISEUM_INTERIOR'
  >;
  survivalDifficulty: ColiseumDifficulty;
  setSurvivalDifficulty: React.Dispatch<React.SetStateAction<ColiseumDifficulty>>;
  lastPlayedSurvivalDifficultyRef: React.MutableRefObject<ColiseumDifficulty>;
  survivalWave: number;
  setSurvivalWave: React.Dispatch<React.SetStateAction<number>>;
  isGladiatorDuelMode: boolean;
  setIsGladiatorDuelMode: React.Dispatch<React.SetStateAction<boolean>>;
  gladiatorDuelRival: TournamentContender | null;
  setGladiatorDuelRival: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  gladiatorDuelHandicap: GladiatorDuelHandicap;
  setGladiatorDuelHandicap: React.Dispatch<React.SetStateAction<GladiatorDuelHandicap>>;
  justCrownedChampion: boolean;
  setJustCrownedChampion: React.Dispatch<React.SetStateAction<boolean>>;
  activeTournamentContender: TournamentContender | null;
  setActiveTournamentContender: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  pendingTournamentContender: TournamentContender | null;
  setPendingTournamentContender: React.Dispatch<React.SetStateAction<TournamentContender | null>>;
  activeAlleyOpponent: AlleyOpponent | null;
  setActiveAlleyOpponent: React.Dispatch<React.SetStateAction<AlleyOpponent | null>>;
  activeAlleyOpponentRef: React.MutableRefObject<AlleyOpponent | null>;
  currentOpponentId: string;
  setCurrentOpponentId: React.Dispatch<React.SetStateAction<string>>;
  lastChallengedNpcCoordRef: React.MutableRefObject<[number, number, number] | null>;
  playerDeck: DieData[];
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  playerDeckRef: React.MutableRefObject<DieData[]>;
  orbBank: Orb[];
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  orbBankRef: React.MutableRefObject<Orb[]>;
  playerName: string;
  playerGold: number;
  setPlayerGold: React.Dispatch<React.SetStateAction<number>>;
  playerExp: number;
  setPlayerExp: React.Dispatch<React.SetStateAction<number>>;
  playerLevel: number;
  setPlayerLevel: React.Dispatch<React.SetStateAction<number>>;
  maxPlayerHp: number;
  setMaxPlayerHp: React.Dispatch<React.SetStateAction<number>>;
  masterAtkBonus: number;
  setMasterAtkBonus: React.Dispatch<React.SetStateAction<number>>;
  masterStartingManaBonus: number;
  setMasterStartingManaBonus: React.Dispatch<React.SetStateAction<number>>;
  masterShieldChargeLevel: number;
  setMasterShieldChargeLevel: React.Dispatch<React.SetStateAction<number>>;
  masterCustomization: any;
  setMasterCustomization: React.Dispatch<React.SetStateAction<any>>;
  unlockedSpells: string[];
  setUnlockedSpells: React.Dispatch<React.SetStateAction<string[]>>;
  unlockedSpellsRef: React.MutableRefObject<string[]>;
  maxSpellSlots: number;
  setMaxSpellSlots: React.Dispatch<React.SetStateAction<number>>;
  maxSpellSlotsRef: React.MutableRefObject<number>;
  equippedSpells: string[];
  setEquippedSpells: React.Dispatch<React.SetStateAction<string[]>>;
  forgeInventory: Record<string, number>;
  setForgeInventory: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  forgeInventoryRef: React.MutableRefObject<Record<string, number>>;
  forgeMasteryLevel: number;
  setForgeMasteryLevel: React.Dispatch<React.SetStateAction<number>>;
  forgeMasteryLevelRef: React.MutableRefObject<number>;
  forgeMasteryExp: number;
  setForgeMasteryExp: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalAttempts: number;
  setForgeTotalAttempts: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalSuccesses: number;
  setForgeTotalSuccesses: React.Dispatch<React.SetStateAction<number>>;
  deckPresets: DeckPreset[];
  setDeckPresets: React.Dispatch<React.SetStateAction<DeckPreset[]>>;
  activeDeckPresetIndex: number | null;
  setActiveDeckPresetIndex: React.Dispatch<React.SetStateAction<number | null>>;
  activeCampaignIndex: number;
  unlockedCampaigns: number[];
  setUnlockedCampaigns: React.Dispatch<React.SetStateAction<number[]>>;
  campaignsProgress: Record<number, CampaignProgressData>;
  setCampaignsProgress: React.Dispatch<React.SetStateAction<Record<number, CampaignProgressData>>>;
  campaignsProgressRef: React.MutableRefObject<Record<number, CampaignProgressData>>;
  campaignRngRef: React.MutableRefObject<Record<number, any>>;
  nextCampaignRandom: (idx: number) => number;
  rollDieWithCampaignRng: (idx: number) => number;
  syncCampaignRngToProgress: (idx: number) => void;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  setCampaignPhase: React.Dispatch<React.SetStateAction<'ALLEY' | 'TOURNAMENT'>>;
  alleyCurrentFight: number;
  setAlleyCurrentFight: React.Dispatch<React.SetStateAction<number>>;
  tournamentRound: 1 | 2 | 3;
  setTournamentRound: React.Dispatch<React.SetStateAction<1 | 2 | 3>>;
  defeatedAlleyOpponents: string[];
  setDefeatedAlleyOpponents: React.Dispatch<React.SetStateAction<string[]>>;
  defeatedTournamentContenders: string[];
  setDefeatedTournamentContenders: React.Dispatch<React.SetStateAction<string[]>>;
  campaign1LossCount: number;
  setCampaign1LossCount: React.Dispatch<React.SetStateAction<number>>;
  tournamentSavedSnapshot: TournamentRollbackSnapshot | null;
  setTournamentSavedSnapshot: React.Dispatch<
    React.SetStateAction<TournamentRollbackSnapshot | null>
  >;
  statsWon: number;
  setStatsWon: React.Dispatch<React.SetStateAction<number>>;
  statsWonRef: React.MutableRefObject<number>;
  setStatsCampaignLosses: React.Dispatch<React.SetStateAction<number>>;
  setStatsColiseumLosses: React.Dispatch<React.SetStateAction<number>>;
  statsMinionsSummoned: number;
  setStatsMinionsSummoned: React.Dispatch<React.SetStateAction<number>>;
  statsTitansAwakened: number;
  setStatsTitansAwakened: React.Dispatch<React.SetStateAction<number>>;
  statsTitansAwakenedRef: React.MutableRefObject<number>;
  survivalHighScore: number;
  setSurvivalHighScore: React.Dispatch<React.SetStateAction<number>>;
  survivalHighScoreRef: React.MutableRefObject<number>;
  survivalHighScoresByDifficultyRef: React.MutableRefObject<Record<ColiseumDifficulty, number>>;
  setSurvivalHighScoresByDifficulty: React.Dispatch<
    React.SetStateAction<Record<ColiseumDifficulty, number>>
  >;
  statsColiseumLosses: number;
  completedHouseTutorials: string[];
  setCompletedHouseTutorials: React.Dispatch<React.SetStateAction<string[]>>;
  completedHouseTutorialsRef: React.MutableRefObject<string[]>;
  dailyContracts: DailyContract[];
  dailyContractsRef: React.MutableRefObject<DailyContract[]>;
  setDailyContracts: React.Dispatch<React.SetStateAction<DailyContract[]>>;
  setDailyContractsInternal: React.Dispatch<React.SetStateAction<DailyContract[]>>;
  achievements: Achievement[];
  setAchievements: React.Dispatch<React.SetStateAction<Achievement[]>>;
  setAchievementsInternal: React.Dispatch<React.SetStateAction<Achievement[]>>;
  tieredAchievements: AchievementProgression[];
  setTieredAchievements: React.Dispatch<React.SetStateAction<AchievementProgression[]>>;
  tieredAchievementsRef: React.MutableRefObject<AchievementProgression[]>;
  claimingTierKeysRef: React.MutableRefObject<Set<string>>;
  claimingTrophyIdsRef: React.MutableRefObject<Set<string>>;
  applyHeroExpAndComputeLevelUps: (
    exp: number,
    level: number,
    deltaExp: number
  ) => {
    nextExp: number;
    nextLevel: number;
    hasLeveledUp: boolean;
    gainedLevels: number[];
  };
  enqueueLevelUps: (levels: number[]) => void;
  setPendingLevelUpQueue: React.Dispatch<React.SetStateAction<number[]>>;
  setLevelUpChoiceModal: React.Dispatch<React.SetStateAction<{ newLevel: number } | null>>;
  syncSovereignUnlocksNow: (overrides?: any) => void;
  syncAchievementsNow: (
    classicOverrides?: Partial<ClassicAchievementSnapshot>,
    tieredOverrides?: Partial<TieredAchievementSnapshot>
  ) => void;
  checkDeckComplete: (destinationName?: string) => boolean;
  setIsCombatBoardReady: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCombatLoadingActive: React.Dispatch<React.SetStateAction<boolean>>;
  setCombatLoadingMeta: React.Dispatch<
    React.SetStateAction<{
      title: string;
      subtitle: string;
      accent: string;
      bgUrl?: string;
      bgCandidates?: string[];
    } | null>
  >;
  setVictoryAchievementModal: React.Dispatch<
    React.SetStateAction<{
      campaignIndex: number;
      title: string;
      badge: string;
      goldReward: number;
      specialBonus: string;
    } | null>
  >;
  setPendingRewardModal: React.Dispatch<React.SetStateAction<BattleRewardModalData | null>>;
  setLastVictoryGoldReward: React.Dispatch<React.SetStateAction<number | null>>;
  setLastVictoryExpReward: React.Dispatch<React.SetStateAction<number | null>>;
  setShowColiseumUnlockedHub: React.Dispatch<React.SetStateAction<boolean>>;
  setShowSecretUnlockModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDefeatResultModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDrawResultModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowRetireConfirm: React.Dispatch<React.SetStateAction<boolean>>;
  lastPlayerMoveAction: { unitId: string; fromHex: number; toHex: number } | null;
  setLastPlayerMoveAction: React.Dispatch<
    React.SetStateAction<{ unitId: string; fromHex: number; toHex: number } | null>
  >;
  selectedUnitIdRef: React.MutableRefObject<string | null>;
  setSelectedUnitId: React.Dispatch<React.SetStateAction<string | null>>;
  cellMovRef: React.MutableRefObject<number[]>;
  setCellMov: React.Dispatch<React.SetStateAction<number[]>>;
  cellAtqRef: React.MutableRefObject<number[]>;
  setCellAtq: React.Dispatch<React.SetStateAction<number[]>>;
  specialRunes: SpecialHexRune[];
  setSpecialRunes: React.Dispatch<React.SetStateAction<SpecialHexRune[]>>;
  hechizoEnEspera: string | null;
  setHechizoEnEspera: React.Dispatch<React.SetStateAction<string | null>>;
  battleCombatStatsRef: React.MutableRefObject<BattleCombatStats>;
  setBattleCombatStats: React.Dispatch<React.SetStateAction<BattleCombatStats>>;
  recordBattleCombatStat: (delta: Partial<BattleCombatStats>) => void;
  emergentGladiatorBark: EmergentGladiatorBark | null;
  setEmergentGladiatorBark: React.Dispatch<React.SetStateAction<EmergentGladiatorBark | null>>;
  hasTriggeredGladiatorBarkRef: React.MutableRefObject<boolean>;
  aiTimeoutsRef: React.MutableRefObject<number[]>;
  clearAiTimeouts: () => void;
  clearCombatFxTimeouts: () => void;
  scheduleCombatFxTimeout: (fn: () => void, delayMs: number) => void;
  triggerHapticFeedback: (pattern?: number | number[]) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
  setCombatLog: React.Dispatch<React.SetStateAction<any[]>>;
  spawnFloatingText: (text: string, hexId: number, color?: string) => void;
  triggerSpellVFX: (type: SpellVFX['type'], hexId: number, color?: string) => void;
  // Dice and summoning props
  setDrawPile: React.Dispatch<React.SetStateAction<DieData[]>>;
  drawPileRef: React.MutableRefObject<DieData[]>;
  setUsedPile: React.Dispatch<React.SetStateAction<DieData[]>>;
  usedPileRef: React.MutableRefObject<DieData[]>;
  aiDrawPile: DieData[];
  setAiDrawPile: React.Dispatch<React.SetStateAction<DieData[]>>;
  aiDrawPileRef: React.MutableRefObject<DieData[]>;
  aiUsedPile: DieData[];
  setAiUsedPile: React.Dispatch<React.SetStateAction<DieData[]>>;
  aiUsedPileRef: React.MutableRefObject<DieData[]>;
  setDadosLanzados: React.Dispatch<React.SetStateAction<boolean>>;
  setResultadoDados: React.Dispatch<React.SetStateAction<any[]>>;
  cellInvRef: React.MutableRefObject<number[]>;
  setCellInv: React.Dispatch<React.SetStateAction<number[]>>;
  invocacionPendienteRef: React.MutableRefObject<boolean>;
  setInvocacionPendiente: React.Dispatch<React.SetStateAction<boolean>>;
  nivelPendiente: number;
  nivelPendienteRef: React.MutableRefObject<number>;
  maestriaPendiente: number;
  maestriaPendienteRef: React.MutableRefObject<number>;
  setModalEleccionDoble: React.Dispatch<React.SetStateAction<any>>;
  setModalEscalera: React.Dispatch<React.SetStateAction<any>>;
  setModalLimiteCriaturas: React.Dispatch<React.SetStateAction<any>>;
  setAscendedCutscene: React.Dispatch<React.SetStateAction<any>>;
  registerAscendedCutsceneCloseCallback: (cb: (() => void) | null) => void;
  setBankedCrestsJ1: React.Dispatch<React.SetStateAction<BankedCrestItem[]>>;
  bankedCrestsJ1Ref: React.MutableRefObject<BankedCrestItem[]>;
  aiBankedCrestsRef: React.MutableRefObject<BankedCrestItem[]>;
  setSelectBankedCrestModal: React.Dispatch<
    React.SetStateAction<{ level: number; crests: BankedCrestItem[] } | null>
  >;
  pendingBankedCrestRef: React.MutableRefObject<{
    level: number;
    crestItem?: BankedCrestItem;
  } | null>;
  setIsBankedSummonPending: React.Dispatch<React.SetStateAction<boolean>>;
  pendingSummonOrbsRef: React.MutableRefObject<Orb[]>;
  catalystBonusesRef: React.MutableRefObject<{ hp: number; atk: number }>;
  clearRollDiceTimeout: () => void;
  cancelInvocation: () => void;
  resetDiceAndSummonState: () => void;
  checkTutorialStepProgressionRef: React.MutableRefObject<(actionDone: any) => void>;
  initialBattleCombatStats: BattleCombatStats;
}

export function useCombatFlow(p: UseCombatFlowParams) {
  const currentAiTacticRef = useRef<AiTactic>('BALANCED');
  const currentAiSpellsRef = useRef<string[]>(['rayo']);
  const clearResolutionRef = useRef<() => void>(() => {});

  const pickTournamentContenderForRound = (
    roster: TournamentContender[],
    round: 1 | 2 | 3,
    defeatedIds: string[]
  ): TournamentContender => {
    const contendersInRound = roster.filter((c) => c.phaseRound === round);
    const pool = contendersInRound.length > 0 ? contendersInRound : roster;
    const undefeatedPool = pool.filter((c) => !defeatedIds.includes(c.id));
    const candidates = undefeatedPool.length > 0 ? undefeatedPool : pool;
    return candidates[Math.floor(p.nextCampaignRandom(p.activeCampaignIndex) * candidates.length)];
  };

  const clearSelection = () => {
    p.selectedUnitIdRef.current = null;
    p.cellMovRef.current = [];
    p.cellAtqRef.current = [];
    p.setSelectedUnitId(null);
    p.setCellMov([]);
    p.setCellAtq([]);
  };

  const resetCombatSessionState = () => {
    p.clearAiTimeouts();
    p.clearCombatFxTimeouts();
    clearResolutionRef.current();
    p.resetDiceAndSummonState();

    p.victoryHandledRef.current = false;
    p.registerAscendedCutsceneCloseCallback(null);
    p.battleCombatStatsRef.current = p.initialBattleCombatStats;
    p.setBattleCombatStats(p.initialBattleCombatStats);
    p.setCombatLock(false);
    p.playerKingTookDamageRef.current = false;
    p.setJustCrownedChampion(false);
    p.setLastVictoryGoldReward(null);
    p.setLastVictoryExpReward(null);
    p.setLastPlayerMoveAction(null);

    const emptyFichas = {
      J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    };
    p.fichasRef.current = emptyFichas;
    p.setFichas(emptyFichas);

    p.jugadorActivoRef.current = 1;
    p.setJugadorActivo(1);
    p.isAiRunningRef.current = false;
    p.selectedUnitIdRef.current = null;
    p.setSelectedUnitId(null);
    p.cellMovRef.current = [];
    p.setCellMov([]);
    p.cellAtqRef.current = [];
    p.setCellAtq([]);
    p.setHechizoEnEspera(null);
    p.setShowRetireConfirm(false);
    p.setShowDefeatResultModal(false);
    p.setShowDrawResultModal(false);
    p.hasTriggeredGladiatorBarkRef.current = false;
    p.setEmergentGladiatorBark(null);
    p.setSpecialRunes([]);
    p.setCombatLog([]);
    p.setActiveTournamentContender(null);
    p.activeAlleyOpponentRef.current = null;
    p.setActiveAlleyOpponent(null);
  };

  const handleMasterDefeated = useStableCallback((winner: 1 | 2 | 'DRAW') => {
    if (
      p.victoryHandledRef.current ||
      p.currentScreenRef.current !== 'COMBAT' ||
      p.gameStatusRef.current !== 'PLAYING'
    ) {
      return;
    }
    p.victoryHandledRef.current = true;
    p.registerAscendedCutsceneCloseCallback(null);
    p.clearAiTimeouts();
    p.clearRollDiceTimeout();
    p.clearCombatFxTimeouts();
    clearResolutionRef.current();
    p.setBattleCombatStats({ ...p.battleCombatStatsRef.current });
    p.setEmergentGladiatorBark(null);
    p.hasTriggeredGladiatorBarkRef.current = false;
    p.setAscendedCutscene(null);
    p.setHechizoEnEspera(null);
    setSpellToConfirm(null);
    p.setShowRetireConfirm(false);
    p.setSelectBankedCrestModal(null);
    p.setModalLimiteCriaturas(null);
    p.setModalEleccionDoble(null);
    p.setModalEscalera(null);
    clearSelection();
    p.cancelInvocation();
    p.setCombatLock(false);
    p.syncCampaignRngToProgress(p.activeCampaignIndex);
    const currentUnitsSnapshot = p.unitsRef.current.length > 0 ? p.unitsRef.current : p.units;

    if (winner === 1) {
      gameAudio.playVictoryFanfare();

      if (p.activeHouseTutorial) {
        const houseId = p.activeHouseTutorial.houseId;
        let updatedCount = p.completedHouseTutorials.length;
        if (!p.completedHouseTutorials.includes(houseId)) {
          const updated = [...p.completedHouseTutorials, houseId];
          p.setCompletedHouseTutorials(updated);
          updatedCount = updated.length;
          p.setAchievementsInternal((prev) =>
            prev.map((a) =>
              a.id === 'ach_all_tutorials'
                ? { ...a, progress: Math.min(12, updated.length), isUnlocked: updated.length >= 12 }
                : a
            )
          );
          if (updated.length >= 12) {
            gameAudio.playVictoryFanfare();
            p.syncSovereignUnlocksNow({ completedHouseTutorialsCount: updated.length });
            p.triggerBattleMessage(
              '🏆 ¡LOGRO Y AUREOLA DESBLOQUEADOS: GRAN ERUDITO Y AUREOLA REY CELESTE! (12/12 Lecciones)',
              '#fbbf24'
            );
          }
        }
        const exitPosCoord = p.currentVisitedHouse
          ? getHouseSafeExitPos(p.currentVisitedHouse)
          : null;
        p.gameStatusRef.current = 'START';
        p.setGameState((prev) => (prev.status === 'START' ? prev : { ...prev, status: 'START' }));
        p.setTutorialCompletionModal({
          lessonTitle: p.activeHouseTutorial.title,
          residentName: p.currentVisitedHouse?.resident.name || 'El Instructor',
          residentTopic: p.currentVisitedHouse?.resident.topic || p.activeHouseTutorial.topic,
          residentColor: p.currentVisitedHouse?.resident.color || '#38bdf8',
          residentIcon: p.currentVisitedHouse?.resident.icon || '🎓',
          totalCompleted: Math.min(12, updatedCount),
          exitPos: exitPosCoord as [number, number, number] | null,
        });
        return;
      }

      if (p.activeCampaignIndex === 3) {
        const dropRoll = p.nextCampaignRandom(p.activeCampaignIndex) * 100;
        if (dropRoll < 10) {
          const rareMaterialsPool = [
            'obsidiana_sombras',
            'polvo_astral',
            'lingote_runico',
            'chispa_vacio',
            'cristal_eterio',
            'lagrima_fenix',
            'piedra_filosofal_astral',
            'nucleo_adamantio_puro',
            'esencia_del_titan_belico',
            'orbe_de_ranura_ancestral',
          ];
          const droppedMatId =
            rareMaterialsPool[
              Math.floor(p.nextCampaignRandom(p.activeCampaignIndex) * rareMaterialsPool.length)
            ];
          const matInfo = FORGE_MATERIALS[droppedMatId];
          p.setForgeInventory((inv) => ({
            ...inv,
            [droppedMatId]: (inv[droppedMatId] || 0) + 1,
          }));

          p.scheduleCombatFxTimeout(() => {
            gameAudio.playPowerupChime();
            p.triggerBattleMessage(
              `🎁 ¡BOTÍN RARO DE CAMPAÑA 4! Obtuviste: ${matInfo?.icon || '💎'} ${matInfo?.name}`,
              matInfo?.rarityColor || '#fbbf24'
            );
          }, 1500);
        }
      }
      p.statsWonRef.current = p.statsWonRef.current + 1;
      p.setStatsWon((prev) => prev + 1);

      const pKing = currentUnitsSnapshot.find((u) => u.dueño === 1 && u.esMaestra);
      const isUntouchableKing = Boolean(
        pKing && !p.playerKingTookDamageRef.current && pKing.hpActual >= pKing.hpMax
      );
      if (isUntouchableKing) {
        p.setAchievements((prev) =>
          prev.map((a) => (a.id === 'ach_untouchable_king' ? { ...a, progress: 1, isUnlocked: true } : a))
        );
        p.syncSovereignUnlocksNow({ hasUntouchableKingWin: true });
      }

      if (p.isGladiatorDuelMode && p.gladiatorDuelRival) {
        const { gold: rewardGold, exp: rewardExp, score: rewardScore } =
          calculateGladiatorDuelRewards(p.gladiatorDuelHandicap);
        p.setPlayerGold((g) => g + rewardGold);
        p.setLastVictoryGoldReward(rewardGold);
        p.setLastVictoryExpReward(rewardExp);

        const { nextExp, nextLevel, hasLeveledUp, gainedLevels } =
          p.applyHeroExpAndComputeLevelUps(p.playerExp, p.playerLevel, rewardExp);
        p.setPlayerExp(nextExp);
        if (hasLeveledUp) {
          p.setPlayerLevel(nextLevel);
          p.enqueueLevelUps(gainedLevels);
          gameAudio.playLevelUpStinger();
          p.triggerBattleMessage(
            `🎉 ¡SUBIDA DE NIVEL EN EL COLISEO: RANGO ${nextLevel}${
              gainedLevels.length > 1 ? ` (+${gainedLevels.length} MEJORAS)` : ''
            }!`,
            '#10b981'
          );
        }

        const rival = p.gladiatorDuelRival;
        p.setDefeatedTournamentContenders((prev) => Array.from(new Set([...prev, rival.id])));
        p.setFichas({
          J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
          J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        });
        p.syncAchievementsNow();
        p.syncSovereignUnlocksNow({
          hasGladiatorDuelWin: true,
          hasUntouchableKingWin: isUntouchableKing,
        });
        p.gameStatusRef.current = 'VICTORY';
        p.setGameState((prev) => ({ ...prev, status: 'VICTORY', score: prev.score + rewardScore }));
        p.triggerBattleMessage(
          `⚔️ ¡HAS VENCIDO A ${rival.name.toUpperCase()}! (+${rewardGold} Oro • +${rewardExp} EXP)`,
          '#fbbf24'
        );
        return;
      }

      if (p.isSurvivalMode) {
        const clearedWave = p.survivalWave;
        const nextWave = p.survivalWave + 1;
        const nextHighScore = Math.max(p.survivalHighScore, clearedWave);
        const nextHighScoresByDiff: Record<ColiseumDifficulty, number> = {
          ...p.survivalHighScoresByDifficultyRef.current,
          [p.survivalDifficulty]: Math.max(
            p.survivalHighScoresByDifficultyRef.current[p.survivalDifficulty] || 0,
            clearedWave
          ),
        };
        p.survivalHighScoresByDifficultyRef.current = nextHighScoresByDiff;
        p.setSurvivalHighScoresByDifficulty(nextHighScoresByDiff);
        p.setSurvivalWave(nextWave);
        p.setSurvivalHighScore(nextHighScore);
        p.lastPlayedSurvivalDifficultyRef.current = p.survivalDifficulty;
        const diffMultiplier =
          p.survivalDifficulty === 'PESADILLA'
            ? 3.0
            : p.survivalDifficulty === 'HEROICO'
            ? 1.8
            : 1.0;
        const rewardWaveGold = Math.round((150 + p.survivalWave * 60) * diffMultiplier);
        p.setPlayerGold((g) => g + rewardWaveGold);
        p.setLastVictoryGoldReward(rewardWaveGold);

        if (p.survivalDifficulty === 'PESADILLA' || clearedWave % 3 === 0) {
          p.setForgeInventory((prev) => ({
            ...prev,
            obsidiana_sombras: (prev.obsidiana_sombras || 0) + 1,
          }));
          p.triggerBattleMessage(`🎁 ¡BOTÍN DEL COLISEO: +1 Obsidiana de las Sombras!`, '#c084fc');
        }

        p.setDailyContracts((prev) =>
          prev.map((c) =>
            c.id === 'contract_coliseum_gladiator'
              ? {
                  ...c,
                  currentCount: Math.min(c.targetCount, c.currentCount + 1),
                  isCompleted: c.currentCount + 1 >= c.targetCount,
                }
              : c
          )
        );

        p.syncAchievementsNow(
          { survivalHighScore: nextHighScore, survivalWave: nextWave, isSurvivalMode: true },
          {
            statsWon: p.statsWonRef.current,
            survivalHighScore: nextHighScore,
            survivalHighScoresByDifficulty: nextHighScoresByDiff,
            survivalWave: nextWave,
            isSurvivalMode: true,
            survivalDifficulty: p.survivalDifficulty,
          }
        );
        p.syncSovereignUnlocksNow({
          survivalHighScore: nextHighScore,
          survivalHighScoresByDifficulty: nextHighScoresByDiff,
          hasUntouchableKingWin: isUntouchableKing,
        });

        p.setFichas({
          J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
          J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        });
        p.gameStatusRef.current = 'VICTORY';
        p.setGameState((prev) => ({
          ...prev,
          status: 'VICTORY',
          score: prev.score + Math.round(500 * p.survivalWave * diffMultiplier),
        }));
        p.triggerBattleMessage(
          `🔥 ¡OLEADA ${p.survivalWave} SUPERADA [${p.survivalDifficulty}]! (+${rewardWaveGold} Oro)`,
          '#fbbf24'
        );
        return;
      }

      if (isUntouchableKing) {
        p.setDailyContracts((prev) =>
          prev.map((c) =>
            c.id === 'contract_untouchable' ? { ...c, currentCount: 1, isCompleted: true } : c
          )
        );
      }

      if (p.activeCampaignIndex === 1) {
        p.setDailyContracts((prev) =>
          prev.map((c) =>
            c.id === 'contract_camp2_abyss'
              ? {
                  ...c,
                  currentCount: Math.min(c.targetCount, c.currentCount + 1),
                  isCompleted: c.currentCount + 1 >= c.targetCount,
                }
              : c
          )
        );
      } else if (p.activeCampaignIndex === 3) {
        p.setDailyContracts((prev) =>
          prev.map((c) =>
            c.id === 'contract_camp4_shadow'
              ? {
                  ...c,
                  currentCount: Math.min(c.targetCount, c.currentCount + 1),
                  isCompleted: c.currentCount + 1 >= c.targetCount,
                }
              : c
          )
        );
      }

      let currentQualifiersRoster = ALLEY_OPPONENTS_ROSTER;
      if (p.activeCampaignIndex === 1) currentQualifiersRoster = DUNGEON_LORDS_QUALIFIERS_ROSTER;
      else if (p.activeCampaignIndex === 2) currentQualifiersRoster = RECRUIT_PRACTICE_ROSTER;
      else if (p.activeCampaignIndex === 3) currentQualifiersRoster = SHADOW_THRONE_PURGE_ROSTER;

      if (p.campaignPhase === 'ALLEY' || Boolean(p.activeAlleyOpponentRef.current)) {
        const oppIdx = Math.min(p.alleyCurrentFight - 1, currentQualifiersRoster.length - 1);
        const currentOpp =
          p.activeAlleyOpponentRef.current ||
          currentQualifiersRoster.find((o) => o.id === p.currentOpponentId) ||
          currentQualifiersRoster[oppIdx];
        const isCampCompleted = Boolean(p.campaignsProgress[p.activeCampaignIndex]?.completed);

        if (isCampCompleted) {
          const rewardGold = 100;
          const rewardExp = 80;
          const randomDie = generateCampaignThemedRewardDie(
            p.activeCampaignIndex,
            p.playerLevel,
            () => p.nextCampaignRandom(p.activeCampaignIndex)
          );
          const randomOrb = generateCampaignThemedRewardOrb(p.activeCampaignIndex, () =>
            p.nextCampaignRandom(p.activeCampaignIndex)
          );

          p.setPlayerGold((g) => g + rewardGold);
          p.setLastVictoryGoldReward(rewardGold);
          if (currentOpp?.id) {
            p.setDefeatedAlleyOpponents((prev) =>
              prev.includes(currentOpp.id) ? prev : [...prev, currentOpp.id]
            );
          }

          const {
            nextExp: currentExpTotal,
            nextLevel: calculatedLevel,
            hasLeveledUp,
            gainedLevels,
          } = p.applyHeroExpAndComputeLevelUps(p.playerExp, p.playerLevel, rewardExp);

          p.setPlayerExp(currentExpTotal);
          if (hasLeveledUp) {
            p.setPlayerLevel(calculatedLevel);
            gameAudio.playLevelUpStinger();
          }

          p.setPendingRewardModal({
            exp: rewardExp,
            gold: rewardGold,
            leveledUp: hasLeveledUp,
            newLevel: calculatedLevel,
            gainedLevels,
            randomDie,
            randomOrb,
          });
        } else {
          const rewardGold = currentOpp?.rewards?.gold || 100 + p.alleyCurrentFight * 15;
          const rewardExp = currentOpp?.rewards?.exp || 120 + p.alleyCurrentFight * 20;
          const randomDie = generateCampaignThemedRewardDie(
            p.activeCampaignIndex,
            p.playerLevel,
            () => p.nextCampaignRandom(p.activeCampaignIndex)
          );
          const randomOrb = generateCampaignThemedRewardOrb(p.activeCampaignIndex, () =>
            p.nextCampaignRandom(p.activeCampaignIndex)
          );

          p.setPlayerGold((g) => g + rewardGold);
          p.setLastVictoryGoldReward(rewardGold);
          p.setDefeatedAlleyOpponents((prev) =>
            prev.includes(currentOpp.id) ? prev : [...prev, currentOpp.id]
          );

          if (p.activeCampaignIndex === 3) {
            const matRoll = p.nextCampaignRandom(p.activeCampaignIndex);
            let droppedMat = 'obsidiana_sombras';
            let droppedAmt = 2;
            if (matRoll < 0.25) {
              droppedMat = 'chispa_vacio';
              droppedAmt = 1;
            } else if (matRoll < 0.6) {
              droppedMat = 'lingote_runico';
              droppedAmt = 2;
            } else if (matRoll < 0.8) {
              droppedMat = 'polvo_astral';
              droppedAmt = 3;
            }
            p.setForgeInventory((prev) => ({
              ...prev,
              [droppedMat]: (prev[droppedMat] || 0) + droppedAmt,
            }));
            const matInfo = FORGE_MATERIALS[droppedMat];
            if (matInfo) {
              p.triggerBattleMessage(
                `⚒️ ¡Material de Forja obtenido: +${droppedAmt} ${matInfo.name}!`,
                '#c084fc'
              );
            }
          }

          const {
            nextExp: currentExpTotal,
            nextLevel: calculatedLevel,
            hasLeveledUp,
            gainedLevels,
          } = p.applyHeroExpAndComputeLevelUps(p.playerExp, p.playerLevel, rewardExp);

          p.setPlayerExp(currentExpTotal);
          if (hasLeveledUp) {
            p.setPlayerLevel(calculatedLevel);
            gameAudio.playLevelUpStinger();
          }

          p.setPendingRewardModal({
            exp: rewardExp,
            gold: rewardGold,
            leveledUp: hasLeveledUp,
            newLevel: calculatedLevel,
            gainedLevels,
            randomDie,
            randomOrb,
          });
        }

        const nextDefeatedList =
          currentOpp?.id && !p.defeatedAlleyOpponents.includes(currentOpp.id)
            ? [...p.defeatedAlleyOpponents, currentOpp.id]
            : p.defeatedAlleyOpponents;
        const nextDefeatedCount = nextDefeatedList.length;

        if (p.campaignPhase === 'ALLEY') {
          if (nextDefeatedCount >= 12) {
            p.setCampaignPhase('TOURNAMENT');
            p.setTournamentRound(1);
            const nextAlleyClearedProgress = {
              ...p.campaignsProgress,
              [p.activeCampaignIndex]: {
                ...p.campaignsProgress[p.activeCampaignIndex],
                status: (p.campaignsProgress[p.activeCampaignIndex]?.completed
                  ? 'FINALIZADA'
                  : 'EN_PROGRESO') as CampaignExecutionStatus,
                phase: 'TOURNAMENT' as const,
                fight: 12,
                defeated: nextDefeatedList,
                round: 1 as const,
              },
            };
            p.campaignsProgressRef.current = nextAlleyClearedProgress;
            p.setCampaignsProgress(nextAlleyClearedProgress);
            p.syncSovereignUnlocksNow({
              campaignsProgress: nextAlleyClearedProgress,
              hasUntouchableKingWin: isUntouchableKing,
            });
            if (!isCampCompleted) {
              p.setShowColiseumUnlockedHub(true);
              gameAudio.playLevelUpStinger();
              p.triggerBattleMessage(
                p.activeCampaignIndex === 3
                  ? '👑 ¡EL TRONO DE LAS SOMBRAS SE HA MANIFESTADO! ¡El Coliseo Supremo está disponible!'
                  : p.activeCampaignIndex === 2
                  ? '🛡️ ¡HAS CONQUISTADO LA PRÁCTICA! ¡El Torneíllo del Gran Maestro está disponible!'
                  : p.activeCampaignIndex === 1
                  ? '⚔️ ¡HAS DOBLEGADO LA FOSA! ¡El Torneo de los 8 Señores del Calabozo está abierto!'
                  : '🏆 ¡HAS VENCIDO A LOS 12 RIVALES! ¡El Coliseo de Campeones ya está disponible!',
                '#fbbf24'
              );
            } else {
              p.triggerBattleMessage(
                '⚔️ ¡Fase clasificatoria completada! El Coliseo de la Gran Arena está listo para el Torneo.',
                '#fbbf24'
              );
            }
          } else {
            const nextFight = Math.min(12, p.alleyCurrentFight + 1);
            p.setAlleyCurrentFight(nextFight);
            p.setCampaignsProgress((prev) => ({
              ...prev,
              [p.activeCampaignIndex]: {
                ...prev[p.activeCampaignIndex],
                status: prev[p.activeCampaignIndex]?.completed ? 'FINALIZADA' : 'EN_PROGRESO',
                phase: 'ALLEY',
                fight: nextFight,
                defeated: nextDefeatedList,
                round: 1,
              },
            }));
          }
        } else {
          p.triggerBattleMessage(
            `⚔️ ¡Duelo de exhibición contra ${currentOpp?.name || 'el retador'} superado!`,
            '#fbbf24'
          );
        }
      } else if (!p.isSurvivalMode && !p.isGladiatorDuelMode) {
        const isCampAlreadyCompleted = Boolean(p.campaignsProgress[p.activeCampaignIndex]?.completed);
        const tourneyWinCount = p.campaignsProgress[p.activeCampaignIndex]?.completionsCount || 0;

        if (p.activeTournamentContender) {
          const contenderId = p.activeTournamentContender.id;
          p.setDefeatedTournamentContenders((prev) => Array.from(new Set([...prev, contenderId])));
        }
        const updatedDefeatedContenders = p.activeTournamentContender
          ? Array.from(new Set([...p.defeatedTournamentContenders, p.activeTournamentContender.id]))
          : p.defeatedTournamentContenders;

        if (!isCampAlreadyCompleted || tourneyWinCount === 0) {
          p.setPlayerGold((g) => g + 400);
          p.setLastVictoryGoldReward(400);
        } else {
          p.setLastVictoryGoldReward(0);
        }

        const isRepeatedTourney = isCampAlreadyCompleted && tourneyWinCount >= 1;
        const tourneyExpReward = calculateTournamentContenderExpReward(
          p.activeTournamentContender,
          p.activeCampaignIndex,
          isRepeatedTourney,
          p.tournamentRound
        );
        p.setLastVictoryExpReward(tourneyExpReward);
        const {
          nextExp: nextTourneyExp,
          nextLevel: nextTourneyLevel,
          hasLeveledUp: tourneyLeveledUp,
          gainedLevels: tourneyGainedLevels,
        } = p.applyHeroExpAndComputeLevelUps(p.playerExp, p.playerLevel, tourneyExpReward);
        p.setPlayerExp(nextTourneyExp);
        if (tourneyLeveledUp) {
          p.setPlayerLevel(nextTourneyLevel);
          p.enqueueLevelUps(tourneyGainedLevels);
          gameAudio.playLevelUpStinger();
          p.triggerBattleMessage(
            `🎉 ¡SUBIDA DE NIVEL EN EL TORNEO: RANGO ${nextTourneyLevel}${
              tourneyGainedLevels.length > 1 ? ` (+${tourneyGainedLevels.length} MEJORAS)` : ''
            }!`,
            '#10b981'
          );
        } else if (isRepeatedTourney && p.tournamentRound < 3) {
          p.triggerBattleMessage(
            `⚔️ ¡Victoria en la ronda del Torneo! (+${tourneyExpReward} EXP • El oro se entrega al ganar la Gran Final)`,
            '#38bdf8'
          );
        }

        if (p.tournamentRound === 1) {
          p.setTournamentRound(2);
          p.setCampaignsProgress((prev) => ({
            ...prev,
            [p.activeCampaignIndex]: {
              ...prev[p.activeCampaignIndex],
              phase: 'TOURNAMENT',
              round: 2,
            },
          }));
          p.setPendingTournamentContender(
            pickTournamentContenderForRound(
              getTournamentRosterForCampaign(p.activeCampaignIndex),
              2,
              updatedDefeatedContenders
            )
          );
        } else if (p.tournamentRound === 2) {
          p.setTournamentRound(3);
          p.setCampaignsProgress((prev) => ({
            ...prev,
            [p.activeCampaignIndex]: {
              ...prev[p.activeCampaignIndex],
              phase: 'TOURNAMENT',
              round: 3,
            },
          }));
          p.setPendingTournamentContender(
            pickTournamentContenderForRound(
              getTournamentRosterForCampaign(p.activeCampaignIndex),
              3,
              updatedDefeatedContenders
            )
          );
        } else if (p.tournamentRound === 3) {
          p.setPendingTournamentContender(null);
          p.setTournamentSavedSnapshot(null);
          p.setJustCrownedChampion(true);

          const completions = tourneyWinCount + 1;

          p.setCampaignsProgress((prev) => ({
            ...prev,
            [p.activeCampaignIndex]: {
              status: 'FINALIZADA',
              phase: 'TOURNAMENT',
              fight: 12,
              defeated: p.defeatedAlleyOpponents,
              round: 1,
              completed: true,
              completionsCount: completions,
              claimedReward: true,
              campaignLosses: prev[p.activeCampaignIndex]?.campaignLosses || 0,
              tournamentSavedSnapshot: null,
              rngState: p.campaignRngRef.current[p.activeCampaignIndex]
                ? { ...p.campaignRngRef.current[p.activeCampaignIndex] }
                : prev[p.activeCampaignIndex]?.rngState || {
                    seed: 849201,
                    rollCount: 0,
                    luckModifier: 1.0,
                  },
            },
          }));

          if (isCampAlreadyCompleted && tourneyWinCount >= 1) {
            p.setPlayerGold((g) => g + 1000);
            p.setLastVictoryGoldReward(1000);

            const isMediumDie = p.nextCampaignRandom(p.activeCampaignIndex) < 0.5;
            let mediumBonusText = '';
            if (isMediumDie) {
              const medDieNum = Math.floor(p.nextCampaignRandom(p.activeCampaignIndex) * 6) + 1;
              const medIsEpic = p.nextCampaignRandom(p.activeCampaignIndex) < 0.3;
              const mediumDie: DieData = {
                id: 'd_med_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                name: `Dado Campeón Veterano ${medDieNum}`,
                rarity: medIsEpic ? RARIDADES.EPICO : RARIDADES.RARO,
                level: 2,
                attachedOrbs: [],
                enMazo: false,
              };
              p.setPlayerDeck((prev) => [...prev, mediumDie]);
              mediumBonusText = `Dado ${mediumDie.rarity.name} (Nivel 2)`;
            } else {
              const mediumOrbs = [
                CATALOG_ELEMENT_ORBS[2],
                CATALOG_ELEMENT_ORBS[4],
                CATALOG_ELEMENT_ORBS[5],
              ];
              const chosenOrb =
                mediumOrbs[
                  Math.floor(p.nextCampaignRandom(p.activeCampaignIndex) * mediumOrbs.length)
                ];
              const uniqueOrb = {
                ...chosenOrb,
                templateId: chosenOrb.templateId || chosenOrb.id,
                id: `o_med_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              };
              p.setOrbBank((prev) => [...prev, uniqueOrb]);
              mediumBonusText = `Orbe: ${uniqueOrb.name} (${uniqueOrb.element})`;
            }

            p.setVictoryAchievementModal({
              campaignIndex: p.activeCampaignIndex,
              title: 'Victoria de Torneo Repetido',
              badge: `👑 ${completions}ª Victoria en el Torneo`,
              goldReward: 1000,
              specialBonus: `+1000 de Oro y ${mediumBonusText}`,
            });
            p.triggerBattleMessage(
              `🏆 ¡Torneo conquistado nuevamente! +1000 Oro y ${mediumBonusText}`,
              '#fbbf24'
            );
          } else {
            let achTitle = 'Campeón del Legado';
            let achBadge = '🏆 Corona del Alba';
            let achGold = 600;
            let achHpBonus = 6;
            let achBonus =
              '+6 HP Máximo Permanente, Dado Legendario Imperial y Título: Rey Soberano Celeste';

            if (p.activeCampaignIndex === 1) {
              achTitle = 'Señor del Calabozo';
              achBadge = '⚔️ Blasón de los 8 Grandes';
              achGold = 1000;
              achHpBonus = 8;
              achBonus =
                '+8 HP Máximo, Orbe de Adamantio, Ranura Extra y Título: Campeón de los Siete Dados';
            } else if (p.activeCampaignIndex === 2) {
              achTitle = 'Graduado de Honor';
              achBadge = '🛡️ Medalla del Recluta Ilustre';
              achGold = 500;
              achHpBonus = 5;
              achBonus =
                '+5 HP Máximo, Dado Raro Santificado y Título: Comandante de la Orden Astral';
            } else if (p.activeCampaignIndex === 3) {
              achTitle = 'Emperador del Trono de las Sombras';
              achBadge = '🌑 Corona del Abismo Eterno';
              achGold = 2000;
              achHpBonus = 12;
              achBonus =
                '+12 HP Máximo, Dado Divino Supremo, Grimorio Maestro y Título: Señor del Trono Dorado';
            }

            p.setPlayerGold((g) => g + achGold);
            p.setLastVictoryGoldReward(400 + achGold);
            p.setMaxPlayerHp((h) => h + achHpBonus);

            let grantedDie: DieData | null = null;
            let grantedOrb: Orb | null = null;
            let nextMaxSlots = p.maxSpellSlots;
            let nextUnlockedSpells = p.unlockedSpells;

            if (p.activeCampaignIndex === 0) {
              grantedDie = {
                id: `d_camp0_imperial_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                name: 'Dado Legendario Imperial',
                rarity: RARIDADES.LEGENDARIO,
                level: 1,
                attachedOrbs: [],
                enMazo: false,
              };
            } else if (p.activeCampaignIndex === 1) {
              grantedOrb = {
                id: `o_camp1_adamantio_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                templateId: 'o_camp1_adamantio',
                name: 'Orbe de Adamantio',
                element: 'Metal',
                effect: 'Blindaje de Adamantio: +8 HP Máx / +2 ATK',
                price: 380,
                bonusHp: 8,
                bonusAtk: 2,
              };
              nextMaxSlots = Math.min(4, p.maxSpellSlots + 1);
              p.setMaxSpellSlots((prev) => Math.min(4, prev + 1));
            } else if (p.activeCampaignIndex === 2) {
              grantedDie = {
                id: `d_camp2_santificado_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                name: 'Dado Raro Santificado',
                rarity: RARIDADES.RARO,
                level: 1,
                attachedOrbs: [],
                enMazo: false,
              };
            } else if (p.activeCampaignIndex === 3) {
              grantedDie = {
                id: `d_camp3_divino_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                name: 'Dado Divino Supremo',
                rarity: RARIDADES.LEGENDARIO,
                level: 1,
                attachedOrbs: [],
                enMazo: false,
              };
              const allSpellIds = Object.keys(CATALOG_GRIMOIRE_SPELLS);
              nextUnlockedSpells = Array.from(new Set([...p.unlockedSpells, ...allSpellIds]));
              p.setUnlockedSpells((prev) => Array.from(new Set([...prev, ...allSpellIds])));
              nextMaxSlots = 4;
              p.setMaxSpellSlots(4);
            }

            const nextDeck = grantedDie ? [...p.playerDeck, grantedDie] : p.playerDeck;
            const nextOrbBank = grantedOrb ? [...p.orbBank, grantedOrb] : p.orbBank;
            if (grantedDie) p.setPlayerDeck((prev) => [...prev, grantedDie!]);
            if (grantedOrb) p.setOrbBank((prev) => [...prev, grantedOrb!]);

            const nextCampaignsProgress: Record<number, CampaignProgressData> = {
              ...p.campaignsProgress,
              [p.activeCampaignIndex]: {
                status: 'FINALIZADA',
                phase: 'TOURNAMENT',
                fight: 12,
                defeated: p.defeatedAlleyOpponents,
                round: 1,
                completed: true,
                completionsCount: completions,
                claimedReward: true,
                campaignLosses: p.campaignsProgress[p.activeCampaignIndex]?.campaignLosses || 0,
                tournamentSavedSnapshot: null,
                rngState: p.campaignRngRef.current[p.activeCampaignIndex]
                  ? { ...p.campaignRngRef.current[p.activeCampaignIndex] }
                  : p.campaignsProgress[p.activeCampaignIndex]?.rngState || {
                      seed: 849201,
                      rollCount: 0,
                      luckModifier: 1.0,
                    },
              },
            };

            p.campaignsProgressRef.current = nextCampaignsProgress;
            p.playerDeckRef.current = nextDeck;
            p.orbBankRef.current = nextOrbBank;
            p.maxSpellSlotsRef.current = nextMaxSlots;
            p.unlockedSpellsRef.current = nextUnlockedSpells;

            p.syncAchievementsNow(
              {
                campaignsProgress: nextCampaignsProgress,
                playerDeck: nextDeck,
                orbBank: nextOrbBank,
                maxSpellSlots: nextMaxSlots,
                unlockedSpells: nextUnlockedSpells,
              },
              {
                statsWon: p.statsWonRef.current,
                campaignsProgress: nextCampaignsProgress,
                playerDeck: nextDeck,
                maxSpellSlots: nextMaxSlots,
                unlockedSpells: nextUnlockedSpells,
              }
            );
            p.syncSovereignUnlocksNow({
              campaignsProgress: nextCampaignsProgress,
              unlockedSpellsCount: nextUnlockedSpells.length,
              hasUntouchableKingWin: isUntouchableKing,
            });

            p.setVictoryAchievementModal({
              campaignIndex: p.activeCampaignIndex,
              title: achTitle,
              badge: achBadge,
              goldReward: 400 + achGold,
              specialBonus: achBonus,
            });

            if (p.activeCampaignIndex === 0) {
              p.setUnlockedCampaigns((prev) => Array.from(new Set([...prev, 1, 2])));
              p.triggerBattleMessage(
                '👑 ¡NUEVAS CAMPAÑAS DESBLOQUEADAS: EL DESAFÍO DE LOS SEÑORES Y EL TORNEÍLLO DEL RECLUTA!',
                '#fbbf24'
              );
            } else if (p.activeCampaignIndex === 1 || p.activeCampaignIndex === 2) {
              const allThreeRequiredDone =
                Boolean(nextCampaignsProgress[0]?.completed) &&
                Boolean(nextCampaignsProgress[1]?.completed) &&
                Boolean(nextCampaignsProgress[2]?.completed);
              if (allThreeRequiredDone) {
                p.setUnlockedCampaigns((prev) => Array.from(new Set([...prev, 3])));
                p.triggerBattleMessage(
                  '🌑 ¡HAS DESBLOQUEADO EL TRONO DE LAS SOMBRAS: MODO MAESTRO SUPREMO!',
                  '#f43f5e'
                );
              } else {
                const missingCampaign = !nextCampaignsProgress[1]?.completed
                  ? 'Campaña 2'
                  : 'Campaña 3';
                p.triggerBattleMessage(
                  `⚔️ ¡Victoria Suprema! Conquista también la ${missingCampaign} para desbloquear el Trono de las Sombras.`,
                  '#c084fc'
                );
              }
            }
          }
        }
      }

      p.gameStatusRef.current = 'VICTORY';
      p.setGameState((prev) => ({
        ...prev,
        status: 'VICTORY',
        score: prev.score + 1000,
      }));

      p.setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      p.syncCampaignRngToProgress(p.activeCampaignIndex);
    } else if (winner === 'DRAW') {
      gameAudio.playConfirmSelect();
      if (
        !p.activeHouseTutorial &&
        !p.activeAlleyOpponentRef.current &&
        !p.isSurvivalMode &&
        !p.isGladiatorDuelMode &&
        p.campaignPhase === 'TOURNAMENT'
      ) {
        if (p.tournamentRound === 1) {
          p.setTournamentSavedSnapshot(null);
          p.setPendingTournamentContender(null);
          p.setActiveTournamentContender(null);
          p.setCampaignsProgress((prev) => ({
            ...prev,
            [p.activeCampaignIndex]: {
              ...prev[p.activeCampaignIndex],
              tournamentSavedSnapshot: null,
            },
          }));
        } else if (p.activeTournamentContender) {
          p.setPendingTournamentContender(p.activeTournamentContender);
          p.setActiveTournamentContender(null);
        }
      }
      p.setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      p.setShowDrawResultModal(true);
      p.gameStatusRef.current = 'START';
      p.setGameState((prev) => ({ ...prev, status: 'START' }));
    } else {
      if (p.activeHouseTutorial) {
        // Las batallas tutoriales no computan como derrota militar
      } else if (p.isSurvivalMode || p.isGladiatorDuelMode) {
        p.setStatsColiseumLosses((prev) => prev + 1);
      } else {
        p.setStatsCampaignLosses((prev) => prev + 1);
        p.setCampaignsProgress((prev) => ({
          ...prev,
          [p.activeCampaignIndex]: {
            ...prev[p.activeCampaignIndex],
            campaignLosses: (prev[p.activeCampaignIndex]?.campaignLosses || 0) + 1,
            rngState: p.campaignRngRef.current[p.activeCampaignIndex]
              ? { ...p.campaignRngRef.current[p.activeCampaignIndex] }
              : prev[p.activeCampaignIndex]?.rngState || {
                  seed: 849201,
                  rollCount: 0,
                  luckModifier: 1.0,
                },
          },
        }));
      }

      if (
        !p.activeHouseTutorial &&
        !p.activeAlleyOpponentRef.current &&
        !p.isSurvivalMode &&
        !p.isGladiatorDuelMode &&
        p.campaignPhase === 'TOURNAMENT'
      ) {
        const activeSnapshot =
          p.tournamentSavedSnapshot ||
          p.campaignsProgress[p.activeCampaignIndex]?.tournamentSavedSnapshot ||
          null;
        if (activeSnapshot) {
          const restoredDeck = JSON.parse(JSON.stringify(activeSnapshot.deck));
          const restoredOrbs = JSON.parse(JSON.stringify(activeSnapshot.orbs));
          const restoredForgeInv = { ...activeSnapshot.forgeInventory };
          const restoredAchievements = JSON.parse(JSON.stringify(activeSnapshot.achievements));
          const restoredTiered = JSON.parse(JSON.stringify(activeSnapshot.tieredAchievements));
          const restoredContracts = JSON.parse(JSON.stringify(activeSnapshot.dailyContracts || []));
          const restoredContenders = [...(activeSnapshot.defeatedTournamentContenders || [])];
          const restoredUnlockedSpells = Array.isArray(activeSnapshot.unlockedSpells)
            ? [...activeSnapshot.unlockedSpells]
            : p.unlockedSpells;
          const restoredEquippedSpells = Array.isArray(activeSnapshot.equippedSpells)
            ? [...activeSnapshot.equippedSpells]
            : p.equippedSpells;
          const restoredMasterCustom = activeSnapshot.masterCustomization
            ? JSON.parse(JSON.stringify(activeSnapshot.masterCustomization))
            : p.masterCustomization;
          const restoredPresets = Array.isArray(activeSnapshot.deckPresets)
            ? JSON.parse(JSON.stringify(activeSnapshot.deckPresets))
            : p.deckPresets;

          p.setPlayerGold(activeSnapshot.gold);
          p.playerDeckRef.current = restoredDeck;
          p.setPlayerDeck(restoredDeck);
          p.orbBankRef.current = restoredOrbs;
          p.setOrbBank(restoredOrbs);
          p.setMaxPlayerHp(activeSnapshot.maxHp);
          p.setPlayerLevel(activeSnapshot.level);
          p.setPlayerExp(activeSnapshot.exp);
          p.setMasterAtkBonus(activeSnapshot.masterAtkBonus ?? p.masterAtkBonus);
          p.setMasterStartingManaBonus(
            activeSnapshot.masterStartingManaBonus ?? p.masterStartingManaBonus
          );
          p.setMasterShieldChargeLevel(
            activeSnapshot.masterShieldChargeLevel ?? p.masterShieldChargeLevel
          );
          p.unlockedSpellsRef.current = restoredUnlockedSpells;
          p.setUnlockedSpells(restoredUnlockedSpells);
          if (activeSnapshot.maxSpellSlots !== undefined) {
            p.maxSpellSlotsRef.current = activeSnapshot.maxSpellSlots;
            p.setMaxSpellSlots(activeSnapshot.maxSpellSlots);
          }
          p.setEquippedSpells(restoredEquippedSpells);
          p.setMasterCustomization(restoredMasterCustom);
          p.setPendingLevelUpQueue([]);
          p.setLevelUpChoiceModal(null);
          p.forgeInventoryRef.current = restoredForgeInv;
          p.setForgeInventory(restoredForgeInv);
          if (activeSnapshot.forgeMasteryLevel !== undefined) {
            p.forgeMasteryLevelRef.current = activeSnapshot.forgeMasteryLevel;
            p.setForgeMasteryLevel(activeSnapshot.forgeMasteryLevel);
          }
          if (activeSnapshot.forgeMasteryExp !== undefined) {
            p.setForgeMasteryExp(activeSnapshot.forgeMasteryExp);
          }
          if (activeSnapshot.forgeTotalAttempts !== undefined) {
            p.setForgeTotalAttempts(activeSnapshot.forgeTotalAttempts);
          }
          if (activeSnapshot.forgeTotalSuccesses !== undefined) {
            p.setForgeTotalSuccesses(activeSnapshot.forgeTotalSuccesses);
          }
          p.setDeckPresets(restoredPresets);
          if (activeSnapshot.activeDeckPresetIndex !== undefined) {
            p.setActiveDeckPresetIndex(activeSnapshot.activeDeckPresetIndex);
          }
          p.setAchievementsInternal(restoredAchievements);
          p.tieredAchievementsRef.current = restoredTiered;
          p.setTieredAchievements(restoredTiered);
          p.dailyContractsRef.current = restoredContracts;
          p.setDailyContractsInternal(restoredContracts);
          p.setDefeatedTournamentContenders(restoredContenders);
          p.statsWonRef.current = activeSnapshot.statsWon;
          p.setStatsWon(activeSnapshot.statsWon);
          p.setStatsMinionsSummoned(activeSnapshot.statsMinionsSummoned);
          p.setStatsTitansAwakened(activeSnapshot.statsTitansAwakened);
          p.setCampaign1LossCount(activeSnapshot.campaign1LossCount);
          if (activeSnapshot.survivalHighScore !== undefined) {
            p.survivalHighScoreRef.current = activeSnapshot.survivalHighScore;
            p.setSurvivalHighScore(activeSnapshot.survivalHighScore);
          }
          if (activeSnapshot.survivalHighScoresByDifficulty) {
            const restoredDiffScores = { ...activeSnapshot.survivalHighScoresByDifficulty };
            p.survivalHighScoresByDifficultyRef.current = restoredDiffScores;
            p.setSurvivalHighScoresByDifficulty(restoredDiffScores);
          }
          if (activeSnapshot.statsColiseumLosses !== undefined) {
            p.setStatsColiseumLosses(activeSnapshot.statsColiseumLosses);
          }
          if (Array.isArray(activeSnapshot.completedHouseTutorials)) {
            p.completedHouseTutorialsRef.current = [...activeSnapshot.completedHouseTutorials];
            p.setCompletedHouseTutorials([...activeSnapshot.completedHouseTutorials]);
          }

          p.claimingTrophyIdsRef.current.clear();
          restoredAchievements.forEach((a: Achievement) => {
            if (a.isClaimed) {
              p.claimingTrophyIdsRef.current.add(a.id);
            }
          });
          p.claimingTierKeysRef.current.clear();
          restoredTiered.forEach((ta: AchievementProgression) => {
            ta.claimedLevels.forEach((lvl) => {
              p.claimingTierKeysRef.current.add(`${ta.id}:${lvl}`);
            });
          });

          p.setTournamentSavedSnapshot(null);
          p.setCampaignsProgress((prev) => ({
            ...prev,
            [p.activeCampaignIndex]: {
              ...prev[p.activeCampaignIndex],
              round: 1,
              tournamentSavedSnapshot: null,
            },
          }));
        }
        p.setActiveTournamentContender(null);
        p.setPendingTournamentContender(null);
        p.setTournamentRound(1);
      }

      if (
        !p.activeHouseTutorial &&
        !p.isSurvivalMode &&
        !p.isGladiatorDuelMode &&
        p.activeCampaignIndex === 0
      ) {
        p.setCampaign1LossCount((prev) => {
          const nextCount = prev + 1;
          if (nextCount >= 20 && !p.unlockedCampaigns.includes(2)) {
            p.setUnlockedCampaigns((prevUnlocked) => Array.from(new Set([...prevUnlocked, 2])));
            gameAudio.playVictoryFanfare();
            p.setShowSecretUnlockModal(true);
          }
          return nextCount;
        });
      }

      gameAudio.playDefeatMotif();
      p.setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      p.setShowDefeatResultModal(true);
      const nextLossStatus = p.activeHouseTutorial ? 'START' : 'GAME_OVER';
      p.gameStatusRef.current = nextLossStatus;
      p.setGameState((prev) => ({ ...prev, status: nextLossStatus }));
    }
  });

  const {
    spellToConfirm,
    setSpellToConfirm,
    executeMeleeAttack,
    selectSpell,
    confirmSpellCast,
    cancelSpellCast,
    castSpellOnTarget,
    clearCombatResolutionTimeouts,
  } = useCombatResolution({
    unitsRef: p.unitsRef,
    updateUnitsSync: p.updateUnitsSync,
    manaRef: p.manaRef,
    setMana: p.setMana,
    jugadorActivoRef: p.jugadorActivoRef,
    isCombatActionLockedRef: p.isCombatActionLockedRef,
    isAiRunningRef: p.isAiRunningRef,
    invocacionPendienteRef: p.invocacionPendienteRef,
    hechizoEnEspera: p.hechizoEnEspera,
    setHechizoEnEspera: p.setHechizoEnEspera,
    cityTimeOfDay: p.cityTimeOfDay,
    currentOpponentId: p.currentOpponentId,
    triggerHapticFeedback: p.triggerHapticFeedback,
    triggerBattleMessage: p.triggerBattleMessage,
    spawnFloatingText: p.spawnFloatingText,
    triggerSpellVFX: p.triggerSpellVFX,
    clearSelection,
    cancelInvocation: p.cancelInvocation,
    checkTutorialStepProgression: (action) => p.checkTutorialStepProgressionRef.current(action),
    handleMasterDefeated,
    setAchievements: p.setAchievements,
    setDailyContracts: p.setDailyContracts,
    setLastPlayerMoveAction: p.setLastPlayerMoveAction,
    hasTriggeredGladiatorBarkRef: p.hasTriggeredGladiatorBarkRef,
    setEmergentGladiatorBark: p.setEmergentGladiatorBark,
    onRecordCombatStats: p.recordBattleCombatStat,
  });

  clearResolutionRef.current = clearCombatResolutionTimeouts;

  const startHouseTutorialCombat = (house: ResidentialHouseData) => {
    if (!isHouseBattleLesson(house.id)) {
      gameAudio.playPowerupChime();
      p.triggerBattleMessage(
        `¡Recomendación de ${house.resident.name} asimilada!`,
        house.resident.color
      );
      return;
    }

    const lesson = HOUSE_TUTORIAL_LESSONS[house.id];
    if (!lesson) {
      p.isTutorialBattleActiveRef.current = false;
      return;
    }

    resetCombatSessionState();
    p.setPendingTournamentContender(null);
    p.setCurrentOpponentId('default');
    p.setIsSurvivalMode(false);
    p.setIsGladiatorDuelMode(false);
    p.setGladiatorDuelRival(null);
    p.isTutorialBattleActiveRef.current = true;

    const baseEquippedSpells =
      p.tutorialSavedEquippedSpellsRef.current !== null
        ? p.tutorialSavedEquippedSpellsRef.current
        : p.equippedSpells;
    if (house.id === 'house_6') {
      if (!baseEquippedSpells.includes('escudo')) {
        p.tutorialSavedEquippedSpellsRef.current = [...baseEquippedSpells];
        p.setEquippedSpells(
          ['escudo', ...baseEquippedSpells.filter((id) => id !== 'escudo')].slice(
            0,
            Math.max(baseEquippedSpells.length, 1)
          )
        );
        p.triggerBattleMessage(
          '🛡️ ¡Hechizo de Escudo equipado provisionalmente para la lección!',
          '#34d399'
        );
      } else {
        p.tutorialSavedEquippedSpellsRef.current = null;
      }
    } else if (house.id === 'house_7') {
      const hasOffensiveSpell = baseEquippedSpells.some((id) =>
        ['rayo', 'tormenta', 'ira_ra'].includes(id)
      );
      if (!hasOffensiveSpell) {
        p.tutorialSavedEquippedSpellsRef.current = [...baseEquippedSpells];
        p.setEquippedSpells(
          ['rayo', ...baseEquippedSpells.filter((id) => id !== 'rayo')].slice(
            0,
            Math.max(baseEquippedSpells.length, 1)
          )
        );
        p.triggerBattleMessage(
          '⚡ ¡Hechizo de Relámpago equipado provisionalmente para la lección!',
          '#38bdf8'
        );
      } else {
        p.tutorialSavedEquippedSpellsRef.current = null;
      }
    } else {
      p.restoreTutorialEquippedSpells();
    }

    p.setActiveHouseTutorial(lesson);
    p.setTutorialCurrentStep(1);

    const unlockedTutTitles = new Set(p.masterCustomization?.unlockedTitles || []);
    const unlockedTutHalos = new Set(
      (p.masterCustomization?.unlockedHalos || []).map((h: string) => h.toLowerCase())
    );
    const tutorialJ1Title =
      p.masterCustomization?.title && unlockedTutTitles.has(p.masterCustomization.title)
        ? p.masterCustomization.title
        : '';
    const tutorialJ1Halo =
      p.masterCustomization?.avatarColor &&
      unlockedTutHalos.has(p.masterCustomization.avatarColor.toLowerCase())
        ? p.masterCustomization.avatarColor
        : '';
    const tutorialJ1Passives = resolveSovereignPassiveStats(
      tutorialJ1Title || undefined,
      tutorialJ1Halo || undefined,
      p.playerLevel
    );

    const initialUnits: UnitData[] = [
      {
        id: 'master_j2',
        nombre: `INSTRUCTOR ${house.resident.name.toUpperCase().split(' ')[0]}`,
        nivel: 1,
        hpActual: 18,
        hpMax: 18,
        daño: 3,
        dueño: 2,
        posicion: AI_MASTER_START_HEX,
        yaSeMovio: false,
        esMaestra: true,
        esAscendido: false,
      },
      {
        id: 'master_j1',
        nombre: (tutorialJ1Title || p.playerName || 'SOBERANO (J1)').toUpperCase(),
        nivel: p.playerLevel,
        masterTitle: tutorialJ1Title || undefined,
        haloColor: tutorialJ1Halo || undefined,
        hpActual:
          p.maxPlayerHp +
          (p.masterCustomization?.attachedOrbs || []).reduce(
            (acc: number, o: Orb) => acc + (o.bonusHp || 0),
            0
          ) +
          tutorialJ1Passives.bonusHp,
        hpMax:
          p.maxPlayerHp +
          (p.masterCustomization?.attachedOrbs || []).reduce(
            (acc: number, o: Orb) => acc + (o.bonusHp || 0),
            0
          ) +
          tutorialJ1Passives.bonusHp,
        daño:
          6 +
          p.masterAtkBonus +
          (p.masterCustomization?.attachedOrbs || []).reduce(
            (acc: number, o: Orb) => acc + (o.bonusAtk || 0),
            0
          ) +
          tutorialJ1Passives.bonusAtk,
        dueño: 1,
        posicion: PLAYER_MASTER_START_HEX,
        yaSeMovio: false,
        esMaestra: true,
        esAscendido: false,
        equippedOrbs: [...(p.masterCustomization?.attachedOrbs || [])],
        ...(() => {
          const hasOrbShield = hasShieldOrb(p.masterCustomization?.attachedOrbs);
          const charges =
            p.masterShieldChargeLevel +
            (hasOrbShield ? 1 : 0) +
            tutorialJ1Passives.startingShieldCharges;
          return charges > 0
            ? { hasShield: true, shieldCharges: charges }
            : { hasShield: false, shieldCharges: 0 };
        })(),
      },
    ];

    const occupiedHexes = new Set<number>(initialUnits.map((u) => u.posicion));
    const pickValidFreeHex = (
      anchorHexId: number,
      preferredHexId?: number,
      preferForwardZ = true
    ): number | null => {
      if (
        preferredHexId !== undefined &&
        Boolean(HEX_MAP[preferredHexId]) &&
        !occupiedHexes.has(preferredHexId) &&
        getHexDistance(anchorHexId, preferredHexId) === 1
      ) {
        return preferredHexId;
      }
      const adjacentCandidates = HEX_GRID.filter(
        (c) =>
          Boolean(HEX_MAP[c.id]) &&
          !occupiedHexes.has(c.id) &&
          getHexDistance(anchorHexId, c.id) === 1
      ).sort((a, b) =>
        preferForwardZ
          ? a.worldZ - b.worldZ || Math.abs(a.worldX) - Math.abs(b.worldX)
          : b.worldZ - a.worldZ || Math.abs(a.worldX) - Math.abs(b.worldX)
      );
      if (adjacentCandidates.length > 0) {
        return adjacentCandidates[0].id;
      }
      const fallbackCandidates = HEX_GRID.filter(
        (c) => Boolean(HEX_MAP[c.id]) && !occupiedHexes.has(c.id)
      ).sort((a, b) => getHexDistance(anchorHexId, a.id) - getHexDistance(anchorHexId, b.id));
      return fallbackCandidates.length > 0 ? fallbackCandidates[0].id : null;
    };

    if (lesson.aiUnitsCount >= 2) {
      const dummy1Hex = pickValidFreeHex(AI_MASTER_START_HEX, 5, false);
      if (dummy1Hex !== null) {
        occupiedHexes.add(dummy1Hex);
        initialUnits.push({
          id: 'dummy_minion_1',
          nombre: 'Maniquí de Práctica 1',
          nivel: 1,
          hpActual: 6,
          hpMax: 6,
          daño: 2,
          dueño: 2,
          posicion: dummy1Hex,
          yaSeMovio: true,
          esMaestra: false,
          esAscendido: false,
        });
      }
      const dummy2Hex = pickValidFreeHex(AI_MASTER_START_HEX, 6, false);
      if (dummy2Hex !== null) {
        occupiedHexes.add(dummy2Hex);
        initialUnits.push({
          id: 'dummy_minion_2',
          nombre: 'Maniquí de Práctica 2',
          nivel: 1,
          hpActual: 6,
          hpMax: 6,
          daño: 2,
          dueño: 2,
          posicion: dummy2Hex,
          yaSeMovio: true,
          esMaestra: false,
          esAscendido: false,
        });
      }
    }

    if (house.id === 'house_7') {
      const spellTargetCandidates = HEX_GRID.filter((c) => {
        const distFromPlayerMaster = getHexDistance(PLAYER_MASTER_START_HEX, c.id);
        return (
          Boolean(HEX_MAP[c.id]) &&
          !occupiedHexes.has(c.id) &&
          distFromPlayerMaster >= 2 &&
          distFromPlayerMaster <= 3
        );
      }).sort(
        (a, b) =>
          getHexDistance(PLAYER_MASTER_START_HEX, a.id) -
            getHexDistance(PLAYER_MASTER_START_HEX, b.id) ||
          Math.abs(a.worldX) - Math.abs(b.worldX)
      );
      if (spellTargetCandidates.length > 0) {
        const spellDummyHex = spellTargetCandidates[0].id;
        occupiedHexes.add(spellDummyHex);
        initialUnits.push({
          id: 'dummy_spell_target',
          nombre: 'Maniquí Arcano',
          nivel: 1,
          hpActual: 6,
          hpMax: 6,
          daño: 2,
          dueño: 2,
          posicion: spellDummyHex,
          yaSeMovio: true,
          esMaestra: false,
          esAscendido: false,
        });
      }
    }

    if (house.id === 'house_5' || house.id === 'house_11') {
      const allyPracticeHex = pickValidFreeHex(PLAYER_MASTER_START_HEX, undefined, true);
      if (allyPracticeHex !== null) {
        occupiedHexes.add(allyPracticeHex);
        initialUnits.push({
          id: 'ally_practice_unit',
          nombre: 'Caballero Aliado',
          nivel: 3,
          hpActual: 10,
          hpMax: 10,
          daño: 4,
          dueño: 1,
          posicion: allyPracticeHex,
          yaSeMovio: false,
          esMaestra: false,
          esAscendido: false,
        });
        if (house.id === 'house_11') {
          const dummyTargetHex = pickValidFreeHex(allyPracticeHex, undefined, true);
          if (dummyTargetHex !== null) {
            occupiedHexes.add(dummyTargetHex);
            initialUnits.push({
              id: 'dummy_shield_target',
              nombre: 'Muñeco con Escudo',
              nivel: 2,
              hpActual: 8,
              hpMax: 8,
              daño: 2,
              dueño: 2,
              posicion: dummyTargetHex,
              yaSeMovio: true,
              esMaestra: false,
              esAscendido: false,
              hasShield: true,
            });
          }
        }
      }
    }

    p.setUnits(initialUnits);
    p.unitsRef.current = initialUnits;
    p.updateManaSync({ J1: lesson.startingMana, J2: 0 });

    const livePlayerDeck = p.playerDeckRef.current.length > 0 ? p.playerDeckRef.current : p.playerDeck;
    const activeDeck = livePlayerDeck.filter((d) => d.enMazo);
    const tutorialDeck = activeDeck.length > 0 ? [...activeDeck] : [...livePlayerDeck.slice(0, 24)];
    p.setDrawPile(tutorialDeck);
    p.drawPileRef.current = tutorialDeck;
    p.setUsedPile([]);
    p.usedPileRef.current = [];

        const tutorialAiDeck: DieData[] = Array.from({ length: 24 }, (_, idx) => ({
      id: `ai_tut_die_${idx + 1}`,
      name: `Dado Instructor ${idx + 1}`,
      rarity: RARIDADES.NORMAL,
      level: 1,
      attachedOrbs: [],
      enMazo: true,
    }));
    p.setAiDrawPile(tutorialAiDeck);
    p.aiDrawPileRef.current = tutorialAiDeck;
    p.setAiUsedPile([]);
    p.aiUsedPileRef.current = [];
    currentAiTacticRef.current = 'BALANCED';
    currentAiSpellsRef.current = [];

    p.victoryHandledRef.current = false;
    p.gameStatusRef.current = 'PLAYING';
    p.currentScreenRef.current = 'COMBAT';
    p.setCurrentScreen('COMBAT');
    p.setGameState((prev) => ({ ...prev, status: 'PLAYING' }));
    gameAudio.playConfirmSelect();
    p.triggerBattleMessage(
      `⚔️ ¡LECCIÓN PRÁCTICA: ${lesson.title.toUpperCase()}!`,
      house.resident.color
    );
  };

  const checkTutorialStepProgression = (
    actionDone:
      | 'ROLL_DICE'
      | 'SUMMON'
      | 'BANK_CREST'
      | 'MOVE'
      | 'ATTACK'
      | 'CAST_SPELL'
      | 'TRANSMUTE'
      | 'LADDER_CHOICE'
  ) => {
    if (!p.activeHouseTutorial) return;
    const currentStepDef = p.activeHouseTutorial.guideSteps.find(
      (s) => s.stepNumber === p.tutorialCurrentStep
    );
    if (currentStepDef && currentStepDef.requiredAction === actionDone) {
      const nextStep = p.tutorialCurrentStep + 1;
      if (nextStep <= p.activeHouseTutorial.guideSteps.length) {
        p.setTutorialCurrentStep(nextStep);
        gameAudio.playPowerupChime();
        p.triggerBattleMessage(
          `✓ ¡Paso ${p.tutorialCurrentStep} completado! Siguiente instrucción lista`,
          '#34d399'
        );
      } else {
        const houseId = p.activeHouseTutorial.houseId;
        let updatedCount = p.completedHouseTutorials.length;
        if (!p.completedHouseTutorials.includes(houseId)) {
          const updated = [...p.completedHouseTutorials, houseId];
          p.setCompletedHouseTutorials(updated);
          updatedCount = updated.length;
          p.setAchievementsInternal((prev) =>
            prev.map((a) =>
              a.id === 'ach_all_tutorials'
                ? { ...a, progress: Math.min(12, updated.length), isUnlocked: updated.length >= 12 }
                : a
            )
          );
          if (updated.length >= 12) {
            gameAudio.playVictoryFanfare();
            p.syncSovereignUnlocksNow({ completedHouseTutorialsCount: updated.length });
            p.triggerBattleMessage(
              '🏆 ¡LOGRO Y AUREOLA DESBLOQUEADOS: GRAN ERUDITO Y AUREOLA REY CELESTE! (12/12 Lecciones)',
              '#fbbf24'
            );
          }
        }

        p.victoryHandledRef.current = true;
        p.clearAiTimeouts();
        p.clearRollDiceTimeout();
        clearSelection();
        p.cancelInvocation();
        p.setHechizoEnEspera(null);
        setSpellToConfirm(null);
        p.setCombatLock(false);
        p.gameStatusRef.current = 'START';
        p.setGameState((prev) => (prev.status === 'START' ? prev : { ...prev, status: 'START' }));
        gameAudio.playVictoryFanfare();
        const exitPosCoord = p.currentVisitedHouse ? getHouseSafeExitPos(p.currentVisitedHouse) : null;
        p.setTutorialCompletionModal({
          lessonTitle: p.activeHouseTutorial.title,
          residentName: p.currentVisitedHouse?.resident.name || 'El Instructor',
          residentTopic: p.currentVisitedHouse?.resident.topic || p.activeHouseTutorial.topic,
          residentColor: p.currentVisitedHouse?.resident.color || '#38bdf8',
          residentIcon: p.currentVisitedHouse?.resident.icon || '🎓',
          totalCompleted: Math.min(12, updatedCount),
          exitPos: exitPosCoord,
        });
      }
    }
  };
  p.checkTutorialStepProgressionRef.current = checkTutorialStepProgression;

  const enterCombat = (
    opponentId = 'default',
    alleyOpp?: AlleyOpponent,
    tournamentContender?: TournamentContender,
    options?: {
      isSurvival?: boolean;
      survivalDiff?: ColiseumDifficulty;
      survivalWave?: number;
      isGladiatorDuel?: boolean;
      duelRival?: TournamentContender;
      duelHandicap?: 'NORMAL' | 'HARD' | 'TITAN';
    }
  ) => {
    if (!p.checkDeckComplete('combatir')) {
      return;
    }

    const prevScreen = p.currentScreenRef.current;
    resetCombatSessionState();

    p.restoreTutorialEquippedSpells();
    p.setActiveHouseTutorial(null);
    p.isTutorialBattleActiveRef.current = false;

    const nextIsSurvival =
      options?.isSurvival !== undefined
        ? Boolean(options.isSurvival)
        : opponentId.startsWith('survival_wave_');
    const nextIsGladiator =
      options?.isGladiatorDuel !== undefined
        ? Boolean(options.isGladiatorDuel)
        : opponentId.startsWith('duel_');
    const nextGladiatorRival = nextIsGladiator
      ? options?.duelRival !== undefined
        ? options.duelRival
        : p.gladiatorDuelRival
      : null;

    if (!nextIsSurvival) {
      p.setIsSurvivalMode(false);
    } else {
      p.setIsSurvivalMode(true);
      if (options?.survivalDiff) {
        p.setSurvivalDifficulty(options.survivalDiff);
        p.lastPlayedSurvivalDifficultyRef.current = options.survivalDiff;
      } else {
        p.lastPlayedSurvivalDifficultyRef.current = p.survivalDifficulty;
      }
      if (options?.survivalWave !== undefined) p.setSurvivalWave(options.survivalWave);
    }

    if (!nextIsGladiator) {
      p.setIsGladiatorDuelMode(false);
      p.setGladiatorDuelRival(null);
    } else {
      p.setIsGladiatorDuelMode(true);
      if (nextGladiatorRival) p.setGladiatorDuelRival(nextGladiatorRival);
      if (options?.duelHandicap) p.setGladiatorDuelHandicap(options.duelHandicap);
    }

    p.combatOriginScreenRef.current = nextIsSurvival
      ? p.survivalOriginScreen
      : nextIsGladiator ||
        prevScreen === 'COLISEUM_INTERIOR' ||
        Boolean(tournamentContender)
      ? 'COLISEUM_INTERIOR'
      : prevScreen === 'CITY_EXPLORATION'
      ? 'CITY_EXPLORATION'
      : 'CAMPAIGN_HUB';

    if (!tournamentContender || nextIsGladiator || nextIsSurvival) {
      p.setActiveTournamentContender(null);
    } else {
      p.setActiveTournamentContender(tournamentContender);
    }

    if (alleyOpp && !nextIsGladiator && !nextIsSurvival && !tournamentContender) {
      p.activeAlleyOpponentRef.current = alleyOpp;
      p.setActiveAlleyOpponent(alleyOpp);
    } else {
      p.activeAlleyOpponentRef.current = null;
      p.setActiveAlleyOpponent(null);
    }

    const setup = prepareCombatSetup(opponentId, alleyOpp, tournamentContender, options, {
      playerDeck: p.playerDeckRef.current.length > 0 ? p.playerDeckRef.current : p.playerDeck,
      playerName: p.playerName,
      playerLevel: p.playerLevel,
      maxPlayerHp: p.maxPlayerHp,
      masterAtkBonus: p.masterAtkBonus,
      masterStartingManaBonus: p.masterStartingManaBonus,
      masterShieldChargeLevel: p.masterShieldChargeLevel,
      masterCustomization: p.masterCustomization,
      activeCampaignIndex: p.activeCampaignIndex,
      randomFn: () => p.nextCampaignRandom(p.activeCampaignIndex),
      survivalWave: p.survivalWave,
      survivalDifficulty: p.survivalDifficulty,
      isSurvivalMode: nextIsSurvival,
      isGladiatorDuelMode: nextIsGladiator,
      gladiatorDuelRival: nextGladiatorRival,
      gladiatorDuelHandicap: options?.duelHandicap || p.gladiatorDuelHandicap,
      generateAiCustomDeckAndProfile,
    });

    p.setCurrentOpponentId(opponentId);
    currentAiTacticRef.current = setup.aiTactics;
    currentAiSpellsRef.current = setup.aiSpells;

    p.setDrawPile(setup.shuffledPlayerDeck);
    p.drawPileRef.current = setup.shuffledPlayerDeck;
    p.setUsedPile([]);
    p.usedPileRef.current = [];
    p.setAiDrawPile(setup.shuffledAiDeck);
    p.aiDrawPileRef.current = setup.shuffledAiDeck;
    p.setAiUsedPile([]);
    p.aiUsedPileRef.current = [];

    p.updateManaSync({ J1: setup.playerStartingMana, J2: setup.aiStartingMana });
    p.setSpecialRunes(setup.specialRunes);
    p.setUnits(setup.initialUnits);
    p.unitsRef.current = setup.initialUnits;

    p.setCombatLoadingMeta({
      title: setup.battleTitle,
      subtitle: setup.battleSubtitle,
      accent: setup.battleAccent,
      bgUrl: setup.battleBgUrl,
      bgCandidates: setup.battleBgCandidates,
    });
    p.setIsCombatBoardReady(isCombatEnvironmentLoadSettled());
    p.setIsCombatLoadingActive(true);

    p.victoryHandledRef.current = false;
    p.gameStatusRef.current = 'PLAYING';
    p.currentScreenRef.current = 'COMBAT';
    p.setCurrentScreen('COMBAT');
    p.setGameState((prev) => ({ ...prev, status: 'PLAYING' }));
    if (p.sdk) p.sdk.startGame();
    gameAudio.playConfirmSelect();

    if (tournamentContender) {
      p.triggerBattleMessage(
        `¡${tournamentContender.difficulty.toUpperCase()}: ${tournamentContender.name.toUpperCase()}!`,
        '#f59e0b'
      );
    } else if (alleyOpp) {
      p.triggerBattleMessage(
        `¡CALLEJUELA (${p.alleyCurrentFight}/12): ${alleyOpp.name.toUpperCase()} [${alleyOpp.archetype}]!`,
        alleyOpp.avatarColor
      );
    } else {
      p.triggerBattleMessage('¡COMIENZA EL COMBATE DE ENTRENAMIENTO!', '#38bdf8');
    }
  };

  const startCampaignEncounter = (
    specificOppId?: string,
    npcWorldPos?: [number, number, number]
  ) => {
    if (!p.checkDeckComplete('entrar a la batalla')) {
      return;
    }

    if (npcWorldPos) {
      p.lastChallengedNpcCoordRef.current = npcWorldPos;
      p.setLastCityPlayerPos(npcWorldPos);
    }

    let currentQualifiersRoster = ALLEY_OPPONENTS_ROSTER;
    if (p.activeCampaignIndex === 1) currentQualifiersRoster = DUNGEON_LORDS_QUALIFIERS_ROSTER;
    else if (p.activeCampaignIndex === 2) currentQualifiersRoster = RECRUIT_PRACTICE_ROSTER;
    else if (p.activeCampaignIndex === 3) currentQualifiersRoster = SHADOW_THRONE_PURGE_ROSTER;
    const currentTournamentRoster = getTournamentRosterForCampaign(p.activeCampaignIndex);

    if (p.campaignPhase === 'ALLEY' || Boolean(specificOppId)) {
      let opponent: AlleyOpponent | undefined;
      if (specificOppId) {
        opponent = currentQualifiersRoster.find((o) => o.id === specificOppId);
      }
      if (!opponent) {
        const oppIdx = Math.min(p.alleyCurrentFight - 1, currentQualifiersRoster.length - 1);
        opponent = currentQualifiersRoster[oppIdx] || currentQualifiersRoster[0];
      }
      enterCombat(opponent.id, opponent);
    } else {
      if (p.tournamentRound === 1 && !p.tournamentSavedSnapshot) {
        const snapshot: TournamentRollbackSnapshot = {
          gold: p.playerGold,
          deck: JSON.parse(JSON.stringify(p.playerDeck)),
          orbs: JSON.parse(JSON.stringify(p.orbBank)),
          maxHp: p.maxPlayerHp,
          level: p.playerLevel,
          exp: p.playerExp,
          masterAtkBonus: p.masterAtkBonus,
          masterStartingManaBonus: p.masterStartingManaBonus,
          masterShieldChargeLevel: p.masterShieldChargeLevel,
          unlockedSpells: [...p.unlockedSpells],
          maxSpellSlots: p.maxSpellSlots,
          equippedSpells: [...p.equippedSpells],
          masterCustomization: JSON.parse(JSON.stringify(p.masterCustomization)),
          forgeInventory: { ...p.forgeInventory },
          forgeMasteryLevel: p.forgeMasteryLevel,
          forgeMasteryExp: p.forgeMasteryExp,
          forgeTotalAttempts: p.forgeTotalAttempts,
          forgeTotalSuccesses: p.forgeTotalSuccesses,
          deckPresets: JSON.parse(JSON.stringify(p.deckPresets)),
          activeDeckPresetIndex: p.activeDeckPresetIndex,
          achievements: JSON.parse(JSON.stringify(p.achievements)),
          tieredAchievements: JSON.parse(JSON.stringify(p.tieredAchievements)),
          dailyContracts: JSON.parse(JSON.stringify(p.dailyContracts)),
          defeatedTournamentContenders: [...p.defeatedTournamentContenders],
          statsWon: p.statsWon,
          statsMinionsSummoned: p.statsMinionsSummoned,
          statsTitansAwakened: p.statsTitansAwakened,
          campaign1LossCount: p.campaign1LossCount,
          survivalHighScore: p.survivalHighScore,
          survivalHighScoresByDifficulty: { ...p.survivalHighScoresByDifficultyRef.current },
          statsColiseumLosses: p.statsColiseumLosses,
          completedHouseTutorials: [...p.completedHouseTutorials],
        };
        p.setTournamentSavedSnapshot(snapshot);
        p.setCampaignsProgress((prev) => ({
          ...prev,
          [p.activeCampaignIndex]: {
            ...prev[p.activeCampaignIndex],
            tournamentSavedSnapshot: snapshot,
          },
        }));
      }
      const contendersInRound = currentTournamentRoster.filter(
        (c) => c.phaseRound === p.tournamentRound
      );
      const plannedMatch =
        p.pendingTournamentContender &&
        contendersInRound.some((c) => c.id === p.pendingTournamentContender?.id)
          ? p.pendingTournamentContender
          : null;
      const contender =
        plannedMatch ||
        pickTournamentContenderForRound(
          currentTournamentRoster,
          p.tournamentRound,
          p.defeatedTournamentContenders
        );
      p.setPendingTournamentContender(null);
      p.setActiveTournamentContender(contender);
      enterCombat(contender.id, undefined, contender);
    }
  };

  const undoLastPlayerMove = useStableCallback(() => {
    if (
      !p.lastPlayerMoveAction ||
      p.gameStatusRef.current !== 'PLAYING' ||
      p.jugadorActivoRef.current !== 1 ||
      p.isCombatActionLockedRef.current ||
      p.isAiRunningRef.current
    ) {
      return;
    }
    const { unitId, fromHex } = p.lastPlayerMoveAction;
    const liveUnits = p.unitsRef.current.length > 0 ? p.unitsRef.current : p.units;
    const targetUnit = liveUnits.find((u) => u.id === unitId);
    if (!targetUnit) {
      p.setLastPlayerMoveAction(null);
      return;
    }
    const isFromHexOccupied = liveUnits.some((u) => u.id !== unitId && u.posicion === fromHex);
    if (isFromHexOccupied) {
      p.setLastPlayerMoveAction(null);
      clearSelection();
      gameAudio.playErrorBuzz();
      p.triggerBattleMessage(
        '⚠️ No se puede deshacer el movimiento porque la casilla de origen ya está ocupada.',
        '#f59e0b'
      );
      return;
    }

    p.updateUnitsSync((prev) =>
      prev.map((u) => (u.id === unitId ? { ...u, posicion: fromHex, yaSeMovio: false } : u))
    );
    p.setLastPlayerMoveAction(null);
    clearSelection();
    gameAudio.playPowerupChime();
    p.spawnFloatingText(`↩️ REGRESO`, fromHex, '#38bdf8');
    p.triggerBattleMessage(`↩️ Movimiento de ${targetUnit.nombre} deshecho con éxito.`, '#38bdf8');
  });

  const handleUnitClick = useStableCallback((unit: UnitData) => {
    if (
      p.gameStatusRef.current !== 'PLAYING' ||
      p.isCombatActionLockedRef.current ||
      p.isAiRunningRef.current ||
      p.jugadorActivoRef.current !== 1
    ) {
      return;
    }

    if (p.invocacionPendienteRef.current) {
      p.triggerBattleMessage(
        'Coloca la criatura en una casilla dorada o pulsa "Guardar Ficha".',
        '#fbbf24'
      );
      return;
    }

    const activePlayer = p.jugadorActivoRef.current;
    const liveUnits = p.unitsRef.current;

    if (p.hechizoEnEspera) {
      const spell = CATALOG_GRIMOIRE_SPELLS[p.hechizoEnEspera];
      if (!spell) {
        p.setHechizoEnEspera(null);
        return;
      }

      if (p.hechizoEnEspera === 'rayo' && unit.dueño === activePlayer) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage(
          'Relámpago solo puede ser lanzado contra una unidad enemiga.',
          '#ef4444'
        );
        return;
      }
      if (p.hechizoEnEspera === 'escudo' && unit.dueño !== activePlayer) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage('Escudo solo puede ser otorgado a una unidad aliada.', '#ef4444');
        return;
      }
      if (p.hechizoEnEspera === 'juicio' && (unit.dueño === activePlayer || unit.esMaestra)) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage('Juicio solo destruye criaturas enemigas no Maestras.', '#ef4444');
        return;
      }
      if (p.hechizoEnEspera === 'vinculo' && (unit.dueño !== activePlayer || unit.esMaestra)) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage(
          'Vínculo requiere sacrificar una criatura aliada no Maestra.',
          '#ef4444'
        );
        return;
      }
      if (p.hechizoEnEspera === 'prision' && (unit.dueño === activePlayer || unit.esMaestra)) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage(
          'Prisión solo se puede aplicar a criaturas enemigas no Maestras.',
          '#ef4444'
        );
        return;
      }
      if (p.hechizoEnEspera === 'transposicion') {
        const myMaster = liveUnits.find((u) => u.dueño === activePlayer && u.esMaestra);
        if (myMaster && unit.id === myMaster.id) {
          gameAudio.playErrorBuzz();
          p.triggerBattleMessage(
            'Selecciona otra unidad en el tablero para intercambiar posición con tu Soberano.',
            '#ef4444'
          );
          return;
        }
      }

      castSpellOnTarget(unit);
      return;
    }

    if (p.selectedUnitIdRef.current === unit.id) {
      gameAudio.playCrispClick();
      clearSelection();
      p.triggerBattleMessage('Selección cancelada', '#94a3b8');
      return;
    }

    if (unit.dueño === activePlayer && unit.isFrozen) {
      gameAudio.playErrorBuzz();
      p.triggerBattleMessage(
        `❄️ ${unit.nombre} está congelada y no puede actuar este turno.`,
        '#38bdf8'
      );
      return;
    }

    if (unit.dueño === activePlayer && unit.yaSeMovio) {
      gameAudio.playCrispClick();
      p.triggerBattleMessage(
        `⏳ ${unit.nombre} ya actuó o descansa tras ser invocada este turno.`,
        '#94a3b8'
      );
      return;
    }

    if (unit.dueño === activePlayer && !unit.yaSeMovio && !unit.isFrozen) {
      gameAudio.playCrispClick();
      p.selectedUnitIdRef.current = unit.id;
      p.setSelectedUnitId(unit.id);

      const moves = computeReachableMoveHexes(unit, liveUnits);
      const attacks: number[] = [];

      const occupiedHexMap = new Map<number, UnitData>();
      liveUnits.forEach((u) => occupiedHexMap.set(u.posicion, u));

      Object.keys(HEX_MAP).forEach((k) => {
        const id = parseInt(k, 10);
        if (getHexDistance(unit.posicion, id) === 1) {
          const occ = occupiedHexMap.get(id);
          if (occ && occ.dueño !== activePlayer) {
            attacks.push(id);
          }
        }
      });

      p.cellMovRef.current = moves;
      p.setCellMov(moves);
      p.cellAtqRef.current = attacks;
      p.setCellAtq(attacks);
    } else if (unit.dueño !== activePlayer && p.selectedUnitIdRef.current) {
      const selected = liveUnits.find((u) => u.id === p.selectedUnitIdRef.current);
      if (
        selected &&
        !selected.yaSeMovio &&
        !selected.isFrozen &&
        getHexDistance(selected.posicion, unit.posicion) === 1
      ) {
        clearSelection();
        executeMeleeAttack(selected, unit);
      } else {
        gameAudio.playCrispClick();
        clearSelection();
      }
    }
  });

  const handleTileClick = useStableCallback((hexId: number) => {
    if (
      p.gameStatusRef.current !== 'PLAYING' ||
      p.isCombatActionLockedRef.current ||
      p.isAiRunningRef.current ||
      p.jugadorActivoRef.current !== 1
    ) {
      return;
    }

    if (p.invocacionPendienteRef.current) {
      if (p.cellInvRef.current.includes(hexId)) {
        const summonLevel = p.nivelPendienteRef.current;
        const summonMastery = p.maestriaPendienteRef.current;
        const pendingBanked = p.pendingBankedCrestRef.current;
        if (pendingBanked && (p.fichasRef.current.J1[pendingBanked.level] || 0) <= 0) {
          p.cancelInvocation();
          return;
        }
        p.invocacionPendienteRef.current = false;
        p.setInvocacionPendiente(false);
        p.cellInvRef.current = [];
        p.setCellInv([]);

        if (pendingBanked) {
          p.pendingBankedCrestRef.current = null;
          p.setIsBankedSummonPending(false);
          p.fichasRef.current = {
            ...p.fichasRef.current,
            J1: {
              ...p.fichasRef.current.J1,
              [pendingBanked.level]: Math.max(0, (p.fichasRef.current.J1[pendingBanked.level] || 0) - 1),
            },
          };
          p.setFichas((prev) => ({
            ...prev,
            J1: {
              ...prev.J1,
              [pendingBanked.level]: Math.max(0, (prev.J1[pendingBanked.level] || 0) - 1),
            },
          }));
          if (pendingBanked.crestItem) {
            const targetCrestId = pendingBanked.crestItem.id;
            const idx = p.bankedCrestsJ1Ref.current.findIndex((c) => c.id === targetCrestId);
            if (idx !== -1) {
              const nextCrests = [...p.bankedCrestsJ1Ref.current];
              nextCrests.splice(idx, 1);
              p.bankedCrestsJ1Ref.current = nextCrests;
              p.setBankedCrestsJ1(nextCrests);
            }
          }
        }

        gameAudio.playPowerupChime();
        let newUnit: UnitData;
        let summonedAnnouncement = '';

        const allyMaster = p.unitsRef.current.find(
          (u) => u.dueño === p.jugadorActivoRef.current && u.esMaestra
        );
        const allyMasterPassives = getUnitSovereignPassives(allyMaster);
        const orbsToApply = [...p.pendingSummonOrbsRef.current];
        let orbBonusHp = p.catalystBonusesRef.current.hp + allyMasterPassives.minionBonusHp;
        let orbBonusAtk = p.catalystBonusesRef.current.atk + allyMasterPassives.minionBonusAtk;
        orbsToApply.forEach((o) => {
          orbBonusHp += o.bonusHp || 0;
          orbBonusAtk += o.bonusAtk || 0;
        });

        if (summonLevel === 7) {
          const titanId = summonMastery || 6;
          const titanInfo =
            CATALOG_ASCENDED_TITANS.find((t) => t.id === titanId) || CATALOG_ASCENDED_TITANS[5];

          p.setAchievements((prev) =>
            prev.map((a) => (a.id === 'ach_triple' ? { ...a, progress: 1, isUnlocked: true } : a))
          );
          p.setDailyContracts((prev) =>
            prev.map((c) =>
              c.id === 'contract_titan_awakening'
                ? { ...c, currentCount: Math.min(c.targetCount, c.currentCount + 1), isCompleted: true }
                : c
            )
          );
          const titanHasOrbShield = hasShieldOrb(orbsToApply);
          summonedAnnouncement = `¡TITÁN ASCENDIDO: ${titanInfo.name.toUpperCase()}! (Descansa este turno)`;
          newUnit = {
            id: `u_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            nombre: titanInfo.name,
            nivel: 7,
            rangoNombre: `Ascendido (${titanInfo.roll})`,
            hpActual: titanInfo.hp + orbBonusHp,
            hpMax: titanInfo.hp + orbBonusHp,
            daño: titanInfo.atk + orbBonusAtk,
            dueño: p.jugadorActivoRef.current,
            posicion: hexId,
            yaSeMovio: true,
            esMaestra: false,
            esAscendido: true,
            ascendidoTipo: titanId,
            equippedOrbs: orbsToApply,
            ...(titanHasOrbShield ? { hasShield: true, shieldCharges: 1 } : {}),
          };

          if (titanId === 1) {
            const nextMana = p.updateManaSync((prev) => ({
              ...prev,
              J1: Math.min(10, prev.J1 + 2),
            }));
            if (nextMana.J1 >= 10) {
              p.syncAchievementsNow({ manaJ1: nextMana.J1 });
            }
            p.scheduleCombatFxTimeout(() => {
              p.spawnFloatingText('🌌 VACÍO: +2 MANÁ', hexId, '#38bdf8');
            }, 300);
            p.triggerBattleMessage(
              `🌌 ¡Poder Cósmico de ${titanInfo.name}: +2 de Maná acumulado!`,
              '#38bdf8'
            );
          } else if (titanId === 2) {
            p.updateUnitsSync((prev) =>
              prev.map((u) => {
                if (u.dueño === 1 && u.esMaestra) {
                  const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
                  return { ...u, hasShield: true, shieldCharges: nextCharges };
                }
                return u;
              })
            );
            p.scheduleCombatFxTimeout(() => {
              const king = p.unitsRef.current.find((u) => u.dueño === 1 && u.esMaestra);
              if (king) p.spawnFloatingText('🛡️ BARRERA SOLAR', king.posicion, '#fbbf24');
            }, 300);
            p.triggerBattleMessage(
              `🛡️ ¡Barrera Solar de ${titanInfo.name}: Escudo protector concedido a tu Soberano!`,
              '#fbbf24'
            );
          } else if (titanId === 3) {
            const hasEnemiesNow = p.unitsRef.current.some((u) => u.dueño === 2);
            if (hasEnemiesNow) {
              p.setCombatLock(true);
              p.scheduleCombatFxTimeout(() => {
                if (
                  p.currentScreenRef.current !== 'COMBAT' ||
                  p.gameStatusRef.current !== 'PLAYING' ||
                  p.victoryHandledRef.current
                ) {
                  p.setCombatLock(false);
                  return;
                }
                let defeatedEnemyMaster = false;
                const enemies = p.unitsRef.current.filter((u) => u.dueño === 2);
                if (enemies.length > 0) {
                  const nearest = [...enemies].sort(
                    (a, b) => getHexDistance(hexId, a.posicion) - getHexDistance(hexId, b.posicion)
                  )[0];
                  let defeatedTarget = false;
                  let phoenixRevived = false;
                  let shadowOrbRevived = false;
                  let shieldAbsorbed = false;
                  let appliedDmg = 2;
                  p.updateUnitsSync((prev) =>
                    prev
                      .map((u) => {
                        if (u.id !== nearest.id) return u;
                        const res = calculateTitanEntryDirectDamageHp(u, 2);
                        shieldAbsorbed = res.shieldBroken;
                        appliedDmg = res.effectiveDamage;
                        if (res.defeatedMaster && u.dueño === 2) {
                          defeatedEnemyMaster = true;
                        }
                        defeatedTarget = res.defeatedMinion;
                        phoenixRevived = res.phoenixResurrected;
                        shadowOrbRevived = res.shadowOrbResurrected;
                        return {
                          ...u,
                          hpActual: res.nextHp,
                          ...(res.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                          ...(res.phoenixResurrected || res.shadowOrbResurrected
                            ? { hasResurrected: true }
                            : {}),
                        };
                      })
                      .filter((u) => u.hpActual > 0 || u.esMaestra)
                  );
                  if (appliedDmg > 0 || defeatedTarget || defeatedEnemyMaster) {
                    p.recordBattleCombatStat({
                      damageDealt: appliedDmg,
                      enemiesDefeated: defeatedTarget || defeatedEnemyMaster ? 1 : 0,
                    });
                  }
                  if (shieldAbsorbed) gameAudio.playShieldBlock();
                  if (defeatedTarget) {
                    p.setDailyContracts((prev) =>
                      prev.map((c) =>
                        c.id === 'contract_minion_slayer'
                          ? {
                              ...c,
                              currentCount: Math.min(c.targetCount, c.currentCount + 1),
                              isCompleted: c.currentCount + 1 >= c.targetCount,
                            }
                          : c
                      )
                    );
                  }
                  p.spawnFloatingText(
                    shieldAbsorbed
                      ? appliedDmg === 0
                        ? '🛡️ BARRERA ABSORBIÓ'
                        : `🛡️ -${appliedDmg} HP`
                      : defeatedTarget || defeatedEnemyMaster
                      ? `💀 DEVORADO (-${appliedDmg})`
                      : phoenixRevived
                      ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                      : shadowOrbRevived
                      ? '🌑 ¡CORONA DEL ABISMO (1 HP)!'
                      : `🌑 DEVORADO (-${appliedDmg})`,
                    nearest.posicion,
                    shieldAbsorbed
                      ? '#34d399'
                      : phoenixRevived
                      ? '#f97316'
                      : shadowOrbRevived
                      ? '#c084fc'
                      : '#a855f7'
                  );
                  p.triggerBattleMessage(
                    shieldAbsorbed
                      ? `🛡️ ¡El Escudo de ${nearest.nombre} absorbió el Golpe Abisal de ${titanInfo.name} (${appliedDmg} HP)!`
                      : `🌑 ¡Golpe Abisal de ${titanInfo.name}: infligió ${appliedDmg} de daño directo a ${nearest.nombre}${
                          defeatedTarget || defeatedEnemyMaster
                            ? ' y lo eliminó'
                            : phoenixRevived
                            ? ' (¡el Fénix renace con 10 HP!)'
                            : shadowOrbRevived
                            ? ' (¡la Corona del Abismo lo salva con 1 HP!)'
                            : ''
                        }!`,
                    shieldAbsorbed ? '#34d399' : phoenixRevived ? '#f97316' : '#a855f7'
                  );
                }
                if (defeatedEnemyMaster) {
                  handleMasterDefeated(1);
                } else {
                  p.setCombatLock(false);
                }
              }, 400);
            }
          } else if (titanId === 4) {
            const hasAdjacentEnemies = p.unitsRef.current.some(
              (u) => u.dueño === 2 && getHexDistance(hexId, u.posicion) === 1
            );
            if (hasAdjacentEnemies) {
              p.setCombatLock(true);
              p.scheduleCombatFxTimeout(() => {
                if (
                  p.currentScreenRef.current !== 'COMBAT' ||
                  p.gameStatusRef.current !== 'PLAYING' ||
                  p.victoryHandledRef.current
                ) {
                  p.setCombatLock(false);
                  return;
                }
                const stunnedHexes: Array<{ pos: number; dmg: number }> = [];
                const shieldedHexes: Array<{ pos: number; dmg: number }> = [];
                const killedHexes: Array<{ pos: number; dmg: number }> = [];
                const revivedHexes: Array<{
                  pos: number;
                  dmg: number;
                  kind: 'PHOENIX' | 'SHADOW_ORB';
                }> = [];
                let defeatedEnemyMaster = false;
                let killedMinionCount = 0;
                p.updateUnitsSync((prev) =>
                  prev
                    .map((u) => {
                      if (u.dueño === 2 && getHexDistance(hexId, u.posicion) === 1) {
                        const res = calculateTitanEntryDirectDamageHp(u, 2);
                        if (res.defeatedMaster && u.dueño === 2) {
                          defeatedEnemyMaster = true;
                          killedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                        } else if (res.defeatedMinion) {
                          killedMinionCount++;
                          killedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                        } else if (res.phoenixResurrected || res.shadowOrbResurrected) {
                          revivedHexes.push({
                            pos: u.posicion,
                            dmg: res.effectiveDamage,
                            kind: res.phoenixResurrected ? 'PHOENIX' : 'SHADOW_ORB',
                          });
                        } else if (res.shieldBroken) {
                          shieldedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                        } else {
                          stunnedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                        }
                        return {
                          ...u,
                          hpActual: res.nextHp,
                          ...(res.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                          ...(res.phoenixResurrected || res.shadowOrbResurrected
                            ? { hasResurrected: true }
                            : {}),
                          isFrozen: res.nextHp > 0 && !res.shieldBroken ? true : u.isFrozen,
                          frozenTurns:
                            res.nextHp > 0 && !res.shieldBroken
                              ? Math.max(u.frozenTurns || 0, 1)
                              : u.frozenTurns,
                          yaSeMovio: res.shieldBroken ? u.yaSeMovio : true,
                        };
                      }
                      return u;
                    })
                    .filter((u) => u.hpActual > 0 || u.esMaestra)
                );
                const totalThunderDmg =
                  shieldedHexes.reduce((acc, e) => acc + e.dmg, 0) +
                  stunnedHexes.reduce((acc, e) => acc + e.dmg, 0) +
                  killedHexes.reduce((acc, e) => acc + e.dmg, 0) +
                  revivedHexes.reduce((acc, e) => acc + e.dmg, 0);
                const thunderKills = killedMinionCount + (defeatedEnemyMaster ? 1 : 0);
                if (totalThunderDmg > 0 || thunderKills > 0) {
                  p.recordBattleCombatStat({
                    damageDealt: totalThunderDmg,
                    enemiesDefeated: thunderKills,
                  });
                }
                if (shieldedHexes.length > 0) gameAudio.playShieldBlock();
                if (killedMinionCount > 0) {
                  p.setDailyContracts((prev) =>
                    prev.map((c) =>
                      c.id === 'contract_minion_slayer'
                        ? {
                            ...c,
                            currentCount: Math.min(c.targetCount, c.currentCount + killedMinionCount),
                            isCompleted: c.currentCount + killedMinionCount >= c.targetCount,
                          }
                        : c
                    )
                  );
                }
                shieldedHexes.forEach((entry) =>
                  p.spawnFloatingText(
                    entry.dmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${entry.dmg} HP`,
                    entry.pos,
                    '#34d399'
                  )
                );
                stunnedHexes.forEach((entry) =>
                  p.spawnFloatingText(`⚡ ATURDIDO (-${entry.dmg})`, entry.pos, '#60a5fa')
                );
                killedHexes.forEach((entry) =>
                  p.spawnFloatingText(`💀 FULMINADO (-${entry.dmg})`, entry.pos, '#60a5fa')
                );
                revivedHexes.forEach((entry) =>
                  p.spawnFloatingText(
                    entry.kind === 'PHOENIX'
                      ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                      : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
                    entry.pos,
                    entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
                  )
                );
                p.triggerBattleMessage(
                  `⚡ ¡Cólera del Trueno de ${titanInfo.name}: descargó su rayo sobre los enemigos adyacentes!`,
                  '#60a5fa'
                );
                if (defeatedEnemyMaster) {
                  handleMasterDefeated(1);
                } else {
                  p.setCombatLock(false);
                }
              }, 350);
            }
          } else if (titanId === 5) {
            p.updateUnitsSync((prev) =>
              prev.map((u) =>
                u.dueño === 1 && u.esMaestra
                  ? { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 4) }
                  : u
              )
            );
            p.scheduleCombatFxTimeout(() => {
              const king = p.unitsRef.current.find((u) => u.dueño === 1 && u.esMaestra);
              if (king) p.spawnFloatingText('🔥 LLAMA VITAL (+4 HP)', king.posicion, '#f97316');
            }, 300);
            p.triggerBattleMessage(
              `🔥 ¡Renacer Ígneo de ${titanInfo.name}: bendición vital al Soberano y aura de resurrección!`,
              '#f97316'
            );
          } else if (titanId === 6) {
            p.setCombatLock(true);
            p.scheduleCombatFxTimeout(() => {
              if (
                p.currentScreenRef.current !== 'COMBAT' ||
                p.gameStatusRef.current !== 'PLAYING' ||
                p.victoryHandledRef.current
              ) {
                p.setCombatLock(false);
                return;
              }
              p.updateUnitsSync((prev) =>
                prev.map((u) => {
                  if (u.dueño === 1) {
                    const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
                    return { ...u, hasShield: true, shieldCharges: nextCharges };
                  }
                  return u;
                })
              );
              p.spawnFloatingText('⚖️ JUICIO: ESCUDO GLOBAL', hexId, '#e2e8f0');
              p.triggerBattleMessage(
                `⚖️ ¡Sentencia Celestial de ${titanInfo.name}: Escudo protector a todo el ejército aliado!`,
                '#e2e8f0'
              );
              p.setCombatLock(false);
            }, 300);
          }
        } else {
          const activeP = p.jugadorActivoRef.current;
          const stats = calculateCreatureStats(summonLevel, summonMastery);
          const refList = activeP === 1 ? CATALOG_CREATURES_J1 : CATALOG_CREATURES_J2;
          const catalogEntry = refList.find((c) => c.nivel === summonLevel);
          const creatureTitle = catalogEntry ? catalogEntry.nombre : `Guardián L${summonLevel}`;
          const finalHp = stats.hp + orbBonusHp;
          const finalAtk = stats.atk + orbBonusAtk;
          const orbBadge =
            orbsToApply.length > 0 ? ` (+${orbBonusHp}HP/+${orbBonusAtk}ATK por Orbes)` : '';
          const minionHasOrbShield = hasShieldOrb(orbsToApply);
          summonedAnnouncement = `¡Has invocado a ${creatureTitle.toUpperCase()} (${stats.rangoNombre})${orbBadge}${
            minionHasOrbShield ? ' [🛡️ Escudo]' : ''
          }! (Descansa este turno)`;

          newUnit = {
            id: `u_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            nombre: `${creatureTitle} [${stats.rangoNombre}]`,
            nivel: summonLevel,
            maestria: summonMastery,
            rangoNombre: stats.rangoNombre,
            hpActual: finalHp,
            hpMax: finalHp,
            daño: finalAtk,
            dueño: activeP,
            posicion: hexId,
            yaSeMovio: true,
            esMaestra: false,
            esAscendido: false,
            equippedOrbs: orbsToApply,
            ...(minionHasOrbShield ? { hasShield: true, shieldCharges: 1 } : {}),
          };
        }

        p.recordBattleCombatStat({ minionsSummoned: 1 });
        if (!p.isTutorialBattleActiveRef.current && !p.activeHouseTutorial) {
          if (summonLevel === 7) {
            p.statsTitansAwakenedRef.current = p.statsTitansAwakenedRef.current + 1;
            p.setStatsTitansAwakened(p.statsTitansAwakenedRef.current);
            p.syncSovereignUnlocksNow({ statsTitansAwakened: p.statsTitansAwakenedRef.current });
          } else {
            p.setStatsMinionsSummoned((prev) => prev + 1);
          }
        }

        if (p.activeCampaignIndex === 2) {
          p.setDailyContracts((prev) =>
            prev.map((c) =>
              c.id === 'contract_camp3_recruit'
                ? {
                    ...c,
                    currentCount: Math.min(c.targetCount, c.currentCount + 1),
                    isCompleted: c.currentCount + 1 >= c.targetCount,
                  }
                : c
            )
          );
        }
        const updatedUnitsAfterSummon = p.updateUnitsSync((prev) => [...prev, newUnit]);
        p.setLastPlayerMoveAction(null);
        if (hasCadetManaOrb(orbsToApply)) {
          const nextManaAfterCadet = p.updateManaSync((prev) => ({
            ...prev,
            J1: Math.min(10, prev.J1 + 1),
          }));
          if (nextManaAfterCadet.J1 >= 10) {
            p.syncAchievementsNow({ manaJ1: nextManaAfterCadet.J1 });
          }
          p.scheduleCombatFxTimeout(() => {
            p.spawnFloatingText('⚡ ORBE: +1 MANÁ', hexId, '#38bdf8');
          }, 220);
        }
        const myMinionsAfterSummon = updatedUnitsAfterSummon.filter(
          (u) => u.dueño === 1 && !u.esMaestra
        ).length;
        if (myMinionsAfterSummon >= 4) {
          p.syncAchievementsNow({ myMinionsCount: myMinionsAfterSummon });
        }
        p.spawnFloatingText(`+${newUnit.nombre}`, hexId, '#38bdf8');
        if (orbBonusHp > 0 || orbBonusAtk > 0 || hasShieldOrb(orbsToApply)) {
          p.scheduleCombatFxTimeout(() => {
            p.spawnFloatingText(
              hasShieldOrb(orbsToApply)
                ? `🛡️ ESCUDO ORBE: +${orbBonusHp}HP / +${orbBonusAtk}ATK`
                : `🔮 ORBE: +${orbBonusHp}HP / +${orbBonusAtk}ATK`,
              hexId,
              hasShieldOrb(orbsToApply) ? '#34d399' : '#c084fc'
            );
          }, 350);
        }
        p.triggerBattleMessage(summonedAnnouncement, '#38bdf8');
        checkTutorialStepProgression('SUMMON');
        p.pendingSummonOrbsRef.current = [];
        p.catalystBonusesRef.current = { hp: 0, atk: 0 };
        p.cancelInvocation();
      } else {
        p.triggerBattleMessage(
          'Solo puedes interactuar con las casillas doradas de invocación o "Guardar Ficha".',
          '#fbbf24'
        );
      }
      return;
    }

    if (p.hechizoEnEspera) {
      p.triggerBattleMessage(
        'Selecciona una ficha objetivo en el tablero o pulsa CANCELAR HECHIZO.',
        '#f87171'
      );
      gameAudio.playErrorBuzz();
      return;
    }

    const clickedRune = p.specialRunes.find((r) => r.hexId === hexId);
    if (clickedRune) {
      gameAudio.playCrispClick();
      p.triggerBattleMessage(
        `${clickedRune.symbol} ${clickedRune.title}: ${clickedRune.desc}`,
        clickedRune.emissive
      );
      p.spawnFloatingText(
        `${clickedRune.symbol} ${clickedRune.title.split(' ')[0]}`,
        hexId,
        clickedRune.emissive
      );
    }

    const activeSelectedId = p.selectedUnitIdRef.current;
    if (activeSelectedId && p.cellMovRef.current.includes(hexId)) {
      const liveUnits = p.unitsRef.current.length > 0 ? p.unitsRef.current : p.units;
      const movingUnit = liveUnits.find((u) => u.id === activeSelectedId);
      clearSelection();
      if (!movingUnit || movingUnit.yaSeMovio || movingUnit.isFrozen) {
        return;
      }

      gameAudio.playConfirmSelect();
      p.setLastPlayerMoveAction({
        unitId: activeSelectedId,
        fromHex: movingUnit.posicion,
        toHex: hexId,
      });

      p.updateUnitsSync((prev) =>
        prev.map((u) => (u.id === activeSelectedId ? { ...u, posicion: hexId, yaSeMovio: true } : u))
      );
      p.spawnFloatingText(`👟 ${movingUnit.nombre}`, hexId, '#38bdf8');
      p.triggerBattleMessage(
        `👟 Has movido a ${movingUnit.nombre}. (¡Puedes pulsar Deshacer si fue un error!)`,
        '#38bdf8'
      );
      checkTutorialStepProgression('MOVE');
    } else if (activeSelectedId && !p.cellMovRef.current.includes(hexId)) {
      const liveUnits = p.unitsRef.current;
      const selectedU = liveUnits.find((u) => u.id === activeSelectedId);
      const rivalGravityMasters = liveUnits.filter(
        (u) => u.dueño !== p.jugadorActivoRef.current && u.esMaestra && (u.gravityTurns || 0) > 0
      );
      const blockedByGravity =
        selectedU &&
        getHexDistance(selectedU.posicion, hexId) <= 3 &&
        rivalGravityMasters.some((gm) => getHexDistance(gm.posicion, hexId) === 1);

      if (blockedByGravity) {
        gameAudio.playErrorBuzz();
        p.triggerBattleMessage(
          '🌌 ¡El campo de Gravedad bloquea el acceso a las casillas adyacentes al Soberano rival!',
          '#818cf8'
        );
      } else {
        gameAudio.playCrispClick();
      }
      clearSelection();
    }
  });

  const executeAITurn = () => {
    runAiTurn({
      isAiRunningRef: p.isAiRunningRef,
      jugadorActivoRef: p.jugadorActivoRef,
      setJugadorActivo: p.setJugadorActivo,
      setCombatLock: p.setCombatLock,
      unitsRef: p.unitsRef,
      updateUnitsSync: p.updateUnitsSync,
      manaRef: p.manaRef,
      setMana: p.setMana,
      currentAiTacticRef,
      currentAiSpellsRef,
      aiDrawPileRef: p.aiDrawPileRef,
      aiDrawPile: p.aiDrawPile,
      setAiDrawPile: p.setAiDrawPile,
      aiUsedPileRef: p.aiUsedPileRef,
      aiUsedPile: p.aiUsedPile,
      setAiUsedPile: p.setAiUsedPile,
      activeCampaignIndex: p.activeCampaignIndex,
      nextCampaignRandom: p.nextCampaignRandom,
      rollDieWithCampaignRng: p.rollDieWithCampaignRng,
      specialRunes: p.specialRunes,
      cityTimeOfDay: p.cityTimeOfDay,
      aiTimeoutsRef: p.aiTimeoutsRef,
      setAscendedCutscene: p.setAscendedCutscene,
      registerAscendedCutsceneCloseCallback: p.registerAscendedCutsceneCloseCallback,
      fichasRef: p.fichasRef,
      setFichas: p.setFichas,
      aiBankedCrestsRef: p.aiBankedCrestsRef,
      setDadosLanzados: p.setDadosLanzados,
      setResultadoDados: p.setResultadoDados,
      spawnFloatingText: p.spawnFloatingText,
      triggerSpellVFX: p.triggerSpellVFX,
      triggerBattleMessage: p.triggerBattleMessage,
      handleMasterDefeated,
      cancelInvocation: p.cancelInvocation,
      clearSelection,
      refreshUnitsForNextTurn,
      onRecordCombatStats: p.recordBattleCombatStat,
    });
  };

  const passTurn = useStableCallback(() => {
    if (
      p.gameStatusRef.current !== 'PLAYING' ||
      p.isAiRunningRef.current ||
      p.isCombatActionLockedRef.current
    ) {
      return;
    }

    p.setAscendedCutscene(null);
    p.setLastPlayerMoveAction(null);
    p.cancelInvocation();
    clearSelection();
    p.setHechizoEnEspera(null);
    p.setModalEscalera(null);
    p.setDadosLanzados(false);
    p.setResultadoDados([]);
    p.setCombatLock(true);

    const currentP = p.jugadorActivoRef.current;

    let currentUnitsForTurn = p.unitsRef.current.length > 0 ? p.unitsRef.current : p.units;
    if (p.specialRunes.length > 0) {
      let gainedManaCount = 0;
      currentUnitsForTurn = currentUnitsForTurn.map((u) => {
        if (u.dueño === currentP) {
          const runeOnHex = p.specialRunes.find((r) => r.hexId === u.posicion);
          if (runeOnHex) {
            if (runeOnHex.type === 'LAVA') {
              const burnedHp = Math.max(1, u.hpActual - 1);
              p.spawnFloatingText('🔥 LAVA (-1 HP / +2 ATK)', u.posicion, '#f97316');
              p.triggerBattleMessage(
                `🔥 ${u.nombre} se impregna de Lava: -1 HP de quemadura pero +2 ATK en su próximo golpe.`,
                '#f97316'
              );
              return {
                ...u,
                hpActual: burnedHp,
                bonusDamageNextTurn: (u.bonusDamageNextTurn || 0) + 2,
              };
            } else if (runeOnHex.type === 'HEAL') {
              const healedHp = Math.min(u.hpMax, u.hpActual + 2);
              p.spawnFloatingText('💧 MANANTIAL (+2 HP)', u.posicion, '#10b981');
              p.triggerBattleMessage(
                `💧 Fuente de Manantial: ${u.nombre} recupera +2 HP.`,
                '#10b981'
              );
              return { ...u, hpActual: healedHp };
            } else if (runeOnHex.type === 'MANA') {
              gainedManaCount += 1;
              p.spawnFloatingText('⚡ MANÁ CÓSMICO (+1M)', u.posicion, '#38bdf8');
              p.triggerBattleMessage(
                `⚡ Runa Cósmica: Otorga +1 Maná adicional al Invocador.`,
                '#38bdf8'
              );
            }
          }
        }
        return u;
      });

      if (gainedManaCount > 0) {
        const playerKey = `J${currentP}` as 'J1' | 'J2';
        const nextMana = p.updateManaSync((m) => ({
          ...m,
          [playerKey]: Math.min(10, m[playerKey] + gainedManaCount),
        }));
        if (currentP === 1 && nextMana.J1 >= 10) {
          p.syncAchievementsNow({ manaJ1: nextMana.J1 });
        }
      }
    }

    const nextPlayer: 1 | 2 = currentP === 1 ? 2 : 1;
    p.jugadorActivoRef.current = nextPlayer;
    p.setJugadorActivo(nextPlayer);

    let refreshedUnits = refreshUnitsForNextTurn(currentUnitsForTurn, nextPlayer);
    const hasSerenityForNext = refreshedUnits.some(
      (u) => u.dueño === nextPlayer && hasSerenityRegenOrb(u.equippedOrbs || u.orbs)
    );
    const nextMaster = refreshedUnits.find((u) => u.dueño === nextPlayer && u.esMaestra);
    const masterHaloRegen = getUnitSovereignPassives(nextMaster).masterRegenPerTurn;
    const totalRegen = (hasSerenityForNext ? 1 : 0) + masterHaloRegen;
    if (totalRegen > 0) {
      refreshedUnits = refreshedUnits.map((u) => {
        if (u.dueño === nextPlayer && u.esMaestra && u.hpActual < u.hpMax) {
          p.spawnFloatingText(`💚 REGENERACIÓN (+${totalRegen} HP)`, u.posicion, '#34d399');
          return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + totalRegen) };
        }
        return u;
      });
    }
    p.updateUnitsSync(refreshedUnits);

    p.triggerBattleMessage(`TURNO JUGADOR ${nextPlayer}`, nextPlayer === 1 ? '#38bdf8' : '#f43f5e');

    if (nextPlayer === 2) {
      p.scheduleCombatFxTimeout(() => {
        executeAITurn();
      }, 800);
    } else {
      p.setCombatLock(false);
    }
  });

  return {
    spellToConfirm,
    setSpellToConfirm,
    selectSpell,
    confirmSpellCast,
    cancelSpellCast,
    clearCombatResolutionTimeouts,
    clearSelection,
    resetCombatSessionState,
    startHouseTutorialCombat,
    checkTutorialStepProgression,
    startCampaignEncounter,
    enterCombat,
    handleMasterDefeated,
    undoLastPlayerMove,
    handleUnitClick,
    handleTileClick,
    passTurn,
  };
}
