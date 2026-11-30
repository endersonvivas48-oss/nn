import React, { useCallback, useEffect, useMemo } from 'react';
import Game from './Game';
import { useIsMobile, isAndroidDevice } from './utils';
import { getHexDistance, HEX_MAP } from './hexGrid';
import {
  BattleHud,
  getCombatUnitPortraitCacheKey,
  getCombatUnitPortraitUrls,
} from './BattleHud';
import { CombatDecisionModals, BankedCrestModalData, CombatSpellItem, LimitModalData, SpellConfirmModalData } from './CombatDecisionModals';
import { CachedImage } from './CachedImage';
import {
  BankedCrestItem,
  FloatingText,
  RolledDieResult,
  SpecialHexRune,
  SpellVFX,
  UnitData,
} from './types';
import { CombatLogEntry } from './useTacticalBattleState';
import { useBattleToast } from './BattleFeedbackContext';
import {
  CombatUiProvider,
  useCombatCameraState,
  useCombatHoverActions,
  useCombatHoverState,
  useCombatHudLayout,
} from './CombatUiContext';
import { HouseTutorialLesson } from './houseTutorialsData';
import { CATALOG_GRIMOIRE_SPELLS } from './gameCatalogData';
import { calculateAttackDamagePreview } from './tacticalCombatFormulas';
import { resolveSovereignPassiveStats } from './sovereignPassives';

const Combat3DCanvasBridge = React.memo(function Combat3DCanvasBridge({
  units,
  selectedUnitId,
  perspectiveOwner,
  cellMov,
  cellAtq,
  cellInv,
  rollingDiceAnimation,
  floatingTexts,
  spellVFXList,
  specialRunes,
  resultadoDados,
  cityTimeOfDay,
  currentOpponentId,
  invocacionPendiente,
  isCombatLoadingActive,
  isGameMenuOpen,
  isHowToPlayOpen,
  isOverlayBlockingHud,
  gameStateStatus,
  onTileClick,
  onUnitClick,
  onExitToHub,
}: {
  units: UnitData[];
  selectedUnitId: string | null;
  perspectiveOwner: 1 | 2;
  cellMov: number[];
  cellAtq: number[];
  cellInv: number[];
  rollingDiceAnimation: boolean;
  floatingTexts: FloatingText[];
  spellVFXList: SpellVFX[];
  specialRunes: SpecialHexRune[];
  resultadoDados: RolledDieResult[];
  cityTimeOfDay: 0 | 1 | 2;
  currentOpponentId: string;
  invocacionPendiente: boolean;
  isCombatLoadingActive: boolean;
  isGameMenuOpen: boolean;
  isHowToPlayOpen: boolean;
  isOverlayBlockingHud: boolean;
  gameStateStatus: string;
  onTileClick: (hexId: number) => void;
  onUnitClick: (unit: UnitData) => void;
  onExitToHub?: () => void;
}) {
  const { battleCameraMode, boardRotation, manualHideHealthBars } = useCombatCameraState();
  const { hoveredUnit } = useCombatHoverState();
  const hoverActions = useCombatHoverActions();
  const isMobile = useIsMobile();

  const selectedUnit = useMemo(
    () => (selectedUnitId ? units.find((u) => u.id === selectedUnitId) ?? null : null),
    [selectedUnitId, units]
  );

  const handleArenaTileClick = useCallback(
    (hexId: number) => {
      hoverActions?.setHoveredUnit(null);
      if (!specialRunes.some((r) => r.hexId === hexId)) {
        hoverActions?.setHoveredSpecialRune(null);
      }
      onTileClick(hexId);
    },
    [hoverActions, specialRunes, onTileClick]
  );

  const handleArenaUnitClick = useCallback(
    (unit: UnitData) => {
      const isAttackingTarget = Boolean(
        selectedUnit && unit.dueño !== 1 && cellAtq.includes(unit.posicion)
      );
      const isSelectingReadyAlly = Boolean(
        !invocacionPendiente &&
          unit.dueño === 1 &&
          !unit.yaSeMovio &&
          !unit.isFrozen &&
          unit.id !== selectedUnitId
      );

      onUnitClick(unit);

      if (invocacionPendiente || isAttackingTarget || isSelectingReadyAlly) {
        hoverActions?.setHoveredUnit(null);
        return;
      }

      const isTouchEnv =
        isMobile ||
        (typeof window !== 'undefined' &&
          ('ontouchstart' in window || navigator.maxTouchPoints > 0));
      if (isTouchEnv) {
        if (unit.id === selectedUnitId) {
          hoverActions?.setHoveredUnit(null);
        } else {
          hoverActions?.setHoveredUnit((prev) => (prev?.id === unit.id ? null : unit));
        }
      }
    },
    [selectedUnit, cellAtq, invocacionPendiente, selectedUnitId, onUnitClick, isMobile, hoverActions]
  );

  const handleTileHover = useCallback(
    (rune: SpecialHexRune | null) => {
      hoverActions?.setHoveredSpecialRune(rune);
    },
    [hoverActions]
  );

  const handleUnitHover = useCallback(
    (unit: UnitData | null) => {
      hoverActions?.setHoveredUnit(unit);
    },
    [hoverActions]
  );

  const weatherModifierName =
    cityTimeOfDay === 1
      ? 'Atardecer de Brasas Ígneas'
      : cityTimeOfDay === 2
      ? 'Noche Mística y Velo Lunar'
      : 'Sol del Alba Sagrada';

  const weatherModifierDesc =
    cityTimeOfDay === 1
      ? '+1 Daño adicional a criaturas con Orbe de Fuego / Magma'
      : cityTimeOfDay === 2
      ? '+1 Daño con Orbe Oscuro / Hielo y +1 Curación en Robo de Vida'
      : 'Combate en equilibrio bajo la luz del día (sin bonos elementales)';

  return (
    <Game
      units={units}
      selectedUnitId={selectedUnitId}
      cellMov={cellMov}
      cellAtq={cellAtq}
      cellInv={cellInv}
      rollingDice={rollingDiceAnimation}
      floatingTexts={floatingTexts}
      spellVFXList={spellVFXList}
      specialRunes={specialRunes}
      hoveredEnemyUnit={
        hoveredUnit && hoveredUnit.dueño !== perspectiveOwner ? hoveredUnit : null
      }
      rolledDiceResults={resultadoDados}
      cameraMode={battleCameraMode}
      boardRotation={boardRotation}
      currentOpponentId={currentOpponentId}
      timeOfDay={cityTimeOfDay}
      weatherModifierName={weatherModifierName}
      weatherModifierDesc={weatherModifierDesc}
      hideHealthBars={
        manualHideHealthBars ||
        Boolean(invocacionPendiente) ||
        isCombatLoadingActive ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isOverlayBlockingHud ||
        gameStateStatus === 'VICTORY' ||
        gameStateStatus === 'GAME_OVER'
      }
      hideWeatherBanner={
        Boolean(invocacionPendiente) ||
        isCombatLoadingActive ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isOverlayBlockingHud ||
        gameStateStatus === 'VICTORY' ||
        gameStateStatus === 'GAME_OVER'
      }
      onTileClick={handleArenaTileClick}
      onTileHover={handleTileHover}
      onUnitClick={handleArenaUnitClick}
      onUnitHover={handleUnitHover}
      onExitToHub={onExitToHub}
      isPaused={isGameMenuOpen || isHowToPlayOpen || isCombatLoadingActive}
    />
  );
});

