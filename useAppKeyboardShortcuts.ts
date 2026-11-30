import { useEffect, useRef } from 'react';
import { gameAudio } from './utils';
import { BankedCrestItem, CityDialogueData } from './types';
import { ResidentialHouseData, getHouseSafeExitPos } from './MedievalHouse';
import { TavernDialogueData } from './TavernInterior';
import { ShopDialogueData } from './ShopInterior';
import { WorkshopDialogueData } from './WorkshopInterior';
import { ColiseumDialogueData } from './ColiseumInterior';
import { CATALOG_ASCENDED_TITANS } from './gameCatalogData';
import { InspectedCreatureData } from './SecondaryModals';
import { AppScreen } from './classicAchievementsData';

export interface UseAppKeyboardShortcutsParams {
  currentScreenRef: React.MutableRefObject<AppScreen>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  isHowToPlayOpen: boolean;
  setIsHowToPlayOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCodexOpen: boolean;
  setIsCodexOpen: React.Dispatch<React.SetStateAction<boolean>>;
  inspectedCreature: InspectedCreatureData | null;
  setInspectedCreature: React.Dispatch<React.SetStateAction<InspectedCreatureData | null>>;
  hasSavedGame: boolean;
  checkHasActualSavedGame: () => boolean;
  titleSelectedIndex: number;
  setTitleSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  showNameModalRef: React.MutableRefObject<boolean>;
  setShowNameModal: React.Dispatch<React.SetStateAction<boolean>>;
  isCampaignSelectorOpen: boolean;
  setIsCampaignSelectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isColiseumDifficultyModalOpen: boolean;
  setIsColiseumDifficultyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isGladiatorDuelModalOpen: boolean;
  setIsGladiatorDuelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  lockedCampaignAlertModal: unknown;
  setLockedCampaignAlertModal: React.Dispatch<React.SetStateAction<any>>;
  deckIncompleteModal: unknown;
  setDeckIncompleteModal: React.Dispatch<React.SetStateAction<any>>;
  deckFullModal: boolean;
  setDeckFullModal: React.Dispatch<React.SetStateAction<boolean>>;
  currentVisitedHouse: ResidentialHouseData | null;
  isGameMenuOpen: boolean;
  setIsGameMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTrophyModalOpen: boolean;
  setIsTrophyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTieredModalOpen: boolean;
  setIsTieredModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isStatsModalOpen: boolean;
  setIsStatsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isMasterPieceModalOpen: boolean;
  setIsMasterPieceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAssetDownloaderOpen: boolean;
  setIsAssetDownloaderOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showSaveConfirmModal: boolean;
  setShowSaveConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  showReturnTitleConfirmModal: boolean;
  setShowReturnTitleConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  showExitConfirmModal: boolean;
  setShowExitConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  showResetConfirmModal: boolean;
  setShowResetConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  isHouseDialogueOpen: boolean;
  setIsHouseDialogueOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeCityDialogue: CityDialogueData | null;
  setActiveCityDialogue: React.Dispatch<React.SetStateAction<CityDialogueData | null>>;
  tavernActiveDialogue: TavernDialogueData | null;
  setTavernActiveDialogue: React.Dispatch<React.SetStateAction<TavernDialogueData | null>>;
  isTavernContractBoardOpen: boolean;
  setIsTavernContractBoardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shopActiveDialogue: ShopDialogueData | null;
  setShopActiveDialogue: React.Dispatch<React.SetStateAction<ShopDialogueData | null>>;
  workshopActiveDialogue: WorkshopDialogueData | null;
  setWorkshopActiveDialogue: React.Dispatch<React.SetStateAction<WorkshopDialogueData | null>>;
  coliseumActiveDialogue: ColiseumDialogueData | null;
  setColiseumActiveDialogue: React.Dispatch<React.SetStateAction<ColiseumDialogueData | null>>;
  setLastCityPlayerPos: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  isAnyGlobalModalOpen: boolean;
  returnToMenuAfterModalRef: React.MutableRefObject<boolean>;
  showRetireConfirm: boolean;
  setShowRetireConfirm: React.Dispatch<React.SetStateAction<boolean>>;
  selectBankedCrestModal: { level: number; crests: BankedCrestItem[] } | null;
  setSelectBankedCrestModal: React.Dispatch<
    React.SetStateAction<{ level: number; crests: BankedCrestItem[] } | null>
  >;
  ascendedCutscene: {
    titan: (typeof CATALOG_ASCENDED_TITANS)[0];
    ownerName: string;
    isPlayer: boolean;
  } | null;
  setAscendedCutscene: React.Dispatch<
    React.SetStateAction<{
      titan: (typeof CATALOG_ASCENDED_TITANS)[0];
      ownerName: string;
      isPlayer: boolean;
    } | null>
  >;
  spellToConfirm: unknown;
  hechizoEnEspera: string | null;
  cancelSpellCast: () => void;
  modalEleccionDobleRef: React.MutableRefObject<unknown>;
  modalEscaleraRef: React.MutableRefObject<unknown>;
  modalLimiteCriaturasRef: React.MutableRefObject<unknown>;
  loadSavedProgress: () => void;
  startNewCampaignFlow: () => void;
  launchSelectedCampaign: (indexToLaunch?: number, restartForce?: boolean) => void;
}

