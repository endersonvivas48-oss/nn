import React from 'react';
import { BattleRewardModalData, CityDialogueData } from './types';
import { ResidentialHouseData } from './MedievalHouse';
import { CampaignProgressData } from './playerPersistenceStore';
import { InspectedCreatureData } from './SecondaryModals';
import { AppScreen } from './classicAchievementsData';
import { ErrorBoundary } from './ErrorBoundary';
import { CityExplorationView } from './CityExplorationView';
import { CityExplorationHud } from './CityExplorationHud';
import {
  CityLayoutEditorOverlay,
  CityEditorSelection,
} from './CityLayoutEditorOverlay';

export interface CityContainerProps {
  isCodexOpen: boolean;
  isCampaignLoadingActive: boolean;
  isCityModelsReady: boolean;
  citySceneRetryKey: number;
  activeCampaignIndex: number;
  playerName: string;
  campaignsProgress: Record<number, CampaignProgressData>;
  isGameMenuOpen: boolean;
  isTrophyModalOpen: boolean;
  showSaveConfirmModal: boolean;
  inspectedCreature: InspectedCreatureData | null;
  pendingRewardModal: BattleRewardModalData | null;
  isAnyGlobalModalOpen: boolean;
  isTopHudVisible: boolean;
  setIsTopHudVisible: React.Dispatch<React.SetStateAction<boolean>>;
  cityTimeOfDay: 0 | 1 | 2;
  cityCameraAngle: number;
  setCityCameraAngle: React.Dispatch<React.SetStateAction<number>>;
  cityZoomLevel: number;
  setCityZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  isFullscreen: boolean;
  toggleAppFullscreen: () => void;
  isUnresolvedTournament: boolean;
  saveProgress: () => void;
  setIsGameMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCityEditorOpen: boolean;
  setIsCityEditorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  cityEditorSelectedEntity: CityEditorSelection | null;
  setCityEditorSelectedEntity: React.Dispatch<React.SetStateAction<CityEditorSelection | null>>;
  cityEditorMoveOnFloorClick: boolean;
  setCityEditorMoveOnFloorClick: React.Dispatch<React.SetStateAction<boolean>>;
  cityEditorSnapToGrid: boolean;
  setCityEditorSnapToGrid: React.Dispatch<React.SetStateAction<boolean>>;
  cityEditorShowAllSections: boolean;
  setCityEditorShowAllSections: React.Dispatch<React.SetStateAction<boolean>>;
  lastCityPlayerPos: [number, number, number];
  setLastCityPlayerPos: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  activeCityDialogue: CityDialogueData | null;
  setActiveCityDialogue: React.Dispatch<React.SetStateAction<CityDialogueData | null>>;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  alleyCurrentFight: number;
  defeatedAlleyOpponents: string[];
  onStartAlleyFight: (oppId?: string, spawnPos?: [number, number, number]) => void;
  onEnterArena: () => void;
  onEnterShop: () => void;
  onEnterWorkshop: () => void;
  onEnterTavern: () => void;
  onOpenCodex: () => void;
  onOpenSpellbook: () => void;
  onReturnToHub: () => void;
  onEnterHouse: (house: ResidentialHouseData) => void;
  setCitySceneError: React.Dispatch<React.SetStateAction<string | null>>;
  setIsCitySceneReady: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCampaignLoadingActive: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
}