const CombatHoverHudColumn = React.memo(function CombatHoverHudColumn({
  units,
  selectedUnit,
  perspectiveOwner,
  jugadorActivo,
  cellAtq,
  invocacionPendiente,
  nivelPendiente,
  isOverlayBlockingHud,
  cityTimeOfDay,
  currentOpponentId,
}: {
  units: UnitData[];
  selectedUnit: UnitData | null;
  perspectiveOwner: 1 | 2;
  jugadorActivo: 1 | 2;
  cellAtq: number[];
  invocacionPendiente: boolean;
  nivelPendiente: number;
  isOverlayBlockingHud: boolean;
  cityTimeOfDay: 0 | 1 | 2;
  currentOpponentId: string;
}) {
  const { hoveredUnit } = useCombatHoverState();
  const hoverActions = useCombatHoverActions();
  const playerPartyCount = useMemo(
    () => units.filter((u) => u.dueño === 1).length,
    [units]
  );
  const hudLayout = useCombatHudLayout(playerPartyCount);

  const inspectedUnit = hoveredUnit;
  const candidateUrls = useMemo(
    () => (inspectedUnit ? getCombatUnitPortraitUrls(inspectedUnit, currentOpponentId) : []),
    [inspectedUnit, currentOpponentId]
  );

  const canBeAttacked = useMemo(
    () =>
      Boolean(
        inspectedUnit &&
          inspectedUnit.dueño !== perspectiveOwner &&
          selectedUnit &&
          jugadorActivo === perspectiveOwner &&
          !selectedUnit.yaSeMovio &&
          !selectedUnit.isFrozen &&
          cellAtq.includes(inspectedUnit.posicion)
      ),
    [inspectedUnit, perspectiveOwner, selectedUnit, jugadorActivo, cellAtq]
  );

  const attackPreview = useMemo(() => {
    if (!canBeAttacked || !selectedUnit || !inspectedUnit) return null;
    return calculateAttackDamagePreview(selectedUnit, inspectedUnit, cityTimeOfDay, 0, units);
  }, [canBeAttacked, selectedUnit, inspectedUnit, cityTimeOfDay, units]);

  const sovPassives = useMemo(() => {
    if (!inspectedUnit || !inspectedUnit.esMaestra) return null;
    return resolveSovereignPassiveStats(
      inspectedUnit.masterTitle,
      inspectedUnit.haloColor,
      inspectedUnit.nivel || 1
    );
  }, [inspectedUnit]);

  return (
    <div
      className="absolute z-30 pointer-events-none flex flex-col items-end gap-1.5"
      style={{
        top: hudLayout.topSafePx,
        right: hudLayout.inspectRightPx,
        bottom: hudLayout.bottomBarHeight + 8,
        width: hudLayout.inspectWidth,
      }}
    >
      {/* AVISO PERMANENTE COMPACTO DURANTE INVOCACIÓN ACTIVA */}
      {invocacionPendiente && (
        <div className="w-full pointer-events-auto animate-fadeIn shrink-0">
          <div
            className={`${hudLayout.isCompactHud ? 'p-1.5 rounded-xl' : 'p-2.5 rounded-2xl'} border border-cyan-400/75 bg-[#040b1a]/95 shadow-[0_0_24px_rgba(34,211,238,0.3)] ${
              isAndroidDevice() ? '' : 'backdrop-blur-md'
            } flex flex-col gap-0.5 sm:gap-1 text-left`}
          >
            <div className="flex items-center gap-1">
              <span className="text-[11px] sm:text-sm animate-bounce shrink-0">✨</span>
              <span className="font-serif font-black text-[9.5px] sm:text-[11px] text-cyan-300 uppercase tracking-wider truncate">
                {nivelPendiente === 7 ? 'INVOCANDO TITÁN' : `INVOCANDO NIVEL ${nivelPendiente}`}
              </span>
            </div>
            <p className="text-[9px] sm:text-[10.5px] text-slate-200 font-sans leading-snug">
              Toca una <strong className="text-amber-300">casilla dorada</strong> junto a tu Soberano
              para colocar tu criatura.
            </p>
          </div>
        </div>
      )}

      {/* BOTÓN COMPACTO PARA INSPECCIONAR LA UNIDAD SELECCIONADA EN MÓVIL */}
      {selectedUnit && !inspectedUnit && !invocacionPendiente && !isOverlayBlockingHud && (
        <button
          type="button"
          onClick={() => hoverActions?.setHoveredUnit(selectedUnit)}
          className={`pointer-events-auto px-2 py-1 rounded-xl hover:bg-blue-950/90 border border-cyan-400/60 text-cyan-200 text-[9.5px] sm:text-[10px] font-serif font-bold shadow-lg flex items-center gap-1 transition active:scale-95 cursor-pointer max-w-full shrink-0 ${
            isAndroidDevice() ? 'bg-[#040b1a]/90' : 'bg-[#040b1a]/92 backdrop-blur-md'
          }`}
        >
          <span>🔍</span>
          <span className="truncate">{selectedUnit.nombre}</span>
        </button>
      )}

      {/* INSPECCIÓN DE UNIDAD SELECCIONADA / HOVER */}
      {inspectedUnit && !invocacionPendiente && (
        <div
          className={`w-full max-h-full border border-cyan-400/60 rounded-2xl ${
            hudLayout.isCompactHud ? 'p-1.5' : 'p-2 sm:p-2.5'
          } shadow-[0_0_32px_rgba(2,6,23,0.95)] pointer-events-auto flex flex-col animate-fadeIn min-h-0 ${
            isAndroidDevice() ? 'bg-[#040b1a]/95' : 'bg-[#040b1a]/94 backdrop-blur-md'
          }`}
        >
          <div className="flex items-center justify-between border-b border-cyan-500/25 pb-1 mb-1 shrink-0">
            <div className="flex items-center gap-1 min-w-0 pr-1">
              <span className="text-xs shrink-0">
                {inspectedUnit.esMaestra ? '👑' : inspectedUnit.esAscendido ? '⚡' : '🛡️'}
              </span>
              <span className="font-serif font-black text-[11px] text-white truncate">
                {inspectedUnit.nombre}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span
                className={`text-[8px] px-1.5 py-0.2 rounded font-bold ${
                  inspectedUnit.dueño === 1
                    ? 'bg-blue-600/30 text-cyan-300 border border-blue-500/50'
                    : 'bg-rose-600/30 text-rose-300 border border-rose-500/50'
                }`}
              >
                {inspectedUnit.dueño === 1 ? 'Aliado' : 'Rival'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  hoverActions?.setHoveredUnit(null);
                }}
                className="w-4 h-4 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[9px] font-bold flex items-center justify-center border border-slate-600 transition cursor-pointer"
                aria-label="Cerrar ficha"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="overflow-y-auto pr-0.5 space-y-1.5 flex-1 min-h-0 touch-auto text-left [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {attackPreview && (
              <div className="p-1 rounded-lg bg-rose-950/80 border border-rose-500 text-center animate-pulse shadow-md">
                <span className="text-[8px] font-serif font-black text-rose-300 block">
                  ⚔️ PREVISUALIZACIÓN DE ATAQUE
                </span>
                <span className="text-[9.5px] font-bold text-white">
                  Daño:{' '}
                  <strong className="text-amber-300">
                    -{attackPreview.totalEstimatedDamage} HP
                  </strong>
                  {attackPreview.shieldNote && (
                    <span className="text-[8px] text-emerald-300">{attackPreview.shieldNote}</span>
                  )}
                  {(attackPreview.fireResidualDmg > 0 || attackPreview.poisonDmg > 0) && (
                    <span className="text-[7.5px] text-orange-300 ml-1">
                      ({attackPreview.effectiveDmg}
                      {attackPreview.fireResidualDmg ? `+${attackPreview.fireResidualDmg}🔥` : ''}
                      {attackPreview.poisonDmg ? `+${attackPreview.poisonDmg}☠️` : ''})
                    </span>
                  )}
                </span>
                <div className="text-[8px] text-slate-300">
                  Vida restante:{' '}
                  <strong
                    className={
                      attackPreview.willFall
                        ? 'text-red-400'
                        : attackPreview.resurrectionKind
                        ? 'text-orange-400'
                        : 'text-emerald-400'
                    }
                  >
                    {attackPreview.resurrectionKind === 'PHOENIX'
                      ? '10 HP (RENACERÁ 🔥)'
                      : attackPreview.resurrectionKind === 'SHADOW_ORB'
                      ? '1 HP (RENACERÁ 🌑)'
                      : `${attackPreview.remainingHp} HP ${
                          attackPreview.willFall ? '(CAERÁ 💀)' : ''
                        }`}
                  </strong>
                </div>
              </div>
            )}

            <div
              className="flex w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-800 relative items-center justify-center p-1 shrink-0"
              style={{ height: hudLayout.inspectImgHeight }}
            >
              <div
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  background: `radial-gradient(circle, ${
                    inspectedUnit.dueño === 1 ? '#38bdf8' : '#f43f5e'
                  } 0%, transparent 70%)`,
                }}
              />
              <CachedImage
                cacheKey={getCombatUnitPortraitCacheKey(inspectedUnit, currentOpponentId)}
                candidateUrls={candidateUrls}
                alt={inspectedUnit.nombre}
                className="w-full h-full object-contain object-center filter brightness-95 z-10 drop-shadow"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 text-center text-xs shrink-0">
              <div className="bg-slate-950/80 p-1 rounded border border-slate-800">
                <div className="text-[8px] text-slate-400">Vida</div>
                <div className="font-black text-emerald-400 text-[10px]">
                  {inspectedUnit.hpActual}/{inspectedUnit.hpMax}
                </div>
              </div>
              <div className="bg-slate-950/80 p-1 rounded border border-slate-800">
                <div className="text-[8px] text-slate-400">Ataque</div>
                <div className="font-black text-rose-400 text-[10px]">{inspectedUnit.daño} ATK</div>
              </div>
              <div className="bg-slate-950/80 p-1 rounded border border-slate-800">
                <div className="text-[8px] text-slate-400">Nivel</div>
                <div className="font-black text-cyan-400 text-[10px]">
                  {inspectedUnit.esMaestra ? `Rey Nv.${inspectedUnit.nivel}` : `Lv.${inspectedUnit.nivel}`}
                </div>
              </div>
            </div>

            {sovPassives && (
              <div className="p-1.5 rounded-lg bg-slate-950/90 border border-cyan-500/35 space-y-1 shrink-0">
                <div className="flex items-center justify-between gap-1 text-[8px] font-mono text-cyan-300 font-bold">
                  <span>TÍTULO Y AUREOLA</span>
                  <span>
                    Rango{' '}
                    {sovPassives.rankTier === 3 ? 'III' : sovPassives.rankTier === 2 ? 'II' : 'I'}
                  </span>
                </div>
                {!sovPassives.titleDef && !sovPassives.haloDef ? (
                  <p className="text-[8.5px] text-slate-400 font-sans leading-tight">
                    Sin título ni aureola activos.
                  </p>
                ) : (
                  <>
                    {sovPassives.titleDef && (
                      <div className="text-[8.5px] leading-tight">
                        <span className="font-serif font-bold text-cyan-300 block truncate">
                          {sovPassives.titleDef.icon} {sovPassives.titleDef.name}
                        </span>
                        <span className="text-emerald-300 font-mono text-[8px] block">
                          {sovPassives.titleSummaryLines.join(' • ')}
                        </span>
                      </div>
                    )}
                    {sovPassives.haloDef && (
                      <div className="text-[8.5px] leading-tight pt-0.5 border-t border-slate-800/80">
                        <span
                          className="font-serif font-bold flex items-center gap-1 truncate"
                          style={{ color: sovPassives.haloDef.hex }}
                        >
                          <span
                            className="w-2 h-2 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: sovPassives.haloDef.hex }}
                          />
                          <span className="truncate">{sovPassives.haloDef.label}</span>
                        </span>
                        <span className="text-emerald-300 font-mono text-[8px] block">
                          {sovPassives.haloSummaryLines.join(' • ')}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="text-[8px] text-slate-400 flex items-center justify-between border-t border-slate-800/60 pt-1 shrink-0">
              <span>
                {inspectedUnit.isFrozen
                  ? `❄️ Congelado${
                      (inspectedUnit.frozenTurns || 0) > 0 ? ` (${inspectedUnit.frozenTurns}T)` : ''
                    }`
                  : inspectedUnit.yaSeMovio
                  ? '⏳ Descansa'
                  : '✅ Listo'}
              </span>
              <span>#{inspectedUnit.posicion}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

const CombatCenterNoticesStack = React.memo(function CombatCenterNoticesStack({
  partyCount,
  propBattleMessage,
  isOverlayBlockingHud,
  emergentGladiatorBark,
  setEmergentGladiatorBark,
  activeHouseTutorial,
  tutorialCurrentStep,
  completedHouseTutorials,
  onFinishTutorialEarly,
}: {
  partyCount: number;
  propBattleMessage?: { text: string; color: string } | null;
  isOverlayBlockingHud: boolean;
  emergentGladiatorBark: EmergentGladiatorBarkData | null;
  setEmergentGladiatorBark: React.Dispatch<React.SetStateAction<EmergentGladiatorBarkData | null>>;
  activeHouseTutorial: HouseTutorialLesson | null;
  tutorialCurrentStep: number;
  completedHouseTutorials: string[];
  onFinishTutorialEarly?: () => void;
}) {
  const ctxBattleMessage = useBattleToast();
  const battleMessage = propBattleMessage !== undefined ? propBattleMessage : ctxBattleMessage;
  const { hoveredSpecialRune } = useCombatHoverState();
  const hoverActions = useCombatHoverActions();
  const hudLayout = useCombatHudLayout(partyCount);

  if (
    !(battleMessage && !isOverlayBlockingHud) &&
    !hoveredSpecialRune &&
    !(emergentGladiatorBark && !activeHouseTutorial) &&
    !activeHouseTutorial
  ) {
    return null;
  }

  const fitsBetweenRails = hudLayout.corridorWidth >= 210;
  const centerStackStyle: React.CSSProperties = fitsBetweenRails
    ? {
        left: hudLayout.corridorLeftPx + hudLayout.corridorWidth * 0.5,
        transform: 'translateX(-50%)',
        width: Math.min(430, hudLayout.corridorWidth),
        bottom: hudLayout.isCompactHud ? 8 : 14,
      }
    : {
        left: '50%',
        transform: 'translateX(-50%)',
        width: Math.min(360, hudLayout.vw - 16),
        bottom: hudLayout.wheelBottomPx + hudLayout.wheelVisualHeight + 8,
      };

  return (
    <div
      className="absolute z-35 pointer-events-none flex flex-col items-center justify-end gap-1.5"
      style={centerStackStyle}
    >
      {/* AVISO TRANSITORIO DE COMBATE */}
      {battleMessage && !isOverlayBlockingHud && (
        <div className="w-full max-w-md pointer-events-none animate-fadeIn flex justify-center">
          <div
            className={`px-3.5 py-2 rounded-2xl border bg-[#040b1a]/95 shadow-2xl ${
              isAndroidDevice() ? '' : 'backdrop-blur-md'
            } font-serif font-bold tracking-wide text-[11px] sm:text-xs text-left flex items-center gap-2 max-w-full`}
            style={{
              borderColor: `${battleMessage.color}95`,
              boxShadow: `0 0 22px ${battleMessage.color}38`,
            }}
          >
            <span className="text-sm shrink-0 animate-pulse">⚡</span>
            <span className="leading-snug" style={{ color: battleMessage.color }}>
              {battleMessage.text}
            </span>
          </div>
        </div>
      )}

      {/* TOOLTIP DE RUNA ESPECIAL */}
      {hoveredSpecialRune && (
        <div className="w-full max-w-md pointer-events-auto animate-fadeIn">
          <div
            className={`bg-[#040b1a]/95 border rounded-2xl p-2 sm:p-2.5 shadow-2xl ${
              isAndroidDevice() ? '' : 'backdrop-blur-md'
            } flex items-center gap-2.5 text-left`}
            style={{
              borderColor: hoveredSpecialRune.color,
              boxShadow: `0 0 20px ${hoveredSpecialRune.emissive}45`,
            }}
          >
            <div
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center text-base sm:text-lg shrink-0"
              style={{
                backgroundColor: `${hoveredSpecialRune.color}22`,
                borderColor: hoveredSpecialRune.emissive,
              }}
            >
              {hoveredSpecialRune.symbol}
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center justify-between mb-0.5 gap-2">
                <span
                  className="font-serif font-black text-[11px] sm:text-xs truncate"
                  style={{ color: hoveredSpecialRune.emissive }}
                >
                  {hoveredSpecialRune.title}
                </span>
                <span className="text-[9px] font-mono text-slate-400 shrink-0">
                  #{hoveredSpecialRune.hexId}
                </span>
              </div>
              <p className="text-[9.5px] sm:text-[10.5px] text-slate-200 font-sans leading-tight">
                {hoveredSpecialRune.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                hoverActions?.setHoveredSpecialRune(null);
              }}
              className="text-slate-400 hover:text-white text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* GLOBO EMERGENTE DEL GLADIADOR */}
      {emergentGladiatorBark && !activeHouseTutorial && (
        <div className="w-full max-w-md pointer-events-auto animate-fadeIn">
          <div
            className={`bg-[#040b1a]/95 border border-rose-400/75 rounded-2xl p-2 sm:p-2.5 shadow-2xl ${
              isAndroidDevice() ? '' : 'backdrop-blur-md'
            } flex items-center gap-2.5`}
          >
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl overflow-hidden bg-slate-950 border border-rose-400/70 shrink-0 shadow-md relative flex items-center justify-center">
              <CachedImage
                cacheKey={`bark_${emergentGladiatorBark.name}`}
                candidateUrls={emergentGladiatorBark.portraitUrls}
                alt={emergentGladiatorBark.name}
                className="w-full h-full object-cover filter brightness-95"
              />
              <span className="text-lg absolute -z-10">⚔️</span>
            </div>

            <div className="flex-1 min-w-0 pr-1 text-left">
              <div className="flex items-center justify-between mb-0.5 gap-2">
                <span className="font-serif font-black text-[11px] text-rose-300 truncate">
                  {emergentGladiatorBark.name}
                </span>
                <span className="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-rose-950/80 text-rose-200 border border-rose-500/50 shrink-0">
                  ¡CRISIS!
                </span>
              </div>
              <p className="text-[9.5px] sm:text-[10.5px] font-serif italic text-amber-200 leading-snug">
                {emergentGladiatorBark.quote}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEmergentGladiatorBark(null)}
              className="text-slate-400 hover:text-white text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 shrink-0 self-start cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* GUÍA DIDÁCTICA PASO A PASO (TUTORIAL) */}
      {activeHouseTutorial && (
        <div className="w-full max-w-lg pointer-events-auto animate-fadeIn">
          <div
            className={`bg-[#040b1a]/95 border border-cyan-400/75 rounded-2xl p-2 sm:p-2.5 shadow-2xl ${
              isAndroidDevice() ? '' : 'backdrop-blur-md'
            } flex flex-col gap-1 text-center`}
          >
            <div className="flex items-center justify-between border-b border-cyan-500/25 pb-1 gap-2">
              <span className="text-[9.5px] sm:text-[10px] font-serif font-black text-cyan-300 tracking-wider flex items-center gap-1 truncate">
                <span>🎓 GUÍA:</span>
                <span className="truncate">{activeHouseTutorial.title}</span>
              </span>
              <span className="text-[8.5px] font-mono px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 shrink-0">
                Paso {tutorialCurrentStep}/{activeHouseTutorial.guideSteps.length}
              </span>
            </div>

            {(() => {
              const stepDef = activeHouseTutorial.guideSteps.find(
                (s) => s.stepNumber === tutorialCurrentStep
              );
              const isAllDone = tutorialCurrentStep > activeHouseTutorial.guideSteps.length;

              if (isAllDone) {
                return (
                  <div className="py-1">
                    <p className="text-xs font-serif font-black text-emerald-400">
                      🎉 ¡LECCIÓN COMPLETADA CON ÉXITO!
                    </p>
                    <p className="text-[10px] text-slate-300 mt-0.5">
                      Progreso del Códice ({completedHouseTutorials.length}/12).
                    </p>
                    {onFinishTutorialEarly && (
                      <button
                        onClick={onFinishTutorialEarly}
                        className="mt-1.5 py-1 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-serif font-black text-xs shadow cursor-pointer"
                      >
                        Regresar a la Ciudad ➔
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div className="py-0.5 text-left">
                  <p className="text-[10.5px] sm:text-xs font-serif font-bold text-slate-100 flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center text-[9px] shrink-0 font-mono font-black">
                      {tutorialCurrentStep}
                    </span>
                    <span>{stepDef?.instruction}</span>
                  </p>
                  <p className="text-[9.5px] text-cyan-200/90 font-sans italic ml-5.5 mt-0.5">
                    💡 {stepDef?.hint}
                  </p>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
});

const CombatHoverSyncController: React.FC<{
  units: UnitData[];
  specialRunes: SpecialHexRune[];
  invocacionPendiente: boolean;
  isOverlayBlockingHud: boolean;
  gameStateStatus: string;
}> = ({ units, specialRunes, invocacionPendiente, isOverlayBlockingHud, gameStateStatus }) => {
  const hoverActions = useCombatHoverActions();

  useEffect(() => {
    if (!hoverActions) return;
    if (invocacionPendiente || isOverlayBlockingHud || gameStateStatus !== 'PLAYING') {
      hoverActions.setHoveredUnit(null);
      hoverActions.setHoveredSpecialRune(null);
      return;
    }
    hoverActions.setHoveredUnit((prev) => {
      if (!prev) return null;
      const liveUnit = units.find((u) => u.id === prev.id);
      return liveUnit ?? null;
    });
  }, [units, invocacionPendiente, isOverlayBlockingHud, gameStateStatus, hoverActions]);

  useEffect(() => {
    hoverActions?.setHoveredSpecialRune(null);
  }, [specialRunes, hoverActions]);

  return null;
};

export interface EmergentGladiatorBarkData {
  name: string;
  quote: string;
  portraitUrls: string[];
  color?: string;
}

export interface CombatArenaViewProps {
  units: UnitData[];
  selectedUnitId: string | null;
  cellMov: number[];
  cellAtq: number[];
  cellInv: number[];
  rollingDiceAnimation: boolean;
  floatingTexts: FloatingText[];
  spellVFXList: SpellVFX[];
  specialRunes: SpecialHexRune[];
  resultadoDados: RolledDieResult[];
  cityTimeOfDay: 0 | 1 | 2;
  isGameMenuOpen: boolean;
  isHowToPlayOpen: boolean;
  isCombatLoadingActive: boolean;
  gameStateStatus: string;
  onTileClick: (hexId: number) => void;
  onUnitClick: (unit: UnitData) => void;

  jugadorActivo: 1 | 2;
  mana: { J1: number; J2: number };
  playerName: string;
  dadosLanzados: boolean;
  isCombatActionLocked: boolean;
  onRollDice: () => void;
  invocacionPendiente: boolean;
  nivelPendiente: number;
  esTransmutacionDirecta: boolean;
  isBankedSummonPending?: boolean;
  onBankCrest: () => void;
  onCancelInvocation: () => void;
  onSummonWithMana: () => void;
  equippedSpells: string[];
  hechizoEnEspera: string | null;
  onSelectSpell: (spellId: string) => void;
  onCancelSpell: () => void;
  lastPlayerMoveAction: { unitId: string; fromHex: number; toHex: number } | null;
  onUndoMove: () => void;
  onPassTurn: () => void;
  onRetire: () => void;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  isTutorialBattle?: boolean;
  isAlleyBattle?: boolean;
  isSurvivalMode: boolean;
  isGladiatorDuelMode: boolean;
  fichas: { J1: Record<number, number>; J2: Record<number, number> };
  onSummonBankedCrest: (lvl: number) => void;
  isLogOpen?: boolean;
  setIsLogOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  combatLog?: CombatLogEntry[];

  currentOpponentId: string;
  selectBankedCrestModal: BankedCrestModalData | null;
  onCloseBankedCrestModal: () => void;
  onExecuteSummonFromBank: (lvl: number, crest?: BankedCrestItem) => void;
  modalLimiteCriaturas: LimitModalData | null;
  onCloseModalLimiteCriaturas: () => void;
  onBankCrestFromLimit: (lvl: number) => void;
  onConvertCrestToMana: () => void;
  showRetireConfirm: boolean;
  onCloseRetireConfirm: () => void;
  onExecuteRetire: () => void;
  modalEleccionDoble: { lvl: number; maestria: number } | null;
  onCloseModalEleccionDoble: () => void;
  onSummonDouble: () => void;
  onBankDouble: () => void;
  modalEscalera: { d1: number; d2: number; d3: number } | null;
  onCloseModalEscalera: () => void;
  onChooseLadderBuff: (choice: 'HP' | 'MANA' | 'ATK') => void;
  spellToConfirm: SpellConfirmModalData | null;
  onCloseSpellToConfirm: () => void;
  onConfirmCastSpell: (spell: CombatSpellItem) => void;

  emergentGladiatorBark: EmergentGladiatorBarkData | null;
  setEmergentGladiatorBark: React.Dispatch<React.SetStateAction<EmergentGladiatorBarkData | null>>;
  activeHouseTutorial: HouseTutorialLesson | null;
  tutorialCurrentStep: number;
  completedHouseTutorials: string[];
  onFinishTutorialEarly?: () => void;

  battleMessage?: { text: string; color: string } | null;
  hasBattleMessage?: boolean;
  isOverlayBlockingHud: boolean;
  onOpenGameMenu?: () => void;
  onExitToHub?: () => void;
}

export const CombatArenaView: React.FC<CombatArenaViewProps> = React.memo(
  ({
    units,
    selectedUnitId,
    cellMov,
    cellAtq,
    cellInv,
    rollingDiceAnimation,
    floatingTexts,
    spellVFXList,
    specialRunes,
    resultadoDados,
    cityTimeOfDay,
    isGameMenuOpen,
    isHowToPlayOpen,
    isCombatLoadingActive,
    gameStateStatus,
    onTileClick,
    onUnitClick,
    jugadorActivo,
    mana,
    playerName,
    dadosLanzados,
    isCombatActionLocked,
    onRollDice,
    invocacionPendiente,
    nivelPendiente,
    esTransmutacionDirecta,
    isBankedSummonPending = false,
    onBankCrest,
    onCancelInvocation,
    onSummonWithMana,
    equippedSpells,
    hechizoEnEspera,
    onSelectSpell,
    onCancelSpell,
    lastPlayerMoveAction,
    onUndoMove,
    onPassTurn,
    onRetire,
    campaignPhase,
    isTutorialBattle = false,
    isAlleyBattle = false,
    isSurvivalMode,
    isGladiatorDuelMode,
    fichas,
    onSummonBankedCrest,
    isLogOpen,
    setIsLogOpen,
    combatLog,
    currentOpponentId,
    selectBankedCrestModal,
    onCloseBankedCrestModal,
    onExecuteSummonFromBank,
    modalLimiteCriaturas,
    onCloseModalLimiteCriaturas,
    onBankCrestFromLimit,
    onConvertCrestToMana,
    showRetireConfirm,
    onCloseRetireConfirm,
    onExecuteRetire,
    modalEleccionDoble,
    onCloseModalEleccionDoble,
    onSummonDouble,
    onBankDouble,
    modalEscalera,
    onCloseModalEscalera,
    onChooseLadderBuff,
    spellToConfirm,
    onCloseSpellToConfirm,
    onConfirmCastSpell,
    emergentGladiatorBark,
    setEmergentGladiatorBark,
    activeHouseTutorial,
    tutorialCurrentStep,
    completedHouseTutorials,
    onFinishTutorialEarly,
    battleMessage,
    isOverlayBlockingHud,
    onOpenGameMenu,
    onExitToHub,
  }) => {
    const selectedUnit = useMemo(
      () => (selectedUnitId ? units.find((u) => u.id === selectedUnitId) ?? null : null),
      [selectedUnitId, units]
    );
    const perspectiveOwner: 1 | 2 = selectedUnit ? selectedUnit.dueño : 1;

    const modalEleccionDobleData = useMemo(() => {
      if (!modalEleccionDoble) return null;
      const pairDice = resultadoDados.filter((d) => d.valor === modalEleccionDoble.lvl);
      const resolvedCrestDie =
        pairDice.find((d) => (d.dieRef?.attachedOrbs?.length || 0) > 0) ||
        pairDice[0] ||
        resultadoDados[0];
      return {
        lvl: modalEleccionDoble.lvl,
        level: modalEleccionDoble.lvl,
        maestria: modalEleccionDoble.maestria,
        crestDie: resolvedCrestDie,
        faceValue: modalEleccionDoble.lvl,
      };
    }, [modalEleccionDoble, resultadoDados]);

    const maxMinionsReached = useMemo(
      () => units.filter((u) => u.dueño === 1 && !u.esMaestra).length >= 6,
      [units]
    );

    const noFreeInvocationCells = useMemo(() => {
      if (!modalEleccionDoble) return false;
      const master = units.find((u) => u.dueño === 1 && u.esMaestra);
      if (!master) return true;
      const rivalGravityMasters = units.filter(
        (u) => u.dueño !== 1 && u.esMaestra && (u.gravityTurns || 0) > 0
      );
      return !Object.keys(HEX_MAP).some((key) => {
        const cellId = parseInt(key, 10);
        if (getHexDistance(master.posicion, cellId) !== 1) return false;
        if (units.some((u) => u.posicion === cellId)) return false;
        return !rivalGravityMasters.some((gm) => getHexDistance(gm.posicion, cellId) === 1);
      });
    }, [modalEleccionDoble, units]);

    const modalEscaleraData = useMemo(() => {
      if (!modalEscalera) return null;
      return {
        d1: modalEscalera.d1,
        d2: modalEscalera.d2,
        d3: modalEscalera.d3,
        sorted: [modalEscalera.d1, modalEscalera.d2, modalEscalera.d3],
        count: 3,
      };
    }, [modalEscalera]);

    return (
      <CombatUiProvider>
        <div className="flex-1 w-full min-h-0 relative flex flex-col">
          <CombatHoverSyncController
            units={units}
            specialRunes={specialRunes}
            invocacionPendiente={invocacionPendiente}
            isOverlayBlockingHud={isOverlayBlockingHud}
            gameStateStatus={gameStateStatus}
          />

          {/* 3D R3F WebGL Canvas aislado de hover y barra de cámara */}
          <Combat3DCanvasBridge
            units={units}
            selectedUnitId={selectedUnitId}
            perspectiveOwner={perspectiveOwner}
            cellMov={cellMov}
            cellAtq={cellAtq}
            cellInv={cellInv}
            rollingDiceAnimation={rollingDiceAnimation}
            floatingTexts={floatingTexts}
            spellVFXList={spellVFXList}
            specialRunes={specialRunes}
            resultadoDados={resultadoDados}
            cityTimeOfDay={cityTimeOfDay}
            currentOpponentId={currentOpponentId}
            invocacionPendiente={invocacionPendiente}
            isCombatLoadingActive={isCombatLoadingActive}
            isGameMenuOpen={isGameMenuOpen}
            isHowToPlayOpen={isHowToPlayOpen}
            isOverlayBlockingHud={isOverlayBlockingHud}
            gameStateStatus={gameStateStatus}
            onTileClick={onTileClick}
            onUnitClick={onUnitClick}
            onExitToHub={onExitToHub}
          />

          {/* HUD DE COMBATE ESTILIZADO (Banner de Objetivo, Unidades Derecha y Rueda Radial de Comandos) */}
          <BattleHud
            units={units}
            selectedUnitId={selectedUnitId}
            selectedUnit={selectedUnit}
            cellAtq={cellAtq}
            onSelectUnit={onUnitClick}
            currentOpponentId={currentOpponentId}
            jugadorActivo={jugadorActivo}
            mana={mana}
            playerName={playerName}
            dadosLanzados={dadosLanzados}
            rollingDiceAnimation={rollingDiceAnimation}
            isActionLocked={isCombatActionLocked}
            onRollDice={onRollDice}
            invocacionPendiente={invocacionPendiente}
            nivelPendiente={nivelPendiente}
            esTransmutacionDirecta={esTransmutacionDirecta}
            isBankedSummonPending={isBankedSummonPending}
            onBankCrest={onBankCrest}
            onCancelInvocation={onCancelInvocation}
            onSummonWithMana={onSummonWithMana}
            equippedSpells={equippedSpells}
            hechizoEnEspera={hechizoEnEspera}
            onSelectSpell={onSelectSpell}
            onCancelSpell={onCancelSpell}
            lastPlayerMoveAction={lastPlayerMoveAction}
            onUndoMove={onUndoMove}
            onPassTurn={onPassTurn}
            onRetire={onRetire}
            campaignPhase={campaignPhase}
            isTutorialBattle={isTutorialBattle}
            isAlleyBattle={isAlleyBattle}
            isSurvivalMode={isSurvivalMode}
            isGladiatorDuelMode={isGladiatorDuelMode}
            cityTimeOfDay={cityTimeOfDay}
            fichas={fichas}
            onSummonBankedCrest={onSummonBankedCrest}
            isLogOpen={isLogOpen}
            setIsLogOpen={setIsLogOpen}
            combatLog={combatLog}
            GRIMOIRE_SPELLS_DATA={CATALOG_GRIMOIRE_SPELLS}
            onOpenGameMenu={onOpenGameMenu}
            isKeyboardActive={!isOverlayBlockingHud && gameStateStatus === 'PLAYING'}
          />

          {/* COLUMNA DERECHA DE INSPECCIÓN DETALLADA / INVOCACIÓN PENDIENTE */}
          <CombatHoverHudColumn
            units={units}
            selectedUnit={selectedUnit}
            perspectiveOwner={perspectiveOwner}
            jugadorActivo={jugadorActivo}
            cellAtq={cellAtq}
            invocacionPendiente={invocacionPendiente}
            nivelPendiente={nivelPendiente}
            isOverlayBlockingHud={isOverlayBlockingHud}
            cityTimeOfDay={cityTimeOfDay}
            currentOpponentId={currentOpponentId}
          />

          {/* MODALES DE DECISIÓN DE COMBATE */}
          <CombatDecisionModals
            selectBankedCrestModal={selectBankedCrestModal}
            onCloseBankedCrestModal={onCloseBankedCrestModal}
            onExecuteSummonFromBank={onExecuteSummonFromBank}
            modalLimiteCriaturas={modalLimiteCriaturas}
            onCloseModalLimiteCriaturas={onCloseModalLimiteCriaturas}
            onBankCrestFromLimit={onBankCrestFromLimit}
            onConvertCrestToMana={onConvertCrestToMana}
            showRetireConfirm={showRetireConfirm}
            onCloseRetireConfirm={onCloseRetireConfirm}
            onExecuteRetire={onExecuteRetire}
            modalEleccionDoble={modalEleccionDobleData}
            onCloseModalEleccionDoble={onCloseModalEleccionDoble}
            onSummonDouble={onSummonDouble}
            onBankDouble={onBankDouble}
            maxMinionsReached={maxMinionsReached}
            noFreeInvocationCells={noFreeInvocationCells}
            modalEscalera={modalEscaleraData}
            onCloseModalEscalera={onCloseModalEscalera}
            onChooseLadderBuff={onChooseLadderBuff}
            spellToConfirm={spellToConfirm}
            onCloseSpellToConfirm={onCloseSpellToConfirm}
            onConfirmCastSpell={onConfirmCastSpell}
            playerMana={mana.J1}
          />

          {/* PILA COORDINADA DE AVISOS CENTRALES-INFERIORES */}
          <CombatCenterNoticesStack
            partyCount={units.filter((u) => u.dueño === 1).length}
            propBattleMessage={battleMessage}
            isOverlayBlockingHud={isOverlayBlockingHud}
            emergentGladiatorBark={emergentGladiatorBark}
            setEmergentGladiatorBark={setEmergentGladiatorBark}
            activeHouseTutorial={activeHouseTutorial}
            tutorialCurrentStep={tutorialCurrentStep}
            completedHouseTutorials={completedHouseTutorials}
            onFinishTutorialEarly={onFinishTutorialEarly}
          />
        </div>
      </CombatUiProvider>
    );
  }
);

CombatArenaView.displayName = 'CombatArenaView';
