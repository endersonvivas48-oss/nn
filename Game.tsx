import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { getConfig } from './constants';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { UnitData, FloatingText, SpellVFX, SpecialHexRune, RolledDieResult } from './types';
import { getHexTileRunicTexture } from './battleTextures';
import { getHexFloorSpriteTexture, useFloorRenderMode } from './floorSpriteRenderer';
import { ThreeSceneCleanup, useWebglContextRecovery } from './ThreeSceneCleanup';
import { calculateAttackDamagePreview } from './tacticalCombatFormulas';
import { HexCoord, HEX_GRID, HEX_MAP, getHexDistance } from './hexGrid';
import {
  actionRingGeometry,
  disposeCombatTransientResources,
} from './combatBoardAssets';
import {
  InstancedHexTilesBoard,
  ArenaEnvironment,
  WeatherBannerSprite,
  ResponsiveCameraRig,
  CombatEnvironmentIBL,
  GameLighting,
} from './CombatBoard3D';
import { UnitPawn } from './UnitPawn3D';
import {
  AttackTrajectoryArc,
  FloatingTextsRenderer,
  SpellVFXRenderer,
  RollingDice3D,
} from './CombatEffects3D';

export {
  isCombatEnvironmentModelReady,
  isCombatEnvironmentLoadSettled,
  preloadCombatEnvironmentModel,
  disposeCombatBoardAsset,
  disposeCombatTransientResources,
} from './combatBoardAssets';

export type { HexCoord } from './hexGrid';
export {
  HEX_RADIUS,
  HEX_WIDTH,
  HEX_HEIGHT,
  HEX_GRID,
  HEX_MAP,
  AI_MASTER_START_HEX,
  PLAYER_MASTER_START_HEX,
  getHexDistance,
} from './hexGrid';

interface GameCanvasProps {
  units: UnitData[];
  selectedUnitId: string | null;
  cellMov: number[];
  cellAtq: number[];
  cellInv: number[];
  rollingDice: boolean;
  floatingTexts: FloatingText[];
  spellVFXList?: SpellVFX[];
  specialRunes?: SpecialHexRune[];
  hoveredEnemyUnit?: UnitData | null;
  rolledDiceResults?: RolledDieResult[];
  cameraMode?: 'TACTICAL' | 'ISOMETRIC' | 'CINEMATIC';
  boardRotation?: number;
  hideHealthBars?: boolean;
  hideWeatherBanner?: boolean;
  currentOpponentId?: string;
  timeOfDay?: 0 | 1 | 2;
  weatherModifierName?: string;
  weatherModifierDesc?: string;
  onTileClick: (id: number) => void;
  onTileHover?: (rune: SpecialHexRune | null) => void;
  onUnitClick: (unit: UnitData) => void;
  onUnitHover?: (unit: UnitData | null) => void;
  onExitToHub?: () => void;
  isPaused: boolean;
}