export const CityContainer: React.FC<CityContainerProps> = ({
  isCodexOpen,
  isCampaignLoadingActive,
  isCityModelsReady,
  citySceneRetryKey,
  activeCampaignIndex,
  playerName,
  campaignsProgress,
  isGameMenuOpen,
  isTrophyModalOpen,
  showSaveConfirmModal,
  inspectedCreature,
  pendingRewardModal,
  isAnyGlobalModalOpen,
  isTopHudVisible,
  setIsTopHudVisible,
  cityTimeOfDay,
  cityCameraAngle,
  setCityCameraAngle,
  cityZoomLevel,
  setCityZoomLevel,
  isFullscreen,
  toggleAppFullscreen,
  isUnresolvedTournament,
  saveProgress,
  setIsGameMenuOpen,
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
  campaignPhase,
  alleyCurrentFight,
  defeatedAlleyOpponents,
  onStartAlleyFight,
  onEnterArena,
  onEnterShop,
  onEnterWorkshop,
  onEnterTavern,
  onOpenCodex,
  onOpenSpellbook,
  onReturnToHub,
  onEnterHouse,
  setCitySceneError,
  setIsCitySceneReady,
  setIsCampaignLoadingActive,
  setCurrentScreen,
}) => {
  return (
    <>
      {!isCodexOpen && (
        <CityExplorationHud
          isTopHudVisible={isTopHudVisible}
          onToggleTopHud={() => setIsTopHudVisible((prev) => !prev)}
          cityTimeOfDay={cityTimeOfDay}
          cityCameraAngle={cityCameraAngle}
          setCityCameraAngle={setCityCameraAngle}
          cityZoomLevel={cityZoomLevel}
          setCityZoomLevel={setCityZoomLevel}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleAppFullscreen}
          isUnresolvedTournament={isUnresolvedTournament}
          onSaveProgress={saveProgress}
          onOpenGameMenu={() => setIsGameMenuOpen(true)}
          isEditorOpen={isCityEditorOpen}
          onToggleEditor={() => setIsCityEditorOpen((prev) => !prev)}
        />
      )}

      {!isCodexOpen && (
        <CityLayoutEditorOverlay
          isOpen={isCityEditorOpen && !isAnyGlobalModalOpen && !activeCityDialogue}
          onClose={() => setIsCityEditorOpen(false)}
          activeCampaignIndex={activeCampaignIndex}
          playerPos={lastCityPlayerPos}
          selectedEntity={cityEditorSelectedEntity}
          onSelectEntity={setCityEditorSelectedEntity}
          moveOnFloorClick={cityEditorMoveOnFloorClick}
          setMoveOnFloorClick={setCityEditorMoveOnFloorClick}
          snapToGrid={cityEditorSnapToGrid}
          setSnapToGrid={setCityEditorSnapToGrid}
          showAllSections={cityEditorShowAllSections}
          setShowAllSections={setCityEditorShowAllSections}
          onFocusPosition={(pos) => setLastCityPlayerPos(pos)}
        />
      )}

      {(!isCampaignLoadingActive || isCityModelsReady) && (
        <ErrorBoundary
          key={`eb_city_${citySceneRetryKey}`}
          fallbackTitle="ERROR EN EL ENTORNO 3D DE LA CIUDAD"
          fallbackMessage="El dispositivo no pudo renderizar la escena 3D de la Ciudadela."
          onError={(err) => {
            const errMsg =
              err instanceof Error
                ? err.message
                : 'No se pudo inicializar el entorno 3D de la Ciudadela.';
            setCitySceneError(errMsg);
          }}
          onResetToSafeScreen={() => {
            setCitySceneError(null);
            setIsCitySceneReady(false);
            setIsCampaignLoadingActive(false);
            setCurrentScreen('CAMPAIGN_HUB');
          }}
        >
          <CityExplorationView
            key={`city_view_${citySceneRetryKey}`}
            playerName={playerName}
            activeCampaignIndex={activeCampaignIndex}
            isChampionOfCampaign={Boolean(campaignsProgress[activeCampaignIndex]?.completed)}
            completionsCount={campaignsProgress[activeCampaignIndex]?.completionsCount || 0}
            isGameMenuOpen={isGameMenuOpen}
            isCodexOpen={isCodexOpen}
            isTrophyOpen={isTrophyModalOpen}
            isSaveModalOpen={showSaveConfirmModal}
            isInspecting={Boolean(inspectedCreature)}
            pendingRewardModal={pendingRewardModal}
            isGlobalModalOpen={isAnyGlobalModalOpen}
            cityCameraAngle={cityCameraAngle}
            cityZoomLevel={cityZoomLevel}
            activeCityDialogue={activeCityDialogue}
            setActiveCityDialogue={setActiveCityDialogue}
            lastCityPlayerPos={lastCityPlayerPos}
            setLastCityPlayerPos={setLastCityPlayerPos}
            campaignPhase={campaignPhase}
            alleyCurrentFight={alleyCurrentFight}
            defeatedAlleyOpponents={defeatedAlleyOpponents}
            cityTimeOfDay={cityTimeOfDay}
            onStartAlleyFight={onStartAlleyFight}
            onEnterArena={onEnterArena}
            onEnterShop={onEnterShop}
            onEnterWorkshop={onEnterWorkshop}
            onEnterTavern={onEnterTavern}
            onOpenCodex={onOpenCodex}
            onOpenSpellbook={onOpenSpellbook}
            onReturnToHub={onReturnToHub}
            onEnterHouse={onEnterHouse}
            onSceneReady={() => {
              setCitySceneError(null);
              setIsCitySceneReady(true);
            }}
            onSceneError={(msg) => setCitySceneError(msg)}
            isEditorMode={isCityEditorOpen && !isAnyGlobalModalOpen && !activeCityDialogue}
            editorSelectedEntity={cityEditorSelectedEntity}
            onEditorSelectEntity={setCityEditorSelectedEntity}
            editorMoveOnFloorClick={cityEditorMoveOnFloorClick}
            editorSnapToGrid={cityEditorSnapToGrid}
            editorShowAllSections={cityEditorShowAllSections}
          />
        </ErrorBoundary>
      )}
    </>
  );
};
