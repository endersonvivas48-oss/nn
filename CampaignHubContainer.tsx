import React from 'react';
import { gameAudio } from './utils';
import { CampaignHubView } from './CampaignHubView';
import { isCityEnvironmentLoadSettled } from './cityEnvironmentPreloader';
import { buildCampaignLoadingMeta } from './ScreenBackgrounds';
import { AppScreen } from './classicAchievementsData';

export interface CampaignHubContainerProps {
  activeCampaignIndex: number;
  isUnresolvedTournament: boolean;
  hasStartedAnyCampaign: boolean;
  hasEnteredCampaignSession: boolean;
  isForgeUnlocked: boolean;
  isKeyboardNavigationBlocked: boolean;
  checkDeckComplete: (destinationName?: string) => boolean;
  triggerBattleMessage: (text: string, color?: string) => void;
  saveProgress: () => void;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setShowReturnTitleConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCampaignSelectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsColiseumDifficultyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsGameMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSurvivalOriginScreen: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR'>
  >;
  setPreviousScreenBeforeWorkshop: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'WORKSHOP_INTERIOR'>
  >;
  setPreviousScreenBeforeShop: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'SHOP_INTERIOR' | 'SPELLBOOK'>
  >;
  setPreviousScreenBeforeSpellbook: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'TAVERN_INTERIOR'>
  >;
  setPreviousScreenBeforeForge: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'WORKSHOP_INTERIOR'>
  >;
  setLoadingCampaignMeta: React.Dispatch<
    React.SetStateAction<{
      num: number;
      title: string;
      accent: string;
      bgUrl?: string;
    } | null>
  >;
  setIsCityModelsReady: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCitySceneReady: React.Dispatch<React.SetStateAction<boolean>>;
  setCitySceneError: React.Dispatch<React.SetStateAction<string | null>>;
  setIsCampaignLoadingActive: React.Dispatch<React.SetStateAction<boolean>>;
}

export const CampaignHubContainer: React.FC<CampaignHubContainerProps> = ({
  activeCampaignIndex,
  isUnresolvedTournament,
  hasStartedAnyCampaign,
  hasEnteredCampaignSession,
  isForgeUnlocked,
  isKeyboardNavigationBlocked,
  checkDeckComplete,
  triggerBattleMessage,
  saveProgress,
  setCurrentScreen,
  setShowReturnTitleConfirmModal,
  setIsCampaignSelectorOpen,
  setIsColiseumDifficultyModalOpen,
  setIsGameMenuOpen,
  setSurvivalOriginScreen,
  setPreviousScreenBeforeWorkshop,
  setPreviousScreenBeforeShop,
  setPreviousScreenBeforeSpellbook,
  setPreviousScreenBeforeForge,
  setLoadingCampaignMeta,
  setIsCityModelsReady,
  setIsCitySceneReady,
  setCitySceneError,
  setIsCampaignLoadingActive,
}) => {
  return (
    <CampaignHubView
      onReturnToTitle={() => setShowReturnTitleConfirmModal(true)}
      onEnterCity={() => {
        const settledNow = isCityEnvironmentLoadSettled();
        setLoadingCampaignMeta(buildCampaignLoadingMeta(activeCampaignIndex));
        setIsCityModelsReady(settledNow);
        setIsCitySceneReady(false);
        setCitySceneError(null);
        setIsCampaignLoadingActive(!settledNow);
        setCurrentScreen('CITY_EXPLORATION');
      }}
      onOpenCampaigns={() => {
        setIsCampaignSelectorOpen(true);
      }}
      onOpenColiseum={() => {
        if (isUnresolvedTournament) {
          gameAudio.playErrorBuzz();
          triggerBattleMessage(
            '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de entrar al Coliseo Infinito.',
            '#ef4444'
          );
          return;
        }
        if (!checkDeckComplete('entrar al Coliseo')) return;
        setSurvivalOriginScreen('CAMPAIGN_HUB');
        setIsColiseumDifficultyModalOpen(true);
      }}
      onOpenWorkshop={() => {
        setPreviousScreenBeforeWorkshop('CAMPAIGN_HUB');
        setCurrentScreen('WORKSHOP');
      }}
      onOpenShop={() => {
        setPreviousScreenBeforeShop('CAMPAIGN_HUB');
        setCurrentScreen('SHOP');
      }}
      onOpenCodex={() => setCurrentScreen('CODEX_BOOK')}
      onOpenSpellbook={() => {
        setPreviousScreenBeforeSpellbook('CAMPAIGN_HUB');
        setCurrentScreen('SPELLBOOK');
      }}
      onOpenGameMenu={() => setIsGameMenuOpen(true)}
      onSaveGame={saveProgress}
      hasStartedAnyCampaign={hasStartedAnyCampaign}
      hasEnteredCampaignSession={hasEnteredCampaignSession}
      isForgeUnlocked={isForgeUnlocked}
      isKeyboardNavigationBlocked={isKeyboardNavigationBlocked}
      onOpenForge={() => {
        setPreviousScreenBeforeForge('CAMPAIGN_HUB');
        setCurrentScreen('FORGE');
      }}
    />
  );
};
