import React from 'react';
import { DieData, Orb } from './types';
import { ShopDialogueData } from './ShopInterior';
import { ShopView } from './ShopView';
import { ShopInteriorView } from './ShopInteriorView';
import { ErrorBoundary } from './ErrorBoundary';
import { OrbThumbnail } from './OrbThumbnail';
import { GoldCoinIcon } from './GoldCoinIcon';
import { CATALOG_GRIMOIRE_SPELLS, CATALOG_ELEMENT_ORBS } from './gameCatalogData';
import {
  FullscreenShopBackground,
  MAIN_CDN_BASE,
  MAIN_RAW_BASE,
} from './ScreenBackgrounds';
import { AppScreen } from './classicAchievementsData';

export interface ShopContainerProps {
  mode: 'SHOP' | 'SHOP_INTERIOR';
  playerGold: number;
  setPlayerGold: React.Dispatch<React.SetStateAction<number>>;
  playerDeck: DieData[];
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  orbBank: Orb[];
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  unlockedSpells: string[];
  setUnlockedSpells: React.Dispatch<React.SetStateAction<string[]>>;
  maxSpellSlots: number;
  setMaxSpellSlots: React.Dispatch<React.SetStateAction<number>>;
  playerLevel: number;
  playerName: string;
  isModalActive: boolean;
  shopActiveDialogue: ShopDialogueData | null;
  setShopActiveDialogue: React.Dispatch<React.SetStateAction<ShopDialogueData | null>>;
  previousScreenBeforeShop: 'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'SHOP_INTERIOR' | 'SPELLBOOK';
  setPreviousScreenBeforeShop: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'CITY_EXPLORATION' | 'SHOP_INTERIOR' | 'SPELLBOOK'>
  >;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  onExitShop: () => void;
  onOpenGameMenu: () => void;
}

export const ShopContainer: React.FC<ShopContainerProps> = ({
  mode,
  playerGold,
  setPlayerGold,
  playerDeck,
  setPlayerDeck,
  orbBank,
  setOrbBank,
  unlockedSpells,
  setUnlockedSpells,
  maxSpellSlots,
  setMaxSpellSlots,
  playerLevel,
  playerName,
  isModalActive,
  shopActiveDialogue,
  setShopActiveDialogue,
  previousScreenBeforeShop,
  setPreviousScreenBeforeShop,
  setCurrentScreen,
  onExitShop,
  onOpenGameMenu,
}) => {
  if (mode === 'SHOP') {
    return (
      <ShopView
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
        onClose={() => setCurrentScreen(previousScreenBeforeShop || 'CAMPAIGN_HUB')}
        GRIMOIRE_SPELLS={CATALOG_GRIMOIRE_SPELLS}
        ELEMENT_ORBS={CATALOG_ELEMENT_ORBS}
        OrbThumbnail={OrbThumbnail}
        GoldCoinIcon={GoldCoinIcon}
        FullscreenShopBackground={FullscreenShopBackground}
        MAIN_CDN_BASE={MAIN_CDN_BASE}
        MAIN_RAW_BASE={MAIN_RAW_BASE}
      />
    );
  }

  return (
    <ErrorBoundary
      key="eb_shop_interior"
      fallbackTitle="ERROR EN LA ESCENA 3D DE LA TIENDA"
      onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
    >
      <ShopInteriorView
        playerName={playerName}
        isModalActive={isModalActive}
        shopActiveDialogue={shopActiveDialogue}
        setShopActiveDialogue={setShopActiveDialogue}
        onOpenStoreCatalog={() => {
          setPreviousScreenBeforeShop('SHOP_INTERIOR');
          setCurrentScreen('SHOP');
        }}
        onExitShop={onExitShop}
        onOpenGameMenu={onOpenGameMenu}
      />
    </ErrorBoundary>
  );
};
