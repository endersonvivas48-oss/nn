import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SpecialHexRune, UnitData } from './types';
import { useViewportMetrics } from './utils';
import {
  CombatHudUserPrefs,
  createDefaultCombatHudPrefs,
  subscribeOpenCombatHudEditor,
  useCombatHudPrefs,
} from './combatHudPrefsStore';

export type BattleCameraMode = 'TACTICAL' | 'ISOMETRIC' | 'CINEMATIC';

export interface CombatCameraState {
  battleCameraMode: BattleCameraMode;
  boardRotation: number;
  manualHideHealthBars: boolean;
}

export interface CombatCameraActions {
  setBattleCameraMode: React.Dispatch<React.SetStateAction<BattleCameraMode>>;
  setBoardRotation: React.Dispatch<React.SetStateAction<number>>;
  setManualHideHealthBars: React.Dispatch<React.SetStateAction<boolean>>;
  rotateLeft: () => void;
  rotateRight: () => void;
  resetRotation: () => void;
  cycleCameraMode: () => void;
  toggleHealthBars: () => void;
}

export interface CombatHoverState {
  hoveredUnit: UnitData | null;
  hoveredSpecialRune: SpecialHexRune | null;
}

export interface CombatHoverActions {
  setHoveredUnit: React.Dispatch<React.SetStateAction<UnitData | null>>;
  setHoveredSpecialRune: React.Dispatch<React.SetStateAction<SpecialHexRune | null>>;
}

export interface CombatHudEditorContextValue {
  isHudLayoutEditorOpen: boolean;
  setIsHudLayoutEditorOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const CombatCameraStateContext: React.Context<CombatCameraState> =
  createContext<CombatCameraState>({
    battleCameraMode: 'TACTICAL',
    boardRotation: 0,
    manualHideHealthBars: true,
  });

const CombatCameraActionsContext: React.Context<CombatCameraActions | null> =
  createContext<CombatCameraActions | null>(null);

const CombatHoverStateContext: React.Context<CombatHoverState> = createContext<CombatHoverState>({
  hoveredUnit: null,
  hoveredSpecialRune: null,
});

const CombatHoverActionsContext: React.Context<CombatHoverActions | null> =
  createContext<CombatHoverActions | null>(null);

const CombatHudEditorContext: React.Context<CombatHudEditorContextValue> =
  createContext<CombatHudEditorContextValue>({
    isHudLayoutEditorOpen: false,
    setIsHudLayoutEditorOpen: () => {},
  });

export const CombatUiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [battleCameraMode, setBattleCameraMode] = useState<BattleCameraMode>('TACTICAL');
  const [boardRotation, setBoardRotation] = useState<number>(0);
  const [manualHideHealthBars, setManualHideHealthBars] = useState<boolean>(true);

  const [hoveredUnit, setHoveredUnit] = useState<UnitData | null>(null);
  const [hoveredSpecialRune, setHoveredSpecialRune] = useState<SpecialHexRune | null>(null);
  const [isHudLayoutEditorOpen, setIsHudLayoutEditorOpen] = useState<boolean>(false);

  useEffect(() => {
    return subscribeOpenCombatHudEditor(() => {
      setIsHudLayoutEditorOpen(true);
    });
  }, []);

  const rotateLeft = useCallback(() => {
    setBoardRotation((prev) => prev - Math.PI / 3);
  }, []);

  const rotateRight = useCallback(() => {
    setBoardRotation((prev) => prev + Math.PI / 3);
  }, []);

  const resetRotation = useCallback(() => {
    setBoardRotation(0);
  }, []);

  const cycleCameraMode = useCallback(() => {
    setBattleCameraMode((prev) =>
      prev === 'TACTICAL' ? 'ISOMETRIC' : prev === 'ISOMETRIC' ? 'CINEMATIC' : 'TACTICAL'
    );
  }, []);

  const toggleHealthBars = useCallback(() => {
    setManualHideHealthBars((prev) => !prev);
  }, []);