export function useAppKeyboardShortcuts(params: UseAppKeyboardShortcutsParams) {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const {
    checkHasActualSavedGame,
    modalEleccionDobleRef,
    modalEscaleraRef,
    modalLimiteCriaturasRef,
  } = params;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const p = paramsRef.current;
      const scr = p.currentScreenRef.current;

      if (scr === 'SPLASH') {
        if (
          e.repeat ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.key === 'Shift' ||
          e.key === 'Control' ||
          e.key === 'Alt' ||
          e.key === 'Meta' ||
          e.key === 'AltGraph' ||
          e.key === 'CapsLock' ||
          e.key === 'NumLock' ||
          e.key === 'ScrollLock' ||
          e.key === 'Tab' ||
          e.key === 'Escape' ||
          e.key === 'ContextMenu' ||
          e.key === 'PrintScreen' ||
          /^F\d{1,2}$/i.test(e.key) ||
          /^(Audio|Media|Launch|Browser)/i.test(e.key)
        ) {
          return;
        }
        if (
          e.key !== 'Enter' &&
          e.key !== ' ' &&
          e.key !== 'ArrowUp' &&
          e.key !== 'ArrowDown' &&
          e.key !== 'ArrowLeft' &&
          e.key !== 'ArrowRight' &&
          e.key.length !== 1
        ) {
          return;
        }
        e.preventDefault();
        gameAudio.playConfirmSelect();
        p.setCurrentScreen('TITLE');
        return;
      }

      if (e.key === 'Escape') {
        if (e.defaultPrevented) {
          return;
        }
        if (p.showNameModalRef.current) {
          e.preventDefault();
          p.setShowNameModal(false);
          return;
        }
        if (p.inspectedCreature) {
          e.preventDefault();
          p.setInspectedCreature(null);
        } else if (p.isCodexOpen) {
          e.preventDefault();
          p.setIsCodexOpen(false);
        } else if (scr === 'CODEX_BOOK') {
          e.preventDefault();
          p.setCurrentScreen('CAMPAIGN_HUB');
        } else if (p.isHowToPlayOpen) {
          e.preventDefault();
          p.setIsHowToPlayOpen(false);
        } else if (p.isColiseumDifficultyModalOpen) {
          e.preventDefault();
          p.setIsColiseumDifficultyModalOpen(false);
        } else if (p.isGladiatorDuelModalOpen) {
          e.preventDefault();
          p.setIsGladiatorDuelModalOpen(false);
        } else if (p.lockedCampaignAlertModal) {
          e.preventDefault();
          p.setLockedCampaignAlertModal(null);
        } else if (p.deckIncompleteModal) {
          e.preventDefault();
          p.setDeckIncompleteModal(null);
        } else if (p.deckFullModal) {
          e.preventDefault();
          p.setDeckFullModal(false);
        } else if (p.isCampaignSelectorOpen) {
          e.preventDefault();
          p.setIsCampaignSelectorOpen(false);
        } else if (p.showSaveConfirmModal) {
          e.preventDefault();
          p.setShowSaveConfirmModal(false);
        } else if (p.showReturnTitleConfirmModal) {
          e.preventDefault();
          p.setShowReturnTitleConfirmModal(false);
        } else if (p.showExitConfirmModal) {
          e.preventDefault();
          p.setShowExitConfirmModal(false);
        } else if (p.showResetConfirmModal) {
          e.preventDefault();
          p.setShowResetConfirmModal(false);
        } else if (p.isMasterPieceModalOpen) {
          e.preventDefault();
          p.setIsMasterPieceModalOpen(false);
          if (p.returnToMenuAfterModalRef.current) {
            p.returnToMenuAfterModalRef.current = false;
            p.setIsGameMenuOpen(true);
          }
        } else if (p.isAssetDownloaderOpen) {
          e.preventDefault();
          p.setIsAssetDownloaderOpen(false);
        } else if (p.isTrophyModalOpen) {
          e.preventDefault();
          p.setIsTrophyModalOpen(false);
          if (p.returnToMenuAfterModalRef.current) {
            p.returnToMenuAfterModalRef.current = false;
            p.setIsGameMenuOpen(true);
          }
        } else if (p.isTieredModalOpen) {
          e.preventDefault();
          p.setIsTieredModalOpen(false);
          if (p.returnToMenuAfterModalRef.current) {
            p.returnToMenuAfterModalRef.current = false;
            p.setIsGameMenuOpen(true);
          }
        } else if (p.isStatsModalOpen) {
          e.preventDefault();
          p.setIsStatsModalOpen(false);
          if (p.returnToMenuAfterModalRef.current) {
            p.returnToMenuAfterModalRef.current = false;
            p.setIsGameMenuOpen(true);
          }
        } else if (p.isGameMenuOpen) {
          e.preventDefault();
          p.setIsGameMenuOpen(false);
        } else if (p.showRetireConfirm) {
          e.preventDefault();
          p.setShowRetireConfirm(false);
        } else if (p.spellToConfirm) {
          e.preventDefault();
          p.cancelSpellCast();
        } else if (p.selectBankedCrestModal) {
          e.preventDefault();
          p.setSelectBankedCrestModal(null);
        } else if (p.ascendedCutscene) {
          e.preventDefault();
          p.setAscendedCutscene(null);
        } else if (p.hechizoEnEspera) {
          e.preventDefault();
          p.cancelSpellCast();
        } else if (
          modalEleccionDobleRef.current ||
          modalEscaleraRef.current ||
          modalLimiteCriaturasRef.current ||
          p.isAnyGlobalModalOpen
        ) {
          e.preventDefault();
          return;
        } else if (scr === 'CITY_EXPLORATION' && p.activeCityDialogue) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setActiveCityDialogue(null);
        } else if (scr === 'TAVERN_INTERIOR' && p.isTavernContractBoardOpen) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setIsTavernContractBoardOpen(false);
        } else if (scr === 'TAVERN_INTERIOR' && p.tavernActiveDialogue) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setTavernActiveDialogue(null);
        } else if (scr === 'SHOP_INTERIOR' && p.shopActiveDialogue) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setShopActiveDialogue(null);
        } else if (scr === 'WORKSHOP_INTERIOR' && p.workshopActiveDialogue) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setWorkshopActiveDialogue(null);
        } else if (scr === 'COLISEUM_INTERIOR' && p.coliseumActiveDialogue) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setColiseumActiveDialogue(null);
        } else if (scr === 'HOUSE_INTERIOR') {
          e.preventDefault();
          if (p.isHouseDialogueOpen) {
            p.setIsHouseDialogueOpen(false);
            return;
          }
          gameAudio.playConfirmSelect();
          if (p.currentVisitedHouse) {
            p.setLastCityPlayerPos(getHouseSafeExitPos(p.currentVisitedHouse));
          }
          p.setIsHouseDialogueOpen(false);
          p.setActiveCityDialogue(null);
          p.setCurrentScreen('CITY_EXPLORATION');
        } else if (
          scr === 'COMBAT' ||
          scr === 'CITY_EXPLORATION' ||
          scr === 'TAVERN_INTERIOR' ||
          scr === 'SHOP_INTERIOR' ||
          scr === 'WORKSHOP_INTERIOR' ||
          scr === 'COLISEUM_INTERIOR'
        ) {
          e.preventDefault();
          gameAudio.playCrispClick();
          p.setIsGameMenuOpen((prev) => !prev);
        }
        return;
      }

      if (p.showNameModalRef.current) {
        return;
      }

      if (p.isCampaignSelectorOpen) {
        if (p.lockedCampaignAlertModal) {
          return;
        }
        const targetEl =
          (e.target as HTMLElement | null) || (document.activeElement as HTMLElement | null);
        const isInteractiveTarget = Boolean(
          targetEl &&
            targetEl.closest(
              'button, a, input, textarea, select, [role="button"], [contenteditable="true"]'
            )
        );
        if (isInteractiveTarget) {
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          p.launchSelectedCampaign();
          return;
        }
        return;
      }

      if (
        scr === 'TITLE' &&
        !p.isCodexOpen &&
        !p.inspectedCreature &&
        !p.isAnyGlobalModalOpen
      ) {
        const targetEl =
          (e.target as HTMLElement | null) || (document.activeElement as HTMLElement | null);
        const interactiveAncestor = targetEl
          ? (targetEl.closest(
              'button, a, input, textarea, select, [role="button"], [contenteditable="true"]'
            ) as HTMLElement | null)
          : null;
        const isInteractiveTarget = Boolean(interactiveAncestor);
        const hasActualSave = p.hasSavedGame && checkHasActualSavedGame();
        const optionCount = hasActualSave ? 3 : 2;
        const clampedCurrentIdx = Math.max(0, Math.min(p.titleSelectedIndex, optionCount - 1));
        if (e.key === 'ArrowDown' || e.key === 'Down') {
          e.preventDefault();
          if (interactiveAncestor && typeof interactiveAncestor.blur === 'function') {
            interactiveAncestor.blur();
          }
          gameAudio.playCrispClick();
          p.setTitleSelectedIndex((clampedCurrentIdx + 1) % optionCount);
        } else if (e.key === 'ArrowUp' || e.key === 'Up') {
          e.preventDefault();
          if (interactiveAncestor && typeof interactiveAncestor.blur === 'function') {
            interactiveAncestor.blur();
          }
          gameAudio.playCrispClick();
          p.setTitleSelectedIndex((clampedCurrentIdx - 1 + optionCount) % optionCount);
        } else if (!isInteractiveTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          const selIdx = clampedCurrentIdx;
          if (hasActualSave) {
            if (selIdx === 0) {
              p.loadSavedProgress();
            } else if (selIdx === 1) {
              p.startNewCampaignFlow();
            } else {
              gameAudio.playCrispClick();
              p.setShowExitConfirmModal(true);
            }
          } else {
            if (selIdx === 0) {
              p.startNewCampaignFlow();
            } else {
              gameAudio.playCrispClick();
              p.setShowExitConfirmModal(true);
            }
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    checkHasActualSavedGame,
    modalEleccionDobleRef,
    modalEscaleraRef,
    modalLimiteCriaturasRef,
  ]);
}
