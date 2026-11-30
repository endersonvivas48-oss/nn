import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useStableCallback } from './useStableCallback';
import { gameAudio } from './utils';
import { getHexDistance, HEX_MAP } from './hexGrid';
import { BankedCrestItem, DieData, Orb, UnitData, RolledDieResult } from './types';
import {
  CATALOG_ASCENDED_TITANS,
  CATALOG_CREATURES_J1,
  CATALOG_CREATURES_J2,
  CATALOG_MASTERY_TIERS,
  calculateCreatureStats,
  RARIDADES,
} from './gameCatalogData';
import { analyzeDiceCombination } from './combatStateMachine';
import { HouseTutorialLesson } from './houseTutorialsData';
import { ClassicAchievementSnapshot, TieredAchievementSnapshot } from './achievementEvaluator';

export interface UseDiceAndSummoningParams {
  playerName: string;
  activeCampaignIndex: number;
  nextCampaignRandom: (campIdx?: number) => number;
  rollDieWithCampaignRng: (campIdx?: number) => number;
  playerDeck: DieData[];
  playerDeckRef: React.MutableRefObject<DieData[]>;
  units: UnitData[];
  unitsRef: React.MutableRefObject<UnitData[]>;
  fichas: { J1: Record<number, number>; J2: Record<number, number> };
  setFichas: React.Dispatch<
    React.SetStateAction<{ J1: Record<number, number>; J2: Record<number, number> }>
  >;
  fichasRef: React.MutableRefObject<{ J1: Record<number, number>; J2: Record<number, number> }>;
  manaRef: React.MutableRefObject<{ J1: number; J2: number }>;
  updateManaSync: (
    updater:
      | { J1: number; J2: number }
      | ((prev: { J1: number; J2: number }) => { J1: number; J2: number })
  ) => { J1: number; J2: number };
  jugadorActivoRef: React.MutableRefObject<1 | 2>;
  isCombatActionLockedRef: React.MutableRefObject<boolean>;
  isAiRunningRef: React.MutableRefObject<boolean>;
  setCombatLock: (locked: boolean) => void;
  activeHouseTutorial: HouseTutorialLesson | null;
  activeHouseTutorialRef: React.MutableRefObject<HouseTutorialLesson | null>;
  checkTutorialStepProgression: (
    actionDone:
      | 'ROLL_DICE'
      | 'SUMMON'
      | 'BANK_CREST'
      | 'MOVE'
      | 'ATTACK'
      | 'CAST_SPELL'
      | 'TRANSMUTE'
      | 'LADDER_CHOICE'
  ) => void;
  syncAchievementsNow: (
    classicOverrides?: Partial<ClassicAchievementSnapshot>,
    tieredOverrides?: Partial<TieredAchievementSnapshot>
  ) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
  triggerHapticFeedback: (pattern?: number | number[]) => void;
  spawnFloatingText: (text: string, hexId: number, color?: string) => void;
  currentScreen: string;
  gameStatus: string;
  showDefeatResultModal: boolean;
  showDrawResultModal: boolean;
  hasBlockingRewardModal: boolean;
}