  const cameraState = useMemo(
    () => ({ battleCameraMode, boardRotation, manualHideHealthBars }),
    [battleCameraMode, boardRotation, manualHideHealthBars]
  );

  const cameraActions = useMemo<CombatCameraActions>(
    () => ({
      setBattleCameraMode,
      setBoardRotation,
      setManualHideHealthBars,
      rotateLeft,
      rotateRight,
      resetRotation,
      cycleCameraMode,
      toggleHealthBars,
    }),
    [rotateLeft, rotateRight, resetRotation, cycleCameraMode, toggleHealthBars]
  );

  const hoverState = useMemo(
    () => ({ hoveredUnit, hoveredSpecialRune }),
    [hoveredUnit, hoveredSpecialRune]
  );

  const hoverActions = useMemo<CombatHoverActions>(
    () => ({ setHoveredUnit, setHoveredSpecialRune }),
    []
  );

  const hudEditorValue = useMemo<CombatHudEditorContextValue>(
    () => ({ isHudLayoutEditorOpen, setIsHudLayoutEditorOpen }),
    [isHudLayoutEditorOpen]
  );

  return (
    <CombatCameraActionsContext.Provider value={cameraActions}>
      <CombatCameraStateContext.Provider value={cameraState}>
        <CombatHoverActionsContext.Provider value={hoverActions}>
          <CombatHoverStateContext.Provider value={hoverState}>
            <CombatHudEditorContext.Provider value={hudEditorValue}>
              {children}
            </CombatHudEditorContext.Provider>
          </CombatHoverStateContext.Provider>
        </CombatHoverActionsContext.Provider>
      </CombatCameraStateContext.Provider>
    </CombatCameraActionsContext.Provider>
  );
};

export function useCombatCameraState(): CombatCameraState {
  return useContext(CombatCameraStateContext) as CombatCameraState;
}

export function useCombatCameraActions(): CombatCameraActions | null {
  return useContext(CombatCameraActionsContext) as CombatCameraActions | null;
}

export function useCombatHoverState(): CombatHoverState {
  return useContext(CombatHoverStateContext) as CombatHoverState;
}

export function useCombatHoverActions(): CombatHoverActions | null {
  return useContext(CombatHoverActionsContext) as CombatHoverActions | null;
}

export function useCombatHudEditor(): CombatHudEditorContextValue {
  return useContext(CombatHudEditorContext) as CombatHudEditorContextValue;
}

export const COMMAND_WHEEL_BASE_W = 264;
export const COMMAND_WHEEL_BASE_H = 224;
export const COMMAND_LIST_BASE_W = 216;
export const COMMAND_LIST_BASE_H = 232;

export interface CombatHudLayoutMetrics {
  vw: number;
  vh: number;
  isCompactHud: boolean;
  topSafePx: number;
  bottomBarHeight: number;
  wheelBaseW: number;
  wheelBaseH: number;
  autoWheelScale: number;
  wheelScale: number;
  wheelLeftPx: number;
  wheelBottomPx: number;
  wheelMinLeftPx: number;
  wheelMaxLeftPx: number;
  wheelMinBottomPx: number;
  wheelMaxBottomPx: number;
  wheelVisualWidth: number;
  wheelVisualHeight: number;
  shortcutsLeftPx: number;
  shortcutsBottomPx: number;
  shortcutsMinLeftPx: number;
  shortcutsMaxLeftPx: number;
  shortcutsMinBottomPx: number;
  shortcutsMaxBottomPx: number;
  partyPortraitW: number;
  partyPortraitH: number;
  partyBarW: number;
  partyGapPx: number;
  partyShowName: boolean;
  partyRightPadPx: number;
  rightRailWidth: number;
  inspectRightPx: number;
  inspectWidth: number;
  inspectImgHeight: number;
  corridorLeftPx: number;
  corridorRightPx: number;
  corridorWidth: number;
}

