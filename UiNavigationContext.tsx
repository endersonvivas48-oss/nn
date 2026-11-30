import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { AppScreen } from './classicAchievementsData';
import { CityDialogueData } from './types';
import { ResidentialHouseData } from './MedievalHouse';
import { TavernDialogueData } from './TavernInterior';
import { ShopDialogueData } from './ShopInterior';
import { WorkshopDialogueData } from './WorkshopInterior';
import { ColiseumDialogueData } from './ColiseumInterior';
import type { CityEditorSelection } from './CityLayoutEditorOverlay';
import { isCityEnvironmentLoadSettled } from './cityEnvironmentPreloader';
import { isCombatEnvironmentLoadSettled } from './Game';
import { AppModalState, useAppModalState } from './useAppModalState';

export type PreviousShopScreen =
  | 'CAMPAIGN_HUB'
  | 'CITY_EXPLORATION'
  | 'SHOP_INTERIOR'
  | 'SPELLBOOK';
export type PreviousWorkshopScreen =
  | 'CAMPAIGN_HUB'
  | 'CITY_EXPLORATION'
  | 'WORKSHOP_INTERIOR';
export type PreviousSpellbookScreen =
  | 'CAMPAIGN_HUB'
  | 'CITY_EXPLORATION'
  | 'TAVERN_INTERIOR';

export interface CampaignLoadingMeta {
  num: number;
  title: string;
  accent: string;
  bgUrl?: string;
}

export interface CombatLoadingMeta {
  title: string;
  subtitle: string;
  accent: string;
  bgUrl?: string;
  bgCandidates?: string[];
}

export interface UiNavigationReducerState {
  currentScreen: AppScreen;
  isTopHudVisible: boolean;
  descFontSize: number;
  titleSelectedIndex: number;
  isMusicMuted: boolean;
  musicVolume: number;
  isSfxMuted: boolean;
  previousScreenBeforeShop: PreviousShopScreen;
  previousScreenBeforeWorkshop: PreviousWorkshopScreen;
  previousScreenBeforeSpellbook: PreviousSpellbookScreen;
  previousScreenBeforeForge: PreviousWorkshopScreen;
  isCampaignLoadingActive: boolean;
  isCityModelsReady: boolean;
  isCitySceneReady: boolean;
  citySceneError: string | null;
  citySceneRetryKey: number;
  loadingCampaignMeta: CampaignLoadingMeta | null;
  isCombatLoadingActive: boolean;
  isCombatBoardReady: boolean;
  combatLoadingMeta: CombatLoadingMeta | null;
  tavernActiveDialogue: TavernDialogueData | null;
  isTavernContractBoardOpen: boolean;
  isHouseDialogueOpen: boolean;
  shopActiveDialogue: ShopDialogueData | null;
  workshopActiveDialogue: WorkshopDialogueData | null;
  coliseumActiveDialogue: ColiseumDialogueData | null;
  currentVisitedHouse: ResidentialHouseData | null;
  cityCameraAngle: number;
  cityZoomLevel: number;
  isCityEditorOpen: boolean;
  cityEditorSelectedEntity: CityEditorSelection | null;
  cityEditorMoveOnFloorClick: boolean;
  cityEditorSnapToGrid: boolean;
  cityEditorShowAllSections: boolean;
  lastCityPlayerPos: [number, number, number];
  activeCityDialogue: CityDialogueData | null;
}

type UiNavigationAction =
  | {
      type: 'SET_FIELD';
      key: keyof UiNavigationReducerState;
      value: UiNavigationReducerState[keyof UiNavigationReducerState];
    }
  | { type: 'CLEAR_INTERIOR_DIALOGUES' };

function createInitialUiNavigationState(): UiNavigationReducerState {
  return {
    currentScreen: 'SPLASH',
    isTopHudVisible: true,
    descFontSize: 12,
    titleSelectedIndex: 0,
    isMusicMuted: false,
    musicVolume: 0.15,
    isSfxMuted: false,
    previousScreenBeforeShop: 'CAMPAIGN_HUB',
    previousScreenBeforeWorkshop: 'CAMPAIGN_HUB',
    previousScreenBeforeSpellbook: 'CAMPAIGN_HUB',
    previousScreenBeforeForge: 'CAMPAIGN_HUB',
    isCampaignLoadingActive: false,
    isCityModelsReady: isCityEnvironmentLoadSettled(),
    isCitySceneReady: false,
    citySceneError: null,
    citySceneRetryKey: 0,
    loadingCampaignMeta: null,
    isCombatLoadingActive: false,
    isCombatBoardReady: isCombatEnvironmentLoadSettled(),
    combatLoadingMeta: null,
    tavernActiveDialogue: null,
    isTavernContractBoardOpen: false,
    isHouseDialogueOpen: false,
    shopActiveDialogue: null,
    workshopActiveDialogue: null,
    coliseumActiveDialogue: null,
    currentVisitedHouse: null,
    cityCameraAngle: 0,
    cityZoomLevel: 1.0,
    isCityEditorOpen: false,
    cityEditorSelectedEntity: null,
    cityEditorMoveOnFloorClick: true,
    cityEditorSnapToGrid: true,
    cityEditorShowAllSections: true,
    lastCityPlayerPos: [0, 0, 12],
    activeCityDialogue: null,
  };
}