const Game = React.memo(function Game({
  units,
  selectedUnitId,
  cellMov,
  cellAtq,
  cellInv,
  rollingDice,
  floatingTexts,
  spellVFXList = [],
  specialRunes = [],
  hoveredEnemyUnit = null,
  rolledDiceResults = [],
  cameraMode = 'TACTICAL',
  boardRotation = 0,
  hideHealthBars = false,
  hideWeatherBanner = false,
  currentOpponentId = 'default',
  timeOfDay = 0,
  weatherModifierName,
  weatherModifierDesc,
  onTileClick,
  onTileHover,
  onUnitClick,
  onUnitHover,
  onExitToHub,
  isPaused,
}: GameCanvasProps) {
  const isMobileClient = isMobileOptimizationTarget();

  const camX = getConfig('cameraX');
  const camY = getConfig('cameraY');
  const camZ = getConfig('cameraZ');
  const fov = getConfig('fov');
  const canvasCamera = useMemo(
    () => ({ position: [camX, camY, camZ] as [number, number, number], fov }),
    [camX, camY, camZ, fov]
  );
  const canvasGl = useMemo(
    () => ({
      powerPreference: (isMobileClient ? 'default' : 'high-performance') as WebGLPowerPreference,
      antialias: !isMobileClient,
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    }),
    [isMobileClient]
  );

  const trajectoryData = useMemo(() => {
    if (!selectedUnitId || !hoveredEnemyUnit) return null;
    const attacker = units.find((u) => u.id === selectedUnitId);
    if (
      !attacker ||
      attacker.yaSeMovio ||
      attacker.isFrozen ||
      attacker.dueño === hoveredEnemyUnit.dueño
    ) {
      return null;
    }

    const attackerCoord = HEX_MAP[attacker.posicion];
    const targetCoord = HEX_MAP[hoveredEnemyUnit.posicion];
    if (!attackerCoord || !targetCoord) return null;
    if (!cellAtq.includes(hoveredEnemyUnit.posicion)) return null;

    const calc = calculateAttackDamagePreview(attacker, hoveredEnemyUnit, timeOfDay, 0, units);

    return {
      attackerCoord,
      targetCoord,
      damageAmount: calc.totalEstimatedDamage,
      targetHpBefore: hoveredEnemyUnit.hpActual,
      targetHpAfter: calc.remainingHp,
      isPhoenixWillResurrect: calc.isPhoenixWillResurrect,
      resurrectionKind: calc.resurrectionKind,
      resurrectionHp: calc.resurrectionHp,
    };
  }, [selectedUnitId, hoveredEnemyUnit, units, cellAtq, timeOfDay]);

  const floorMode = useFloorRenderMode();
  const runicTileTexture = useMemo(() => {
    const tex =
      floorMode === 'SPRITES'
        ? getHexFloorSpriteTexture(timeOfDay)
        : getHexTileRunicTexture();
    if (tex) {
      tex.userData = tex.userData || {};
      tex.userData.sharedAsset = true;
    }
    return tex;
  }, [floorMode, timeOfDay]);

  const actionRingMaterials = useMemo(
    () => ({
      selection: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.88 }),
      attack: new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.88 }),
      invocation: new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.88 }),
      movement: new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.88 }),
      gravity: new THREE.MeshBasicMaterial({ color: '#818cf8', transparent: true, opacity: 0.72 }),
    }),
    []
  );

  const selectedUnitHex = useMemo(() => {
    if (!selectedUnitId) return -1;
    return units.find((u) => u.id === selectedUnitId)?.posicion ?? -1;
  }, [selectedUnitId, units]);

  const gravityBlockedHexes = useMemo(() => {
    const blocked = new Set<number>();
    units.forEach((u) => {
      if (u.esMaestra && (u.gravityTurns || 0) > 0) {
        HEX_GRID.forEach((c) => {
          if (getHexDistance(u.posicion, c.id) === 1) {
            blocked.add(c.id);
          }
        });
      }
    });
    return blocked;
  }, [units]);

  const actionRings = useMemo(() => {
    const movSet = new Set(cellMov);
    const atkSet = new Set(cellAtq);
    const invSet = new Set(cellInv);

    return HEX_GRID.reduce<Array<{ coord: HexCoord; ringMaterial: THREE.MeshBasicMaterial }>>(
      (acc, coord) => {
        const isSel = selectedUnitHex === coord.id;
        const isAtk = atkSet.has(coord.id);
        const isInv = invSet.has(coord.id);
        const isMov = movSet.has(coord.id);
        const isGravity = gravityBlockedHexes.has(coord.id);

        if (!isSel && !isAtk && !isInv && !isMov && !isGravity) {
          return acc;
        }

        const ringMaterial = isSel
          ? actionRingMaterials.selection
          : isAtk
          ? actionRingMaterials.attack
          : isInv
          ? actionRingMaterials.invocation
          : isMov
          ? actionRingMaterials.movement
          : actionRingMaterials.gravity;

        acc.push({ coord, ringMaterial });
        return acc;
      },
      []
    );
  }, [cellMov, cellAtq, cellInv, gravityBlockedHexes, selectedUnitHex, actionRingMaterials]);

  const { isContextLost, handleCanvasCreated, resetContextLost } = useWebglContextRecovery();
  const [canvasMountKey, setCanvasMountKey] = useState(0);
  const [contextLostTimedOut, setContextLostTimedOut] = useState(false);

  useEffect(() => {
    if (!isContextLost) {
      setContextLostTimedOut(false);
      return;
    }
    const timerId = window.setTimeout(() => {
      setContextLostTimedOut(true);
    }, 3500);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [isContextLost]);

  const handleRetryWebglCanvas = useCallback(() => {
    disposeCombatTransientResources({ disposeBoardGlb: isMobileClient });
    setContextLostTimedOut(false);
    resetContextLost();
    setCanvasMountKey((k) => k + 1);
  }, [isMobileClient, resetContextLost]);

  const handlePointerMissed = useCallback(() => {
    if (onUnitHover) onUnitHover(null);
  }, [onUnitHover]);

  const handlePawnHover = useCallback(
    (unit: UnitData, hovered: boolean) => {
      if (onUnitHover) {
        onUnitHover(hovered ? unit : null);
      }
    },
    [onUnitHover]
  );

  useEffect(() => {
    return () => {
      Object.values(actionRingMaterials).forEach((mat) => {
        if (mat && typeof mat.dispose === 'function') {
          try {
            mat.dispose();
          } catch (_) {}
        }
      });
    };
  }, [actionRingMaterials]);

  useEffect(() => {
    return () => {
      disposeCombatTransientResources({ disposeBoardGlb: isMobileClient });
    };
  }, [isMobileClient]);

  return (
    <div className="flex-1 w-full min-h-0 relative z-0 bg-slate-950 overflow-hidden">
      <Canvas
        key={`combat_canvas_${canvasMountKey}`}
        camera={canvasCamera}
        shadows={!isMobileClient}
        dpr={isMobileClient ? [1, 1.2] : [1, 1.5]}
        gl={canvasGl}
        onCreated={handleCanvasCreated}
        onPointerMissed={handlePointerMissed}
        className="w-full h-full block"
      >
        <ThreeSceneCleanup />
        <CombatEnvironmentIBL timeOfDay={timeOfDay} />
        <ResponsiveCameraRig
          cameraMode={cameraMode}
          boardRotation={boardRotation}
          isPaused={isPaused}
        />
        <GameLighting timeOfDay={timeOfDay} />
        <ArenaEnvironment timeOfDay={timeOfDay} />

        {weatherModifierName && !hideWeatherBanner && !isPaused && (
          <WeatherBannerSprite
            weatherModifierName={weatherModifierName}
            weatherModifierDesc={weatherModifierDesc}
          />
        )}

        <InstancedHexTilesBoard
          runicTexture={runicTileTexture}
          specialRunes={specialRunes}
          cellMov={cellMov}
          cellAtq={cellAtq}
          cellInv={cellInv}
          selectedUnitHex={selectedUnitHex}
          onTileClick={onTileClick}
          onTileHover={onTileHover}
        />

        <group>
          {actionRings.map(({ coord, ringMaterial }) => (
            <mesh
              key={`action_ring_${coord.id}`}
              geometry={actionRingGeometry}
              material={ringMaterial}
              position={[coord.worldX, 0.08, coord.worldZ]}
              rotation={[-Math.PI / 2, 0, 0]}
            />
          ))}
        </group>

        {trajectoryData && (
          <AttackTrajectoryArc
            attackerCoord={trajectoryData.attackerCoord}
            targetCoord={trajectoryData.targetCoord}
            damageAmount={trajectoryData.damageAmount}
            targetHpBefore={trajectoryData.targetHpBefore}
            targetHpAfter={trajectoryData.targetHpAfter}
            isPhoenixWillResurrect={trajectoryData.isPhoenixWillResurrect}
            resurrectionKind={trajectoryData.resurrectionKind}
            resurrectionHp={trajectoryData.resurrectionHp}
          />
        )}

        <group>
          {units.map((unit) => (
            <UnitPawn
              key={unit.id}
              unit={unit}
              isSelected={unit.id === selectedUnitId}
              hideHealthBar={hideHealthBars}
              isPaused={isPaused}
              currentOpponentId={currentOpponentId}
              onClick={onUnitClick}
              onHover={handlePawnHover}
            />
          ))}
        </group>

        <RollingDice3D
          rolling={rollingDice}
          rolledDiceResults={rolledDiceResults}
          isPaused={isPaused}
        />

        <SpellVFXRenderer vfxList={spellVFXList} isPaused={isPaused} />

        <FloatingTextsRenderer texts={floatingTexts} isPaused={isPaused} />
      </Canvas>

      {isContextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/80 pointer-events-auto">
          <div className="max-w-sm w-full px-5 py-4 rounded-2xl bg-slate-900/95 border border-amber-500/70 text-center shadow-2xl flex flex-col items-center gap-3">
            <div className="text-amber-300 font-serif font-bold text-sm">
              {contextLostTimedOut
                ? 'No se restauraron los gráficos 3D automáticamente'
                : 'Restaurando gráficos 3D...'}
            </div>
            <p className="text-[11px] text-slate-300 font-sans leading-snug">
              {contextLostTimedOut
                ? 'Tu dispositivo suspendió la memoria WebGL. Puedes recargar la escena 3D o volver al Hub de campaña.'
                : 'Esperando al navegador para recuperar la escena de combate.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                onClick={handleRetryWebglCanvas}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-serif font-black text-xs shadow-lg transition active:scale-95 cursor-pointer"
              >
                🔄 Reintentar 3D
              </button>
              {onExitToHub && contextLostTimedOut && (
                <button
                  type="button"
                  onClick={onExitToHub}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-serif font-bold text-xs shadow-lg transition active:scale-95 cursor-pointer"
                >
                  🏠 Volver al Hub
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

Game.displayName = 'Game';

export default Game;