export function computeCombatHudLayout(
  vw: number,
  vh: number,
  partyCount: number,
  userPrefs: CombatHudUserPrefs = createDefaultCombatHudPrefs()
): CombatHudLayoutMetrics {
  const safeW = Math.max(320, vw || 1280);
  const safeH = Math.max(260, vh || 720);
  const isCompactHud = safeW < 820 || safeH < 480;

  const topSafePx = safeH < 430 || safeW < 700 ? 48 : safeH < 560 ? 54 : 62;
  const bottomBarHeight = safeH < 430 || safeW < 700 ? 30 : 36;

  const isListStyle = userPrefs.wheelStyle === 'LIST';
  const gapExtraH = userPrefs.buttonGapLevel === 2 ? 22 : userPrefs.buttonGapLevel === 0 ? -12 : 0;
  const wheelBaseW = isListStyle ? COMMAND_LIST_BASE_W : COMMAND_WHEEL_BASE_W;
  const wheelBaseH = (isListStyle ? COMMAND_LIST_BASE_H : COMMAND_WHEEL_BASE_H) + gapExtraH;

  const usableH = Math.max(150, safeH - topSafePx - bottomBarHeight);
  const widthWheelScale = (safeW * 0.30) / wheelBaseW;
  const heightWheelScale = (usableH * 0.62) / wheelBaseH;
  const autoWheelScale = Math.min(
    1.04,
    Math.max(0.56, Math.min(widthWheelScale, heightWheelScale))
  );

  const wheelScale =
    userPrefs.wheelScaleOverride !== null
      ? Math.max(0.55, Math.min(1.35, userPrefs.wheelScaleOverride))
      : autoWheelScale;

  const wheelVisualWidth = Math.round(wheelBaseW * wheelScale);
  const wheelVisualHeight = Math.round(wheelBaseH * wheelScale);

  const edgeSafeX = safeW < 768 ? 14 : 10;
  const defaultWheelLeftPx = safeW < 640 ? 12 : 14;
  const defaultWheelBottomPx = bottomBarHeight + (safeH < 430 ? 6 : 10);

  const wheelMinLeftPx = edgeSafeX;
  const wheelMaxLeftPx = Math.max(edgeSafeX, safeW - wheelVisualWidth - edgeSafeX);
  const wheelMinBottomPx = 6;
  const wheelMaxBottomPx = Math.max(6, safeH - wheelVisualHeight - 8);

  const wheelLeftPx =
    userPrefs.wheelAnchor.leftRatio !== null
      ? Math.round(
          wheelMinLeftPx +
            Math.max(0, Math.min(1, userPrefs.wheelAnchor.leftRatio)) *
              (wheelMaxLeftPx - wheelMinLeftPx)
        )
      : Math.min(wheelMaxLeftPx, Math.max(wheelMinLeftPx, defaultWheelLeftPx));

  const wheelBottomPx =
    userPrefs.wheelAnchor.bottomRatio !== null
      ? Math.round(
          wheelMinBottomPx +
            Math.max(0, Math.min(1, userPrefs.wheelAnchor.bottomRatio)) *
              (wheelMaxBottomPx - wheelMinBottomPx)
        )
      : Math.min(wheelMaxBottomPx, Math.max(wheelMinBottomPx, defaultWheelBottomPx));

  const estShortcutsW = safeW < 640 ? 270 : 340;
  const shortcutsMinLeftPx = edgeSafeX;
  const shortcutsMaxLeftPx = Math.max(edgeSafeX, safeW - estShortcutsW - edgeSafeX);
  const shortcutsMinBottomPx = 4;
  const shortcutsMaxBottomPx = Math.max(4, safeH - 36);

  const shortcutsLeftPx =
    userPrefs.shortcutsAnchor.leftRatio !== null
      ? Math.round(
          shortcutsMinLeftPx +
            Math.max(0, Math.min(1, userPrefs.shortcutsAnchor.leftRatio)) *
              (shortcutsMaxLeftPx - shortcutsMinLeftPx)
        )
      : Math.min(shortcutsMaxLeftPx, Math.max(shortcutsMinLeftPx, defaultWheelLeftPx));

  const shortcutsBottomPx =
    userPrefs.shortcutsAnchor.bottomRatio !== null
      ? Math.round(
          shortcutsMinBottomPx +
            Math.max(0, Math.min(1, userPrefs.shortcutsAnchor.bottomRatio)) *
              (shortcutsMaxBottomPx - shortcutsMinBottomPx)
        )
      : 6;

  const count = Math.max(1, partyCount);
  const partyGapPx = count >= 5 || usableH < 270 ? 5 : usableH < 390 ? 7 : 10;
  const maxCardHeightFromStack = Math.floor((usableH - (count - 1) * partyGapPx - 8) / count);
  const targetPortraitH =
    safeH < 390 || safeW < 640 ? 42 : safeH < 520 || safeW < 920 ? 50 : 62;
  const partyPortraitH = Math.max(30, Math.min(64, Math.min(targetPortraitH, maxCardHeightFromStack)));
  const partyPortraitW = Math.round(partyPortraitH * 1.24);
  const partyBarW =
    safeW < 480 ? 44 : safeW < 680 ? 60 : safeW < 960 ? 76 : 102;
  const partyShowName = safeW >= 620 && partyPortraitH >= 40;
  const partyRightPadPx = safeW < 640 ? 6 : 12;
  const rightRailWidth = partyBarW + 8 + partyPortraitW + partyRightPadPx;

  const inspectRightPx = rightRailWidth + (safeW < 680 ? 6 : 12);
  const maxNonOverlappingW = Math.max(
    132,
    Math.floor(safeW - defaultWheelLeftPx - wheelVisualWidth - inspectRightPx - 20)
  );
  const inspectWidth = Math.min(
    228,
    Math.max(134, Math.min(Math.round(safeW * 0.25), maxNonOverlappingW))
  );
  const inspectImgHeight =
    safeH < 370 ? 46 : safeH < 460 ? 58 : safeH < 600 ? 74 : 92;

  const wheelIsNearLeft = wheelLeftPx < safeW * 0.45 && wheelBottomPx < safeH * 0.55;
  const corridorLeftPx = wheelIsNearLeft ? wheelLeftPx + wheelVisualWidth + 12 : edgeSafeX;
  const corridorRightPx = rightRailWidth + 10;
  const corridorWidth = Math.max(0, safeW - corridorLeftPx - corridorRightPx);

  return {
    vw: safeW,
    vh: safeH,
    isCompactHud,
    topSafePx,
    bottomBarHeight,
    wheelBaseW,
    wheelBaseH,
    autoWheelScale,
    wheelScale,
    wheelLeftPx,
    wheelBottomPx,
    wheelMinLeftPx,
    wheelMaxLeftPx,
    wheelMinBottomPx,
    wheelMaxBottomPx,
    wheelVisualWidth,
    wheelVisualHeight,
    shortcutsLeftPx,
    shortcutsBottomPx,
    shortcutsMinLeftPx,
    shortcutsMaxLeftPx,
    shortcutsMinBottomPx,
    shortcutsMaxBottomPx,
    partyPortraitW,
    partyPortraitH,
    partyBarW,
    partyGapPx,
    partyShowName,
    partyRightPadPx,
    rightRailWidth,
    inspectRightPx,
    inspectWidth,
    inspectImgHeight,
    corridorLeftPx,
    corridorRightPx,
    corridorWidth,
  };
}

export function useCombatHudLayout(partyCount: number): CombatHudLayoutMetrics {
  const { width, height } = useViewportMetrics();
  const userPrefs = useCombatHudPrefs();
  return useMemo(
    () => computeCombatHudLayout(width, height, partyCount, userPrefs),
    [width, height, partyCount, userPrefs]
  );
}
