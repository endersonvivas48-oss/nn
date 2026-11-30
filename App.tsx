import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  useIsMobile,
  gameAudio,
  GameState,
} from './utils';
import { getConfig } from './constants';
import { usePlayground, usePlaygroundGameLifecycle } from './utils/usePlayground';
import MelancholicMusicPlayer from './MelancholicMusicPlayer';
import {
  disposeCombatBoardAsset,
  disposeCombatTransientResources,
  isCombatEnvironmentLoadSettled,
} from './Game';
import { disposeCityTextures } from './cityTextures';
import { disposeCharacterSpriteResources } from './spriteCharacterRenderer';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { ResidentialHouseData, getHouseSafeExitPos } from './MedievalHouse';
import { CodexView } from './CodexView';
import { GrimoireView } from './GrimoireView';
import { ColiseumDifficultyModal } from './ColiseumDifficultyModal';
import { ColiseumContainer } from './ColiseumContainer';
import { WorkshopView } from './WorkshopView';
import { ForgeContainer } from './ForgeContainer';
import { CampaignSelectorModal } from './CampaignSelectorModal';
import { CampaignLoadingScreen } from './CampaignLoadingScreen';
import { isCityEnvironmentLoadSettled, disposeUnusedCityAssets } from './cityEnvironmentPreloader';
import { CombatPreloaderScreen } from './CombatPreloaderScreen';
import { createInitialMasters } from './useCombatController';
import { CombatArenaView } from './CombatArenaView';
import { CampaignHubContainer } from './CampaignHubContainer';
import { ShopContainer } from './ShopContainer';
import { TitleView } from './TitleView';
import { BankedCrestItem, ColiseumDifficulty } from './types';
import { GladiatorDuelModal } from './GladiatorDuelModal';
import { MasterPieceModal } from './MasterPieceModal';
import { LevelUpChoiceModal } from './LevelUpChoiceModal';
import { NewCampaignModal } from './NewCampaignModal';
import { DiskCacheModal } from './DiskCacheModal';
import { UniversalAssetCache } from './UniversalAssetCache';
import { ErrorBoundary } from './ErrorBoundary';
import { INITIAL_TIERED_ACHIEVEMENTS } from './AchievementsModal';
import { AchievementsManager } from './AchievementsManager';
import { TavernInteriorView } from './TavernInteriorView';
import { WorkshopInteriorView } from './WorkshopInteriorView';
import { HouseInteriorView } from './HouseInteriorView';
import { BattleEndOverlays } from './BattleEndOverlays';
import { CityContainer } from './CityContainer';
import { ConfirmationModals } from './ConfirmationModals';
import { SecondaryModals, InspectedCreatureData } from './SecondaryModals';
import { CampaignProgressData } from './playerPersistenceStore';
import {
  CATALOG_CREATURES_J1,
  CATALOG_GRIMOIRE_SPELLS,
  calculateCreatureStats,
} from './gameCatalogData';
import { GameMenuModal } from './GameMenuModal';
import { StatsModal } from './StatsModal';
import {
  getTodayDateKey,
  getOrRotateDailyContracts,
  MASTER_CONTRACTS_POOL,
} from './dailyContractSystem';
import {
  MAIN_RAW_BASE,
  MAIN_CDN_BASE,
  FullscreenCodexBackground,
  FullscreenLibroBackground,
  FullscreenGameLogo,
  FullscreenWorkshopBackground,
  FullscreenMenuBackground,
  buildCampaignLoadingMeta,
} from './ScreenBackgrounds';
import { useAppDisplayControls } from './useAppDisplayControls';
import { UiNavigationProvider, useUiNavigation } from './UiNavigationContext';
import { CampaignPlayerProvider, useCampaignPlayer } from './CampaignPlayerContext';
import { CombatSessionProvider, useCombatSession } from './CombatSessionContext';
import {
  createInitialForgeInventory,
  createDefaultDeckPresets,
  createInitialCampaignRng,
  createInitialCampaignsProgress,
  generateNewCampaignDeck,
  CampaignExecutionStatus,
} from './useCampaignPersistence';
import { useDiceAndSummoning } from './useDiceAndSummoning';
import { INITIAL_BATTLE_COMBAT_STATS } from './classicAchievementsData';
import { getResolvedBuildingSafeExitPos } from './cityLayoutStore';
import {
  PortraitOrientationOverlay,
  SplashScreenOverlay,
  AscendedCutsceneOverlay,
  DevTestingPanel,
  GlobalBattleToastSlot,
} from './AppOverlaysAndNotifications';
import { BattleFeedbackProvider } from './BattleFeedbackContext';
import { useStableCallback } from './useStableCallback';
import { useGameAudioAndClock } from './useGameAudioAndClock';
import { useAppKeyboardShortcuts } from './useAppKeyboardShortcuts';
import {
  useCombatFlow,
  getTournamentRosterForCampaign,
} from './useCombatFlow';

if (typeof window !== 'undefined' && window.parent) {
  try {
    window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
  } catch (_) {}
}

export type { BattleRewardModalData } from './types';

export default function App() {
  return (
    <BattleFeedbackProvider>
      <UiNavigationProvider>
        <CampaignPlayerProvider>
          <CombatSessionProvider>
            <AppContent />
          </CombatSessionProvider>
        </CampaignPlayerProvider>
      </UiNavigationProvider>
    </BattleFeedbackProvider>
  );
}