export function useDiceAndSummoning({
  playerName,
  activeCampaignIndex,
  nextCampaignRandom,
  rollDieWithCampaignRng,
  playerDeck,
  playerDeckRef,
  units,
  unitsRef,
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
  checkTutorialStepProgression,
  syncAchievementsNow,
  triggerBattleMessage,
  triggerHapticFeedback,
  spawnFloatingText,
  currentScreen,
  gameStatus,
  showDefeatResultModal,
  showDrawResultModal,
  hasBlockingRewardModal,
}: UseDiceAndSummoningParams) {
  const [drawPile, setDrawPile] = useState<DieData[]>([]);
  const drawPileRef = useRef<DieData[]>([]);
  drawPileRef.current = drawPile;
  const [usedPile, setUsedPile] = useState<DieData[]>([]);
  const usedPileRef = useRef<DieData[]>([]);
  usedPileRef.current = usedPile;
  const [aiDrawPile, setAiDrawPile] = useState<DieData[]>([]);
  const aiDrawPileRef = useRef<DieData[]>([]);
  aiDrawPileRef.current = aiDrawPile;
  const [aiUsedPile, setAiUsedPile] = useState<DieData[]>([]);
  const aiUsedPileRef = useRef<DieData[]>([]);
  aiUsedPileRef.current = aiUsedPile;

  const [dadosLanzados, setDadosLanzados] = useState(false);
  const [rollingDiceAnimation, setRollingDiceAnimation] = useState(false);
  const [resultadoDados, setResultadoDados] = useState<RolledDieResult[]>([]);

  const [cellInv, setCellInv] = useState<number[]>([]);
  const cellInvRef = useRef<number[]>([]);
  cellInvRef.current = cellInv;
  const [invocacionPendiente, setInvocacionPendienteState] = useState(false);
  const invocacionPendienteRef = useRef(false);
  const setInvocacionPendiente = useCallback((val: React.SetStateAction<boolean>) => {
    const next = typeof val === 'function' ? val(invocacionPendienteRef.current) : val;
    invocacionPendienteRef.current = next;
    setInvocacionPendienteState(next);
  }, []);

  const [nivelPendiente, setNivelPendienteState] = useState(0);
  const nivelPendienteRef = useRef(0);
  const setNivelPendiente = useCallback((val: React.SetStateAction<number>) => {
    const next = typeof val === 'function' ? val(nivelPendienteRef.current) : val;
    nivelPendienteRef.current = next;
    setNivelPendienteState(next);
  }, []);

  const [maestriaPendiente, setMaestriaPendienteState] = useState(1);
  const maestriaPendienteRef = useRef(1);
  const setMaestriaPendiente = useCallback((val: React.SetStateAction<number>) => {
    const next = typeof val === 'function' ? val(maestriaPendienteRef.current) : val;
    maestriaPendienteRef.current = next;
    setMaestriaPendienteState(next);
  }, []);

  const [modalEleccionDoble, setModalEleccionDobleState] = useState<{
    lvl: number;
    maestria: number;
  } | null>(null);
  const modalEleccionDobleRef = useRef<{ lvl: number; maestria: number } | null>(null);
  const setModalEleccionDoble = useCallback(
    (val: { lvl: number; maestria: number } | null) => {
      modalEleccionDobleRef.current = val;
      setModalEleccionDobleState(val);
    },
    []
  );

  const [modalEscalera, setModalEscaleraState] = useState<{
    d1: number;
    d2: number;
    d3: number;
  } | null>(null);
  const modalEscaleraRef = useRef<{ d1: number; d2: number; d3: number } | null>(null);
  const setModalEscalera = useCallback((val: { d1: number; d2: number; d3: number } | null) => {
    modalEscaleraRef.current = val;
    setModalEscaleraState(val);
  }, []);

  const [modalLimiteCriaturas, setModalLimiteCriaturasState] = useState<{
    lvl: number;
    maestria: number;
    esAscendido: boolean;
    reason?: 'MAX_MINIONS' | 'NO_FREE_CELLS';
  } | null>(null);
  const modalLimiteCriaturasRef = useRef<{
    lvl: number;
    maestria: number;
    esAscendido: boolean;
    reason?: 'MAX_MINIONS' | 'NO_FREE_CELLS';
  } | null>(null);
  const setModalLimiteCriaturas = useCallback(
    (
      val: {
        lvl: number;
        maestria: number;
        esAscendido: boolean;
        reason?: 'MAX_MINIONS' | 'NO_FREE_CELLS';
      } | null
    ) => {
      modalLimiteCriaturasRef.current = val;
      setModalLimiteCriaturasState(val);
    },
    []
  );

  type AscendedCutsceneInfo = {
    titan: (typeof CATALOG_ASCENDED_TITANS)[0];
    ownerName: string;
    isPlayer: boolean;
  };
  const [ascendedCutscene, setAscendedCutsceneState] = useState<AscendedCutsceneInfo | null>(null);
  const ascendedCutsceneRef = useRef<AscendedCutsceneInfo | null>(null);
  const ascendedCutsceneCloseCallbackRef = useRef<(() => void) | null>(null);

  const registerAscendedCutsceneCloseCallback = useCallback((cb: (() => void) | null) => {
    ascendedCutsceneCloseCallbackRef.current = cb;
  }, []);

  const setAscendedCutscene = useCallback(
    (val: React.SetStateAction<AscendedCutsceneInfo | null>) => {
      const next = typeof val === 'function' ? val(ascendedCutsceneRef.current) : val;
      const wasOpen = Boolean(ascendedCutsceneRef.current);
      ascendedCutsceneRef.current = next;
      setAscendedCutsceneState(next);
      if (wasOpen && !next && ascendedCutsceneCloseCallbackRef.current) {
        const cb = ascendedCutsceneCloseCallbackRef.current;
        ascendedCutsceneCloseCallbackRef.current = null;
        cb();
      }
    },
    []
  );

  const [bankedCrestsJ1, setBankedCrestsJ1] = useState<BankedCrestItem[]>([]);
  const bankedCrestsJ1Ref = useRef<BankedCrestItem[]>([]);
  bankedCrestsJ1Ref.current = bankedCrestsJ1;
  const aiBankedCrestsRef = useRef<BankedCrestItem[]>([]);
  const [selectBankedCrestModal, setSelectBankedCrestModal] = useState<{
    level: number;
    crests: BankedCrestItem[];
  } | null>(null);

  const [isBankedSummonPending, setIsBankedSummonPending] = useState(false);
  const pendingBankedCrestRef = useRef<{ level: number; crestItem?: BankedCrestItem } | null>(null);
  const [esTransmutacionDirecta, setEsTransmutacionDirecta] = useState(false);
  const esTransmutacionDirectaRef = useRef(false);
  esTransmutacionDirectaRef.current = esTransmutacionDirecta;

  const pendingSummonOrbsRef = useRef<Orb[]>([]);
  const catalystBonusesRef = useRef<{ hp: number; atk: number }>({ hp: 0, atk: 0 });
  const [consecutiveWhiffs, setConsecutiveWhiffs] = useState<number>(0);
  const consecutiveWhiffsRef = useRef<number>(0);
  consecutiveWhiffsRef.current = consecutiveWhiffs;

  const rollDiceTimeoutRef = useRef<number | null>(null);
  const rollAudioTimeoutsRef = useRef<number[]>([]);

  const clearRollDiceTimeout = useCallback(() => {
    if (rollDiceTimeoutRef.current !== null) {
      clearTimeout(rollDiceTimeoutRef.current);
      rollDiceTimeoutRef.current = null;
      setRollingDiceAnimation(false);
      setCombatLock(false);
    }
    rollAudioTimeoutsRef.current.forEach((t) => clearTimeout(t));
    rollAudioTimeoutsRef.current = [];
  }, [setCombatLock]);

  useEffect(() => {
    if (!ascendedCutscene) return;
    if (
      currentScreen !== 'COMBAT' ||
      modalLimiteCriaturas ||
      gameStatus !== 'PLAYING' ||
      showDefeatResultModal ||
      showDrawResultModal ||
      hasBlockingRewardModal
    ) {
      setAscendedCutscene(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setAscendedCutscene(null);
    }, 2400);
    return () => clearTimeout(timer);
  }, [
    ascendedCutscene,
    currentScreen,
    modalLimiteCriaturas,
    gameStatus,
    showDefeatResultModal,
    showDrawResultModal,
    hasBlockingRewardModal,
    setAscendedCutscene,
  ]);

  const getAvailableInvocationZones = useCallback(
    (liveUnits: UnitData[], activePlayer: 1 | 2): number[] => {
      const master = liveUnits.find((u) => u.dueño === activePlayer && u.esMaestra);
      if (!master) return [];
      const rivalGravityMasters = liveUnits.filter(
        (u) => u.dueño !== activePlayer && u.esMaestra && (u.gravityTurns || 0) > 0
      );
      const invocables: number[] = [];
      Object.keys(HEX_MAP).forEach((key) => {
        const cellId = parseInt(key, 10);
        const isOccupied = liveUnits.some((u) => u.posicion === cellId);
        const blockedByGravity = rivalGravityMasters.some(
          (gm) => getHexDistance(gm.posicion, cellId) === 1
        );
        if (!isOccupied && !blockedByGravity && getHexDistance(master.posicion, cellId) === 1) {
          invocables.push(cellId);
        }
      });
      return invocables;
    },
    []
  );

  const markInvocationZones = useCallback(
    (_lvl: number): number[] => {
      const invocables = getAvailableInvocationZones(unitsRef.current, jugadorActivoRef.current);
      cellInvRef.current = invocables;
      setCellInv(invocables);
      return invocables;
    },
    [getAvailableInvocationZones, jugadorActivoRef, unitsRef]
  );

  const cancelInvocation = useCallback(() => {
    const wasPendingInvocation = invocacionPendienteRef.current;
    const shouldRefundTransmute = esTransmutacionDirectaRef.current && wasPendingInvocation;
    const wasBankedSummon = Boolean(pendingBankedCrestRef.current) && wasPendingInvocation;
    cellInvRef.current = [];
    setCellInv([]);
    invocacionPendienteRef.current = false;
    setInvocacionPendiente(false);
    setNivelPendiente(0);
    setMaestriaPendiente(1);
    setModalEleccionDoble(null);
    setModalEscalera(null);
    setModalLimiteCriaturas(null);
    esTransmutacionDirectaRef.current = false;
    setEsTransmutacionDirecta(false);
    pendingBankedCrestRef.current = null;
    setIsBankedSummonPending(false);
    pendingSummonOrbsRef.current = [];
    catalystBonusesRef.current = { hp: 0, atk: 0 };
    if (shouldRefundTransmute) {
      updateManaSync((prev) => ({ ...prev, J1: Math.min(10, prev.J1 + 4) }));
      gameAudio.playConfirmSelect();
      triggerBattleMessage('↩️ Transmutación cancelada: +4 Maná reembolsado.', '#38bdf8');
    } else if (wasBankedSummon) {
      gameAudio.playCrispClick();
      triggerBattleMessage('↩️ Invocación cancelada: la ficha permanece en tu reserva.', '#94a3b8');
    }
  }, [setModalEleccionDoble, setModalEscalera, setModalLimiteCriaturas, triggerBattleMessage, updateManaSync]);

  const rollTurnDice = useStableCallback(() => {
    if (
      gameStatus !== 'PLAYING' ||
      showDrawResultModal ||
      showDefeatResultModal ||
      dadosLanzados ||
      rollingDiceAnimation ||
      jugadorActivoRef.current !== 1 ||
      isCombatActionLockedRef.current
    ) {
      if (
        dadosLanzados &&
        gameStatus === 'PLAYING' &&
        !showDrawResultModal &&
        !showDefeatResultModal
      ) {
        triggerBattleMessage('Ya has lanzado los dados en este turno (1 tirada por turno).', '#fbbf24');
      }
      return;
    }
    setCombatLock(true);
    triggerHapticFeedback(25);
    gameAudio.playCrispClick();
    setRollingDiceAnimation(true);

    const tAudio1 = window.setTimeout(() => {
      gameAudio.playJumpLandingThud();
    }, 850);

    const tAudio2 = window.setTimeout(() => {
      gameAudio.playJumpLandingThud();
    }, 1700);
    rollAudioTimeoutsRef.current.push(tAudio1, tAudio2);

    rollDiceTimeoutRef.current = window.setTimeout(() => {
      rollDiceTimeoutRef.current = null;
      rollAudioTimeoutsRef.current = [];
      let currentDraw = [...drawPileRef.current];
      let currentUsed = [...usedPileRef.current];

      const drawn = currentDraw.splice(0, 3);
      if (drawn.length < 3 && currentUsed.length > 0) {
        triggerBattleMessage('¡Mazo agotado! Barajando descartes...', '#38bdf8');
        currentDraw = [...currentUsed];
        currentUsed = [];
        for (let i = currentDraw.length - 1; i > 0; i--) {
          const j = Math.floor(nextCampaignRandom(activeCampaignIndex) * (i + 1));
          [currentDraw[i], currentDraw[j]] = [currentDraw[j], currentDraw[i]];
        }
        const needed = 3 - drawn.length;
        drawn.push(...currentDraw.splice(0, needed));
      }

      if (drawn.length < 3) {
        const existingPileIds = new Set<string>([
          ...drawn.map((d) => d.id),
          ...currentDraw.map((d) => d.id),
          ...currentUsed.map((d) => d.id),
        ]);
        const unusedDeckDice = [
          ...playerDeckRef.current.filter((d) => d.enMazo && !existingPileIds.has(d.id)),
          ...playerDeckRef.current.filter((d) => !d.enMazo && !existingPileIds.has(d.id)),
        ];

        for (const extraDie of unusedDeckDice) {
          if (drawn.length >= 3) break;
          existingPileIds.add(extraDie.id);
          drawn.push(extraDie);
        }

        let padIdx = 0;
        while (drawn.length < 3) {
          const auxDie: DieData = {
            id: `d_fallback_${Date.now()}_${padIdx}_${Math.random().toString(36).slice(2, 6)}`,
            name: `Dado Auxiliar ${padIdx + 1}`,
            rarity: RARIDADES.NORMAL,
            level: 1,
            attachedOrbs: [],
            enMazo: true,
          };
          drawn.push(auxDie);
          padIdx++;
        }
      }

      currentUsed.push(...drawn);
      setDrawPile(currentDraw);
      drawPileRef.current = currentDraw;
      setUsedPile(currentUsed);
      usedPileRef.current = currentUsed;

      const currentTutorial = activeHouseTutorialRef.current;
      const isScriptedTutorialRoll = Boolean(currentTutorial?.forcedDice);
      const d1 = currentTutorial?.forcedDice
        ? currentTutorial.forcedDice[0]
        : rollDieWithCampaignRng(activeCampaignIndex);
      let d2 = currentTutorial?.forcedDice
        ? currentTutorial.forcedDice[1]
        : rollDieWithCampaignRng(activeCampaignIndex);
      const d3 = currentTutorial?.forcedDice
        ? currentTutorial.forcedDice[2]
        : rollDieWithCampaignRng(activeCampaignIndex);

      if (!isScriptedTutorialRoll) {
        const naturalTriple = d1 === d2 && d2 === d3;
        const naturalDoble = d1 === d2 || d1 === d3 || d2 === d3;
        const naturalSorted = [d1, d2, d3].sort((a, b) => a - b);
        const naturalEscalera =
          naturalSorted[0] + 1 === naturalSorted[1] && naturalSorted[1] + 1 === naturalSorted[2];

        if (!naturalTriple && !naturalDoble && !naturalEscalera) {
          if (consecutiveWhiffsRef.current >= 3) {
            d2 = d1;
            setConsecutiveWhiffs(0);
          } else {
            setConsecutiveWhiffs((prev) => prev + 1);
          }
        } else {
          setConsecutiveWhiffs(0);
        }
      }

      const rollVals = [d1, d2, d3];
      const results: RolledDieResult[] = rollVals.map((val, idx) => {
        const die = drawn[idx];
        const attached = die?.attachedOrbs || [];

        return {
          valor: val,
          tipo: `${die?.rarity?.name || 'Normal'} (${attached.length}/${die?.rarity?.slots || 0} ranuras)`,
          emoji: (die?.rarity?.slots || 0) > 0 ? '💎' : '🎲',
          color: die?.rarity?.color || '#94a3b8',
          dieRef: die,
        };
      });

      setResultadoDados(results);
      setDadosLanzados(true);
      setRollingDiceAnimation(false);
      gameAudio.playPowerupChime();
      checkTutorialStepProgression('ROLL_DICE');

      const finalD1 = rollVals[0];
      const finalD2 = rollVals[1];
      const finalD3 = rollVals[2];
      const sortedRolls = [...rollVals].sort((a, b) => a - b);
      const rollAnalysis = analyzeDiceCombination([finalD1, finalD2, finalD3]);
      const esTriple = rollAnalysis.outcome === 'TRIPLE';
      const esDoble = rollAnalysis.outcome === 'DOUBLE';
      const esEscalera = rollAnalysis.outcome === 'LADDER';
      const nivelBase = rollAnalysis.level;
      const maestria = rollAnalysis.mastery;

      let summoningDice: DieData[] = [];
      if (esTriple) {
        summoningDice = drawn.filter(Boolean);
      } else if (esDoble) {
        if (finalD1 === finalD2) {
          summoningDice = [drawn[0], drawn[1]].filter(Boolean);
        } else if (finalD1 === finalD3) {
          summoningDice = [drawn[0], drawn[2]].filter(Boolean);
        } else if (finalD2 === finalD3) {
          summoningDice = [drawn[1], drawn[2]].filter(Boolean);
        }
      }

      const orbsFromSummoningDice: Orb[] = [];
      let catalystBonusHp = 0;
      let catalystBonusAtk = 0;
      const seenSummoningDieIds = new Set<string>();
      summoningDice.forEach((d) => {
        if (d.id && seenSummoningDieIds.has(d.id)) return;
        if (d.id) seenSummoningDieIds.add(d.id);
        if (d.attachedOrbs && d.attachedOrbs.length > 0) {
          orbsFromSummoningDice.push(...d.attachedOrbs);
        }
        if (d.bonusHp) catalystBonusHp += d.bonusHp;
        if (d.bonusAtk) catalystBonusAtk += d.bonusAtk;
      });
      pendingSummonOrbsRef.current = orbsFromSummoningDice;
      catalystBonusesRef.current = { hp: catalystBonusHp, atk: catalystBonusAtk };

      const liveUnits = unitsRef.current.length > 0 ? unitsRef.current : units;
      const currentMinionCount = liveUnits.filter((u) => u.dueño === 1 && !u.esMaestra).length;
      const LIMIT_MINIONS = 6;

      if (esTriple) {
        const titanId = Math.min(6, Math.max(1, finalD1));
        const titan = CATALOG_ASCENDED_TITANS.find((t) => t.id === titanId) || CATALOG_ASCENDED_TITANS[0];

        triggerHapticFeedback([40, 60, 40]);

        const availableZones = getAvailableInvocationZones(liveUnits, 1);
        if (currentMinionCount >= LIMIT_MINIONS || availableZones.length === 0) {
          setAscendedCutscene(null);
          const reason = currentMinionCount >= LIMIT_MINIONS ? 'MAX_MINIONS' : 'NO_FREE_CELLS';
          gameAudio.playErrorBuzz();
          setModalLimiteCriaturas({ lvl: 7, maestria: titanId, esAscendido: true, reason });
          triggerBattleMessage(
            reason === 'MAX_MINIONS'
              ? `¡LÍMITE DE 6 CRIATURAS! Canaliza el poder del Titán en Maná (+3 Maná)`
              : `¡SIN CASILLAS LIBRES JUNTO AL SOBERANO! Canaliza el poder del Titán en Maná (+3 Maná)`,
            '#fbbf24'
          );
        } else {
          gameAudio.playVictoryFanfare();
          setAscendedCutscene({
            titan,
            ownerName: playerName,
            isPlayer: true,
          });
          setNivelPendiente(7);
          setMaestriaPendiente(titanId);
          invocacionPendienteRef.current = true;
          setInvocacionPendiente(true);
          markInvocationZones(7);
          triggerBattleMessage(
            `¡TIRADA TRIPLE ${finalD1}-${finalD2}-${finalD3}! ¡DESPIERTA: ${titan.name.toUpperCase()}!`,
            titan.color
          );
        }
      } else if (esDoble) {
        const tier = CATALOG_MASTERY_TIERS[maestria] || CATALOG_MASTERY_TIERS[1];

        if (currentMinionCount >= LIMIT_MINIONS) {
          setModalLimiteCriaturas({ lvl: nivelBase, maestria, esAscendido: false });
          triggerBattleMessage(`¡LÍMITE DE 6 CRIATURAS! Debes Guardar o Convertir en Maná`, '#fbbf24');
        } else {
          setModalEleccionDoble({ lvl: nivelBase, maestria });
          triggerBattleMessage(
            `¡DOBLE (${nivelBase}-${nivelBase})! Criatura Lv.${nivelBase} con Rango ${tier.rango} (3er Dado: ${maestria})`,
            tier.color
          );
        }
      } else if (esEscalera) {
        pendingSummonOrbsRef.current = [];
        catalystBonusesRef.current = { hp: 0, atk: 0 };
        gameAudio.playVictoryFanfare();
        triggerHapticFeedback([30, 40, 50]);
        setModalEscalera({ d1: sortedRolls[0], d2: sortedRolls[1], d3: sortedRolls[2] });
        triggerBattleMessage(
          `✨ ¡ESCALERA TÁCTICA (${sortedRolls[0]}-${sortedRolls[1]}-${sortedRolls[2]})! Elige tu recompensa marcial`,
          '#fbbf24'
        );
      } else {
        pendingSummonOrbsRef.current = [];
        catalystBonusesRef.current = { hp: 0, atk: 0 };
        const nextMana = updateManaSync((prev) => ({
          ...prev,
          J1: Math.min(10, prev.J1 + 1),
        }));
        if (nextMana.J1 >= 10) {
          syncAchievementsNow({ manaJ1: nextMana.J1 });
        }
        gameAudio.playPowerupChime();
        triggerBattleMessage(
          `Tirada: ${finalD1}, ${finalD2}, ${finalD3} (Sin pareja). ¡Has ganado +1 de Maná!`,
          '#38bdf8'
        );
      }
      setCombatLock(false);
    }, 2800);
  });

  const bankLevelCrest = useStableCallback(() => {
    if (pendingBankedCrestRef.current) {
      cancelInvocation();
      return;
    }

    if (!invocacionPendienteRef.current) {
      return;
    }

    if (esTransmutacionDirectaRef.current) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage('Las fichas transmutadas no pueden guardarse en la reserva.', '#ef4444');
      return;
    }

    const pendingLevel = nivelPendienteRef.current;
    const pendingMastery = maestriaPendienteRef.current;
    if (pendingLevel <= 0) {
      return;
    }

    if (activeHouseTutorialRef.current?.houseId === 'house_2' && pendingLevel === 7) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚡ En esta lección debes seleccionar una casilla dorada junto a tu Rey para despertar al Titán.',
        '#fbbf24'
      );
      return;
    }

    // Bloqueo síncrono inmediato para prevenir doble guardado y ganancia duplicada de maná por doble clic
    invocacionPendienteRef.current = false;
    setInvocacionPendiente(false);
    nivelPendienteRef.current = 0;
    setNivelPendiente(0);

    const activeP = jugadorActivoRef.current;
    const playerKey = `J${activeP}` as 'J1' | 'J2';
    if (pendingLevel === 7) {
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        [playerKey]: Math.min(10, prev[playerKey] + 3),
      }));
      if (activeP === 1 && nextMana.J1 >= 10) {
        syncAchievementsNow({ manaJ1: nextMana.J1 });
      }
      gameAudio.playPowerupChime();
      triggerBattleMessage('⚡ ¡Poder del Titán canalizado (+3 Maná)!', '#fbbf24');
      cancelInvocation();
      checkTutorialStepProgression('BANK_CREST');
      return;
    }

    if (pendingLevel > 0 && pendingLevel < 7) {
      const stats = calculateCreatureStats(pendingLevel, pendingMastery);
      const refList = activeP === 1 ? CATALOG_CREATURES_J1 : CATALOG_CREATURES_J2;
      const catalogEntry = refList.find((c) => c.nivel === pendingLevel);
      const creatureTitle = catalogEntry ? catalogEntry.nombre : `Guardián L${pendingLevel}`;

      if (activeP === 1) {
        const newBankedItem: BankedCrestItem = {
          id: 'bcrest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          level: pendingLevel,
          maestria: pendingMastery,
          rangoNombre: stats.rangoNombre,
          orbs: [...pendingSummonOrbsRef.current],
          name: creatureTitle,
          catalystHp: catalystBonusesRef.current.hp,
          catalystAtk: catalystBonusesRef.current.atk,
        };
        bankedCrestsJ1Ref.current = [...bankedCrestsJ1Ref.current, newBankedItem];
        setBankedCrestsJ1(bankedCrestsJ1Ref.current);
      }

      const nextFichasState = {
        ...fichasRef.current,
        [playerKey]: {
          ...fichasRef.current[playerKey],
          [pendingLevel]: (fichasRef.current[playerKey][pendingLevel] || 0) + 1,
        },
      };
      fichasRef.current = nextFichasState;
      setFichas(nextFichasState);
      const nextBankedCount = Object.values(nextFichasState.J1).reduce<number>(
        (acc, c) => acc + (Number(c) || 0),
        0
      );
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        [playerKey]: Math.min(10, prev[playerKey] + 3),
      }));
      if (activeP === 1 && (nextBankedCount >= 5 || nextMana.J1 >= 10)) {
        syncAchievementsNow({ totalBankedCount: nextBankedCount, manaJ1: nextMana.J1 });
      }
      gameAudio.playCoinPickup();
      const orbsCount = pendingSummonOrbsRef.current.length;
      triggerBattleMessage(
        `Ficha Lv.${pendingLevel} guardada (+3 Maná obtenido)${
          orbsCount > 0 ? ` con ${orbsCount} orbe(s) preservado(s)` : ''
        }`,
        '#10b981'
      );
    }
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });

  const handleChooseInvocar = useStableCallback(() => {
    if (!modalEleccionDobleRef.current || invocacionPendienteRef.current) return;
    if (activeHouseTutorialRef.current?.houseId === 'house_8') {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '📥 En esta lección debes pulsar "2. Guardar Ficha en Reserva" para almacenar la ficha y ganar +3 Maná.',
        '#10b981'
      );
      return;
    }
    const availableZones = getAvailableInvocationZones(unitsRef.current, 1);
    if (availableZones.length === 0) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage(
        '⚠️ No hay casillas libres junto a tu Soberano (ocupadas o bloqueadas). Usa "Guardar Ficha" (+3 Maná).',
        '#f59e0b'
      );
      return;
    }
    const { lvl, maestria } = modalEleccionDobleRef.current;
    setModalEleccionDoble(null);
    const stats = calculateCreatureStats(lvl, maestria);
    setNivelPendiente(lvl);
    setMaestriaPendiente(maestria);
    invocacionPendienteRef.current = true;
    setInvocacionPendiente(true);
    markInvocationZones(lvl);
    gameAudio.playConfirmSelect();
    triggerBattleMessage(
      `Selecciona casilla dorada: Invocando Criatura Lv.${lvl} [${stats.rangoNombre}]`,
      stats.rangoColor
    );
  });

  const handleChooseGuardar = useStableCallback(() => {
    if (!modalEleccionDobleRef.current) return;
    const { lvl, maestria } = modalEleccionDobleRef.current;
    setModalEleccionDoble(null);
    const activeP = jugadorActivoRef.current;
    if (lvl > 0 && lvl < 7) {
      const stats = calculateCreatureStats(lvl, maestria);
      const refList = activeP === 1 ? CATALOG_CREATURES_J1 : CATALOG_CREATURES_J2;
      const catalogEntry = refList.find((c) => c.nivel === lvl);
      const creatureTitle = catalogEntry ? catalogEntry.nombre : `Guardián L${lvl}`;

      if (activeP === 1) {
        const newBankedItem: BankedCrestItem = {
          id: 'bcrest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          level: lvl,
          maestria,
          rangoNombre: stats.rangoNombre,
          orbs: [...pendingSummonOrbsRef.current],
          name: creatureTitle,
          catalystHp: catalystBonusesRef.current.hp,
          catalystAtk: catalystBonusesRef.current.atk,
        };
        bankedCrestsJ1Ref.current = [...bankedCrestsJ1Ref.current, newBankedItem];
        setBankedCrestsJ1(bankedCrestsJ1Ref.current);
      }

      const playerKey = `J${activeP}` as 'J1' | 'J2';
      const nextFichasState = {
        ...fichasRef.current,
        [playerKey]: {
          ...fichasRef.current[playerKey],
          [lvl]: (fichasRef.current[playerKey][lvl] || 0) + 1,
        },
      };
      fichasRef.current = nextFichasState;
      setFichas(nextFichasState);
      const nextBankedCount = Object.values(nextFichasState.J1).reduce<number>(
        (acc, c) => acc + (Number(c) || 0),
        0
      );
      const nextMana = updateManaSync((prev) => ({
        ...prev,
        [playerKey]: Math.min(10, prev[playerKey] + 3),
      }));
      if (activeP === 1 && (nextBankedCount >= 5 || nextMana.J1 >= 10)) {
        syncAchievementsNow({ totalBankedCount: nextBankedCount, manaJ1: nextMana.J1 });
      }
      gameAudio.playCoinPickup();
      const orbsCount = pendingSummonOrbsRef.current.length;
      triggerBattleMessage(
        `Ficha Lv.${lvl} guardada (+3 Maná obtenido)${
          orbsCount > 0 ? ` con ${orbsCount} orbe(s) preservado(s)` : ''
        }`,
        '#10b981'
      );
    }
    setModalEleccionDoble(null);
    cancelInvocation();
    checkTutorialStepProgression('BANK_CREST');
  });

  const executeSummonFromBank = useStableCallback((lvl: number, crestItem?: BankedCrestItem) => {
    if (
      gameStatus !== 'PLAYING' ||
      showDrawResultModal ||
      showDefeatResultModal ||
      invocacionPendienteRef.current ||
      isCombatActionLockedRef.current ||
      isAiRunningRef.current ||
      jugadorActivoRef.current !== 1
    ) {
      return;
    }
    if ((fichasRef.current.J1[lvl] || 0) <= 0) {
      setSelectBankedCrestModal(null);
      return;
    }
    const availableZones = getAvailableInvocationZones(unitsRef.current, 1);
    if (availableZones.length === 0) {
      gameAudio.playErrorBuzz();
      triggerBattleMessage('⚠️ No hay casillas libres junto a tu Soberano para invocar.', '#f59e0b');
      setSelectBankedCrestModal(null);
      return;
    }

    invocacionPendienteRef.current = true;
    pendingBankedCrestRef.current = { level: lvl, crestItem };
    setIsBankedSummonPending(true);

    if (crestItem) {
      pendingSummonOrbsRef.current = [...(crestItem.orbs || [])];
    } else {
      const liveDeck = playerDeckRef.current.length > 0 ? playerDeckRef.current : playerDeck;
      const activeDiceWithOrbs = liveDeck.filter((d) => d.enMazo && d.attachedOrbs.length > 0);
      if (activeDiceWithOrbs.length > 0) {
        const inheritedOrbs: Orb[] = [];
        activeDiceWithOrbs.slice(0, 2).forEach((d) => inheritedOrbs.push(...d.attachedOrbs));
        pendingSummonOrbsRef.current = inheritedOrbs;
      } else {
        pendingSummonOrbsRef.current = [];
      }
    }
    catalystBonusesRef.current = {
      hp: crestItem?.catalystHp || 0,
      atk: crestItem?.catalystAtk || 0,
    };

    setNivelPendiente(lvl);
    setMaestriaPendiente(crestItem?.maestria || 1);
    setInvocacionPendiente(true);
    markInvocationZones(lvl);
    gameAudio.playConfirmSelect();
    const orbsInfo =
      pendingSummonOrbsRef.current.length > 0
        ? ` (con ${pendingSummonOrbsRef.current.length} orbe(s))`
        : '';
    triggerBattleMessage(
      `¡Ficha Lv.${lvl} activada${orbsInfo}! Selecciona una casilla dorada junto a tu Rey`,
      '#fbbf24'
    );
    setSelectBankedCrestModal(null);
  });

  const summonBankedCrest = useStableCallback((lvl: number) => {
    if (
      gameStatus !== 'PLAYING' ||
      showDrawResultModal ||
      showDefeatResultModal ||
      isCombatActionLockedRef.current ||
      isAiRunningRef.current ||
      jugadorActivoRef.current !== 1 ||
      invocacionPendienteRef.current
    ) {
      return;
    }
    const liveUnits = unitsRef.current;
    const currentMinionCount = liveUnits.filter((u) => u.dueño === 1 && !u.esMaestra).length;
    if (currentMinionCount >= 6) {
      triggerBattleMessage('¡Límite alcanzado! No puedes tener más de 6 criaturas en el campo.', '#f87171');
      return;
    }
    const available = fichasRef.current.J1[lvl] || 0;
    if (available <= 0) {
      triggerBattleMessage(`No tienes fichas de Nivel ${lvl} guardadas.`, '#f87171');
      return;
    }

    const matchingCrests = bankedCrestsJ1Ref.current.filter((c) => c.level === lvl);
    if (matchingCrests.length > 1) {
      setSelectBankedCrestModal({
        level: lvl,
        crests: matchingCrests,
      });
      gameAudio.playCrispClick();
      return;
    }

    const crestToUse = matchingCrests[0];
    executeSummonFromBank(lvl, crestToUse);
  });

  const summonWithMana = useStableCallback(() => {
    if (
      gameStatus !== 'PLAYING' ||
      showDrawResultModal ||
      showDefeatResultModal ||
      isCombatActionLockedRef.current ||
      isAiRunningRef.current ||
      jugadorActivoRef.current !== 1 ||
      invocacionPendienteRef.current
    ) {
      return;
    }

    const liveUnits = unitsRef.current.length > 0 ? unitsRef.current : units;
    const playerUnitsCount = liveUnits.filter((u) => u.dueño === 1 && !u.esMaestra).length;
    const enemyUnitsCount = liveUnits.filter((u) => u.dueño === 2 && !u.esMaestra).length;

    if (enemyUnitsCount <= playerUnitsCount) {
      triggerBattleMessage('Solo disponible cuando el enemigo te supera en número de unidades.', '#f87171');
      gameAudio.playErrorBuzz();
      return;
    }

    if (playerUnitsCount >= 6) {
      triggerBattleMessage('¡Límite alcanzado! No puedes tener más de 6 criaturas en el campo.', '#f87171');
      gameAudio.playErrorBuzz();
      return;
    }

    if (manaRef.current.J1 < 4) {
      triggerBattleMessage('Requiere 4 de Maná para transmutar e invocar directamente.', '#f87171');
      gameAudio.playErrorBuzz();
      return;
    }

    const availableZones = getAvailableInvocationZones(liveUnits, 1);
    if (availableZones.length === 0) {
      triggerBattleMessage(
        '⚠️ No hay casillas libres junto a tu Soberano para invocar (ocupadas o bloqueadas).',
        '#f59e0b'
      );
      gameAudio.playErrorBuzz();
      return;
    }

    const successRate = activeHouseTutorial ? 1.0 : 0.7;
    const roll = nextCampaignRandom(activeCampaignIndex);

    if (roll > successRate) {
      updateManaSync((prev) => ({ ...prev, J1: Math.max(0, prev.J1 - 2) }));
      gameAudio.playErrorBuzz();
      spawnFloatingText(
        '💥 TRANSMUTACIÓN FALLIDA (-2M)',
        liveUnits.find((u) => u.dueño === 1 && u.esMaestra)?.posicion || 0,
        '#f87171'
      );
      triggerBattleMessage(
        '💥 ¡Inestabilidad Arcana! La transmutación falló (se perdieron 2 de Maná).',
        '#f87171'
      );
      return;
    }

    const randomLevel = Math.floor(nextCampaignRandom(activeCampaignIndex) * 4) + 1;
    updateManaSync((prev) => ({ ...prev, J1: Math.max(0, prev.J1 - 4) }));
    pendingSummonOrbsRef.current = [];
    catalystBonusesRef.current = { hp: 0, atk: 0 };
    esTransmutacionDirectaRef.current = true;
    setEsTransmutacionDirecta(true);
    setNivelPendiente(randomLevel);
    setMaestriaPendiente(1);
    invocacionPendienteRef.current = true;
    setInvocacionPendiente(true);
    cellInvRef.current = availableZones;
    setCellInv(availableZones);
    gameAudio.playPowerupChime();
    triggerBattleMessage(
      `⚡ ¡Transmutación Arcana! Criatura pura Lv.${randomLevel} (Base, sin orbes). Colócala en el tablero.`,
      '#38bdf8'
    );
    checkTutorialStepProgression('TRANSMUTE');
  });

  const resetDiceAndSummonState = useCallback(() => {
    clearRollDiceTimeout();
    consecutiveWhiffsRef.current = 0;
    setConsecutiveWhiffs(0);

    drawPileRef.current = [];
    setDrawPile([]);
    usedPileRef.current = [];
    setUsedPile([]);
    aiDrawPileRef.current = [];
    setAiDrawPile([]);
    aiUsedPileRef.current = [];
    setAiUsedPile([]);

    bankedCrestsJ1Ref.current = [];
    setBankedCrestsJ1([]);
    aiBankedCrestsRef.current = [];
    setSelectBankedCrestModal(null);
    pendingBankedCrestRef.current = null;
    setIsBankedSummonPending(false);

    setDadosLanzados(false);
    setResultadoDados([]);
    cellInvRef.current = [];
    setCellInv([]);
    invocacionPendienteRef.current = false;
    setInvocacionPendiente(false);
    setNivelPendiente(0);
    setMaestriaPendiente(1);
    setModalEleccionDoble(null);
    setModalEscalera(null);
    setModalLimiteCriaturas(null);
    ascendedCutsceneCloseCallbackRef.current = null;
    setAscendedCutscene(null);
    esTransmutacionDirectaRef.current = false;
    setEsTransmutacionDirecta(false);
    pendingSummonOrbsRef.current = [];
    catalystBonusesRef.current = { hp: 0, atk: 0 };
  }, [
    clearRollDiceTimeout,
    setAscendedCutscene,
    setInvocacionPendiente,
    setMaestriaPendiente,
    setModalEleccionDoble,
    setModalEscalera,
    setModalLimiteCriaturas,
    setNivelPendiente,
  ]);

  return {
    drawPile,
    setDrawPile,
    drawPileRef,
    usedPile,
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
    bankedCrestsJ1,
    setBankedCrestsJ1,
    bankedCrestsJ1Ref,
    aiBankedCrestsRef,
    selectBankedCrestModal,
    setSelectBankedCrestModal,
    isBankedSummonPending,
    setIsBankedSummonPending,
    pendingBankedCrestRef,
    esTransmutacionDirecta,
    setEsTransmutacionDirecta,
    esTransmutacionDirectaRef,
    pendingSummonOrbsRef,
    catalystBonusesRef,
    consecutiveWhiffsRef,
    clearRollDiceTimeout,
    getAvailableInvocationZones,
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
  };
}