function uiNavigationReducer(
  state: UiNavigationReducerState,
  action: UiNavigationAction
): UiNavigationReducerState {
  switch (action.type) {
    case 'SET_FIELD':
      if (Object.is(state[action.key], action.value)) {
        return state;
      }
      return {
        ...state,
        [action.key]: action.value,
      };
    case 'CLEAR_INTERIOR_DIALOGUES':
      return {
        ...state,
        activeCityDialogue: null,
        tavernActiveDialogue: null,
        isTavernContractBoardOpen: false,
        shopActiveDialogue: null,
        workshopActiveDialogue: null,
        coliseumActiveDialogue: null,
        isHouseDialogueOpen: false,
      };
    default:
      return state;
  }
}

export interface UiNavigationContextValue extends UiNavigationReducerState, AppModalState {
  currentScreenRef: React.MutableRefObject<AppScreen>;
  clearInteriorDialogues: () => void;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setIsTopHudVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setDescFontSize: React.Dispatch<React.SetStateAction<number>>;
  setTitleSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  setIsMusicMuted: React.Dispatch<React.SetStateAction<boolean>>;
  setMusicVolume: React.Dispatch<React.SetStateAction<number>>;
  setIsSfxMuted: React.Dispatch<React.SetStateAction<boolean>>;
  setPreviousScreenBeforeShop: React.Dispatch<React.SetStateAction<PreviousShopScreen>>;
  setPreviousScreenBeforeWorkshop: React.Dispatch<React.SetStateAction<PreviousWorkshopScreen>>;
  setPreviousScreenBeforeSpellbook: React.Dispatch<React.SetStateAction<PreviousSpellbookScreen>>;
  setPreviousScreenBeforeForge: React.Dispatch<React.SetStateAction<PreviousWorkshopScreen>>;
  setIsCampaignLoadingActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCityModelsReady: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCitySceneReady: React.Dispatch<React.SetStateAction<boolean>>;
  setCitySceneError: React.Dispatch<React.SetStateAction<string | null>>;
  setCitySceneRetryKey: React.Dispatch<React.SetStateAction<number>>;
  setLoadingCampaignMeta: React.Dispatch<React.SetStateAction<CampaignLoadingMeta | null>>;
  setIsCombatLoadingActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCombatBoardReady: React.Dispatch<React.SetStateAction<boolean>>;
  setCombatLoadingMeta: React.Dispatch<React.SetStateAction<CombatLoadingMeta | null>>;
  setTavernActiveDialogue: React.Dispatch<React.SetStateAction<TavernDialogueData | null>>;
  setIsTavernContractBoardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsHouseDialogueOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShopActiveDialogue: React.Dispatch<React.SetStateAction<ShopDialogueData | null>>;
  setWorkshopActiveDialogue: React.Dispatch<React.SetStateAction<WorkshopDialogueData | null>>;
  setColiseumActiveDialogue: React.Dispatch<React.SetStateAction<ColiseumDialogueData | null>>;
  setCurrentVisitedHouse: React.Dispatch<React.SetStateAction<ResidentialHouseData | null>>;
  setCityCameraAngle: React.Dispatch<React.SetStateAction<number>>;
  setCityZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  setIsCityEditorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setCityEditorSelectedEntity: React.Dispatch<React.SetStateAction<CityEditorSelection | null>>;
  setCityEditorMoveOnFloorClick: React.Dispatch<React.SetStateAction<boolean>>;
  setCityEditorSnapToGrid: React.Dispatch<React.SetStateAction<boolean>>;
  setCityEditorShowAllSections: React.Dispatch<React.SetStateAction<boolean>>;
  setLastCityPlayerPos: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  setActiveCityDialogue: React.Dispatch<React.SetStateAction<CityDialogueData | null>>;
}

const UiNavigationContext: React.Context<UiNavigationContextValue | null> =
  createContext<UiNavigationContextValue | null>(null);