function AppContent() {
  const {
    currentScreen,
    setCurrentScreen,
    currentScreenRef,
    isTopHudVisible,
    setIsTopHudVisible,
    descFontSize,
    setDescFontSize,
    titleSelectedIndex,
    setTitleSelectedIndex,
    isMusicMuted,
    setIsMusicMuted,
    musicVolume,
    setMusicVolume,
    isSfxMuted,
    setIsSfxMuted,
    previousScreenBeforeShop,
    setPreviousScreenBeforeShop,
    previousScreenBeforeWorkshop,
    setPreviousScreenBeforeWorkshop,
    previousScreenBeforeSpellbook,
    setPreviousScreenBeforeSpellbook,
    previousScreenBeforeForge,
    setPreviousScreenBeforeForge,
    isCampaignLoadingActive,
    setIsCampaignLoadingActive,
    isCityModelsReady,
    setIsCityModelsReady,
    isCitySceneReady,
    setIsCitySceneReady,
    citySceneError,
    setCitySceneError,
    citySceneRetryKey,
    setCitySceneRetryKey,
    loadingCampaignMeta,
    setLoadingCampaignMeta,
    isCombatLoadingActive,
    setIsCombatLoadingActive,
    isCombatBoardReady,
    setIsCombatBoardReady,
    combatLoadingMeta,
    setCombatLoadingMeta,
    tavernActiveDialogue,
    setTavernActiveDialogue,
    isTavernContractBoardOpen,
    setIsTavernContractBoardOpen,
    isHouseDialogueOpen,
    setIsHouseDialogueOpen,
    shopActiveDialogue,
    setShopActiveDialogue,
    workshopActiveDialogue,
    setWorkshopActiveDialogue,
    coliseumActiveDialogue,
    setColiseumActiveDialogue,
    currentVisitedHouse,
    setCurrentVisitedHouse,
    cityCameraAngle,
    setCityCameraAngle,
    cityZoomLevel,
    setCityZoomLevel,
    isCityEditorOpen,
    setIsCityEditorOpen,
    cityEditorSelectedEntity,
    setCityEditorSelectedEntity,
    cityEditorMoveOnFloorClick,
    setCityEditorMoveOnFloorClick,
    cityEditorSnapToGrid,
    setCityEditorSnapToGrid,
    cityEditorShowAllSections,
    setCityEditorShowAllSections,
    lastCityPlayerPos,
    setLastCityPlayerPos,
    activeCityDialogue,
    setActiveCityDialogue,
    clearInteriorDialogues,
    isGameMenuOpen,
    setIsGameMenuOpen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    isCampaignSelectorOpen,
    setIsCampaignSelectorOpen,
    showExitConfirmModal,
    setShowExitConfirmModal,
    showReturnTitleConfirmModal,
    setShowReturnTitleConfirmModal,
    showResetConfirmModal,
    setShowResetConfirmModal,
    isCodexOpen,
    setIsCodexOpen,
    showDevPanel,
    setShowDevPanel,
    showNameModal,
    setShowNameModal,
    secretCodeActivatedModal,
    setSecretCodeActivatedModal,
    isTrophyModalOpen,
    setIsTrophyModalOpen,
    isTieredModalOpen,
    setIsTieredModalOpen,
    isColiseumDifficultyModalOpen,
    setIsColiseumDifficultyModalOpen,
    isMasterPieceModalOpen,
    setIsMasterPieceModalOpen,
    isAssetDownloaderOpen,
    setIsAssetDownloaderOpen,
    isGladiatorDuelModalOpen,
    setIsGladiatorDuelModalOpen,
    deckFullModal,
    setDeckFullModal,
    showRetireConfirm,
    setShowRetireConfirm,
    isStatsModalOpen,
    setIsStatsModalOpen,
    showDefeatResultModal,
    setShowDefeatResultModal,
    showDrawResultModal,
    setShowDrawResultModal,
    showSecretUnlockModal,
    setShowSecretUnlockModal,
    showColiseumUnlockedHub,
    setShowColiseumUnlockedHub,
  } = useUiNavigation();

  const { sdk } = usePlayground();
  const isMobile = useIsMobile();

  const {
    isAppMountedRef,
    tutorialCompletionModal,
    setTutorialCompletionModal,
    isTutorialBattleActiveRef,
    activeHouseTutorial,
    setActiveHouseTutorial,
    activeHouseTutorialRef,
    tutorialCurrentStep,
    setTutorialCurrentStep,
    tutorialSavedEquippedSpellsRef,
    setCombatLog,
    triggerHapticFeedback,
    triggerBattleMessage,
    isCombatActionLocked,
    isCombatActionLockedRef,
    setCombatLock,
    units,
    setUnits,
    unitsRef,
    updateUnitsSync,
    playerKingTookDamageRef,
    fichas,
    setFichas,
    fichasRef,
    mana,
    setMana,
    manaRef,
    updateManaSync,
    jugadorActivo,
    setJugadorActivo,
    jugadorActivoRef,
    isAiRunningRef,
    isSurvivalMode,
    setIsSurvivalMode,
    isSurvivalModeRef,
    survivalOriginScreen,
    setSurvivalOriginScreen,
    combatOriginScreenRef,
    survivalDifficulty,
    setSurvivalDifficulty,
    survivalDifficultyRef,
    lastPlayedSurvivalDifficultyRef,
    survivalWave,
    setSurvivalWave,
    survivalWaveRef,
    isGladiatorDuelMode,
    setIsGladiatorDuelMode,
    gladiatorDuelRival,
    setGladiatorDuelRival,
    gladiatorDuelHandicap,
    setGladiatorDuelHandicap,
    justCrownedChampion,
    setJustCrownedChampion,
    activeTournamentContender,
    setActiveTournamentContender,
    pendingTournamentContender,
    setPendingTournamentContender,
    activeAlleyOpponent,
    setActiveAlleyOpponent,
    activeAlleyOpponentRef,
    lastPlayerMoveAction,
    setLastPlayerMoveAction,
    selectedUnitId,
    setSelectedUnitId,
    selectedUnitIdRef,
    cellMov,
    setCellMov,
    cellMovRef,
    cellAtq,
    setCellAtq,
    cellAtqRef,
    specialRunes,
    setSpecialRunes,
    hechizoEnEspera,
    setHechizoEnEspera,
    battleCombatStats,
    setBattleCombatStats,
    battleCombatStatsRef,
    recordBattleCombatStat,
    floatingTexts,
    setFloatingTexts,
    spellVFXList,
    setSpellVFXList,
    emergentGladiatorBark,
    setEmergentGladiatorBark,
    hasTriggeredGladiatorBarkRef,
    currentOpponentId,
    setCurrentOpponentId,
    lastChallengedNpcCoordRef,
    aiTimeoutsRef,
    clearAiTimeouts,
    clearCombatFxTimeouts,
    scheduleCombatFxTimeout,
    spawnFloatingText,
    triggerSpellVFX,
  } = useCombatSession();

  const {
    isPortrait,
    dismissPortraitOverlay,
    isFullscreen,
    toggleAppFullscreen,
  } = useAppDisplayControls(isMobile, isAppMountedRef);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: 0,
    level: 1,
  });
  const gameStatusRef = useRef<GameState['status']>(gameState.status);
  gameStatusRef.current = gameState.status;
  const syncGameStatus = useCallback((nextStatus: GameState['status']) => {
    gameStatusRef.current = nextStatus;
    setGameState((prev) => (prev.status === nextStatus ? prev : { ...prev, status: nextStatus }));
  }, []);
  const victoryHandledRef = useRef<boolean>(false);
  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      if (!hasAutoplayed.current) {
        hasAutoplayed.current = true;
        setCurrentScreen('CITY_EXPLORATION');
        gameStatusRef.current = 'PLAYING';
        setGameState((prev) => ({ ...prev, status: 'PLAYING', score: 0, level: 1 }));
      }
      if (sdk && typeof sdk.startGame === 'function') {
        try {
          sdk.startGame();
        } catch (_) {}
      }
      try {
        window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
      } catch (_) {}
    }
  }, [sdk]);

  const prevScreenRef = useRef(currentScreen);
  useEffect(() => {
    const prevScreen = prevScreenRef.current;
    if (prevScreen !== currentScreen) {
      const isMobileClient = isMobileOptimizationTarget();

      if (prevScreen === 'COMBAT' && currentScreen !== 'COMBAT') {
        disposeCombatTransientResources({ disposeBoardGlb: isMobileClient });
      }
      if (prevScreen === 'CITY_EXPLORATION' && currentScreen !== 'CITY_EXPLORATION') {
        disposeCityTextures();
      }
      if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
        UniversalAssetCache.releaseMemory();
        disposeCityTextures();
        disposeCharacterSpriteResources();
        disposeUnusedCityAssets(true);
        disposeCombatTransientResources({ disposeBoardGlb: true });
        disposeCombatBoardAsset(true);
        setIsCityModelsReady(false);
        setIsCitySceneReady(false);
        setCitySceneError(null);
        setIsCombatBoardReady(false);
      }
      prevScreenRef.current = currentScreen;
    }
  }, [currentScreen]);

  const {
    achievements,
    setAchievements,
    setAchievementsInternal,
    tieredAchievements,
    setTieredAchievements,
    setTieredAchievementsInternal,
    tieredAchievementsRef,
    claimingTierKeysRef,
    claimingTrophyIdsRef,
    lockedCampaignAlertModal,
    setLockedCampaignAlertModal,
    nameInput,
    setNameInput,
    assignedSummary,
    setAssignedSummary,
    victoryAchievementModal,
    setVictoryAchievementModal,
    pendingRewardModal,
    setPendingRewardModal,
    lastVictoryGoldReward,
    setLastVictoryGoldReward,
    lastVictoryExpReward,
    setLastVictoryExpReward,
    trophyCategory,
    setTrophyCategory,
    deckIncompleteModal,
    setDeckIncompleteModal,
    restoreTutorialEquippedSpells,
    checkDeckComplete,
    syncSovereignUnlocksNow,
    syncAchievementsNow,
    handleClaimTieredReward,
    handleClaimTrophyReward,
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
    saveProgress,
    executeSaveGame,
    loadSavedProgress,
  } = useCampaignPlayer();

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

  const [inspectedCreature, setInspectedCreature] = useState<InspectedCreatureData | null>(null);
  const showNameModalRef = useRef(showNameModal);
  showNameModalRef.current = showNameModal;
  const pendingPostRewardCityExitRef = useRef<boolean>(false);

  useEffect(() => {
    setGameState((prev) => (prev.level === playerLevel ? prev : { ...prev, level: playerLevel }));
  }, [playerLevel]);

  useEffect(() => {
    if (
      !levelUpChoiceModal &&
      pendingPostRewardCityExitRef.current &&
      !pendingRewardModal &&
      !showColiseumUnlockedHub &&
      !victoryAchievementModal
    ) {
      pendingPostRewardCityExitRef.current = false;
      setLastVictoryGoldReward(null);
      setLastVictoryExpReward(null);
      setCurrentScreen('CITY_EXPLORATION');
      syncGameStatus('START');
    }
  }, [
    levelUpChoiceModal,
    pendingRewardModal,
    showColiseumUnlockedHub,
    victoryAchievementModal,
  ]);

  const statsTitansAwakenedRef = useRef<number>(statsTitansAwakened);
  statsTitansAwakenedRef.current = statsTitansAwakened;

  useEffect(() => {
    if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
      return;
    }
    if (isTutorialBattleActiveRef.current) {
      syncSovereignUnlocksNow();
      return;
    }
    syncAchievementsNow();
    syncSovereignUnlocksNow();
  }, [
    currentScreen,
    completedHouseTutorials,
    defeatedAlleyOpponents,
    campaignsProgress,
    playerDeck,
    maxSpellSlots,
    unlockedSpells,
    survivalHighScore,
    survivalHighScoresByDifficulty,
    statsTitansAwakened,
    orbBank,
    masterCustomization,
    forgeInventory,
    statsWon,
    forgeMasteryLevel,
    fichas.J1,
    syncAchievementsNow,
    syncSovereignUnlocksNow,
  ]);

  const checkTutorialStepProgressionRef = useRef<(actionDone: any) => void>(() => {});

  const diceAndSummoning = useDiceAndSummoning({
    playerName,
    activeCampaignIndex,
    nextCampaignRandom,
    rollDieWithCampaignRng,
    playerDeck,
    playerDeckRef,
    units,
    unitsRef,
    fichas,
    setFichas,
    fichasRef,
    manaRef,
    updateManaSync,
    jugadorActivoRef,
    isCombatActionLockedRef,
    isAiRunningRef,
    setCombatLock,
    activeHouseTutorial,
    activeHouseTutorialRef,
    checkTutorialStepProgression: (action) => checkTutorialStepProgressionRef.current(action),
    syncAchievementsNow,
    triggerBattleMessage,
    triggerHapticFeedback,
    spawnFloatingText,
    currentScreen,
    gameStatus: gameState.status,
    showDefeatResultModal,
    showDrawResultModal,
    hasBlockingRewardModal: Boolean(
      pendingRewardModal || victoryAchievementModal || tutorialCompletionModal
    ),
  });

  const {
    setDrawPile,
    drawPileRef,
    setUsedPile,
    usedPileRef,
    aiDrawPile,
    setAiDrawPile,
    aiDrawPileRef,
    aiUsedPile,
    setAiUsedPile,
    aiUsedPileRef,
    dadosLanzados,
    setDadosLanzados,
    rollingDiceAnimation,
    resultadoDados,
    setResultadoDados,
    cellInv,
    setCellInv,
    cellInvRef,
    invocacionPendiente,
    setInvocacionPendiente,
    invocacionPendienteRef,
    nivelPendiente,
    nivelPendienteRef,
    setNivelPendiente,
    maestriaPendiente,
    maestriaPendienteRef,
    setMaestriaPendiente,
    modalEleccionDoble,
    setModalEleccionDoble,
    modalEleccionDobleRef,
    modalEscalera,
    setModalEscalera,
    modalEscaleraRef,
    modalLimiteCriaturas,
    setModalLimiteCriaturas,
    modalLimiteCriaturasRef,
    ascendedCutscene,
    setAscendedCutscene,
    registerAscendedCutsceneCloseCallback,
    setBankedCrestsJ1,
    bankedCrestsJ1Ref,
    aiBankedCrestsRef,
    selectBankedCrestModal,
    setSelectBankedCrestModal,
    isBankedSummonPending,
    setIsBankedSummonPending,
    pendingBankedCrestRef,
    esTransmutacionDirecta,
    pendingSummonOrbsRef,
    catalystBonusesRef,
    clearRollDiceTimeout,
    markInvocationZones,
    rollTurnDice,
    bankLevelCrest,
    cancelInvocation,
    handleChooseInvocar,
    handleChooseGuardar,
    summonBankedCrest,
    executeSummonFromBank,
    summonWithMana,
    resetDiceAndSummonState,
  } = diceAndSummoning;

  const { cityTimeOfDay, isMusicPlaying, resolvedBgmUrl } = useGameAudioAndClock({
    currentScreen,
    gameStatus: gameState.status,
    isCampaignLoadingActive,
    isCombatLoadingActive,
    activeCampaignIndex,
    campaignPhase,
    tournamentRound,
    isSurvivalMode,
    survivalWave,
    isGladiatorDuelMode,
    gladiatorDuelHandicap,
    isMusicMuted,
    setIsMusicMuted,
    setIsSfxMuted,
    syncDailyContractsForToday,
  });

  const combatFlow = useCombatFlow({
    sdk,
    currentScreen,
    currentScreenRef,
    setCurrentScreen,
    setGameState,
    gameStatusRef,
    victoryHandledRef,
    cityTimeOfDay,
    setLastCityPlayerPos,
    currentVisitedHouse,
    activeHouseTutorial,
    setActiveHouseTutorial,
    tutorialCurrentStep,
    setTutorialCurrentStep,
    isTutorialBattleActiveRef,
    tutorialSavedEquippedSpellsRef,
    restoreTutorialEquippedSpells,
    setTutorialCompletionModal,
    units,
    setUnits,
    unitsRef,
    updateUnitsSync,
    playerKingTookDamageRef,
    fichas,
    setFichas,
    fichasRef,
    manaRef,
    setMana,
    updateManaSync,
    jugadorActivoRef,
    setJugadorActivo,
    isAiRunningRef,
    isCombatActionLockedRef,
    setCombatLock,
    isSurvivalMode,
    setIsSurvivalMode,
    survivalOriginScreen,
    combatOriginScreenRef,
    survivalDifficulty,
    setSurvivalDifficulty,
    lastPlayedSurvivalDifficultyRef,
    survivalWave,
    setSurvivalWave,
    isGladiatorDuelMode,
    setIsGladiatorDuelMode,
    gladiatorDuelRival,
    setGladiatorDuelRival,
    gladiatorDuelHandicap,
    setGladiatorDuelHandicap,
    justCrownedChampion,
    setJustCrownedChampion,
    activeTournamentContender,
    setActiveTournamentContender,
    pendingTournamentContender,
    setPendingTournamentContender,
    activeAlleyOpponent,
    setActiveAlleyOpponent,
    activeAlleyOpponentRef,
    currentOpponentId,
    setCurrentOpponentId,
    lastChallengedNpcCoordRef,
    playerDeck,
    setPlayerDeck,
    playerDeckRef,
    orbBank,
    setOrbBank,
    orbBankRef,
    playerName,
    playerGold,
    setPlayerGold,
    playerExp,
    setPlayerExp,
    playerLevel,
    setPlayerLevel,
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
    unlockedSpells,
    setUnlockedSpells,
    unlockedSpellsRef,
    maxSpellSlots,
    setMaxSpellSlots,
    maxSpellSlotsRef,
    equippedSpells,
    setEquippedSpells,
    forgeInventory,
    setForgeInventory,
    forgeInventoryRef,
    forgeMasteryLevel,
    setForgeMasteryLevel,
    forgeMasteryLevelRef,
    forgeMasteryExp,
    setForgeMasteryExp,
    forgeTotalAttempts,
    setForgeTotalAttempts,
    forgeTotalSuccesses,
    setForgeTotalSuccesses,
    deckPresets,
    setDeckPresets,
    activeDeckPresetIndex,
    setActiveDeckPresetIndex,
    activeCampaignIndex,
    unlockedCampaigns,
    setUnlockedCampaigns,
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
    defeatedTournamentContenders,
    setDefeatedTournamentContenders,
    campaign1LossCount,
    setCampaign1LossCount,
    tournamentSavedSnapshot,
    setTournamentSavedSnapshot,
    statsWon,
    setStatsWon,
    statsWonRef,
    setStatsCampaignLosses,
    setStatsColiseumLosses,
    statsMinionsSummoned,
    setStatsMinionsSummoned,
    statsTitansAwakened,
    setStatsTitansAwakened,
    statsTitansAwakenedRef,
    survivalHighScore,
    setSurvivalHighScore,
    survivalHighScoreRef,
    survivalHighScoresByDifficultyRef,
    setSurvivalHighScoresByDifficulty,
    statsColiseumLosses,
    completedHouseTutorials,
    setCompletedHouseTutorials,
    completedHouseTutorialsRef,
    dailyContracts,
    dailyContractsRef,
    setDailyContracts,
    setDailyContractsInternal,
    achievements,
    setAchievements,
    setAchievementsInternal,
    tieredAchievements,
    setTieredAchievements,
    tieredAchievementsRef,
    claimingTierKeysRef,
    claimingTrophyIdsRef,
    applyHeroExpAndComputeLevelUps,
    enqueueLevelUps,
    setPendingLevelUpQueue,
    setLevelUpChoiceModal,
    syncSovereignUnlocksNow,
    syncAchievementsNow,
    checkDeckComplete,
    setIsCombatBoardReady,
    setIsCombatLoadingActive,
    setCombatLoadingMeta,
    setVictoryAchievementModal,
    setPendingRewardModal,
    setLastVictoryGoldReward,
    setLastVictoryExpReward,
    setShowColiseumUnlockedHub,
    setShowSecretUnlockModal,
    setShowDefeatResultModal,
    setShowDrawResultModal,
    setShowRetireConfirm,
    lastPlayerMoveAction,
    setLastPlayerMoveAction,
    selectedUnitIdRef,
    setSelectedUnitId,
    cellMovRef,
    setCellMov,
    cellAtqRef,
    setCellAtq,
    specialRunes,
    setSpecialRunes,
    hechizoEnEspera,
    setHechizoEnEspera,
    battleCombatStatsRef,
    setBattleCombatStats,
    recordBattleCombatStat,
    emergentGladiatorBark,
    setEmergentGladiatorBark,
    hasTriggeredGladiatorBarkRef,
    aiTimeoutsRef,
    clearAiTimeouts,
    clearCombatFxTimeouts,
    scheduleCombatFxTimeout,
    triggerHapticFeedback,
    triggerBattleMessage,
    setCombatLog,
    spawnFloatingText,
    triggerSpellVFX,
    setDrawPile,
    drawPileRef,
    setUsedPile,
    usedPileRef,
    aiDrawPile,
    setAiDrawPile,
    aiDrawPileRef,
    aiUsedPile,
    setAiUsedPile,
    aiUsedPileRef,
    setDadosLanzados,
    setResultadoDados,
    cellInvRef,
    setCellInv,
    invocacionPendienteRef,
    setInvocacionPendiente,
    nivelPendiente,
    nivelPendienteRef,
    maestriaPendiente,
    maestriaPendienteRef,
    setModalEleccionDoble,
    setModalEscalera,
    setModalLimiteCriaturas,
    setAscendedCutscene,
    registerAscendedCutsceneCloseCallback,
    setBankedCrestsJ1,
    bankedCrestsJ1Ref,
    aiBankedCrestsRef,
    setSelectBankedCrestModal,
    pendingBankedCrestRef,
    setIsBankedSummonPending,
    pendingSummonOrbsRef,
    catalystBonusesRef,
    clearRollDiceTimeout,
    cancelInvocation,
    resetDiceAndSummonState,
    checkTutorialStepProgressionRef,
    initialBattleCombatStats: INITIAL_BATTLE_COMBAT_STATS,
  });

  const {
    spellToConfirm,
    setSpellToConfirm,
    selectSpell,
    confirmSpellCast,
    cancelSpellCast,
    clearCombatResolutionTimeouts,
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
  } = combatFlow;

  const handleSafeExitCombatToHub = useStableCallback(() => {
    resetCombatSessionState();
    setFloatingTexts([]);
    setSpellVFXList([]);
    pendingPostRewardCityExitRef.current = false;
    setPendingRewardModal(null);
    setTutorialCompletionModal(null);
    setVictoryAchievementModal(null);
    setShowColiseumUnlockedHub(false);
    setShowSecretUnlockModal(false);
    setPendingLevelUpQueue([]);
    setLevelUpChoiceModal(null);
    setIsCombatLoadingActive(false);
    setIsSurvivalMode(false);
    setIsGladiatorDuelMode(false);
    setGladiatorDuelRival(null);
    setActiveHouseTutorial(null);
    isTutorialBattleActiveRef.current = false;
    restoreTutorialEquippedSpells();
    setCurrentScreen('CAMPAIGN_HUB');
    syncGameStatus('START');
  });

  const handleOpenGameMenuModal = useCallback(() => setIsGameMenuOpen(true), []);
  const handleCloseBankedCrestModal = useCallback(
    () => setSelectBankedCrestModal(null),
    [setSelectBankedCrestModal]
  );
  const handleCloseModalLimiteCriaturas = useCallback(() => {}, []);
  const handleCloseRetireConfirm = useCallback(() => setShowRetireConfirm(false), []);
  const handleExecuteRetire = useStableCallback(() => {
    setShowRetireConfirm(false);
    handleMasterDefeated(2);
  });
  const handleCloseModalEleccionDoble = useCallback(
    () => cancelInvocation(),
    [cancelInvocation]
  );
  const handleCloseModalEscalera = useCallback(
    () => setModalEscalera(null),
    [setModalEscalera]
  );
  const handleCombatRetireClick = useStableCallback(() => {
    if (
      !activeHouseTutorial &&
      !activeAlleyOpponentRef.current &&
      campaignPhase === 'TOURNAMENT' &&
      !isSurvivalMode &&
      !isGladiatorDuelMode
    ) {
      triggerBattleMessage('¡NO PUEDES RETIRARTE DEL GRAN TORNEO!', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playCrispClick();
    setShowRetireConfirm(true);
  });
  const handleBankCrestFromLimit = useStableCallback((lvl: number) => {
    if (!modalLimiteCriaturasRef.current) return;
    const limitSnapshot = modalLimiteCriaturasRef.current;
    setModalLimiteCriaturas(null);
    if (lvl > 0 && lvl < 7) {
      const maestriaVal = limitSnapshot.maestria || 1;
      const stats = calculateCreatureStats(lvl, maestriaVal);
      const catalogEntry = CATALOG_CREATURES_J1.find((c) => c.nivel === lvl);
      const creatureTitle = catalogEntry ? catalogEntry.nombre : `Guardián L${lvl}`;
      const newBankedItem: BankedCrestItem = {
        id: 'bcrest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        level: lvl,
        maestria: maestriaVal,
        rangoNombre: stats.rangoNombre,
        orbs: [...pendingSummonOrbsRef.current],
        name: creatureTitle,
        catalystHp: catalystBonusesRef.current.hp,
        catalystAtk: catalystBonusesRef.current.atk,
      };
      bankedCrestsJ1Ref.current = [...bankedCrestsJ1Ref.current, newBankedItem];
      setBankedCrestsJ1(bankedCrestsJ1Ref.current);
      const nextFichasState = {
        ...fichasRef.current,
        J1: {
          ...fichasRef.current.J1,
          [lvl]: (fichasRef.current.J1[lvl] || 0) + 1,
        },
      };
      fichasRef.current = nextFichasState;
      setFichas(nextFichasState);
      const nextBankedCount: number = Object.values(nextFichasState.J1).reduce<number>(
        (acc, c) => acc + (typeof c === 'number' ? c : 0),
        0
      );
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 3),
      }));
      if (nextBankedCount >= 5 || nextMana.J1 >= 10) {
        syncAchievementsNow({
          totalBankedCount: nextBankedCount,
          manaJ1: nextMana.J1,
        });
      }
      triggerBattleMessage(`Ficha Lv.${lvl} guardada en tu reserva (+3 Maná)`, '#10b981');
    } else {
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 3),
      }));
      if (nextMana.J1 >= 10) {
        syncAchievementsNow({ manaJ1: nextMana.J1 });
      }
      triggerBattleMessage(`¡Poder del Titán canalizado (+3 Maná)!`, '#fbbf24');
    }
    gameAudio.playCoinPickup();
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });
  const handleConvertCrestToMana = useStableCallback(() => {
    if (!modalLimiteCriaturasRef.current) return;
    setModalLimiteCriaturas(null);
    const nextMana = updateManaSync((prev) => ({
      ...prev,
      J1: Math.min(10, prev.J1 + 3),
    }));
    if (nextMana.J1 >= 10) {
      syncAchievementsNow({ manaJ1: nextMana.J1 });
    }
    gameAudio.playPowerupChime();
    triggerBattleMessage(`¡Tirada convertida en +3 Maná Astral!`, '#38bdf8');
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });
  const handleChooseLadderBuff = useStableCallback((choice: 'HP' | 'MANA' | 'ATK') => {
    if (!modalEscaleraRef.current) return;
    setModalEscalera(null);
    const liveUnits = unitsRef.current.length > 0 ? unitsRef.current : units;
    const king = liveUnits.find((u) => u.dueño === 1 && u.esMaestra);
    if (choice === 'HP') {
      if (king) spawnFloatingText('💧 +3 HP & 🛡️ ESCUDO', king.posicion, '#10b981');
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.dueño === 1 && u.esMaestra) {
            const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
            return {
              ...u,
              hpActual: Math.min(u.hpMax, u.hpActual + 3),
              hasShield: true,
              shieldCharges: nextCharges,
            };
          }
          return u;
        })
      );
      gameAudio.playPowerupChime();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '🛡️ ¡BÁLSAMO REAL! El Soberano recupera +3 HP y activa Escudo Arcano.',
        '#10b981'
      );
    } else if (choice === 'MANA') {
      if (king) spawnFloatingText('⚡ +2 MANÁ', king.posicion, '#38bdf8');
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        J1: Math.min(10, prev.J1 + 2),
      }));
      if (nextMana.J1 >= 10) {
        syncAchievementsNow({ manaJ1: nextMana.J1 });
      }
      gameAudio.playCoinPickup();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '⚡ ¡SOBRECARGA ARCANA! Has obtenido +2 de Maná inmediato.',
        '#38bdf8'
      );
    } else if (choice === 'ATK') {
      const updatedUnits = updateUnitsSync((prev) =>
        prev.map((u) => (u.dueño === 1 ? { ...u, daño: u.daño + 1 } : u))
      );
      updatedUnits
        .filter((u) => u.dueño === 1)
        .forEach((u) => {
          spawnFloatingText('⚔️ +1 ATK', u.posicion, '#f43f5e');
        });
      gameAudio.playSwordClash();
      triggerHapticFeedback([30, 40]);
      triggerBattleMessage(
        '⚔️ ¡FERVOR MARCIAL! Todas tus piezas aliadas ganan +1 de Ataque.',
        '#f43f5e'
      );
    }
    checkTutorialStepProgression('LADDER_CHOICE');
  });
  const handleFinishTutorialEarly = useStableCallback(() => {
    const exitPos = currentVisitedHouse ? getHouseSafeExitPos(currentVisitedHouse) : null;
    if (exitPos) {
      setLastCityPlayerPos(exitPos);
    }
    if (
      activeHouseTutorial &&
      !completedHouseTutorials.includes(activeHouseTutorial.houseId)
    ) {
      const updated = [...completedHouseTutorials, activeHouseTutorial.houseId];
      setCompletedHouseTutorials(updated);
      setAchievementsInternal((prev) =>
        prev.map((a) =>
          a.id === 'ach_all_tutorials'
            ? { ...a, progress: Math.min(12, updated.length), isUnlocked: updated.length >= 12 }
            : a
        )
      );
      if (updated.length >= 12) {
        syncSovereignUnlocksNow({ completedHouseTutorialsCount: updated.length });
      }
    }
    resetCombatSessionState();
    setFloatingTexts([]);
    setSpellVFXList([]);
    updateManaSync({ J1: 0, J2: 0 });
    const resetMasters = createInitialMasters();
    unitsRef.current = resetMasters;
    setUnits(resetMasters);
    setActiveHouseTutorial(null);
    isTutorialBattleActiveRef.current = false;
    restoreTutorialEquippedSpells();
    setCurrentScreen('CITY_EXPLORATION');
    syncGameStatus('START');
    gameAudio.playVictoryFanfare();
  });

  useEffect(() => {
    if (currentScreen !== 'CITY_EXPLORATION') {
      setIsCitySceneReady(false);
      setCitySceneError(null);
      return;
    }
    const settled = isCityEnvironmentLoadSettled();
    setIsCityModelsReady(settled);
    setCitySceneError(null);
    if (!settled) {
      setLoadingCampaignMeta(buildCampaignLoadingMeta(activeCampaignIndex));
      setIsCitySceneReady(false);
      setIsCampaignLoadingActive(true);
    } else {
      setIsCampaignLoadingActive(false);
    }
  }, [currentScreen, activeCampaignIndex]);

  useEffect(() => {
    isAppMountedRef.current = true;
    return () => {
      isAppMountedRef.current = false;
      clearAiTimeouts();
      clearRollDiceTimeout();
      clearCombatFxTimeouts();
    };
  }, [clearAiTimeouts, clearRollDiceTimeout, clearCombatFxTimeouts]);

  useEffect(() => {
    return () => {
      clearRollDiceTimeout();
    };
  }, [clearRollDiceTimeout]);

  useEffect(() => {
    if (currentScreen !== 'COMBAT') {
      clearAiTimeouts();
      clearRollDiceTimeout();
      clearCombatFxTimeouts();
      clearCombatResolutionTimeouts();
      setIsSurvivalMode(false);
      setIsGladiatorDuelMode(false);
      setGladiatorDuelRival(null);
      activeAlleyOpponentRef.current = null;
      setActiveAlleyOpponent(null);
      isTutorialBattleActiveRef.current = false;
      setActiveHouseTutorial(null);
      restoreTutorialEquippedSpells();
    }
  }, [
    currentScreen,
    clearAiTimeouts,
    clearRollDiceTimeout,
    clearCombatFxTimeouts,
    clearCombatResolutionTimeouts,
    setIsSurvivalMode,
    setIsGladiatorDuelMode,
    restoreTutorialEquippedSpells,
  ]);

  const returnToMenuAfterModalRef = useRef<boolean>(false);

  const handleReturnToHub = useCallback(() => {
    returnToMenuAfterModalRef.current = false;
    setIsGameMenuOpen(false);
    clearInteriorDialogues();
    setCurrentScreen('CAMPAIGN_HUB');
    gameAudio.playCrispClick();
  }, [clearInteriorDialogues, setCurrentScreen, setIsGameMenuOpen]);

  const handleOpenMasterPiece = useCallback(() => {
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsMasterPieceModalOpen(true);
  }, []);

  const handleOpenStats = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsStatsModalOpen(true);
  }, [syncAchievementsNow]);

  const handleOpenTrophies = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsTrophyModalOpen(true);
  }, [syncAchievementsNow]);

  const handleOpenTieredAchievements = useCallback(() => {
    syncAchievementsNow();
    returnToMenuAfterModalRef.current = true;
    setIsGameMenuOpen(false);
    setIsTieredModalOpen(true);
  }, [syncAchievementsNow]);

  const handleEnterArena = useCallback(() => {
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('ARENA'));
    setColiseumActiveDialogue(null);
    setCurrentScreen('COLISEUM_INTERIOR');
    triggerBattleMessage('Has entrado al Coliseo de la Gran Arena', '#ef4444');
  }, [triggerBattleMessage]);

  const handleEnterShop = useCallback(() => {
    setPreviousScreenBeforeShop('CITY_EXPLORATION');
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('SHOP'));
    setShopActiveDialogue(null);
    setCurrentScreen('SHOP_INTERIOR');
    triggerBattleMessage('Has entrado al Bazar de Dados de Solomon', '#c084fc');
  }, [triggerBattleMessage]);

  const handleEnterWorkshop = useCallback(() => {
    setPreviousScreenBeforeWorkshop('CITY_EXPLORATION');
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('FORGE'));
    setWorkshopActiveDialogue(null);
    setCurrentScreen('WORKSHOP_INTERIOR');
    triggerBattleMessage('Has entrado a la Forja y Taller de Vulkan', '#f97316');
  }, [triggerBattleMessage]);

  const handleEnterTavern = useCallback(() => {
    syncDailyContractsForToday();
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('TAVERN'));
    setTavernActiveDialogue(null);
    setIsTavernContractBoardOpen(false);
    setCurrentScreen('TAVERN_INTERIOR');
    triggerBattleMessage('Has entrado a la Taberna del Dragón Astral', '#f59e0b');
  }, [syncDailyContractsForToday, triggerBattleMessage]);

  const handleOpenCodex = useCallback(() => {
    setIsCodexOpen(true);
  }, []);

  const handleOpenSpellbook = useCallback(() => {
    setPreviousScreenBeforeSpellbook('CITY_EXPLORATION');
    setCurrentScreen('SPELLBOOK');
  }, []);

  const handleEnterHouse = useCallback(
    (house: ResidentialHouseData) => {
      gameAudio.playConfirmSelect();
      setLastCityPlayerPos(getHouseSafeExitPos(house));
      setCurrentVisitedHouse(house);
      setIsHouseDialogueOpen(false);
      setCurrentScreen('HOUSE_INTERIOR');
      triggerBattleMessage(`Has entrado a ${house.houseName}`, house.resident.color);
    },
    [triggerBattleMessage]
  );

  const handleExitShop = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('SHOP'));
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitWorkshop = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('FORGE'));
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitColiseum = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('ARENA'));
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  const handleExitTavern = useCallback(() => {
    gameAudio.playConfirmSelect();
    setLastCityPlayerPos(getResolvedBuildingSafeExitPos('TAVERN'));
    setCurrentScreen('CITY_EXPLORATION');
  }, []);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).canHandleBackKey = [
      'PLAYING',
      'PAUSED',
    ].includes(gameState.status);
  }, [gameState.status]);

  useEffect(() => {
    if (currentScreen === 'TITLE' || currentScreen === 'SPLASH') {
      returnToMenuAfterModalRef.current = false;
      setIsCodexOpen(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsTrophyModalOpen(false);
      setIsTieredModalOpen(false);
      setIsStatsModalOpen(false);
      setIsMasterPieceModalOpen(false);
      setIsAssetDownloaderOpen(false);
      setIsColiseumDifficultyModalOpen(false);
      setIsGladiatorDuelModalOpen(false);
      setIsCampaignSelectorOpen(false);
      setShowSaveConfirmModal(false);
      setShowExitConfirmModal(false);
      setShowReturnTitleConfirmModal(false);
      setShowResetConfirmModal(false);
      setShowNameModal(false);
      setLockedCampaignAlertModal(null);
      setDeckIncompleteModal(null);
      setDeckFullModal(false);
      setVictoryAchievementModal(null);
      setPendingRewardModal(null);
      setTutorialCompletionModal(null);
      setPendingLevelUpQueue([]);
      setLevelUpChoiceModal(null);
      setShowColiseumUnlockedHub(false);
      setSecretCodeActivatedModal(false);
      setAssignedSummary(null);
      setAscendedCutscene(null);
      setSelectBankedCrestModal(null);
      setIsCampaignLoadingActive(false);
      setIsCombatLoadingActive(false);
      setShowDevPanel(false);
      setShowDefeatResultModal(false);
      setShowDrawResultModal(false);
      setShowSecretUnlockModal(false);
      setShowRetireConfirm(false);
      setModalEleccionDoble(null);
      setModalEscalera(null);
      setModalLimiteCriaturas(null);
      setSpellToConfirm(null);
      setInspectedCreature(null);
      setActiveCityDialogue(null);
      setTavernActiveDialogue(null);
      setIsTavernContractBoardOpen(false);
      setShopActiveDialogue(null);
      setWorkshopActiveDialogue(null);
      setColiseumActiveDialogue(null);
      setIsHouseDialogueOpen(false);
      setCurrentVisitedHouse(null);
      pendingPostRewardCityExitRef.current = false;
    }
  }, [
    currentScreen,
    setAscendedCutscene,
    setLevelUpChoiceModal,
    setModalEleccionDoble,
    setModalEscalera,
    setModalLimiteCriaturas,
    setPendingLevelUpQueue,
    setSelectBankedCrestModal,
    setShowSaveConfirmModal,
    setSpellToConfirm,
  ]);

  const launchSelectedCampaign = (indexToLaunch?: number, restartForce = false) => {
    loadProgressEpochRef.current += 1;
    const campaignIdx = indexToLaunch !== undefined ? indexToLaunch : selectedCampaignIndex;

    if (isUnresolvedTournament && (campaignIdx !== activeCampaignIndex || restartForce)) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo (gana la Gran Final o resuelve el intento) antes de cambiar o reiniciar campaña.',
        '#ef4444'
      );
      return;
    }

    setIsCampaignSelectorOpen(false);
    gameAudio.playConfirmSelect();

    if (
      (campaignIdx === 1 || campaignIdx === 2 || campaignIdx === 3) &&
      !unlockedCampaigns.includes(campaignIdx)
    ) {
      gameAudio.playErrorBuzz();
      if (campaignIdx === 3) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 4: El Trono de las Sombras',
          description:
            'El Modo Maestro Táctico Supremo enfrenta a los 12 estrategas abisales y los 8 Emperadores con acceso exclusivo a la Gran Forja.',
          requirement:
            'Debes coronarte Campeón Supremo en las Campañas 1, 2 y 3 para romper el sello del Trono.',
          accentColor: '#f43f5e',
        });
      } else if (campaignIdx === 1) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 2: Señores del Calabozo',
          description:
            'Enfrenta las profundidades abisales, rivales con defensas acorazadas y trampas corrosivas.',
          requirement:
            'Debes vencer a Lady Aurelia y conquistar la Campaña 1 (El Camino al Torneo) para desbloquear este desafío.',
          accentColor: '#c084fc',
        });
      } else if (campaignIdx === 2) {
        setLockedCampaignAlertModal({
          campaignTitle: 'Campaña 3: El Torneíllo del Recluta',
          description:
            'Senda didáctica y de perfeccionamiento táctico con combates didácticos y dados raros santificados.',
          requirement:
            'Debes conquistar la Campaña 1 o resistir 20 combates en las Callejuelas para que el Gran Maestro te acepte.',
          accentColor: '#34d399',
        });
      }
      return;
    }

    let nextProgressSnapshot = { ...campaignsProgressRef.current };
    if (activeCampaignIndex !== campaignIdx) {
      const prevData: CampaignProgressData = {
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
          campaignsProgress[activeCampaignIndex]?.tournamentSavedSnapshot ?? null,
        rngState: campaignRngRef.current[activeCampaignIndex]
          ? { ...campaignRngRef.current[activeCampaignIndex] }
          : campaignsProgress[activeCampaignIndex]?.rngState || {
              seed: 849201,
              rollCount: 0,
              luckModifier: 1.0,
            },
      };
      nextProgressSnapshot[activeCampaignIndex] = prevData;
    }

    setIsSurvivalMode(false);
    setIsGladiatorDuelMode(false);
    setGladiatorDuelRival(null);
    setPendingTournamentContender(null);
    setActiveTournamentContender(null);
    activeAlleyOpponentRef.current = null;
    setActiveAlleyOpponent(null);
    setJustCrownedChampion(false);
    setActiveCityDialogue(null);
    lastChallengedNpcCoordRef.current = null;
    setLastCityPlayerPos([0, 0, 12]);
    setActiveCampaignIndex(campaignIdx);

    const targetProgress = nextProgressSnapshot[campaignIdx];
    const isTargetRestart = restartForce || !targetProgress;

    if (isTargetRestart) {
      const freshRng = createInitialCampaignRng()[campaignIdx] || {
        seed: 849201 + campaignIdx * 1000,
        rollCount: 0,
        luckModifier: 1.0,
      };
      campaignRngRef.current[campaignIdx] = { ...freshRng };
      setCampaignPhase('ALLEY');
      setAlleyCurrentFight(1);
      setDefeatedAlleyOpponents([]);
      setTournamentRound(1);
      setTournamentSavedSnapshot(null);
      setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      nextProgressSnapshot[campaignIdx] = {
        ...nextProgressSnapshot[campaignIdx],
        status: 'EN_PROGRESO',
        phase: 'ALLEY',
        fight: 1,
        defeated: [],
        round: 1,
        tournamentSavedSnapshot: null,
        rngState: { ...freshRng },
      };
    } else {
      setCampaignPhase(targetProgress.phase || 'ALLEY');
      setAlleyCurrentFight(targetProgress.fight || 1);
      setDefeatedAlleyOpponents(targetProgress.defeated || []);
      setTournamentRound(targetProgress.round || 1);
      setTournamentSavedSnapshot(targetProgress.tournamentSavedSnapshot ?? null);
      if (targetProgress.rngState) {
        campaignRngRef.current[campaignIdx] = { ...targetProgress.rngState };
      }
      setFichas({
        J1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        J2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      });
      nextProgressSnapshot[campaignIdx] = {
        ...nextProgressSnapshot[campaignIdx],
        status: 'EN_PROGRESO',
      };
    }

    campaignsProgressRef.current = nextProgressSnapshot;
    setCampaignsProgress(nextProgressSnapshot);

    const settledNow = isCityEnvironmentLoadSettled();
    setLoadingCampaignMeta(buildCampaignLoadingMeta(campaignIdx));
    setIsCityModelsReady(settledNow);
    setIsCitySceneReady(false);
    setCitySceneError(null);
    setIsCampaignLoadingActive(true);
    setCurrentScreen('CITY_EXPLORATION');
    setHasStartedAnyCampaign(true);
    setHasEnteredCampaignSession(true);
    triggerBattleMessage(
      restartForce
        ? `¡Campaña reiniciada! Disfruta nuevamente el desafío.`
        : campaignIdx === 3
        ? '👑 ¡Campaña 4: El Trono de las Sombras! ¡Modo Maestro Táctico Desbloqueado!'
        : campaignIdx === 2
        ? '¡Campaña 3: El Torneíllo del Recluta! ¡Modo Didáctico y Accesible!'
        : campaignIdx === 1
        ? '¡Campaña 2: El Desafío de los Señores del Calabozo! ¡Nivel Medio Desbloqueado!'
        : '¡Campaña 1: El Camino al Torneo de Campeones! Explora la Ciudad y lucha.',
      '#fbbf24'
    );
  };

  const startNewCampaignFlow = () => {
    loadProgressEpochRef.current += 1;
    if (hasSavedGame || hasStartedAnyCampaign) {
      gameAudio.playCrispClick();
      setShowResetConfirmModal(true);
      return;
    }
    gameAudio.playConfirmSelect();
    setNameInput('');
    setShowNameModal(true);
  };

  const handleConfirmName = (e?: React.FormEvent): boolean => {
    if (e) e.preventDefault();
    if (!showNameModalRef.current) return false;
    loadProgressEpochRef.current += 1;
    showNameModalRef.current = false;
    const finalName = nameInput.trim() || 'Viajero';
    setPlayerName(finalName);
    setShowNameModal(false);

    setHasStartedAnyCampaign(true);
    setHasEnteredCampaignSession(false);
    setCompletedHouseTutorials([]);
    setDefeatedTournamentContenders([]);

    setDeckPresets(createDefaultDeckPresets());
    setActiveDeckPresetIndex(null);

    resetCombatSessionState();
    setFloatingTexts([]);
    setSpellVFXList([]);
    pendingPostRewardCityExitRef.current = false;

    campaignRngRef.current = createInitialCampaignRng();
    const { deck, hasEpic, hasLegendary } = generateNewCampaignDeck(() => nextCampaignRandom(0));
    playerDeckRef.current = deck;
    setPlayerDeck(deck);
    setOrbBank([]);

    const initialSlots = nextCampaignRandom(0) < 0.03 ? 2 : 1;
    setMaxSpellSlots(initialSlots);

    const baseInitialSpells = ['rayo', 'escudo'];
    const chosenInitialSpell =
      baseInitialSpells[Math.floor(nextCampaignRandom(0) * baseInitialSpells.length)];
    setEquippedSpells([]);
    setUnlockedSpells([chosenInitialSpell]);
    setPlayerGold(getConfig('startingGold'));
    setActiveCampaignIndex(0);
    setSelectedCampaignIndex(0);

    const isShinCheat = finalName.toLowerCase() === 'shin';
    const initialUnlockedCampaigns = isShinCheat ? [0, 1, 2, 3] : [0];
    unlockedCampaignsRef.current = initialUnlockedCampaigns;
    setUnlockedCampaigns(initialUnlockedCampaigns);

    dailyContractsDateRef.current = getTodayDateKey();
    const freshDailyContracts = getOrRotateDailyContracts(initialUnlockedCampaigns, 1, {
      persist: false,
      ignoreStorage: true,
    });
    dailyContractsRef.current = freshDailyContracts;
    setDailyContractsInternal(freshDailyContracts);

    setCampaignPhase('ALLEY');
    setAlleyCurrentFight(1);
    setDefeatedAlleyOpponents([]);
    setTournamentSavedSnapshot(null);
    setPlayerExp(0);
    setPlayerLevel(1);
    setPendingLevelUpQueue([]);
    setLevelUpChoiceModal(null);
    setMaxPlayerHp(getConfig('masterMaxHp'));
    setMasterAtkBonus(0);
    setMasterStartingManaBonus(0);
    setMasterShieldChargeLevel(0);
    setTournamentRound(1);
    setCampaign1LossCount(0);
    setLastCityPlayerPos([0, 0, 12]);
    setActiveCityDialogue(null);
    setActiveHouseTutorial(null);
    setCurrentVisitedHouse(null);
    setStatsWon(0);
    setStatsCampaignLosses(0);
    setStatsColiseumLosses(0);
    setStatsMinionsSummoned(0);
    setStatsTitansAwakened(0);
    setSurvivalHighScore(0);
    const emptyDiffScores: Record<ColiseumDifficulty, number> = {
      NORMAL: 0,
      HEROICO: 0,
      PESADILLA: 0,
    };
    survivalHighScoresByDifficultyRef.current = emptyDiffScores;
    setSurvivalHighScoresByDifficulty(emptyDiffScores);
    setSurvivalWave(1);
    setIsSurvivalMode(false);
    setIsGladiatorDuelMode(false);
    setGladiatorDuelRival(null);
    const freshProgress = createInitialCampaignsProgress(isShinCheat);
    if (freshProgress[0] && campaignRngRef.current[0]) {
      freshProgress[0] = {
        ...freshProgress[0],
        rngState: { ...campaignRngRef.current[0] },
      };
    }
    setCampaignsProgress(freshProgress);
    claimingTierKeysRef.current.clear();
    claimingTrophyIdsRef.current.clear();
    setAchievements((prev) =>
      prev.map((a) => ({ ...a, isUnlocked: false, isClaimed: false, progress: 0 }))
    );
    tieredAchievementsRef.current = INITIAL_TIERED_ACHIEVEMENTS;
    setTieredAchievementsInternal(INITIAL_TIERED_ACHIEVEMENTS);
    setMasterCustomization({
      title: '',
      avatarColor: '',
      attachedOrbs: [],
      unlockedTitles: [],
      unlockedHalos: [],
    });
    setForgeInventory(createInitialForgeInventory());
    setForgeMasteryLevel(1);
    setForgeMasteryExp(0);
    setForgeTotalAttempts(0);
    setForgeTotalSuccesses(0);
    tutorialSavedEquippedSpellsRef.current = null;
    setPendingTournamentContender(null);
    setShowSecretUnlockModal(false);
    setShowColiseumUnlockedHub(false);
    setVictoryAchievementModal(null);
    setPendingRewardModal(null);
    setTutorialCompletionModal(null);
    updateManaSync({ J1: 0, J2: 0 });
    const resetMasters = createInitialMasters();
    unitsRef.current = resetMasters;
    setUnits(resetMasters);
    gameStatusRef.current = 'START';
    setGameState({ status: 'START', score: 0, level: 1 });

    if (isShinCheat) {
      gameAudio.playVictoryFanfare();
      setSecretCodeActivatedModal(true);
    }

    gameAudio.playPowerupChime();
    setAssignedSummary({
      name: finalName,
      hasEpic,
      hasLegendary,
      slots: initialSlots,
    });
    setCurrentScreen('CAMPAIGN_HUB');
    return true;
  };

  const isAnyGlobalModalOpen = Boolean(
    isGameMenuOpen ||
      isCodexOpen ||
      isTrophyModalOpen ||
      isTieredModalOpen ||
      isStatsModalOpen ||
      showSaveConfirmModal ||
      showExitConfirmModal ||
      showReturnTitleConfirmModal ||
      showResetConfirmModal ||
      lockedCampaignAlertModal ||
      secretCodeActivatedModal ||
      assignedSummary ||
      isHowToPlayOpen ||
      isCampaignSelectorOpen ||
      isCampaignLoadingActive ||
      isCombatLoadingActive ||
      isColiseumDifficultyModalOpen ||
      isMasterPieceModalOpen ||
      isAssetDownloaderOpen ||
      isGladiatorDuelModalOpen ||
      showNameModal ||
      showSecretUnlockModal ||
      showColiseumUnlockedHub ||
      showDefeatResultModal ||
      showDrawResultModal ||
      victoryAchievementModal ||
      pendingRewardModal ||
      deckFullModal ||
      deckIncompleteModal ||
      inspectedCreature ||
      tutorialCompletionModal ||
      levelUpChoiceModal ||
      showDevPanel ||
      gameState.status === 'VICTORY' ||
      gameState.status === 'GAME_OVER' ||
      gameState.status === 'PAUSED'
  );

  useAppKeyboardShortcuts({
    currentScreenRef,
    setCurrentScreen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    isCodexOpen,
    setIsCodexOpen,
    inspectedCreature,
    setInspectedCreature,
    hasSavedGame,
    checkHasActualSavedGame,
    titleSelectedIndex,
    setTitleSelectedIndex,
    showNameModalRef,
    setShowNameModal,
    isCampaignSelectorOpen,
    setIsCampaignSelectorOpen,
    isColiseumDifficultyModalOpen,
    setIsColiseumDifficultyModalOpen,
    isGladiatorDuelModalOpen,
    setIsGladiatorDuelModalOpen,
    lockedCampaignAlertModal,
    setLockedCampaignAlertModal,
    deckIncompleteModal,
    setDeckIncompleteModal,
    deckFullModal,
    setDeckFullModal,
    currentVisitedHouse,
    isGameMenuOpen,
    setIsGameMenuOpen,
    isTrophyModalOpen,
    setIsTrophyModalOpen,
    isTieredModalOpen,
    setIsTieredModalOpen,
    isStatsModalOpen,
    setIsStatsModalOpen,
    isMasterPieceModalOpen,
    setIsMasterPieceModalOpen,
    isAssetDownloaderOpen,
    setIsAssetDownloaderOpen,
    showSaveConfirmModal,
    setShowSaveConfirmModal,
    showReturnTitleConfirmModal,
    setShowReturnTitleConfirmModal,
    showExitConfirmModal,
    setShowExitConfirmModal,
    showResetConfirmModal,
    setShowResetConfirmModal,
    isHouseDialogueOpen,
    setIsHouseDialogueOpen,
    activeCityDialogue,
    setActiveCityDialogue,
    tavernActiveDialogue,
    setTavernActiveDialogue,
    isTavernContractBoardOpen,
    setIsTavernContractBoardOpen,
    shopActiveDialogue,
    setShopActiveDialogue,
    workshopActiveDialogue,
    setWorkshopActiveDialogue,
    coliseumActiveDialogue,
    setColiseumActiveDialogue,
    setLastCityPlayerPos,
    isAnyGlobalModalOpen,
    returnToMenuAfterModalRef,
    showRetireConfirm,
    setShowRetireConfirm,
    selectBankedCrestModal,
    setSelectBankedCrestModal,
    ascendedCutscene,
    setAscendedCutscene,
    spellToConfirm,
    hechizoEnEspera,
    cancelSpellCast,
    modalEleccionDobleRef,
    modalEscaleraRef,
    modalLimiteCriaturasRef,
    loadSavedProgress,
    startNewCampaignFlow,
    launchSelectedCampaign,
  });

  return (
    <ErrorBoundary
      key="eb_app_safe"
      fallbackTitle="SE PRODUJO UN ERROR INESPERADO"
      fallbackMessage="Se detectó un fallo de interfaz. Puedes regresar a la pantalla segura sin perder tu progreso."
      resetLabel="Volver al Título"
      onResetToSafeScreen={() => {
        clearAiTimeouts();
        clearRollDiceTimeout();
        clearCombatFxTimeouts();
        clearCombatResolutionTimeouts();
        setCombatLock(false);
        setPendingLevelUpQueue([]);
        setLevelUpChoiceModal(null);
        setIsCampaignLoadingActive(false);
        setIsCombatLoadingActive(false);
        setActiveCityDialogue(null);
        setTavernActiveDialogue(null);
        setIsTavernContractBoardOpen(false);
        setShopActiveDialogue(null);
        setWorkshopActiveDialogue(null);
        setColiseumActiveDialogue(null);
        setIsHouseDialogueOpen(false);
        setCurrentVisitedHouse(null);
        pendingPostRewardCityExitRef.current = false;
        setCurrentScreen('TITLE');
        syncGameStatus('START');
      }}
    >
      <div
        className="fixed inset-0 w-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col bg-slate-950 text-white font-sans select-none pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)]"
        style={{ height: '100dvh', width: '100vw' }}
      >
        {isPortrait && (
          <PortraitOrientationOverlay onContinueCompact={dismissPortraitOverlay} />
        )}

        <MelancholicMusicPlayer
          url={resolvedBgmUrl}
          isPlaying={isMusicPlaying}
          isMuted={isMusicMuted}
          volume={musicVolume}
        />

        <div className="flex-1 w-full min-h-0 relative flex flex-col overflow-hidden">
          {currentScreen === 'SPLASH' && (
            <SplashScreenOverlay
              onContinue={() => {
                setCurrentScreen('TITLE');
              }}
            />
          )}

          {currentScreen === 'TITLE' && (
            <TitleView
              hasSavedGame={hasSavedGame}
              checkHasActualSavedGame={checkHasActualSavedGame}
              titleSelectedIndex={titleSelectedIndex}
              setTitleSelectedIndex={setTitleSelectedIndex}
              onContinue={() => {
                loadSavedProgress();
              }}
              onNewCampaign={() => {
                startNewCampaignFlow();
              }}
              onExit={() => {
                gameAudio.playCrispClick();
                setShowExitConfirmModal(true);
              }}
              onOpenAssetDownloader={() => {
                gameAudio.playCrispClick();
                setIsAssetDownloaderOpen(true);
              }}
              FullscreenGameLogo={FullscreenGameLogo}
            />
          )}

          {currentScreen === 'CAMPAIGN_HUB' && (
            <CampaignHubContainer
              activeCampaignIndex={activeCampaignIndex}
              isUnresolvedTournament={isUnresolvedTournament}
              hasStartedAnyCampaign={hasStartedAnyCampaign}
              hasEnteredCampaignSession={hasEnteredCampaignSession}
              isForgeUnlocked={unlockedCampaigns.includes(3)}
              isKeyboardNavigationBlocked={isAnyGlobalModalOpen}
              checkDeckComplete={checkDeckComplete}
              triggerBattleMessage={triggerBattleMessage}
              saveProgress={saveProgress}
              setCurrentScreen={setCurrentScreen}
              setShowReturnTitleConfirmModal={setShowReturnTitleConfirmModal}
              setIsCampaignSelectorOpen={setIsCampaignSelectorOpen}
              setIsColiseumDifficultyModalOpen={setIsColiseumDifficultyModalOpen}
              setIsGameMenuOpen={setIsGameMenuOpen}
              setSurvivalOriginScreen={setSurvivalOriginScreen}
              setPreviousScreenBeforeWorkshop={setPreviousScreenBeforeWorkshop}
              setPreviousScreenBeforeShop={setPreviousScreenBeforeShop}
              setPreviousScreenBeforeSpellbook={setPreviousScreenBeforeSpellbook}
              setPreviousScreenBeforeForge={setPreviousScreenBeforeForge}
              setLoadingCampaignMeta={setLoadingCampaignMeta}
              setIsCityModelsReady={setIsCityModelsReady}
              setIsCitySceneReady={setIsCitySceneReady}
              setCitySceneError={setCitySceneError}
              setIsCampaignLoadingActive={setIsCampaignLoadingActive}
            />
          )}

          {currentScreen === 'WORKSHOP' && (
            <WorkshopView
              playerDeck={playerDeck}
              setPlayerDeck={setPlayerDeck}
              playerDeckRef={playerDeckRef}
              orbBank={orbBank}
              setOrbBank={setOrbBank}
              orbBankRef={orbBankRef}
              playerLevel={playerLevel}
              onClose={() => setCurrentScreen(previousScreenBeforeWorkshop)}
              checkDeckComplete={checkDeckComplete}
              triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              descFontSize={descFontSize}
              deckPresets={deckPresets}
              activeDeckPresetIndex={activeDeckPresetIndex}
              saveCurrentDeckToPreset={saveCurrentDeckToPreset}
              loadDeckFromPreset={loadDeckFromPreset}
              onClearActivePreset={() => setActiveDeckPresetIndex(null)}
              fuseDice={fuseDice}
              isEscapeBlocked={Boolean(
                deckIncompleteModal ||
                  deckFullModal ||
                  isGameMenuOpen ||
                  isCodexOpen ||
                  isHowToPlayOpen
              )}
              FullscreenWorkshopBackground={FullscreenWorkshopBackground}
            />
          )}

          {currentScreen === 'FORGE' && (
            <ForgeContainer
              setPlayerDeck={setPlayerDeck}
              setOrbBank={setOrbBank}
              forgeInventory={forgeInventory}
              setForgeInventory={setForgeInventory}
              forgeMasteryLevel={forgeMasteryLevel}
              setForgeMasteryLevel={setForgeMasteryLevel}
              forgeMasteryExp={forgeMasteryExp}
              setForgeMasteryExp={setForgeMasteryExp}
              forgeTotalAttempts={forgeTotalAttempts}
              setForgeTotalAttempts={setForgeTotalAttempts}
              forgeTotalSuccesses={forgeTotalSuccesses}
              setForgeTotalSuccesses={setForgeTotalSuccesses}
              previousScreenBeforeForge={previousScreenBeforeForge}
              setCurrentScreen={setCurrentScreen}
              activeCampaignIndex={activeCampaignIndex}
              nextCampaignRandom={nextCampaignRandom}
              triggerBattleMessage={triggerBattleMessage}
              descFontSize={descFontSize}
            />
          )}

          {currentScreen === 'SPELLBOOK' && (
            <GrimoireView
              unlockedSpells={unlockedSpells}
              maxSpellSlots={maxSpellSlots}
              equippedSpells={equippedSpells}
              setEquippedSpells={setEquippedSpells}
              playerLevel={playerLevel}
              onClose={() => setCurrentScreen(previousScreenBeforeSpellbook || 'CAMPAIGN_HUB')}
              onOpenShop={() => {
                setPreviousScreenBeforeShop('SPELLBOOK');
                setCurrentScreen('SHOP');
              }}
              FullscreenLibroBackground={FullscreenLibroBackground}
              GRIMOIRE_SPELLS={CATALOG_GRIMOIRE_SPELLS}
              MAIN_CDN_BASE={MAIN_CDN_BASE}
              MAIN_RAW_BASE={MAIN_RAW_BASE}
              descFontSize={descFontSize}
              triggerNotification={(text, color) => triggerBattleMessage(text, color)}
            />
          )}

          {(currentScreen === 'CODEX_BOOK' || isCodexOpen) && (
            <CodexView
              positioning={isCodexOpen ? 'fixed' : 'absolute'}
              zIndexClass={isCodexOpen ? 'z-[140]' : 'z-20'}
              playerDeck={playerDeck}
              orbBank={orbBank}
              masterOrbs={masterCustomization.attachedOrbs}
              unlockedSpells={unlockedSpells}
              defeatedAlleyOpponents={defeatedAlleyOpponents}
              defeatedTournamentContenders={defeatedTournamentContenders}
              isChampion={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
              tournamentRound={tournamentRound}
              campaignPhase={campaignPhase}
              activeCampaignIndex={activeCampaignIndex}
              campaignsProgress={campaignsProgress}
              onClose={() => {
                setIsCodexOpen(false);
                if (currentScreen === 'CODEX_BOOK') {
                  setCurrentScreen('CAMPAIGN_HUB');
                }
              }}
              FullscreenCodexBackground={FullscreenCodexBackground}
              isKeyboardBlocked={
                isGameMenuOpen ||
                isStatsModalOpen ||
                isTrophyModalOpen ||
                isTieredModalOpen ||
                isMasterPieceModalOpen ||
                showSaveConfirmModal ||
                showExitConfirmModal ||
                showReturnTitleConfirmModal ||
                Boolean(inspectedCreature)
              }
            />
          )}

          {(currentScreen === 'SHOP' || currentScreen === 'SHOP_INTERIOR') && (
            <ShopContainer
              mode={currentScreen}
              playerGold={playerGold}
              setPlayerGold={setPlayerGold}
              playerDeck={playerDeck}
              setPlayerDeck={setPlayerDeck}
              orbBank={orbBank}
              setOrbBank={setOrbBank}
              unlockedSpells={unlockedSpells}
              setUnlockedSpells={setUnlockedSpells}
              maxSpellSlots={maxSpellSlots}
              setMaxSpellSlots={setMaxSpellSlots}
              playerLevel={playerLevel}
              playerName={playerName}
              isModalActive={isAnyGlobalModalOpen || isTrophyModalOpen}
              shopActiveDialogue={shopActiveDialogue}
              setShopActiveDialogue={setShopActiveDialogue}
              previousScreenBeforeShop={previousScreenBeforeShop}
              setPreviousScreenBeforeShop={setPreviousScreenBeforeShop}
              setCurrentScreen={setCurrentScreen}
              onExitShop={handleExitShop}
              onOpenGameMenu={() => setIsGameMenuOpen(true)}
            />
          )}

          {currentScreen === 'CITY_EXPLORATION' && (
            <CityContainer
              isCodexOpen={isCodexOpen}
              isCampaignLoadingActive={isCampaignLoadingActive}
              isCityModelsReady={isCityModelsReady}
              citySceneRetryKey={citySceneRetryKey}
              activeCampaignIndex={activeCampaignIndex}
              playerName={playerName}
              campaignsProgress={campaignsProgress}
              isGameMenuOpen={isGameMenuOpen}
              isTrophyModalOpen={isTrophyModalOpen}
              showSaveConfirmModal={showSaveConfirmModal}
              inspectedCreature={inspectedCreature}
              pendingRewardModal={pendingRewardModal}
              isAnyGlobalModalOpen={isAnyGlobalModalOpen}
              isTopHudVisible={isTopHudVisible}
              setIsTopHudVisible={setIsTopHudVisible}
              cityTimeOfDay={cityTimeOfDay}
              cityCameraAngle={cityCameraAngle}
              setCityCameraAngle={setCityCameraAngle}
              cityZoomLevel={cityZoomLevel}
              setCityZoomLevel={setCityZoomLevel}
              isFullscreen={isFullscreen}
              toggleAppFullscreen={toggleAppFullscreen}
              isUnresolvedTournament={isUnresolvedTournament}
              saveProgress={saveProgress}
              setIsGameMenuOpen={setIsGameMenuOpen}
              isCityEditorOpen={isCityEditorOpen}
              setIsCityEditorOpen={setIsCityEditorOpen}
              cityEditorSelectedEntity={cityEditorSelectedEntity}
              setCityEditorSelectedEntity={setCityEditorSelectedEntity}
              cityEditorMoveOnFloorClick={cityEditorMoveOnFloorClick}
              setCityEditorMoveOnFloorClick={setCityEditorMoveOnFloorClick}
              cityEditorSnapToGrid={cityEditorSnapToGrid}
              setCityEditorSnapToGrid={setCityEditorSnapToGrid}
              cityEditorShowAllSections={cityEditorShowAllSections}
              setCityEditorShowAllSections={setCityEditorShowAllSections}
              lastCityPlayerPos={lastCityPlayerPos}
              setLastCityPlayerPos={setLastCityPlayerPos}
              activeCityDialogue={activeCityDialogue}
              setActiveCityDialogue={setActiveCityDialogue}
              campaignPhase={campaignPhase}
              alleyCurrentFight={alleyCurrentFight}
              defeatedAlleyOpponents={defeatedAlleyOpponents}
              onStartAlleyFight={(oppId, spawnPos) => startCampaignEncounter(oppId, spawnPos)}
              onEnterArena={handleEnterArena}
              onEnterShop={handleEnterShop}
              onEnterWorkshop={handleEnterWorkshop}
              onEnterTavern={handleEnterTavern}
              onOpenCodex={handleOpenCodex}
              onOpenSpellbook={handleOpenSpellbook}
              onReturnToHub={handleReturnToHub}
              onEnterHouse={handleEnterHouse}
              setCitySceneError={setCitySceneError}
              setIsCitySceneReady={setIsCitySceneReady}
              setIsCampaignLoadingActive={setIsCampaignLoadingActive}
              setCurrentScreen={setCurrentScreen}
            />
          )}

          {currentScreen === 'WORKSHOP_INTERIOR' && (
            <ErrorBoundary
              key="eb_workshop_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DEL TALLER"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <WorkshopInteriorView
                playerName={playerName}
                isForgeUnlocked={unlockedCampaigns.includes(3)}
                isModalActive={isAnyGlobalModalOpen || isTrophyModalOpen}
                workshopActiveDialogue={workshopActiveDialogue}
                setWorkshopActiveDialogue={setWorkshopActiveDialogue}
                onOpenWorkshopCatalog={() => {
                  setPreviousScreenBeforeWorkshop('WORKSHOP_INTERIOR');
                  setCurrentScreen('WORKSHOP');
                }}
                onOpenForgeCatalog={() => {
                  if (!unlockedCampaigns.includes(3)) {
                    gameAudio.playErrorBuzz();
                    triggerBattleMessage(
                      '🔒 La Gran Fragua requiere desbloquear las campañas avanzadas.',
                      '#f43f5e'
                    );
                    return;
                  }
                  setPreviousScreenBeforeForge('WORKSHOP_INTERIOR');
                  setCurrentScreen('FORGE');
                }}
                onExitWorkshop={handleExitWorkshop}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'COLISEUM_INTERIOR' && (
            <ColiseumContainer
              playerName={playerName}
              campaignPhase={campaignPhase}
              defeatedAlleyOpponentsCount={defeatedAlleyOpponents.length}
              activeCampaignIndex={activeCampaignIndex}
              campaignsProgress={campaignsProgress}
              survivalHighScore={survivalHighScore}
              tournamentRound={tournamentRound}
              isAnyGlobalModalOpen={isAnyGlobalModalOpen}
              isColiseumDifficultyModalOpen={isColiseumDifficultyModalOpen}
              isTrophyModalOpen={isTrophyModalOpen}
              isUnresolvedTournament={isUnresolvedTournament}
              activeDialogue={coliseumActiveDialogue}
              setActiveDialogue={setColiseumActiveDialogue}
              startCampaignEncounter={startCampaignEncounter}
              setSurvivalOriginScreen={setSurvivalOriginScreen}
              setIsColiseumDifficultyModalOpen={setIsColiseumDifficultyModalOpen}
              setIsGladiatorDuelModalOpen={setIsGladiatorDuelModalOpen}
              setCurrentScreen={setCurrentScreen}
              triggerBattleMessage={triggerBattleMessage}
              onExitColiseum={handleExitColiseum}
              onOpenGameMenu={() => setIsGameMenuOpen(true)}
            />
          )}

          {currentScreen === 'TAVERN_INTERIOR' && (
            <ErrorBoundary
              key="eb_tavern_interior"
              fallbackTitle="ERROR EN LA ESCENA 3D DE LA TABERNA"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <TavernInteriorView
                playerName={playerName}
                dailyContracts={dailyContracts}
                setDailyContracts={setDailyContractsInternal}
                playerLevel={playerLevel}
                playerGold={playerGold}
                setPlayerGold={setPlayerGold}
                unlockedCampaigns={unlockedCampaigns}
                isAnyGlobalModalOpen={isAnyGlobalModalOpen}
                isTrophyModalOpen={isTrophyModalOpen}
                tavernActiveDialogue={tavernActiveDialogue}
                setTavernActiveDialogue={setTavernActiveDialogue}
                isTavernContractBoardOpen={isTavernContractBoardOpen}
                setIsTavernContractBoardOpen={setIsTavernContractBoardOpen}
                onOpenSpellbook={() => {
                  setPreviousScreenBeforeSpellbook('TAVERN_INTERIOR');
                  setCurrentScreen('SPELLBOOK');
                }}
                onOpenCodex={() => setIsCodexOpen(true)}
                onExitTavern={handleExitTavern}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
                onRefreshDailyContracts={syncDailyContractsForToday}
                onClaimContractAchievement={(cId) => {
                  const contractMaterials =
                    dailyContracts.find((c) => c.id === cId)?.rewardMaterials ||
                    MASTER_CONTRACTS_POOL.find((c) => c.id === cId)?.rewardMaterials;
                  if (contractMaterials && Object.keys(contractMaterials).length > 0) {
                    setForgeInventory((inv) => {
                      const next = { ...inv };
                      Object.entries(contractMaterials).forEach(([matId, qty]) => {
                        if (qty > 0) {
                          next[matId] = (next[matId] || 0) + qty;
                        }
                      });
                      return next;
                    });
                  }
                  setAchievements((prev) =>
                    prev.map((a) => {
                      if (a.id === 'ach_contract_first_claim') {
                        return { ...a, progress: 1, isUnlocked: true };
                      }
                      if (a.id === 'ach_contract_five_claims') {
                        const nextP = Math.min(5, (a.progress || 0) + 1);
                        return { ...a, progress: nextP, isUnlocked: nextP >= 5 };
                      }
                      if (cId === 'contract_camp2_abyss' && a.id === 'ach_contract_abyss_clear') {
                        return { ...a, progress: 3, isUnlocked: true };
                      }
                      if (cId === 'contract_camp3_recruit' && a.id === 'ach_contract_recruit_clear') {
                        return { ...a, progress: 4, isUnlocked: true };
                      }
                      if (cId === 'contract_camp4_shadow' && a.id === 'ach_contract_shadow_clear') {
                        return { ...a, progress: 2, isUnlocked: true };
                      }
                      if (cId === 'contract_minion_slayer' && a.id === 'ach_contract_master_slayer') {
                        return { ...a, progress: 4, isUnlocked: true };
                      }
                      if (
                        cId === 'contract_coliseum_gladiator' &&
                        a.id === 'ach_contract_coliseum_glory'
                      ) {
                        return { ...a, progress: 2, isUnlocked: true };
                      }
                      return a;
                    })
                  );
                }}
                triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'HOUSE_INTERIOR' && currentVisitedHouse && (
            <ErrorBoundary
              key="eb_house_interior"
              fallbackTitle="ERROR EN EL INTERIOR 3D"
              onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
            >
              <HouseInteriorView
                currentVisitedHouse={currentVisitedHouse}
                playerName={playerName}
                isAnyGlobalModalOpen={isAnyGlobalModalOpen}
                isHouseDialogueOpen={isHouseDialogueOpen}
                setIsHouseDialogueOpen={setIsHouseDialogueOpen}
                completedHouseTutorials={completedHouseTutorials}
                setCompletedHouseTutorials={setCompletedHouseTutorials}
                onExit={() => {
                  gameAudio.playConfirmSelect();
                  if (currentVisitedHouse) {
                    setLastCityPlayerPos(getHouseSafeExitPos(currentVisitedHouse));
                  }
                  setIsHouseDialogueOpen(false);
                  setCurrentScreen('CITY_EXPLORATION');
                }}
                onStartLessonCombat={(house) => startHouseTutorialCombat(house)}
                onOpenGameMenu={() => setIsGameMenuOpen(true)}
                onUnlockAllTutorialsAchievement={() => {
                  setAchievementsInternal((prev) =>
                    prev.map((a) =>
                      a.id === 'ach_all_tutorials' ? { ...a, progress: 12, isUnlocked: true } : a
                    )
                  );
                  syncSovereignUnlocksNow({ completedHouseTutorialsCount: 12 });
                  gameAudio.playVictoryFanfare();
                  triggerBattleMessage(
                    '🏆 ¡LOGRO Y AUREOLA DESBLOQUEADOS: GRAN ERUDITO Y AUREOLA REY CELESTE! (12/12 Lecciones)',
                    '#fbbf24'
                  );
                }}
                triggerNotification={(text, color) => triggerBattleMessage(text, color)}
              />
            </ErrorBoundary>
          )}

          {currentScreen === 'COMBAT' && (!isCombatLoadingActive || isCombatBoardReady) && (
            <ErrorBoundary
              key="eb_combat"
              fallbackTitle="ERROR EN LA ARENA DE COMBATE 3D"
              fallbackMessage="Ocurrió un error al cargar el tablero o los modelos 3D del combate."
              onResetToSafeScreen={handleSafeExitCombatToHub}
            >
              <CombatArenaView
                units={units}
                selectedUnitId={selectedUnitId}
                cellMov={cellMov}
                cellAtq={cellAtq}
                cellInv={cellInv}
                rollingDiceAnimation={rollingDiceAnimation}
                floatingTexts={floatingTexts}
                spellVFXList={spellVFXList}
                specialRunes={specialRunes}
                resultadoDados={resultadoDados}
                cityTimeOfDay={cityTimeOfDay}
                isGameMenuOpen={isGameMenuOpen}
                isHowToPlayOpen={isHowToPlayOpen}
                isCombatLoadingActive={isCombatLoadingActive}
                gameStateStatus={gameState.status}
                onTileClick={handleTileClick}
                onUnitClick={handleUnitClick}
                jugadorActivo={jugadorActivo}
                mana={mana}
                playerName={playerName}
                dadosLanzados={dadosLanzados}
                isCombatActionLocked={isCombatActionLocked || isAiRunningRef.current}
                onRollDice={rollTurnDice}
                invocacionPendiente={invocacionPendiente}
                nivelPendiente={nivelPendiente}
                esTransmutacionDirecta={esTransmutacionDirecta}
                isBankedSummonPending={isBankedSummonPending}
                onBankCrest={bankLevelCrest}
                onCancelInvocation={cancelInvocation}
                onSummonWithMana={summonWithMana}
                equippedSpells={equippedSpells}
                hechizoEnEspera={hechizoEnEspera}
                onSelectSpell={selectSpell}
                onCancelSpell={cancelSpellCast}
                lastPlayerMoveAction={lastPlayerMoveAction}
                onUndoMove={undoLastPlayerMove}
                onPassTurn={passTurn}
                onRetire={handleCombatRetireClick}
                campaignPhase={campaignPhase}
                isTutorialBattle={Boolean(activeHouseTutorial)}
                isAlleyBattle={Boolean(activeAlleyOpponent)}
                isSurvivalMode={isSurvivalMode}
                isGladiatorDuelMode={isGladiatorDuelMode}
                fichas={fichas}
                onSummonBankedCrest={summonBankedCrest}
                currentOpponentId={currentOpponentId}
                selectBankedCrestModal={selectBankedCrestModal}
                onCloseBankedCrestModal={handleCloseBankedCrestModal}
                onExecuteSummonFromBank={executeSummonFromBank}
                modalLimiteCriaturas={modalLimiteCriaturas}
                onCloseModalLimiteCriaturas={handleCloseModalLimiteCriaturas}
                onBankCrestFromLimit={handleBankCrestFromLimit}
                onConvertCrestToMana={handleConvertCrestToMana}
                showRetireConfirm={showRetireConfirm}
                onCloseRetireConfirm={handleCloseRetireConfirm}
                onExecuteRetire={handleExecuteRetire}
                modalEleccionDoble={modalEleccionDoble}
                onCloseModalEleccionDoble={handleCloseModalEleccionDoble}
                onSummonDouble={handleChooseInvocar}
                onBankDouble={handleChooseGuardar}
                modalEscalera={modalEscalera}
                onCloseModalEscalera={handleCloseModalEscalera}
                onChooseLadderBuff={handleChooseLadderBuff}
                spellToConfirm={spellToConfirm}
                onCloseSpellToConfirm={cancelSpellCast}
                onConfirmCastSpell={confirmSpellCast}
                emergentGladiatorBark={emergentGladiatorBark}
                setEmergentGladiatorBark={setEmergentGladiatorBark}
                activeHouseTutorial={activeHouseTutorial}
                tutorialCurrentStep={tutorialCurrentStep}
                completedHouseTutorials={completedHouseTutorials}
                onFinishTutorialEarly={handleFinishTutorialEarly}
                onOpenGameMenu={handleOpenGameMenuModal}
                onExitToHub={handleSafeExitCombatToHub}
                isOverlayBlockingHud={
                  Boolean(isCombatLoadingActive) ||
                  Boolean(isGameMenuOpen) ||
                  Boolean(isHowToPlayOpen) ||
                  Boolean(isCodexOpen) ||
                  Boolean(isStatsModalOpen) ||
                  Boolean(showSaveConfirmModal) ||
                  Boolean(showExitConfirmModal) ||
                  Boolean(showReturnTitleConfirmModal) ||
                  Boolean(modalEleccionDoble) ||
                  Boolean(modalEscalera) ||
                  Boolean(showRetireConfirm) ||
                  Boolean(showDefeatResultModal) ||
                  Boolean(showDrawResultModal) ||
                  Boolean(selectBankedCrestModal) ||
                  Boolean(modalLimiteCriaturas) ||
                  Boolean(spellToConfirm) ||
                  Boolean(ascendedCutscene) ||
                  Boolean(pendingRewardModal) ||
                  Boolean(tutorialCompletionModal) ||
                  Boolean(levelUpChoiceModal) ||
                  Boolean(victoryAchievementModal) ||
                  Boolean(showColiseumUnlockedHub) ||
                  Boolean(showSecretUnlockModal) ||
                  Boolean(inspectedCreature) ||
                  Boolean(deckIncompleteModal) ||
                  Boolean(deckFullModal) ||
                  Boolean(isTieredModalOpen) ||
                  Boolean(isMasterPieceModalOpen) ||
                  Boolean(isAssetDownloaderOpen) ||
                  Boolean(isTrophyModalOpen) ||
                  Boolean(showDevPanel)
                }
              />
            </ErrorBoundary>
          )}
        </div>

        {showDevPanel && (
          <DevTestingPanel
            onClose={() => setShowDevPanel(false)}
            onAddGold={() => {
              setPlayerGold((g) => g + 500);
              gameAudio.playCoinPickup();
            }}
            onMaxMana={() => {
              updateManaSync({ J1: 10, J2: 10 });
              gameAudio.playPowerupChime();
            }}
            onDamageAiMaster={() => {
              const enemyMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra);
              if (enemyMaster && enemyMaster.hpActual > 0) {
                const nextHp = Math.max(0, enemyMaster.hpActual - 8);
                recordBattleCombatStat({
                  damageDealt: Math.min(8, enemyMaster.hpActual),
                  enemiesDefeated: nextHp <= 0 ? 1 : 0,
                });
                updateUnitsSync((prev) =>
                  prev.map((u) => (u.id === enemyMaster.id ? { ...u, hpActual: nextHp } : u))
                );
                spawnFloatingText('-8 HP', enemyMaster.posicion, '#ef4444');
                gameAudio.playSwordClash();
                if (nextHp <= 0) {
                  setShowDevPanel(false);
                  handleMasterDefeated(1);
                }
              }
            }}
            onInvokeTitan={() => {
              setNivelPendiente(7);
              setMaestriaPendiente(6);
              invocacionPendienteRef.current = true;
              setInvocacionPendiente(true);
              markInvocationZones(7);
            }}
          />
        )}

        <GameMenuModal
          isOpen={isGameMenuOpen}
          onClose={() => setIsGameMenuOpen(false)}
          currentScreen={currentScreen}
          isSfxMuted={isSfxMuted}
          setIsSfxMuted={setIsSfxMuted}
          isMusicMuted={isMusicMuted}
          setIsMusicMuted={setIsMusicMuted}
          musicVolume={musicVolume}
          setMusicVolume={setMusicVolume}
          descFontSize={descFontSize}
          setDescFontSize={setDescFontSize}
          isFullscreen={isFullscreen}
          toggleAppFullscreen={toggleAppFullscreen}
          onOpenMasterPiece={handleOpenMasterPiece}
          onOpenStats={handleOpenStats}
          onOpenTrophies={handleOpenTrophies}
          onOpenTieredAchievements={handleOpenTieredAchievements}
          onOpenSaveMenu={saveProgress}
          isSaveLockedInTournament={isSaveBlockedByTournament}
          onReturnToHub={handleReturnToHub}
          FullscreenMenuBackground={FullscreenMenuBackground}
        />

        <StatsModal
          isOpen={isStatsModalOpen}
          onClose={() => {
            setIsStatsModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          playerName={playerName}
          statsWon={statsWon}
          statsCampaignLosses={statsCampaignLosses}
          statsColiseumLosses={statsColiseumLosses}
          survivalHighScore={survivalHighScore}
          statsMinionsSummoned={statsMinionsSummoned}
          campaignsProgress={campaignsProgress}
          achievements={achievements}
          unlockedCampaigns={unlockedCampaigns}
          maxPlayerHp={maxPlayerHp}
          playerLevel={playerLevel}
          playerExp={playerExp}
          forgeMasteryLevel={forgeMasteryLevel}
          forgeMasteryExp={forgeMasteryExp}
          forgeTotalAttempts={forgeTotalAttempts}
          forgeTotalSuccesses={forgeTotalSuccesses}
          onOpenAchievements={() => {
            syncAchievementsNow();
            setIsStatsModalOpen(false);
            setIsTrophyModalOpen(true);
          }}
          FullscreenStatsBackground={FullscreenMenuBackground}
        />

        <AchievementsManager
          isTrophyModalOpen={isTrophyModalOpen}
          setIsTrophyModalOpen={setIsTrophyModalOpen}
          isTieredModalOpen={isTieredModalOpen}
          setIsTieredModalOpen={setIsTieredModalOpen}
          onCloseTrophyModal={() => {
            setIsTrophyModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          onCloseTieredModal={() => {
            setIsTieredModalOpen(false);
            if (returnToMenuAfterModalRef.current) {
              returnToMenuAfterModalRef.current = false;
              setIsGameMenuOpen(true);
            }
          }}
          achievements={achievements}
          onClaimTrophyReward={handleClaimTrophyReward}
          trophyCategory={trophyCategory}
          setTrophyCategory={setTrophyCategory}
          isCampaign4Unlocked={unlockedCampaigns.includes(3)}
          descFontSize={descFontSize}
          tieredAchievements={tieredAchievements}
          onClaimTierReward={handleClaimTieredReward}
        />

        <ConfirmationModals
          showResetConfirmModal={showResetConfirmModal}
          setShowResetConfirmModal={setShowResetConfirmModal}
          onConfirmReset={() => {
            setNameInput('');
            setShowNameModal(true);
          }}
          showSaveConfirmModal={showSaveConfirmModal}
          setShowSaveConfirmModal={setShowSaveConfirmModal}
          onExecuteSaveGame={executeSaveGame}
          showReturnTitleConfirmModal={showReturnTitleConfirmModal}
          setShowReturnTitleConfirmModal={setShowReturnTitleConfirmModal}
          onConfirmReturnToTitle={() => {
            setShowReturnTitleConfirmModal(false);
            setIsCampaignLoadingActive(false);
            setIsCombatLoadingActive(false);
            setLoadingCampaignMeta(null);
            setCombatLoadingMeta(null);
            resetCombatSessionState();
            setFloatingTexts([]);
            setSpellVFXList([]);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            setTournamentSavedSnapshot(null);
            setPendingTournamentContender(null);
            setHasStartedAnyCampaign(false);
            setHasEnteredCampaignSession(false);
            gameStatusRef.current = 'START';
            setGameState((prev) => ({ ...prev, status: 'START' }));
            currentScreenRef.current = 'TITLE';
            setCurrentScreen('TITLE');
            gameAudio.playCrispClick();
            if (checkHasActualSavedGame()) {
              loadSavedProgress({ targetScreen: 'TITLE' });
            } else {
              setHasSavedGame(false);
            }
          }}
          showExitConfirmModal={showExitConfirmModal}
          setShowExitConfirmModal={setShowExitConfirmModal}
          onConfirmExitGame={() => {
            const navAny = navigator as any;
            if (navAny?.app?.exitApp) {
              try {
                navAny.app.exitApp();
                return;
              } catch (_) {}
            }
            if (navAny?.device?.exitApp) {
              try {
                navAny.device.exitApp();
                return;
              } catch (_) {}
            }
            try {
              window.close();
            } catch (_) {}
            try {
              window.parent.postMessage({ type: 'EXIT_GAME' }, '*');
            } catch (_) {}
            setShowExitConfirmModal(false);
            setCurrentScreen('TITLE');
          }}
        />

        <CampaignSelectorModal
          isOpen={isCampaignSelectorOpen}
          onClose={() => setIsCampaignSelectorOpen(false)}
          selectedCampaignIndex={selectedCampaignIndex}
          setSelectedCampaignIndex={setSelectedCampaignIndex}
          unlockedCampaigns={unlockedCampaigns}
          activeCampaignIndex={activeCampaignIndex}
          campaignsProgress={campaignsProgress}
          isTournamentInProgress={isUnresolvedTournament}
          onLaunchCampaign={(idx, restart) => launchSelectedCampaign(idx, restart)}
          onShowLockedAlert={(modalData) => setLockedCampaignAlertModal(modalData)}
        />

        <CombatPreloaderScreen
          isOpen={isCombatLoadingActive}
          encounterTitle={combatLoadingMeta?.title || 'Arena de Combate'}
          encounterSubtitle={combatLoadingMeta?.subtitle}
          accentColor={combatLoadingMeta?.accent || '#f59e0b'}
          bgUrl={combatLoadingMeta?.bgUrl}
          bgCandidates={combatLoadingMeta?.bgCandidates}
          onBoardReady={() => setIsCombatBoardReady(true)}
          onCancel={() => {
            if (!isCombatEnvironmentLoadSettled()) {
              disposeCombatBoardAsset(true);
              setIsCombatBoardReady(false);
            }
            setIsCombatLoadingActive(false);
            setIsSurvivalMode(false);
            setIsGladiatorDuelMode(false);
            setGladiatorDuelRival(null);
            activeAlleyOpponentRef.current = null;
            setActiveAlleyOpponent(null);
            if (
              campaignPhase === 'TOURNAMENT' &&
              !isSurvivalMode &&
              !isGladiatorDuelMode &&
              Boolean(activeTournamentContender)
            ) {
              if (tournamentRound === 1) {
                setTournamentSavedSnapshot(null);
                setActiveTournamentContender(null);
                setPendingTournamentContender(null);
                setCampaignsProgress((prev) => ({
                  ...prev,
                  [activeCampaignIndex]: {
                    ...prev[activeCampaignIndex],
                    tournamentSavedSnapshot: null,
                  },
                }));
              } else {
                setPendingTournamentContender(activeTournamentContender);
                setActiveTournamentContender(null);
              }
            }
            const targetScreen = combatOriginScreenRef.current || 'CAMPAIGN_HUB';
            if (targetScreen === 'COLISEUM_INTERIOR') {
              setLastCityPlayerPos([0, 0, -32.0]);
            }
            setCurrentScreen(targetScreen);
            syncGameStatus('START');
          }}
          onLoaded={() => {
            setIsCombatBoardReady(true);
            setIsCombatLoadingActive(false);
            if (specialRunes.length > 0) {
              setTimeout(() => {
                triggerBattleMessage(
                  isSurvivalMode
                    ? `🔥 ¡COLISEO AVANZADO: EL SUELO ARDE CON ${specialRunes.length} RUNAS MÍSTICAS DE PODER!`
                    : `🔮 ¡EL TABLERO CONTIENE ${specialRunes.length} CASILLAS CON RUNAS MÍSTICAS (Fuego, Curación o Maná)!`,
                  isSurvivalMode ? '#f43f5e' : activeCampaignIndex === 3 ? '#22d3ee' : '#f97316'
                );
              }, 600);
            }
          }}
        />

        <CampaignLoadingScreen
          isOpen={isCampaignLoadingActive}
          campaignNumber={loadingCampaignMeta?.num || 1}
          campaignTitle={loadingCampaignMeta?.title || 'El Camino al Torneo'}
          accentColor={loadingCampaignMeta?.accent || '#f59e0b'}
          bgUrl={loadingCampaignMeta?.bgUrl}
          isSceneReady={isCitySceneReady}
          sceneError={citySceneError}
          onModelsReady={() => setIsCityModelsReady(true)}
          onRetryScene={() => {
            setCitySceneError(null);
            setIsCitySceneReady(false);
            setCitySceneRetryKey((k) => k + 1);
          }}
          onCancel={() => {
            disposeUnusedCityAssets(true);
            setCitySceneError(null);
            setIsCityModelsReady(false);
            setIsCitySceneReady(false);
            setIsCampaignLoadingActive(false);
            setCurrentScreen('CAMPAIGN_HUB');
          }}
          onLoaded={() => {
            setCitySceneError(null);
            setIsCityModelsReady(true);
            setIsCampaignLoadingActive(false);
            gameAudio.playVictoryFanfare();
            triggerBattleMessage(
              `¡Modelos 3D e iluminación cargados! Explora la Ciudadela y combate.`,
              loadingCampaignMeta?.accent || '#fbbf24'
            );
          }}
        />

        <ColiseumDifficultyModal
          isOpen={isColiseumDifficultyModalOpen}
          onClose={() => setIsColiseumDifficultyModalOpen(false)}
          survivalDifficulty={survivalDifficulty}
          setSurvivalDifficulty={setSurvivalDifficulty}
          onStartSurvival={(diff) => {
            setIsColiseumDifficultyModalOpen(false);
            if (!checkDeckComplete('entrar al Coliseo')) {
              return;
            }
            gameAudio.playConfirmSelect();
            setIsSurvivalMode(true);
            setSurvivalWave(1);
            setSurvivalDifficulty(diff);
            lastPlayedSurvivalDifficultyRef.current = diff;
            enterCombat('survival_wave_1', undefined, undefined, {
              isSurvival: true,
              survivalDiff: diff,
              survivalWave: 1,
            });
            triggerBattleMessage(`¡ENTRANDO AL COLISEO EN MODO ${diff}!`, '#f43f5e');
          }}
          MAIN_RAW_BASE={MAIN_RAW_BASE}
          MAIN_CDN_BASE={MAIN_CDN_BASE}
        />

        <NewCampaignModal
          isOpen={showNameModal}
          nameInput={nameInput}
          setNameInput={setNameInput}
          onConfirmName={handleConfirmName}
          onClose={() => setShowNameModal(false)}
          assignedSummary={assignedSummary}
          secretCodeActivatedModal={secretCodeActivatedModal}
          playerDeck={playerDeck}
          onConfirmSummary={() => {
            setAssignedSummary(null);
            setSecretCodeActivatedModal(false);
            setCurrentScreen('CAMPAIGN_HUB');
            gameAudio.playConfirmSelect();
          }}
          FullscreenGameLogo={FullscreenGameLogo}
        />

        <SecondaryModals
          lockedCampaignAlertModal={lockedCampaignAlertModal}
          onCloseLockedCampaignAlert={() => setLockedCampaignAlertModal(null)}
          deckIncompleteModal={deckIncompleteModal}
          onCloseDeckIncomplete={() => setDeckIncompleteModal(null)}
          deckFullModal={deckFullModal}
          onCloseDeckFull={() => setDeckFullModal(false)}
          secretCodeActivatedModal={secretCodeActivatedModal && !assignedSummary}
          onCloseSecretCodeModal={() => setSecretCodeActivatedModal(false)}
          showSecretUnlockModal={showSecretUnlockModal}
          onCloseSecretUnlockModal={() => setShowSecretUnlockModal(false)}
          inspectedCreature={inspectedCreature}
          onCloseInspectedCreature={() => setInspectedCreature(null)}
          FullscreenCodexBackground={FullscreenCodexBackground}
          isHowToPlayOpen={isHowToPlayOpen}
          onCloseHowToPlay={() => setIsHowToPlayOpen(false)}
        />

        {isMasterPieceModalOpen && (
          <MasterPieceModal
            playerName={playerName}
            playerLevel={playerLevel}
            maxPlayerHp={maxPlayerHp}
            masterAtkBonus={masterAtkBonus}
            masterStartingManaBonus={masterStartingManaBonus}
            masterShieldChargeLevel={masterShieldChargeLevel}
            masterCustomization={masterCustomization}
            onUpdateMasterCustomization={setMasterCustomization}
            orbBank={orbBank}
            onUpdateOrbBank={setOrbBank}
            triggerNotification={(text, color) => triggerBattleMessage(text, color)}
            onClose={() => {
              returnToMenuAfterModalRef.current = false;
              setIsMasterPieceModalOpen(false);
              setIsGameMenuOpen(true);
            }}
          />
        )}

        {isAssetDownloaderOpen && (
          <DiskCacheModal
            isOpen={isAssetDownloaderOpen}
            onClose={() => setIsAssetDownloaderOpen(false)}
          />
        )}

        {levelUpChoiceModal && (
          <LevelUpChoiceModal
            isOpen={Boolean(levelUpChoiceModal)}
            newLevel={levelUpChoiceModal.newLevel}
            pendingRemainingCount={pendingLevelUpQueue.length}
            maxPlayerHp={maxPlayerHp}
            masterAtkBonus={masterAtkBonus}
            masterStartingManaBonus={masterStartingManaBonus}
            masterShieldChargeLevel={masterShieldChargeLevel}
            onUpgradeHp={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMaxPlayerHp((prev) => prev + 4);
              triggerBattleMessage('❤️ ¡+4 HP Máximo permanente para tu Rey Soberano!', '#10b981');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeAtk={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMasterAtkBonus((prev) => prev + 1);
              triggerBattleMessage('⚔️ ¡+1 de Ataque (ATK) permanente para tu Rey Soberano!', '#f43f5e');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeStartingMana={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              setMasterStartingManaBonus((prev) => prev + 1);
              triggerBattleMessage('⚡ ¡+1 de Maná inicial en todas las batallas!', '#38bdf8');
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onUpgradeShield={() => {
              const currentLvl = levelUpChoiceModal.newLevel;
              const nextShieldLevel = masterShieldChargeLevel + 1;
              setMasterShieldChargeLevel(nextShieldLevel);
              triggerBattleMessage(
                `🛡️ ¡Manto del Bastión Nv.${nextShieldLevel}! Empiezas cada combate con ${nextShieldLevel} ${
                  nextShieldLevel === 1 ? 'carga' : 'cargas'
                } de Escudo Arcano.`,
                '#fbbf24'
              );
              gameAudio.playLevelUpStinger();
              advanceLevelUpModal(currentLvl);
            }}
            onClose={() => advanceLevelUpModal()}
          />
        )}

        {isGladiatorDuelModalOpen && (
          <GladiatorDuelModal
            playerGold={playerGold}
            activeCampaignIndex={activeCampaignIndex}
            unlockedCampaigns={unlockedCampaigns}
            completedCampaigns={Object.entries(campaignsProgress)
              .filter(([, p]) => Boolean(p?.completed))
              .map(([idx]) => Number(idx))}
            unlockedGladiators={defeatedTournamentContenders}
            onStartDuel={(contender, handicap) => {
              setIsGladiatorDuelModalOpen(false);
              if (!checkDeckComplete('entrar al Duelo de Gladiadores')) {
                return;
              }
              gameAudio.playConfirmSelect();
              setIsGladiatorDuelMode(true);
              setGladiatorDuelRival(contender);
              setGladiatorDuelHandicap(handicap);
              enterCombat(`duel_${contender.id}`, undefined, contender, {
                isGladiatorDuel: true,
                duelRival: contender,
                duelHandicap: handicap,
              });
              triggerBattleMessage(
                `⚔️ ¡DUELO DE GLADIADORES: ${contender.name.toUpperCase()} [${handicap}]!`,
                '#f59e0b'
              );
            }}
            onClose={() => setIsGladiatorDuelModalOpen(false)}
          />
        )}

        <BattleEndOverlays
          battleStats={battleCombatStats}
          pendingRewardModal={pendingRewardModal}
          setPendingRewardModal={setPendingRewardModal}
          activeCampaignIndex={activeCampaignIndex}
          playerLevel={playerLevel}
          setPlayerDeck={setPlayerDeck}
          setOrbBank={setOrbBank}
          setLevelUpChoiceModal={setLevelUpChoiceModal}
          onTriggerLevelUps={enqueueLevelUps}
          isLevelUpChoiceModalOpen={Boolean(levelUpChoiceModal)}
          triggerNotification={(text, color) => triggerBattleMessage(text, color)}
          victoryAchievementModal={victoryAchievementModal}
          onContinueFromVictoryAchievement={() => {
            setFloatingTexts([]);
            setSpellVFXList([]);
            setVictoryAchievementModal(null);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setJustCrownedChampion(false);
            setTournamentRound(1);
            setCurrentScreen('CITY_EXPLORATION');
            syncGameStatus('START');
            gameAudio.playVictoryFanfare();
          }}
          tutorialCompletionModal={tutorialCompletionModal}
          onCloseTutorialCompletion={() => {
            gameAudio.playConfirmSelect();
            setFloatingTexts([]);
            setSpellVFXList([]);
            if (tutorialCompletionModal?.exitPos) {
              setLastCityPlayerPos(tutorialCompletionModal.exitPos);
            }
            setModalEscalera(null);
            setTutorialCompletionModal(null);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            setActiveCityDialogue(null);
            setCurrentScreen('CITY_EXPLORATION');
            syncGameStatus('START');
          }}
          showColiseumUnlockedHub={showColiseumUnlockedHub}
          onContinueFromColiseumUnlocked={() => {
            setFloatingTexts([]);
            setSpellVFXList([]);
            setShowColiseumUnlockedHub(false);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setCurrentScreen('CITY_EXPLORATION');
            syncGameStatus('START');
            gameAudio.playConfirmSelect();
          }}
          showDefeatResultModal={showDefeatResultModal}
          onCloseDefeatResult={() => {
            const wasTutorial = Boolean(activeHouseTutorial);
            const houseExitPos = currentVisitedHouse
              ? getHouseSafeExitPos(currentVisitedHouse)
              : null;
            setFloatingTexts([]);
            setSpellVFXList([]);
            setShowDefeatResultModal(false);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            if (wasTutorial) {
              if (houseExitPos) setLastCityPlayerPos(houseExitPos);
              setCurrentScreen('CITY_EXPLORATION');
            } else if (isGladiatorDuelMode) {
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else if (isSurvivalMode) {
              setIsSurvivalMode(false);
              if (survivalOriginScreen === 'CAMPAIGN_HUB') {
                setCurrentScreen('CAMPAIGN_HUB');
              } else {
                setLastCityPlayerPos([0, 0, -32.0]);
                setCurrentScreen('COLISEUM_INTERIOR');
              }
            } else if (
              currentScreen === 'COMBAT' &&
              campaignPhase === 'TOURNAMENT' &&
              !activeAlleyOpponentRef.current
            ) {
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else {
              if (lastChallengedNpcCoordRef.current) {
                setLastCityPlayerPos(lastChallengedNpcCoordRef.current);
              }
              setCurrentScreen('CITY_EXPLORATION');
            }
            syncGameStatus('START');
          }}
          showDrawResultModal={showDrawResultModal}
          onCloseDrawResult={() => {
            const wasTutorial = Boolean(activeHouseTutorial);
            const houseExitPos = currentVisitedHouse
              ? getHouseSafeExitPos(currentVisitedHouse)
              : null;
            setFloatingTexts([]);
            setSpellVFXList([]);
            setShowDrawResultModal(false);
            setActiveHouseTutorial(null);
            isTutorialBattleActiveRef.current = false;
            restoreTutorialEquippedSpells();
            if (wasTutorial) {
              if (houseExitPos) setLastCityPlayerPos(houseExitPos);
              setCurrentScreen('CITY_EXPLORATION');
            } else if (isGladiatorDuelMode) {
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else if (isSurvivalMode) {
              setIsSurvivalMode(false);
              if (survivalOriginScreen === 'CAMPAIGN_HUB') {
                setCurrentScreen('CAMPAIGN_HUB');
              } else {
                setLastCityPlayerPos([0, 0, -32.0]);
                setCurrentScreen('COLISEUM_INTERIOR');
              }
            } else if (
              currentScreen === 'COMBAT' &&
              campaignPhase === 'TOURNAMENT' &&
              !activeAlleyOpponentRef.current
            ) {
              setLastCityPlayerPos([0, 0, -32.0]);
              setCurrentScreen('COLISEUM_INTERIOR');
            } else {
              if (lastChallengedNpcCoordRef.current) {
                setLastCityPlayerPos(lastChallengedNpcCoordRef.current);
              }
              setCurrentScreen('CITY_EXPLORATION');
            }
            syncGameStatus('START');
          }}
          isGladiatorDuelMode={isGladiatorDuelMode}
          gladiatorDuelRival={gladiatorDuelRival}
          gladiatorDuelHandicap={gladiatorDuelHandicap}
          isSurvivalMode={isSurvivalMode}
          survivalWave={survivalWave}
          survivalDifficulty={survivalDifficulty}
          campaignPhase={campaignPhase}
          isAlleyBattle={Boolean(activeAlleyOpponent)}
          isTutorialBattle={Boolean(activeHouseTutorial)}
          survivalOriginScreen={survivalOriginScreen}
          isVictoryOverlayOpen={
            gameState.status === 'VICTORY' && !pendingPostRewardCityExitRef.current
          }
          survivalHighScore={survivalHighScore}
          tournamentRound={tournamentRound}
          completedTournamentRound={
            activeTournamentContender?.phaseRound ??
            (justCrownedChampion ? 3 : Math.max(1, tournamentRound - 1))
          }
          activeTournamentContender={activeTournamentContender}
          nextTournamentContender={(() => {
            if (campaignPhase !== 'TOURNAMENT' || !activeTournamentContender || justCrownedChampion) {
              return null;
            }
            if (pendingTournamentContender && pendingTournamentContender.phaseRound === tournamentRound) {
              return pendingTournamentContender;
            }
            const roster = getTournamentRosterForCampaign(activeCampaignIndex);
            const roundContenders = roster.filter((c) => c.phaseRound === tournamentRound);
            const undefeated = roundContenders.filter(
              (c) => !defeatedTournamentContenders.includes(c.id)
            );
            return undefeated[0] || roundContenders[0] || null;
          })()}
          defeatedAlleyOpponentsCount={defeatedAlleyOpponents.length}
          isCampaignAlreadyCompleted={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
          tournamentCompletionsCount={campaignsProgress[activeCampaignIndex]?.completionsCount || 0}
          victoryRewardGold={lastVictoryGoldReward}
          victoryRewardExp={lastVictoryExpReward}
          isChampionOfCampaign={justCrownedChampion}
          onFinishAlleyReward={(willOpenLevelUp) => {
            if (showColiseumUnlockedHub) {
              pendingPostRewardCityExitRef.current = false;
              return;
            }
            if (willOpenLevelUp) {
              pendingPostRewardCityExitRef.current = true;
            } else {
              setFloatingTexts([]);
              setSpellVFXList([]);
              pendingPostRewardCityExitRef.current = false;
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setCurrentScreen('CITY_EXPLORATION');
              syncGameStatus('START');
            }
          }}
          onVictoryContinue={() => {
            setFloatingTexts([]);
            setSpellVFXList([]);
            const isCampCompleted = Boolean(campaignsProgress[activeCampaignIndex]?.completed);
            if (isSurvivalMode) {
              syncGameStatus('START');
              enterCombat(`survival_wave_${survivalWave}`, undefined, undefined, {
                isSurvival: true,
                survivalDiff: survivalDifficulty,
                survivalWave: survivalWave,
              });
              triggerBattleMessage(`🔥 ¡COLISEO INFINITO: OLEADA ${survivalWave}!`, '#fbbf24');
            } else if (
              !isGladiatorDuelMode &&
              !isCampCompleted &&
              (showColiseumUnlockedHub ||
                (defeatedAlleyOpponents.length >= 12 &&
                  tournamentRound === 1 &&
                  !activeTournamentContender))
            ) {
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setCurrentScreen('CITY_EXPLORATION');
              syncGameStatus('START');
            } else if (
              !isGladiatorDuelMode &&
              campaignPhase === 'TOURNAMENT' &&
              activeTournamentContender &&
              !justCrownedChampion
            ) {
              syncGameStatus('START');
              startCampaignEncounter();
            } else {
              const wasChampionVictory = justCrownedChampion;
              setIsGladiatorDuelMode(false);
              setGladiatorDuelRival(null);
              setLastVictoryGoldReward(null);
              setLastVictoryExpReward(null);
              setJustCrownedChampion(false);
              if (wasChampionVictory) {
                setTournamentRound(1);
              }
              setCurrentScreen('CITY_EXPLORATION');
              syncGameStatus('START');
            }
          }}
          onVictoryReturnToColiseumDuel={() => {
            setFloatingTexts([]);
            setSpellVFXList([]);
            setIsGladiatorDuelMode(false);
            setGladiatorDuelRival(null);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            setLastCityPlayerPos((prev) => (prev && prev[2] < -10 ? prev : [0, 0, -20]));
            setCurrentScreen('COLISEUM_INTERIOR');
            syncGameStatus('START');
          }}
          onVictoryReturnFromSurvival={() => {
            setFloatingTexts([]);
            setSpellVFXList([]);
            setIsSurvivalMode(false);
            setLastVictoryGoldReward(null);
            setLastVictoryExpReward(null);
            if (survivalOriginScreen === 'CAMPAIGN_HUB') {
              setCurrentScreen('CAMPAIGN_HUB');
            } else {
              setLastCityPlayerPos((prev) => (prev && prev[2] < -10 ? prev : [0, 0, -20]));
              setCurrentScreen('COLISEUM_INTERIOR');
            }
            syncGameStatus('START');
          }}
        />

        {ascendedCutscene &&
          !modalLimiteCriaturas &&
          gameState.status === 'PLAYING' &&
          !showDefeatResultModal &&
          !showDrawResultModal && (
            <AscendedCutsceneOverlay
              cutscene={ascendedCutscene}
              onClose={() => setAscendedCutscene(null)}
            />
          )}

        <GlobalBattleToastSlot
          visibleOutsideCombat={
            currentScreen !== 'COMBAT' ||
            isAnyGlobalModalOpen ||
            Boolean(
              modalEleccionDoble ||
                modalEscalera ||
                showRetireConfirm ||
                selectBankedCrestModal ||
                modalLimiteCriaturas ||
                spellToConfirm ||
                ascendedCutscene
            )
          }
        />
      </div>
    </ErrorBoundary>
  );
}
