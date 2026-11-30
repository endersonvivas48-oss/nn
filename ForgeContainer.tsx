import React from 'react';
import { DieData, Orb } from './types';
import { ForgeView } from './ForgeView';
import { RARIDADES } from './gameCatalogData';
import { FullscreenForgeBackground } from './ScreenBackgrounds';
import { AppScreen } from './classicAchievementsData';

export interface ForgeContainerProps {
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  forgeInventory: Record<string, number>;
  setForgeInventory: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  forgeMasteryLevel: number;
  setForgeMasteryLevel: React.Dispatch<React.SetStateAction<number>>;
  forgeMasteryExp: number;
  setForgeMasteryExp: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalAttempts: number;
  setForgeTotalAttempts: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalSuccesses: number;
  setForgeTotalSuccesses: React.Dispatch<React.SetStateAction<number>>;
  previousScreenBeforeForge: 'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'WORKSHOP_INTERIOR';
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  activeCampaignIndex: number;
  nextCampaignRandom: (campIdx?: number) => number;
  triggerBattleMessage: (text: string, color?: string) => void;
  descFontSize: number;
}

export const ForgeContainer: React.FC<ForgeContainerProps> = ({
  setPlayerDeck,
  setOrbBank,
  forgeInventory,
  setForgeInventory,
  forgeMasteryLevel,
  setForgeMasteryLevel,
  forgeMasteryExp,
  setForgeMasteryExp,
  forgeTotalAttempts,
  setForgeTotalAttempts,
  forgeTotalSuccesses,
  setForgeTotalSuccesses,
  previousScreenBeforeForge,
  setCurrentScreen,
  activeCampaignIndex,
  nextCampaignRandom,
  triggerBattleMessage,
  descFontSize,
}) => {
  return (
    <ForgeView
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
      onClose={() => setCurrentScreen(previousScreenBeforeForge)}
      activeCampaignIndex={activeCampaignIndex}
      nextCampaignRandom={nextCampaignRandom}
      triggerNotification={(text, color) => triggerBattleMessage(text, color)}
      RARIDADES={RARIDADES}
      descFontSize={descFontSize}
      FullscreenForgeBackground={FullscreenForgeBackground}
    />
  );
};