export const UiNavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(uiNavigationReducer, undefined, createInitialUiNavigationState);
  const stateRef = useRef<UiNavigationReducerState>(state);
  stateRef.current = state;

  const currentScreenRef = useRef<AppScreen>(state.currentScreen);
  currentScreenRef.current = state.currentScreen;

  const modalState = useAppModalState();

  const makeSetter = useCallback(
    <K extends keyof UiNavigationReducerState>(
      key: K
    ): React.Dispatch<React.SetStateAction<UiNavigationReducerState[K]>> => {
      return (value) => {
        const prev = stateRef.current[key];
        const next =
          typeof value === 'function'
            ? (value as (p: UiNavigationReducerState[K]) => UiNavigationReducerState[K])(prev)
            : value;
        if (Object.is(prev, next)) return;
        stateRef.current = { ...stateRef.current, [key]: next };
        if (key === 'currentScreen') {
          currentScreenRef.current = next as AppScreen;
        }
        dispatch({ type: 'SET_FIELD', key, value: next });
      };
    },
    []
  );

  const clearInteriorDialogues = useCallback(() => {
    stateRef.current = {
      ...stateRef.current,
      activeCityDialogue: null,
      tavernActiveDialogue: null,
      isTavernContractBoardOpen: false,
      shopActiveDialogue: null,
      workshopActiveDialogue: null,
      coliseumActiveDialogue: null,
      isHouseDialogueOpen: false,
    };
    dispatch({ type: 'CLEAR_INTERIOR_DIALOGUES' });
  }, []);

  const setters = useMemo(
    () => ({
      setCurrentScreen: makeSetter('currentScreen'),
      setIsTopHudVisible: makeSetter('isTopHudVisible'),
      setDescFontSize: makeSetter('descFontSize'),
      setTitleSelectedIndex: makeSetter('titleSelectedIndex'),
      setIsMusicMuted: makeSetter('isMusicMuted'),
      setMusicVolume: makeSetter('musicVolume'),
      setIsSfxMuted: makeSetter('isSfxMuted'),
      setPreviousScreenBeforeShop: makeSetter('previousScreenBeforeShop'),
      setPreviousScreenBeforeWorkshop: makeSetter('previousScreenBeforeWorkshop'),
      setPreviousScreenBeforeSpellbook: makeSetter('previousScreenBeforeSpellbook'),
      setPreviousScreenBeforeForge: makeSetter('previousScreenBeforeForge'),
      setIsCampaignLoadingActive: makeSetter('isCampaignLoadingActive'),
      setIsCityModelsReady: makeSetter('isCityModelsReady'),
      setIsCitySceneReady: makeSetter('isCitySceneReady'),
      setCitySceneError: makeSetter('citySceneError'),
      setCitySceneRetryKey: makeSetter('citySceneRetryKey'),
      setLoadingCampaignMeta: makeSetter('loadingCampaignMeta'),
      setIsCombatLoadingActive: makeSetter('isCombatLoadingActive'),
      setIsCombatBoardReady: makeSetter('isCombatBoardReady'),
      setCombatLoadingMeta: makeSetter('combatLoadingMeta'),
      setTavernActiveDialogue: makeSetter('tavernActiveDialogue'),
      setIsTavernContractBoardOpen: makeSetter('isTavernContractBoardOpen'),
      setIsHouseDialogueOpen: makeSetter('isHouseDialogueOpen'),
      setShopActiveDialogue: makeSetter('shopActiveDialogue'),
      setWorkshopActiveDialogue: makeSetter('workshopActiveDialogue'),
      setColiseumActiveDialogue: makeSetter('coliseumActiveDialogue'),
      setCurrentVisitedHouse: makeSetter('currentVisitedHouse'),
      setCityCameraAngle: makeSetter('cityCameraAngle'),
      setCityZoomLevel: makeSetter('cityZoomLevel'),
      setIsCityEditorOpen: makeSetter('isCityEditorOpen'),
      setCityEditorSelectedEntity: makeSetter('cityEditorSelectedEntity'),
      setCityEditorMoveOnFloorClick: makeSetter('cityEditorMoveOnFloorClick'),
      setCityEditorSnapToGrid: makeSetter('cityEditorSnapToGrid'),
      setCityEditorShowAllSections: makeSetter('cityEditorShowAllSections'),
      setLastCityPlayerPos: makeSetter('lastCityPlayerPos'),
      setActiveCityDialogue: makeSetter('activeCityDialogue'),
    }),
    [makeSetter]
  );

  const value = useMemo<UiNavigationContextValue>(
    () => ({
      ...state,
      ...modalState,
      currentScreenRef,
      clearInteriorDialogues,
      ...setters,
    }),
    [state, modalState, clearInteriorDialogues, setters]
  );

  return <UiNavigationContext.Provider value={value}>{children}</UiNavigationContext.Provider>;
};

export function useUiNavigation(): UiNavigationContextValue {
  const ctx = useContext(UiNavigationContext) as UiNavigationContextValue | null;
  if (!ctx) {
    throw new Error('useUiNavigation must be used inside UiNavigationProvider');
  }
  return ctx;
}
