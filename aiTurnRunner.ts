import { MutableRefObject, Dispatch, SetStateAction } from 'react';
import {
  BankedCrestItem,
  BattleCombatStats,
  DieData,
  Orb,
  RolledDieResult,
  SpecialHexRune,
  SpellVFX,
  UnitData,
} from './types';
import { getHexDistance, HEX_MAP } from './hexGrid';
import {
  CATALOG_ASCENDED_TITANS,
  CATALOG_CREATURES_J2,
  calculateCreatureStats,
} from './gameCatalogData';
import {
  AiSpellDecision,
  AiTactic,
  assessAiBoardSituation,
  planBestAiSpell,
  scoreAiSummonHex,
  selectNextAiUnitAndPlan,
} from './aiPlanner';
import {
  calculateAttackDamagePreview,
  calculateSpellDamageWithShield,
  calculateTitanEntryDirectDamageHp,
  consumeUnitShieldCharge,
  hasCadetManaOrb,
  hasGlacialAuraOrb,
  hasSerenityRegenOrb,
  hasShieldOrb,
  resolveUnitDefeatResurrection,
} from './tacticalCombatFormulas';
import { getUnitSovereignPassives } from './sovereignPassives';
import { gameAudio } from './utils';

export interface AscendedCutsceneState {
  titan: (typeof CATALOG_ASCENDED_TITANS)[0];
  ownerName: string;
  isPlayer: boolean;
}

export interface AiTurnRunnerParams {
  isAiRunningRef: MutableRefObject<boolean>;
  jugadorActivoRef: MutableRefObject<1 | 2>;
  setJugadorActivo: Dispatch<SetStateAction<1 | 2>>;
  setCombatLock: (locked: boolean) => void;
  unitsRef: MutableRefObject<UnitData[]>;
  updateUnitsSync: (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])) => UnitData[];
  manaRef: MutableRefObject<{ J1: number; J2: number }>;
  setMana: Dispatch<SetStateAction<{ J1: number; J2: number }>>;
  currentAiTacticRef: MutableRefObject<AiTactic>;
  currentAiSpellsRef: MutableRefObject<string[]>;
  aiDrawPileRef: MutableRefObject<DieData[]>;
  aiDrawPile: DieData[];
  setAiDrawPile: Dispatch<SetStateAction<DieData[]>>;
  aiUsedPileRef: MutableRefObject<DieData[]>;
  aiUsedPile: DieData[];
  setAiUsedPile: Dispatch<SetStateAction<DieData[]>>;
  activeCampaignIndex: number;
  nextCampaignRandom?: (campIdx?: number) => number;
  rollDieWithCampaignRng: (campIdx?: number) => number;
  specialRunes: SpecialHexRune[];
  cityTimeOfDay: 0 | 1 | 2;
  aiTimeoutsRef: MutableRefObject<number[]>;
  setAscendedCutscene: Dispatch<SetStateAction<AscendedCutsceneState | null>>;
  registerAscendedCutsceneCloseCallback?: (cb: (() => void) | null) => void;
  fichasRef: MutableRefObject<{ J1: Record<number, number>; J2: Record<number, number> }>;
  setFichas: Dispatch<
    SetStateAction<{ J1: Record<number, number>; J2: Record<number, number> }>
  >;
  aiBankedCrestsRef?: MutableRefObject<BankedCrestItem[]>;
  setDadosLanzados: Dispatch<SetStateAction<boolean>>;
  setResultadoDados: Dispatch<SetStateAction<RolledDieResult[]>>;
  spawnFloatingText: (text: string, hexId: number, color?: string) => void;
  triggerSpellVFX?: (type: SpellVFX['type'], hexId: number, color?: string) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
  handleMasterDefeated: (winner: 1 | 2 | 'DRAW') => void;
  cancelInvocation: () => void;
  clearSelection: () => void;
  refreshUnitsForNextTurn: (unitsList: UnitData[], startingPlayer?: 1 | 2) => UnitData[];
  onRecordCombatStats?: (delta: Partial<BattleCombatStats>) => void;
}

export function runAiTurn({
  isAiRunningRef,
  jugadorActivoRef,
  setJugadorActivo,
  setCombatLock,
  unitsRef,
  updateUnitsSync,
  manaRef,
  setMana,
  currentAiTacticRef,
  currentAiSpellsRef,
  aiDrawPileRef,
  aiDrawPile,
  setAiDrawPile,
  aiUsedPileRef,
  aiUsedPile,
  setAiUsedPile,
  activeCampaignIndex,
  nextCampaignRandom,
  rollDieWithCampaignRng,
  specialRunes,
  cityTimeOfDay,
  aiTimeoutsRef,
  setAscendedCutscene,
  registerAscendedCutsceneCloseCallback,
  fichasRef,
  setFichas,
  aiBankedCrestsRef,
  setDadosLanzados,
  setResultadoDados,
  spawnFloatingText,
  triggerSpellVFX,
  triggerBattleMessage,
  handleMasterDefeated,
  cancelInvocation,
  clearSelection,
  refreshUnitsForNextTurn,
  onRecordCombatStats,
}: AiTurnRunnerParams): void {
  // Evitar ejecución duplicada de IA o ejecución fuera de turno
  if (isAiRunningRef.current || jugadorActivoRef.current !== 2) return;
  isAiRunningRef.current = true;

  const rand = () => (nextCampaignRandom ? nextCampaignRandom(activeCampaignIndex) : Math.random());

  gameAudio.playConfirmSelect();
  const initialAiMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra);
  const playerMaster = unitsRef.current.find((u) => u.dueño === 1 && u.esMaestra);

  if (!initialAiMaster) {
    isAiRunningRef.current = false;
    setCombatLock(false);
    return;
  }
  let aiMaster: UnitData = initialAiMaster;

  const updateManaSync = (
    updater: (prev: { J1: number; J2: number }) => { J1: number; J2: number }
  ): { J1: number; J2: number } => {
    const nextMana = updater(manaRef.current);
    manaRef.current = nextMana;
    setMana(nextMana);
    return nextMana;
  };

  const updateFichasJ2Sync = (
    updater: (prevJ2: Record<number, number>) => Record<number, number>
  ): Record<number, number> => {
    const nextJ2 = updater(fichasRef.current.J2);
    const nextFichas = { ...fichasRef.current, J2: nextJ2 };
    fichasRef.current = nextFichas;
    setFichas(nextFichas);
    return nextJ2;
  };

  const aiTactic = currentAiTacticRef.current;
  const aiSpells = currentAiSpellsRef.current;
  const aiMasterPassives = getUnitSovereignPassives(aiMaster);
  const aiSpellDmgBonus = aiMasterPassives.spellDamageBonus;
  let castedTranspositionThisTurn = false;

  /**
   * Ejecutor unificado de conjuros de la IA para todas las capas del turno
   * (Pre-combate, Sincronización en mitad del combate y Cierre defensivo).
   */
  const executeAiSpell = (decision: AiSpellDecision): 'CONTINUE' | 'MATCH_ENDED' => {
    const liveUnits = unitsRef.current;
    const liveAiMaster = liveUnits.find((u) => u.dueño === 2 && u.esMaestra);
    const livePlayerMaster = liveUnits.find((u) => u.dueño === 1 && u.esMaestra);
    if (!liveAiMaster || !livePlayerMaster) return 'CONTINUE';
    if (manaRef.current.J2 < decision.cost) return 'CONTINUE';

    aiMaster = liveAiMaster;

    switch (decision.spellId) {
      case 'supremo': {
        const target =
          liveUnits.find((u) => u.id === decision.targetUnitId && u.dueño === 1 && !u.esMaestra) ||
          liveUnits
            .filter((u) => u.dueño === 1 && !u.esMaestra)
            .sort((a, b) => b.nivel - a.nivel || b.hpActual - a.hpActual)[0];
        if (!target) return 'CONTINUE';

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 5) }));
        gameAudio.playChiptuneExplosion();
        triggerSpellVFX?.('supremo', target.posicion, '#fbbf24');
        const rev = resolveUnitDefeatResurrection(target);
        if (rev) {
          gameAudio.playVictoryFanfare();
          spawnFloatingText(
            rev.kind === 'PHOENIX' ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            target.posicion,
            rev.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
          triggerBattleMessage(
            `🌟 ¡El Rival lanza Sentencia Sagrada, pero ${target.nombre} resucita con ${rev.reviveHp} HP!`,
            '#f97316'
          );
          updateUnitsSync((prev) =>
            prev.map((u) =>
              u.id === target.id ? { ...u, hpActual: rev.reviveHp, hasResurrected: true } : u
            )
          );
        } else {
          spawnFloatingText('¡FULMINADO!', target.posicion, '#fbbf24');
          triggerBattleMessage(
            `🌟 ¡Sentencia Sagrada rival destruyó a ${target.nombre}!`,
            '#f43f5e'
          );
          updateUnitsSync((prev) => prev.filter((u) => u.id !== target.id));
        }
        return 'CONTINUE';
      }

      case 'juicio': {
        const target = liveUnits.find(
          (u) => u.id === decision.targetUnitId && u.dueño === 1 && !u.esMaestra
        );
        if (!target) return 'CONTINUE';
        const hasAdjacentAlly = liveUnits.some(
          (au) => au.dueño === 2 && getHexDistance(au.posicion, target.posicion) === 1
        );
        if (!hasAdjacentAlly) return 'CONTINUE';

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 4) }));
        gameAudio.playSwordClash();
        triggerSpellVFX?.('juicio', target.posicion, '#fbbf24');
        const rev = resolveUnitDefeatResurrection(target);
        if (rev) {
          gameAudio.playVictoryFanfare();
          spawnFloatingText(
            rev.kind === 'PHOENIX' ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            target.posicion,
            rev.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
          updateUnitsSync((prev) =>
            prev.map((u) =>
              u.id === target.id ? { ...u, hpActual: rev.reviveHp, hasResurrected: true } : u
            )
          );
        } else {
          spawnFloatingText('⚖️ ¡JUICIO RIVAL!', target.posicion, '#fbbf24');
          triggerBattleMessage(`⚖️ ¡Juicio rival eliminó a ${target.nombre}!`, '#f43f5e');
          updateUnitsSync((prev) => prev.filter((u) => u.id !== target.id));
        }
        return 'CONTINUE';
      }

      case 'vinculo': {
        const sacrifice = liveUnits.find(
          (u) => u.id === decision.targetUnitId && u.dueño === 2 && !u.esMaestra
        );
        if (!sacrifice) return 'CONTINUE';

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 2) }));
        gameAudio.playPowerupChime();
        triggerSpellVFX?.('vinculo', sacrifice.posicion, '#f43f5e');
        triggerSpellVFX?.('escudo', liveAiMaster.posicion, '#10b981');
        spawnFloatingText('+5 HP', liveAiMaster.posicion, '#10b981');
        triggerBattleMessage(
          `🩸 ¡Vínculo rival: sacrificó a ${sacrifice.nombre} (+5 HP a su Soberano)!`,
          '#f43f5e'
        );
        updateUnitsSync((prev) =>
          prev
            .filter((u) => u.id !== sacrifice.id)
            .map((u) =>
              u.id === liveAiMaster.id ? { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 5) } : u
            )
        );
        return 'CONTINUE';
      }

      case 'transposicion': {
        if (castedTranspositionThisTurn) return 'CONTINUE';
        const swapAlly = liveUnits.find(
          (u) => u.id === decision.swapAllyId && u.dueño === 2 && u.id !== liveAiMaster.id
        );
        if (!swapAlly) return 'CONTINUE';

        castedTranspositionThisTurn = true;
        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 3) }));
        gameAudio.playConfirmSelect();
        const masterPos = liveAiMaster.posicion;
        const allyPos = swapAlly.posicion;
        triggerSpellVFX?.('transposicion', masterPos, '#a78bfa');
        triggerSpellVFX?.('transposicion', allyPos, '#a78bfa');
        spawnFloatingText('🔄 TRANSPOSICIÓN', allyPos, '#a78bfa');
        triggerBattleMessage(
          '🔄 ¡El Rival usó Transposición para reposicionar estratégicamente a su Soberano!',
          '#a78bfa'
        );
        updateUnitsSync((prev) =>
          prev.map((u) => {
            if (u.id === liveAiMaster.id) return { ...u, posicion: allyPos };
            if (u.id === swapAlly.id) return { ...u, posicion: masterPos };
            return u;
          })
        );
        return 'CONTINUE';
      }

      case 'gravedad': {
        if ((liveAiMaster.gravityTurns || 0) >= 2) return 'CONTINUE';
        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 3) }));
        gameAudio.playShieldBlock();

        const repelledVisuals: number[] = [];
        let pushedCount = 0;

        const masterNow = liveUnits.find((u) => u.id === liveAiMaster.id);
        if (masterNow) {
          const occupiedSet = new Set(liveUnits.map((u) => u.posicion));
          const enemyMasterNow = liveUnits.find((u) => u.dueño === 1 && u.esMaestra);
          const repelledPositions = new Map<string, number>();

          liveUnits.forEach((u) => {
            if (
              u.dueño === 1 &&
              !u.esMaestra &&
              getHexDistance(masterNow.posicion, u.posicion) === 1
            ) {
              const pushCandidates = Object.keys(HEX_MAP)
                .map((k) => parseInt(k, 10))
                .filter(
                  (hexId) =>
                    !occupiedSet.has(hexId) &&
                    getHexDistance(u.posicion, hexId) === 1 &&
                    getHexDistance(masterNow.posicion, hexId) === 2
                );
              if (pushCandidates.length > 0) {
                if (enemyMasterNow) {
                  pushCandidates.sort(
                    (a, b) =>
                      getHexDistance(a, enemyMasterNow.posicion) -
                      getHexDistance(b, enemyMasterNow.posicion)
                  );
                }
                const destHex = pushCandidates[0];
                occupiedSet.delete(u.posicion);
                occupiedSet.add(destHex);
                repelledPositions.set(u.id, destHex);
                repelledVisuals.push(destHex);
                pushedCount++;
              }
            }
          });

          const nextUnits = liveUnits.map((u) => {
            if (u.id === masterNow.id) return { ...u, gravityTurns: 2 };
            const pushedHex = repelledPositions.get(u.id);
            if (pushedHex !== undefined) return { ...u, posicion: pushedHex };
            return u;
          });
          updateUnitsSync(nextUnits);
        }

        repelledVisuals.forEach((destHex) => {
          spawnFloatingText('🌌 REPELIDO', destHex, '#818cf8');
        });
        spawnFloatingText('🌌 GRAVEDAD RIVAL (2T)', liveAiMaster.posicion, '#818cf8');
        triggerSpellVFX?.('gravedad', liveAiMaster.posicion, '#818cf8');
        triggerBattleMessage(
          pushedCount > 0
            ? `🌌 ¡El Rival activa Gravedad: repele a ${pushedCount} unidad(es) y bloquea sus flancos!`
            : '🌌 ¡El Rival activa Gravedad protectora alrededor de su Soberano!',
          '#818cf8'
        );
        return 'CONTINUE';
      }

      case 'escudo': {
        const shieldTarget =
          liveUnits.find((u) => u.id === decision.targetUnitId && u.dueño === 2) || liveAiMaster;
        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 2) }));
        updateUnitsSync((prev) =>
          prev.map((u) => {
            if (u.id === shieldTarget.id) {
              const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
              return { ...u, hasShield: true, shieldCharges: nextCharges };
            }
            return u;
          })
        );
        triggerSpellVFX?.('escudo', shieldTarget.posicion, '#34d399');
        spawnFloatingText(
          shieldTarget.esMaestra ? '🛡️ BASTIÓN SAGRADO' : '🛡️ ESCUDO RIVAL',
          shieldTarget.posicion,
          '#38bdf8'
        );
        gameAudio.playShieldBlock();
        triggerBattleMessage(
          `🛡️ ¡El Rival protege a ${shieldTarget.nombre} con Escudo Sagrado!`,
          '#38bdf8'
        );
        return 'CONTINUE';
      }

      case 'prision': {
        const prisonTarget = liveUnits.find(
          (u) => u.id === decision.targetUnitId && u.dueño === 1 && !u.esMaestra && !u.isFrozen
        );
        if (!prisonTarget) return 'CONTINUE';

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 3) }));
        gameAudio.playShieldBlock();
        triggerSpellVFX?.('prision', prisonTarget.posicion, '#94a3b8');
        spawnFloatingText('⛓️ PRISIÓN (2T)', prisonTarget.posicion, '#94a3b8');
        triggerBattleMessage(
          `⛓️ ¡Prisión rival inmovilizó a ${prisonTarget.nombre} por 2 turnos!`,
          '#94a3b8'
        );
        updateUnitsSync((prev) =>
          prev.map((u) =>
            u.id === prisonTarget.id
              ? {
                  ...u,
                  yaSeMovio: true,
                  isFrozen: true,
                  frozenTurns: Math.max(u.frozenTurns || 0, 2),
                }
              : u
          )
        );
        return 'CONTINUE';
      }

      case 'tormenta': {
        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 3) }));
        spawnFloatingText('🌪️ VENTISCA TOTAL (-1)', liveAiMaster.posicion, '#60a5fa');
        gameAudio.playChiptuneExplosion();
        triggerBattleMessage('¡El Rival desata Tormenta sobre todo tu ejército!', '#60a5fa');
        let playerKingDefeated = false;
        const stormRevived: Array<{ pos: number; kind: 'PHOENIX' | 'SHADOW_ORB' }> = [];
        const stormHitEffects: Array<{
          pos: number;
          effectiveDmg: number;
          shieldBroken: boolean;
        }> = [];

        const nextUnits = liveUnits
          .map((u) => {
            if (u.dueño === 1) {
              const spellDmg = calculateSpellDamageWithShield(u, 1, aiSpellDmgBonus);
              stormHitEffects.push({
                pos: u.posicion,
                effectiveDmg: spellDmg.effectiveDmg,
                shieldBroken: spellDmg.shieldBroken,
              });
              const rev = spellDmg.remainingHp <= 0 ? resolveUnitDefeatResurrection(u) : null;
              if (rev) {
                stormRevived.push({ pos: u.posicion, kind: rev.kind });
                return {
                  ...u,
                  hpActual: rev.reviveHp,
                  hasResurrected: true,
                  ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                };
              }
              if (spellDmg.remainingHp <= 0 && u.esMaestra) {
                playerKingDefeated = true;
              }
              return {
                ...u,
                hpActual: spellDmg.remainingHp,
                ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
              };
            }
            return u;
          })
          .filter((u) => u.hpActual > 0 || u.esMaestra);

        updateUnitsSync(nextUnits);

        stormHitEffects.forEach((fx) => {
          if (fx.shieldBroken) {
            gameAudio.playShieldBlock();
            spawnFloatingText(
              fx.effectiveDmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${fx.effectiveDmg} HP`,
              fx.pos,
              '#34d399'
            );
          } else {
            spawnFloatingText(`-${fx.effectiveDmg} HP`, fx.pos, '#60a5fa');
          }
          triggerSpellVFX?.('rayo', fx.pos, '#60a5fa');
        });

        if (stormRevived.length > 0) {
          gameAudio.playVictoryFanfare();
          stormRevived.forEach((entry) => {
            spawnFloatingText(
              entry.kind === 'PHOENIX'
                ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
              entry.pos,
              entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
            );
          });
          triggerBattleMessage(
            stormRevived.some((e) => e.kind === 'PHOENIX')
              ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
              : '🌑 ¡La Corona del Abismo salva a una unidad con 1 HP!',
            '#f97316'
          );
        }

        if (playerKingDefeated) {
          handleMasterDefeated(2);
          isAiRunningRef.current = false;
          setCombatLock(false);
          return 'MATCH_ENDED';
        }
        return 'CONTINUE';
      }

      case 'ira_ra': {
        const chosenRow =
          decision.targetRow !== undefined
            ? decision.targetRow
            : HEX_MAP[livePlayerMaster.posicion]?.r ?? 0;
        const rowAnchorUnit =
          liveUnits.find((u) => u.dueño === 1 && HEX_MAP[u.posicion]?.r === chosenRow) ||
          livePlayerMaster;

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 4) }));
        spawnFloatingText('🔥 IRA DE RA', rowAnchorUnit.posicion, '#f97316');
        gameAudio.playChiptuneExplosion();
        triggerBattleMessage('¡El Rival detona Ira de Ra en toda la fila (-4 HP)!', '#f97316');
        let playerKingDefeated = false;
        let aiKingDefeated = false;
        const iraRevived: Array<{ pos: number; kind: 'PHOENIX' | 'SHADOW_ORB' }> = [];
        const iraHitEffects: Array<{
          pos: number;
          effectiveDmg: number;
          shieldBroken: boolean;
        }> = [];

        const nextUnits = liveUnits
          .map((u) => {
            const c = HEX_MAP[u.posicion];
            if (c && c.r === chosenRow) {
              const spellDmg = calculateSpellDamageWithShield(u, 4, aiSpellDmgBonus);
              iraHitEffects.push({
                pos: u.posicion,
                effectiveDmg: spellDmg.effectiveDmg,
                shieldBroken: spellDmg.shieldBroken,
              });
              const rev = spellDmg.remainingHp <= 0 ? resolveUnitDefeatResurrection(u) : null;
              if (rev) {
                iraRevived.push({ pos: u.posicion, kind: rev.kind });
                return {
                  ...u,
                  hpActual: rev.reviveHp,
                  hasResurrected: true,
                  ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                };
              }
              if (spellDmg.remainingHp <= 0 && u.esMaestra) {
                if (u.dueño === 1) playerKingDefeated = true;
                else aiKingDefeated = true;
              }
              return {
                ...u,
                hpActual: spellDmg.remainingHp,
                ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
              };
            }
            return u;
          })
          .filter((u) => u.hpActual > 0 || u.esMaestra);

        updateUnitsSync(nextUnits);

        iraHitEffects.forEach((fx) => {
          if (fx.shieldBroken) {
            gameAudio.playShieldBlock();
            spawnFloatingText(
              fx.effectiveDmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${fx.effectiveDmg} HP`,
              fx.pos,
              '#34d399'
            );
          } else {
            spawnFloatingText(`-${fx.effectiveDmg} HP`, fx.pos, '#f97316');
          }
          triggerSpellVFX?.('ira_ra', fx.pos, '#f97316');
        });

        if (iraRevived.length > 0) {
          gameAudio.playVictoryFanfare();
          iraRevived.forEach((entry) => {
            spawnFloatingText(
              entry.kind === 'PHOENIX'
                ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
              entry.pos,
              entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
            );
          });
          triggerBattleMessage(
            iraRevived.some((e) => e.kind === 'PHOENIX')
              ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
              : '🌑 ¡La Corona del Abismo salva a una unidad con 1 HP!',
            '#f97316'
          );
        }

        if (playerKingDefeated && aiKingDefeated) {
          triggerBattleMessage(
            '⚖️ ¡EMPATE! Ambos Soberanos cayeron simultáneamente bajo la Ira de Ra.',
            '#fbbf24'
          );
          handleMasterDefeated('DRAW');
          isAiRunningRef.current = false;
          setCombatLock(false);
          return 'MATCH_ENDED';
        } else if (playerKingDefeated) {
          handleMasterDefeated(2);
          isAiRunningRef.current = false;
          setCombatLock(false);
          return 'MATCH_ENDED';
        } else if (aiKingDefeated) {
          handleMasterDefeated(1);
          isAiRunningRef.current = false;
          setCombatLock(false);
          return 'MATCH_ENDED';
        }
        return 'CONTINUE';
      }

      case 'rayo': {
        const target =
          liveUnits.find(
            (u) =>
              u.id === decision.targetUnitId &&
              u.dueño === 1 &&
              getHexDistance(liveAiMaster.posicion, u.posicion) <= 3
          ) || livePlayerMaster;
        if (getHexDistance(liveAiMaster.posicion, target.posicion) > 3) return 'CONTINUE';

        updateManaSync((prev) => ({ ...prev, J2: Math.max(0, prev.J2 - 2) }));
        gameAudio.playArcadeLaser();
        triggerSpellVFX?.('rayo', target.posicion, '#38bdf8');
        const spellDmg = calculateSpellDamageWithShield(target, 2, aiSpellDmgBonus);
        if (spellDmg.shieldBroken) {
          gameAudio.playShieldBlock();
          spawnFloatingText('🛡️ BARRERA ANULÓ RELÁMPAGO', target.posicion, '#34d399');
          triggerBattleMessage(
            `🛡️ ¡La Barrera Solar de ${target.nombre} absorbió el Relámpago rival!`,
            '#34d399'
          );
        } else {
          spawnFloatingText(
            `⚡ RELÁMPAGO (-${spellDmg.effectiveDmg})`,
            target.posicion,
            '#f43f5e'
          );
          triggerBattleMessage(
            target.esMaestra
              ? '⚡ ¡El Rival descarga Relámpago directo contra tu Soberano!'
              : `⚡ ¡Relámpago rival impacta a ${target.nombre} (-${spellDmg.effectiveDmg} HP)!`,
            '#f43f5e'
          );
        }
        const revTarget =
          spellDmg.remainingHp <= 0 ? resolveUnitDefeatResurrection(target) : null;
        updateUnitsSync((prev) =>
          prev
            .map((u) =>
              u.id === target.id
                ? {
                    ...u,
                    hpActual: revTarget ? revTarget.reviveHp : spellDmg.remainingHp,
                    ...(revTarget ? { hasResurrected: true } : {}),
                    ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                  }
                : u
            )
            .filter((u) => u.hpActual > 0 || u.esMaestra)
        );
        if (revTarget) {
          gameAudio.playVictoryFanfare();
          spawnFloatingText(
            revTarget.kind === 'PHOENIX'
              ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
              : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            target.posicion,
            revTarget.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
          triggerBattleMessage(
            revTarget.kind === 'PHOENIX'
              ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
              : `🌑 ¡La Corona del Abismo salva a ${target.nombre} con 1 HP!`,
            revTarget.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
        } else if (spellDmg.remainingHp <= 0 && target.esMaestra) {
          handleMasterDefeated(2);
          isAiRunningRef.current = false;
          setCombatLock(false);
          return 'MATCH_ENDED';
        }
        return 'CONTINUE';
      }
    }
    return 'CONTINUE';
  };

  // 1. CAPA PRE-COMBATE: Sincronización de conjuros de apertura con evaluación del tablero
  if (playerMaster && manaRef.current.J2 >= 2) {
    const MAX_PRE_SPELLS = 6;
    for (let step = 0; step < MAX_PRE_SPELLS; step++) {
      const liveUnits = unitsRef.current;
      const liveMana = manaRef.current.J2;
      if (liveMana < 2) break;

      const assessment = assessAiBoardSituation(
        liveUnits,
        aiTactic,
        cityTimeOfDay,
        specialRunes,
        liveMana,
        aiSpells
      );
      const decision = planBestAiSpell(liveUnits, liveMana, aiSpells, {
        tactic: aiTactic,
        cityTimeOfDay,
        specialRunes,
        aiMana: liveMana,
        aiSpells,
        assessment,
        phase: 'PRE_COMBAT',
        castedTranspositionThisTurn,
      });

      if (!decision || decision.score < 85) break;

      const status = executeAiSpell(decision);
      if (status === 'MATCH_ENDED') return;
    }
  }

  // Refrescar referencia viva de aiMaster tras posibles hechizos (Transposición / Vínculo)
  aiMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra) || aiMaster;

  // 2. TIRADA DE DADOS DE LA IA (Mismas reglas y sistema de aceleración simétrico)
  let currentAiDraw = [...(aiDrawPileRef.current.length > 0 ? aiDrawPileRef.current : aiDrawPile)];
  let currentAiUsed = [...(aiUsedPileRef.current.length > 0 ? aiUsedPileRef.current : aiUsedPile)];
  const aiDrawn = currentAiDraw.splice(0, 3);
  if (aiDrawn.length < 3 && currentAiUsed.length > 0) {
    currentAiDraw = [...currentAiUsed];
    currentAiUsed = [];
    for (let i = currentAiDraw.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [currentAiDraw[i], currentAiDraw[j]] = [currentAiDraw[j], currentAiDraw[i]];
    }
    const needed = 3 - aiDrawn.length;
    aiDrawn.push(...currentAiDraw.splice(0, needed));
  }
  if (aiDrawn.length < 3) {
    let aiPadIdx = 0;
    while (aiDrawn.length < 3) {
      aiDrawn.push({
        id: `ai_aux_${Date.now()}_${aiPadIdx}_${Math.random().toString(36).slice(2, 6)}`,
        name: `Dado Rival Auxiliar ${aiPadIdx + 1}`,
        rarity: { name: 'Normal', slots: 0, class: 'text-slate-300', color: '#94a3b8' },
        level: 1,
        attachedOrbs: [],
        enMazo: true,
      });
      aiPadIdx++;
    }
  }

  currentAiUsed.push(...aiDrawn);
  setAiDrawPile(currentAiDraw);
  aiDrawPileRef.current = currentAiDraw;
  setAiUsedPile(currentAiUsed);
  aiUsedPileRef.current = currentAiUsed;

  const aiD1 = rollDieWithCampaignRng(activeCampaignIndex);
  const aiD2 = rollDieWithCampaignRng(activeCampaignIndex);
  const aiD3 = rollDieWithCampaignRng(activeCampaignIndex);

  const aiEsTriple = aiD1 === aiD2 && aiD2 === aiD3;
  let aiEsDoble = false;
  let aiNivelBase = 1;
  let aiMaestria = 1;

  if (aiEsTriple) {
    // Triple genuino
  } else if (aiD1 === aiD2) {
    aiEsDoble = true;
    aiNivelBase = aiD1;
    aiMaestria = aiD3;
  } else if (aiD1 === aiD3) {
    aiEsDoble = true;
    aiNivelBase = aiD1;
    aiMaestria = aiD2;
  } else if (aiD2 === aiD3) {
    aiEsDoble = true;
    aiNivelBase = aiD2;
    aiMaestria = aiD1;
  }

  const aiSorted = [aiD1, aiD2, aiD3].sort((a, b) => a - b);
  const aiEsEscalera =
    !aiEsTriple &&
    !aiEsDoble &&
    aiSorted[0] + 1 === aiSorted[1] &&
    aiSorted[1] + 1 === aiSorted[2];

  triggerBattleMessage(
    `🎲 Rival lanzó: [${aiD1}, ${aiD2}, ${aiD3}] ${
      aiEsTriple
        ? '¡TRIPLE SAGRADO!'
        : aiEsDoble
        ? `(Doble Lv.${aiNivelBase} / Maestría ${aiMaestria})`
        : aiEsEscalera
        ? `¡ESCALERA TÁCTICA (${aiSorted[0]}-${aiSorted[1]}-${aiSorted[2]})!`
        : '(Sin pareja)'
    }`,
    '#f43f5e'
  );

  const occupied = new Set(unitsRef.current.map((u) => u.posicion));
  const playerGravityMasters = unitsRef.current.filter(
    (u) => u.dueño === 1 && u.esMaestra && (u.gravityTurns || 0) > 0
  );
  const openAdjacent: number[] = [];
  Object.keys(HEX_MAP).forEach((k) => {
    const id = parseInt(k, 10);
    const blockedByGravity = playerGravityMasters.some((gm) => getHexDistance(gm.posicion, id) === 1);
    if (!occupied.has(id) && !blockedByGravity && getHexDistance(aiMaster.posicion, id) === 1) {
      openAdjacent.push(id);
    }
  });

  // Extraer orbes y bonificadores de los dados de la IA que formaron la tirada invocadora
  let aiSummoningDice: DieData[] = [];
  if (aiEsTriple) {
    aiSummoningDice = aiDrawn.filter(Boolean);
  } else if (aiEsDoble) {
    if (aiD1 === aiD2) {
      aiSummoningDice = [aiDrawn[0], aiDrawn[1]].filter(Boolean);
    } else if (aiD1 === aiD3) {
      aiSummoningDice = [aiDrawn[0], aiDrawn[2]].filter(Boolean);
    } else if (aiD2 === aiD3) {
      aiSummoningDice = [aiDrawn[1], aiDrawn[2]].filter(Boolean);
    }
  }
  const aiOrbsToApply: Orb[] = [];
  let aiOrbBonusHp = 0;
  let aiOrbBonusAtk = 0;
  const seenAiDieIds = new Set<string>();
  aiSummoningDice.forEach((d) => {
    if (d.id && seenAiDieIds.has(d.id)) return;
    if (d.id) seenAiDieIds.add(d.id);
    if (d.attachedOrbs && d.attachedOrbs.length > 0) {
      d.attachedOrbs.forEach((o) => {
        aiOrbsToApply.push(o);
        aiOrbBonusHp += o.bonusHp || 0;
        aiOrbBonusAtk += o.bonusAtk || 0;
      });
    }
    if (d.bonusHp) aiOrbBonusHp += d.bonusHp;
    if (d.bonusAtk) aiOrbBonusAtk += d.bonusAtk;
  });

  const aiMinionCount = unitsRef.current.filter((u) => u.dueño === 2 && !u.esMaestra).length;
  let pendingTitanCutsceneEffect: (() => boolean) | null = null;
  const summonAssessment = assessAiBoardSituation(
    unitsRef.current,
    aiTactic,
    cityTimeOfDay,
    specialRunes,
    manaRef.current.J2,
    aiSpells
  );

  if (aiEsTriple) {
    const titanId = Math.min(6, Math.max(1, aiD1));
    const titan =
      CATALOG_ASCENDED_TITANS.find((t) => t.id === titanId) || CATALOG_ASCENDED_TITANS[0];

    if (openAdjacent.length > 0 && aiMinionCount < 6) {
      const titanHp = titan.hp + aiOrbBonusHp + aiMasterPassives.minionBonusHp;
      const titanHasGlacial = hasGlacialAuraOrb(aiOrbsToApply);
      openAdjacent.sort(
        (a, b) =>
          scoreAiSummonHex(b, unitsRef.current, summonAssessment, {
            titanId,
            specialRunes,
            hasGlacialAura: titanHasGlacial,
            unitHp: titanHp,
          }) -
          scoreAiSummonHex(a, unitsRef.current, summonAssessment, {
            titanId,
            specialRunes,
            hasGlacialAura: titanHasGlacial,
            unitHp: titanHp,
          })
      );
      const chosenPos = openAdjacent[0];
      const aiTitanHasShieldOrb = hasShieldOrb(aiOrbsToApply);

      const aiTitanMinion: UnitData = {
        id: `ai_titan_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        nombre: `Titán ${titan.name}`,
        nivel: 7,
        rangoNombre: `Ascendido (${titan.roll})`,
        hpActual: titanHp,
        hpMax: titanHp,
        daño: titan.atk + aiOrbBonusAtk + aiMasterPassives.minionBonusAtk,
        dueño: 2,
        posicion: chosenPos,
        yaSeMovio: true,
        esMaestra: false,
        esAscendido: true,
        ascendidoTipo: titanId,
        equippedOrbs: aiOrbsToApply,
        ...(aiTitanHasShieldOrb ? { hasShield: true, shieldCharges: 1 } : {}),
      };
      updateUnitsSync((prev) => [...prev, aiTitanMinion]);
      if (hasCadetManaOrb(aiOrbsToApply)) {
        updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 1) }));
        spawnFloatingText('⚡ ORBE RIVAL: +1 MANÁ', chosenPos, '#38bdf8');
      }
      spawnFloatingText(`¡DESPIERTA: ${titan.name}!`, chosenPos, titan.color);
      triggerBattleMessage(`¡LA IA DESPIERTA AL TITÁN ${titan.name.toUpperCase()}!`, titan.color);

      pendingTitanCutsceneEffect = (): boolean => {
        if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return false;
        if (titanId === 1) {
          updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 2) }));
          spawnFloatingText('🌌 VACÍO RIVAL: +2 MANÁ', chosenPos, '#38bdf8');
          triggerBattleMessage(
            `🌌 ¡Poder Cósmico de ${titan.name}: +2 de Maná para el Rival!`,
            '#38bdf8'
          );
        } else if (titanId === 2) {
          updateUnitsSync((prev) =>
            prev.map((u) => {
              if (u.dueño === 2 && u.esMaestra) {
                const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
                return { ...u, hasShield: true, shieldCharges: nextCharges };
              }
              return u;
            })
          );
          const liveAiMasterPos =
            unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra)?.posicion ?? aiMaster.posicion;
          spawnFloatingText('🛡️ BARRERA SOLAR RIVAL', liveAiMasterPos, '#fbbf24');
          triggerBattleMessage(
            `🛡️ ¡Barrera Solar de ${titan.name}: Escudo protector concedido al Soberano rival!`,
            '#fbbf24'
          );
        } else if (titanId === 3) {
          const playerAllies = unitsRef.current.filter((u) => u.dueño === 1);
          if (playerAllies.length > 0) {
            const nearest = [...playerAllies].sort(
              (a, b) => getHexDistance(chosenPos, a.posicion) - getHexDistance(chosenPos, b.posicion)
            )[0];
            let defeatedTarget = false;
            let defeatedPlayerMaster = false;
            let phoenixRevived = false;
            let shadowOrbRevived = false;
            let shieldAbsorbed = false;
            let appliedDmg = 2;
            updateUnitsSync((prev) =>
              prev
                .map((u) => {
                  if (u.id !== nearest.id) return u;
                  const res = calculateTitanEntryDirectDamageHp(u, 2);
                  shieldAbsorbed = res.shieldBroken;
                  appliedDmg = res.effectiveDamage;
                  if (res.defeatedMaster && u.dueño === 1) {
                    defeatedPlayerMaster = true;
                  }
                  defeatedTarget = res.defeatedMinion;
                  phoenixRevived = res.phoenixResurrected;
                  shadowOrbRevived = res.shadowOrbResurrected;
                  return {
                    ...u,
                    hpActual: res.nextHp,
                    ...(res.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                    ...(res.phoenixResurrected || res.shadowOrbResurrected
                      ? { hasResurrected: true }
                      : {}),
                  };
                })
                .filter((u) => u.hpActual > 0 || u.esMaestra)
            );
            if (shieldAbsorbed) {
              gameAudio.playShieldBlock();
            }
            const anyRevived = phoenixRevived || shadowOrbRevived;
            spawnFloatingText(
              shieldAbsorbed
                ? appliedDmg === 0
                  ? '🛡️ BARRERA ABSORBIÓ'
                  : `🛡️ -${appliedDmg} HP`
                : defeatedTarget || defeatedPlayerMaster
                ? `💀 DEVORADO (-${appliedDmg})`
                : phoenixRevived
                ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                : shadowOrbRevived
                ? '🌑 ¡CORONA DEL ABISMO (1 HP)!'
                : `🌑 DEVORADO (-${appliedDmg})`,
              nearest.posicion,
              shieldAbsorbed
                ? '#34d399'
                : phoenixRevived
                ? '#f97316'
                : shadowOrbRevived
                ? '#c084fc'
                : '#a855f7'
            );
            triggerBattleMessage(
              shieldAbsorbed
                ? `🛡️ ¡El Escudo de ${nearest.nombre} absorbió el Golpe Abisal de ${titan.name} (${appliedDmg} HP)!`
                : `🌑 ¡Golpe Abisal de ${titan.name}: infligió ${appliedDmg} de daño directo a ${nearest.nombre}${
                    defeatedTarget || defeatedPlayerMaster
                      ? ' y lo eliminó'
                      : phoenixRevived
                      ? ' (¡el Fénix renace con 10 HP!)'
                      : shadowOrbRevived
                      ? ' (¡la Corona del Abismo lo salva con 1 HP!)'
                      : ''
                  }!`,
              shieldAbsorbed ? '#34d399' : anyRevived && phoenixRevived ? '#f97316' : '#a855f7'
            );
            if (defeatedPlayerMaster) {
              handleMasterDefeated(2);
              isAiRunningRef.current = false;
              setCombatLock(false);
              return true;
            }
          }
        } else if (titanId === 4) {
          const stunnedHexes: Array<{ pos: number; dmg: number }> = [];
          const shieldedHexes: Array<{ pos: number; dmg: number }> = [];
          const killedHexes: Array<{ pos: number; dmg: number }> = [];
          const revivedHexes: Array<{ pos: number; kind: 'PHOENIX' | 'SHADOW_ORB' }> = [];
          let defeatedPlayerMaster = false;
          updateUnitsSync((prev) =>
            prev
              .map((u) => {
                if (u.dueño === 1 && getHexDistance(chosenPos, u.posicion) === 1) {
                  const res = calculateTitanEntryDirectDamageHp(u, 2);
                  if (res.defeatedMaster && u.dueño === 1) {
                    defeatedPlayerMaster = true;
                    killedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                  } else if (res.defeatedMinion) {
                    killedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                  } else if (res.phoenixResurrected || res.shadowOrbResurrected) {
                    revivedHexes.push({
                      pos: u.posicion,
                      kind: res.phoenixResurrected ? 'PHOENIX' : 'SHADOW_ORB',
                    });
                  } else if (res.shieldBroken) {
                    shieldedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                  } else {
                    stunnedHexes.push({ pos: u.posicion, dmg: res.effectiveDamage });
                  }
                  return {
                    ...u,
                    hpActual: res.nextHp,
                    ...(res.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                    ...(res.phoenixResurrected || res.shadowOrbResurrected
                      ? { hasResurrected: true }
                      : {}),
                    isFrozen: res.nextHp > 0 && !res.shieldBroken ? true : u.isFrozen,
                    frozenTurns:
                      res.nextHp > 0 && !res.shieldBroken
                        ? Math.max(u.frozenTurns || 0, 1)
                        : u.frozenTurns,
                    yaSeMovio: res.shieldBroken ? u.yaSeMovio : true,
                  };
                }
                return u;
              })
              .filter((u) => u.hpActual > 0 || u.esMaestra)
          );
          if (shieldedHexes.length > 0) {
            gameAudio.playShieldBlock();
          }
          shieldedHexes.forEach((entry) =>
            spawnFloatingText(
              entry.dmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${entry.dmg} HP`,
              entry.pos,
              '#34d399'
            )
          );
          stunnedHexes.forEach((entry) =>
            spawnFloatingText(`⚡ ATURDIDO (-${entry.dmg})`, entry.pos, '#60a5fa')
          );
          killedHexes.forEach((entry) =>
            spawnFloatingText(`💀 FULMINADO (-${entry.dmg})`, entry.pos, '#60a5fa')
          );
          revivedHexes.forEach((entry) =>
            spawnFloatingText(
              entry.kind === 'PHOENIX'
                ? '🔥 ¡RENACER ÍGNEO (10 HP)!'
                : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
              entry.pos,
              entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
            )
          );
          triggerBattleMessage(
            `⚡ ¡Cólera del Trueno de ${titan.name}: descargó su rayo sobre tus tropas adyacentes!`,
            '#60a5fa'
          );
          if (defeatedPlayerMaster) {
            handleMasterDefeated(2);
            isAiRunningRef.current = false;
            setCombatLock(false);
            return true;
          }
        } else if (titanId === 5) {
          updateUnitsSync((prev) =>
            prev.map((u) =>
              u.dueño === 2 && u.esMaestra
                ? { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 4) }
                : u
            )
          );
          const liveAiMasterPos =
            unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra)?.posicion ?? aiMaster.posicion;
          spawnFloatingText('🔥 LLAMA VITAL (+4 HP)', liveAiMasterPos, '#f97316');
          triggerBattleMessage(
            `🔥 ¡Llama Vital de ${titan.name}: restauró +4 HP al Soberano rival!`,
            '#f97316'
          );
        } else if (titanId === 6) {
          updateUnitsSync((prev) =>
            prev.map((u) => {
              if (u.dueño === 2) {
                const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
                return { ...u, hasShield: true, shieldCharges: nextCharges };
              }
              return u;
            })
          );
          spawnFloatingText('⚖️ JUICIO: ESCUDO GLOBAL', chosenPos, '#e2e8f0');
          triggerBattleMessage(
            `⚖️ ¡Sentencia Celestial de ${titan.name}: Escudo protector a todo el ejército rival!`,
            '#e2e8f0'
          );
        }
        return false;
      };

      gameAudio.playPowerupChime();
    } else {
      updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 3) }));
      triggerBattleMessage('La IA transmuta tirada triple en +3 Maná Astral', '#c084fc');
    }
  } else if (aiEsDoble) {
    const nivelBase = aiNivelBase;
    const maestria = aiMaestria;
    const stats = calculateCreatureStats(nivelBase, maestria);
    const catalogEntry =
      CATALOG_CREATURES_J2.find((c) => c.nivel === nivelBase) || CATALOG_CREATURES_J2[0];

    if (aiMinionCount >= 6 || openAdjacent.length === 0) {
      const totalBankedJ2 = Object.values(fichasRef.current.J2).reduce((acc, c) => acc + (c || 0), 0);
      if (totalBankedJ2 < 3 && (nivelBase >= 3 || rand() < 0.5)) {
        if (aiBankedCrestsRef) {
          aiBankedCrestsRef.current = [
            ...aiBankedCrestsRef.current,
            {
              id: `ai_crest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              level: nivelBase,
              maestria,
              rangoNombre: catalogEntry.rango || '',
              orbs: [...aiOrbsToApply],
              catalystHp: aiOrbBonusHp,
              catalystAtk: aiOrbBonusAtk,
            },
          ];
        }
        updateFichasJ2Sync((prevJ2) => ({
          ...prevJ2,
          [nivelBase]: (prevJ2[nivelBase] || 0) + 1,
        }));
        updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 3) }));
        triggerBattleMessage(`La IA guarda ficha Lv.${nivelBase} (+3 Maná)`, '#10b981');
      } else {
        updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 3) }));
        triggerBattleMessage('La IA convierte tirada en +3 Maná Astral', '#38bdf8');
      }
    } else {
      const minionHp = stats.hp + aiOrbBonusHp + aiMasterPassives.minionBonusHp;
      const minionHasGlacial = hasGlacialAuraOrb(aiOrbsToApply);
      openAdjacent.sort(
        (a, b) =>
          scoreAiSummonHex(b, unitsRef.current, summonAssessment, {
            specialRunes,
            hasGlacialAura: minionHasGlacial,
            unitHp: minionHp,
          }) -
          scoreAiSummonHex(a, unitsRef.current, summonAssessment, {
            specialRunes,
            hasGlacialAura: minionHasGlacial,
            unitHp: minionHp,
          })
      );
      const chosenPos = openAdjacent[0];
      const aiMinionHasShieldOrb = hasShieldOrb(aiOrbsToApply);

      const aiMinion: UnitData = {
        id: `ai_minion_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        nombre: `${catalogEntry.nombre} [${stats.rangoNombre}]`,
        nivel: nivelBase,
        maestria,
        rangoNombre: stats.rangoNombre,
        hpActual: minionHp,
        hpMax: minionHp,
        daño: stats.atk + aiOrbBonusAtk + aiMasterPassives.minionBonusAtk,
        dueño: 2,
        posicion: chosenPos,
        yaSeMovio: true,
        esMaestra: false,
        esAscendido: false,
        equippedOrbs: aiOrbsToApply,
        ...(aiMinionHasShieldOrb ? { hasShield: true, shieldCharges: 1 } : {}),
      };
      updateUnitsSync((prev) => [...prev, aiMinion]);
      if (hasCadetManaOrb(aiOrbsToApply)) {
        updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 1) }));
        spawnFloatingText('⚡ ORBE RIVAL: +1 MANÁ', chosenPos, '#38bdf8');
      }
      spawnFloatingText(`+${aiMinion.nombre}`, chosenPos, '#f43f5e');
      triggerBattleMessage(`✨ Rival invocó a ${aiMinion.nombre} en casilla #${chosenPos}`, '#f43f5e');
    }
  } else if (aiEsEscalera) {
    const liveAiMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra) || aiMaster;
    const currentAiMana = manaRef.current.J2;
    const needsSurvivalHeal =
      liveAiMaster.hpActual <= liveAiMaster.hpMax * 0.62 || summonAssessment.isAiMasterInLethalDanger;
    const manaUnlocksHighSpell =
      currentAiMana < 4 &&
      aiSpells.some((sp) =>
        ['tormenta', 'gravedad', 'juicio', 'ira_ra', 'supremo'].includes(sp)
      );

    if (needsSurvivalHeal) {
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.id === liveAiMaster.id) {
            const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
            return {
              ...u,
              hpActual: Math.min(u.hpMax, u.hpActual + 3),
              hasShield: true,
              shieldCharges: nextCharges,
            };
          }
          return u;
        })
      );
      gameAudio.playPowerupChime();
      spawnFloatingText('💧 +3 HP & 🛡️ ESCUDO', liveAiMaster.posicion, '#10b981');
      triggerBattleMessage(
        `✨ ¡El Rival sacó Escalera (${aiSorted[0]}-${aiSorted[1]}-${aiSorted[2]}) y activa Bálsamo (+3 HP & Escudo)!`,
        '#10b981'
      );
    } else if (manaUnlocksHighSpell || currentAiMana < 2) {
      updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 2) }));
      gameAudio.playCoinPickup();
      spawnFloatingText('⚡ +2 MANÁ', liveAiMaster.posicion, '#38bdf8');
      triggerBattleMessage(
        `✨ ¡El Rival sacó Escalera (${aiSorted[0]}-${aiSorted[1]}-${aiSorted[2]}) y activa Sobrecarga (+2 Maná)!`,
        '#38bdf8'
      );
    } else {
      updateUnitsSync((prev) =>
        prev.map((u) => (u.dueño === 2 ? { ...u, daño: u.daño + 1 } : u))
      );
      gameAudio.playSwordClash();
      spawnFloatingText('⚔️ +1 ATK', liveAiMaster.posicion, '#f43f5e');
      triggerBattleMessage(
        `✨ ¡El Rival sacó Escalera (${aiSorted[0]}-${aiSorted[1]}-${aiSorted[2]}) y activa Fervor Marcial (+1 ATK)!`,
        '#f43f5e'
      );
    }
  } else {
    updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 1) }));
    gameAudio.playCoinPickup();
    spawnFloatingText('⚡ +1 MANÁ', aiMaster.posicion, '#38bdf8');
    triggerBattleMessage(
      `🎲 Tirada rival: ${aiD1}, ${aiD2}, ${aiD3} (Sin pareja). ¡El Rival gana +1 de Maná!`,
      '#38bdf8'
    );
  }

  const deployAiReserveMinion = () => {
    const postRollOccupied = new Set(unitsRef.current.map((u) => u.posicion));
    const postRollGravityMasters = unitsRef.current.filter(
      (u) => u.dueño === 1 && u.esMaestra && (u.gravityTurns || 0) > 0
    );
    const liveAiMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra) || aiMaster;
    const postRollOpenAdjacent: number[] = [];
    Object.keys(HEX_MAP).forEach((k) => {
      const id = parseInt(k, 10);
      const blockedByGravity = postRollGravityMasters.some(
        (gm) => getHexDistance(gm.posicion, id) === 1
      );
      if (
        !postRollOccupied.has(id) &&
        !blockedByGravity &&
        getHexDistance(liveAiMaster.posicion, id) === 1
      ) {
        postRollOpenAdjacent.push(id);
      }
    });
    const postRollMinionCount = unitsRef.current.filter((u) => u.dueño === 2 && !u.esMaestra).length;
    const highestBankedLevel = [6, 5, 4, 3, 2, 1].find(
      (lvl) => (fichasRef.current.J2[lvl] || 0) > 0
    );

    if (
      highestBankedLevel !== undefined &&
      postRollMinionCount < 6 &&
      postRollOpenAdjacent.length > 0
    ) {
      let savedCrestData: BankedCrestItem | undefined;
      if (aiBankedCrestsRef) {
        const idx = aiBankedCrestsRef.current.findIndex((c) => c.level === highestBankedLevel);
        if (idx !== -1) {
          savedCrestData = aiBankedCrestsRef.current[idx];
          const nextBank = [...aiBankedCrestsRef.current];
          nextBank.splice(idx, 1);
          aiBankedCrestsRef.current = nextBank;
        }
      }
      const reserveMaestria = savedCrestData?.maestria || 1;
      const reserveOrbs = savedCrestData ? [...savedCrestData.orbs] : [];
      const reserveBonusHp = savedCrestData?.catalystHp || 0;
      const reserveBonusAtk = savedCrestData?.catalystAtk || 0;
      const reserveHasShield = hasShieldOrb(reserveOrbs);

      const reserveStats = calculateCreatureStats(highestBankedLevel, reserveMaestria);
      const reserveCatalogEntry =
        CATALOG_CREATURES_J2.find((c) => c.nivel === highestBankedLevel) ||
        CATALOG_CREATURES_J2[0];
      const reserveHp = reserveStats.hp + reserveBonusHp + aiMasterPassives.minionBonusHp;
      const reserveHasGlacial = hasGlacialAuraOrb(reserveOrbs);
      const postRollAssessment = assessAiBoardSituation(
        unitsRef.current,
        aiTactic,
        cityTimeOfDay,
        specialRunes,
        manaRef.current.J2,
        aiSpells
      );

      postRollOpenAdjacent.sort(
        (a, b) =>
          scoreAiSummonHex(b, unitsRef.current, postRollAssessment, {
            specialRunes,
            hasGlacialAura: reserveHasGlacial,
            unitHp: reserveHp,
          }) -
          scoreAiSummonHex(a, unitsRef.current, postRollAssessment, {
            specialRunes,
            hasGlacialAura: reserveHasGlacial,
            unitHp: reserveHp,
          })
      );
      const chosenReservePos = postRollOpenAdjacent[0];

      updateFichasJ2Sync((prevJ2) => ({
        ...prevJ2,
        [highestBankedLevel]: Math.max(0, (prevJ2[highestBankedLevel] || 0) - 1),
      }));

      const reserveMinion: UnitData = {
        id: `ai_reserve_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        nombre: `${reserveCatalogEntry.nombre} [${reserveStats.rangoNombre}]`,
        nivel: highestBankedLevel,
        maestria: reserveMaestria,
        rangoNombre: reserveStats.rangoNombre,
        hpActual: reserveHp,
        hpMax: reserveHp,
        daño: reserveStats.atk + reserveBonusAtk + aiMasterPassives.minionBonusAtk,
        dueño: 2,
        posicion: chosenReservePos,
        yaSeMovio: true,
        esMaestra: false,
        esAscendido: false,
        equippedOrbs: reserveOrbs,
        ...(reserveHasShield ? { hasShield: true, shieldCharges: 1 } : {}),
      };
      updateUnitsSync((prev) => [...prev, reserveMinion]);
      if (hasCadetManaOrb(reserveOrbs)) {
        updateManaSync((prev) => ({ ...prev, J2: Math.min(10, prev.J2 + 1) }));
        spawnFloatingText('⚡ ORBE RIVAL: +1 MANÁ', chosenReservePos, '#38bdf8');
      }
      gameAudio.playPowerupChime();
      spawnFloatingText(`📥 +${reserveMinion.nombre}`, chosenReservePos, '#f43f5e');
      triggerBattleMessage(
        `📥 El Rival invoca desde su reserva a ${reserveMinion.nombre} (Lv.${highestBankedLevel}) en casilla #${chosenReservePos}`,
        '#f43f5e'
      );
    }
  };

  // 3. CAPA COORDINADA DE MOVIMIENTO, ATAQUE Y SINCRONIZACIÓN DE GRIMORIO EN TURNO
  const scheduleMainAiPhase = (delayMs: number) => {
    const mainAiTimer = window.setTimeout(() => {
      if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return;

      const processedUnitIds = new Set<string>();
      let midCombatSpellCasts = 0;
      let endTurnSpellCasts = 0;

      const finalizeTurnAndPassToPlayer = () => {
        const finishTimer = window.setTimeout(() => {
          if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return;
          if (specialRunes.length > 0) {
            let aiGainedManaCount = 0;
            updateUnitsSync((prev) =>
              prev.map((u) => {
                if (u.dueño === 2) {
                  const runeOnHex = specialRunes.find((r) => r.hexId === u.posicion);
                  if (runeOnHex) {
                    if (runeOnHex.type === 'LAVA') {
                      const burnedHp = Math.max(1, u.hpActual - 1);
                      spawnFloatingText('🔥 LAVA (-1 HP / +2 ATK)', u.posicion, '#f97316');
                      return {
                        ...u,
                        hpActual: burnedHp,
                        bonusDamageNextTurn: (u.bonusDamageNextTurn || 0) + 2,
                      };
                    } else if (runeOnHex.type === 'HEAL') {
                      const healedHp = Math.min(u.hpMax, u.hpActual + 2);
                      spawnFloatingText('💧 MANANTIAL (+2 HP)', u.posicion, '#10b981');
                      return { ...u, hpActual: healedHp };
                    } else if (runeOnHex.type === 'MANA') {
                      aiGainedManaCount += 1;
                      spawnFloatingText('⚡ MANÁ (+1M)', u.posicion, '#38bdf8');
                    }
                  }
                }
                return u;
              })
            );
            if (aiGainedManaCount > 0) {
              updateManaSync((m) => ({ ...m, J2: Math.min(10, m.J2 + aiGainedManaCount) }));
            }
          }

          isAiRunningRef.current = false;
          setCombatLock(false);
          jugadorActivoRef.current = 1;
          setJugadorActivo(1);
          setDadosLanzados(false);
          setResultadoDados([]);
          cancelInvocation();
          clearSelection();
          updateUnitsSync((prev) => {
            const refreshed = refreshUnitsForNextTurn(prev, 1);
            const hasJ1Serenity = refreshed.some(
              (u) => u.dueño === 1 && hasSerenityRegenOrb(u.equippedOrbs || u.orbs)
            );
            const j1Master = refreshed.find((u) => u.dueño === 1 && u.esMaestra);
            const j1Regen =
              (hasJ1Serenity ? 1 : 0) + getUnitSovereignPassives(j1Master).masterRegenPerTurn;
            if (j1Regen <= 0) return refreshed;
            return refreshed.map((u) => {
              if (u.dueño === 1 && u.esMaestra && u.hpActual < u.hpMax) {
                spawnFloatingText(`💚 REGENERACIÓN (+${j1Regen} HP)`, u.posicion, '#34d399');
                return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + j1Regen) };
              }
              return u;
            });
          });
          onRecordCombatStats?.({ turnsPlayed: 1 });
          triggerBattleMessage('TURNO: JUGADOR (AZUL)', '#38bdf8');
        }, 700);
        aiTimeoutsRef.current.push(finishTimer);
      };

      const runEndTurnSpellPhase = () => {
        if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return;
        const liveUnits = unitsRef.current;
        const liveMana = manaRef.current.J2;

        if (endTurnSpellCasts < 2 && liveMana >= 2) {
          const assessment = assessAiBoardSituation(
            liveUnits,
            aiTactic,
            cityTimeOfDay,
            specialRunes,
            liveMana,
            aiSpells
          );
          const endDecision = planBestAiSpell(liveUnits, liveMana, aiSpells, {
            tactic: aiTactic,
            cityTimeOfDay,
            specialRunes,
            aiMana: liveMana,
            aiSpells,
            assessment,
            phase: 'END_TURN',
            castedTranspositionThisTurn,
          });
          if (endDecision && endDecision.score >= 88) {
            endTurnSpellCasts++;
            const status = executeAiSpell(endDecision);
            if (status === 'MATCH_ENDED') return;
            const nextSpellTimer = window.setTimeout(runEndTurnSpellPhase, 600);
            aiTimeoutsRef.current.push(nextSpellTimer);
            return;
          }
        }

        finalizeTurnAndPassToPlayer();
      };

      const processNextUnit = () => {
        if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return;

        const freshBattleUnits = [...unitsRef.current];
        const liveMana = manaRef.current.J2;

        // Sincronización de Grimorio en mitad del combate:
        // Permite ejecutar Juicio tras acercar una unidad, romper Escudos recién descubiertos o rematar al Soberano.
        if (midCombatSpellCasts < 3 && liveMana >= 2) {
          const midAssessment = assessAiBoardSituation(
            freshBattleUnits,
            aiTactic,
            cityTimeOfDay,
            specialRunes,
            liveMana,
            aiSpells
          );
          const midDecision = planBestAiSpell(freshBattleUnits, liveMana, aiSpells, {
            tactic: aiTactic,
            cityTimeOfDay,
            specialRunes,
            aiMana: liveMana,
            aiSpells,
            assessment: midAssessment,
            phase: 'MID_COMBAT',
            castedTranspositionThisTurn,
          });

          if (midDecision && midDecision.score >= 110) {
            midCombatSpellCasts++;
            const status = executeAiSpell(midDecision);
            if (status === 'MATCH_ENDED') return;
            const postMidSpellTimer = window.setTimeout(processNextUnit, 600);
            aiTimeoutsRef.current.push(postMidSpellTimer);
            return;
          }
        }

        const remainingReady = freshBattleUnits.filter(
          (u) =>
            u.dueño === 2 &&
            !u.yaSeMovio &&
            !u.isFrozen &&
            !processedUnitIds.has(u.id)
        );

        if (remainingReady.length === 0) {
          runEndTurnSpellPhase();
          return;
        }

        const stepAssessment = assessAiBoardSituation(
          freshBattleUnits,
          aiTactic,
          cityTimeOfDay,
          specialRunes,
          liveMana,
          aiSpells
        );
        const choice = selectNextAiUnitAndPlan(remainingReady, freshBattleUnits, {
          tactic: aiTactic,
          cityTimeOfDay,
          specialRunes,
          aiMana: liveMana,
          aiSpells,
          assessment: stepAssessment,
          phase: 'MID_COMBAT',
          castedTranspositionThisTurn,
        });

        if (!choice) {
          runEndTurnSpellPhase();
          return;
        }

        const { unit: stillAlive, plan } = choice;
        processedUnitIds.add(stillAlive.id);

        if (plan.type === 'ATTACK' && plan.targetUnit) {
          const target = plan.targetUnit;
          gameAudio.playMeleePunch();

          const aiCalc = calculateAttackDamagePreview(
            stillAlive,
            target,
            cityTimeOfDay,
            0,
            freshBattleUnits
          );
          const totalDmg = aiCalc.totalEstimatedDamage;
          const shieldBroken = aiCalc.shieldBrokenDefender;
          const aiEffectiveSolarLight = aiCalc.hasSolarLight && !aiCalc.isMasterShieldFullBlock;
          const aiEffectiveChainLightning =
            aiCalc.hasChainLightning && !aiCalc.isMasterShieldFullBlock;
          if (shieldBroken) {
            gameAudio.playShieldBlock();
            if (target.esMaestra) {
              spawnFloatingText('🛡️ BARRERA ANULÓ TODO EL DAÑO', target.posicion, '#34d399');
              triggerBattleMessage(
                `🛡️ ¡La Barrera Solar de ${target.nombre} anuló por completo el ataque de ${stillAlive.nombre} (0 Daño)!`,
                '#34d399'
              );
            } else {
              spawnFloatingText('🛡️ BARRERA ABSORBIÓ', target.posicion, '#34d399');
            }
          }

          if (!(shieldBroken && target.esMaestra && totalDmg === 0)) {
            spawnFloatingText(`-${totalDmg} HP`, target.posicion, '#ef4444');
            triggerBattleMessage(
              `⚔️ ¡El rival ${stillAlive.nombre} atacó a ${target.nombre} (-${totalDmg} HP)!`,
              '#f43f5e'
            );
          }
          if (aiCalc.fireResidualDmg > 0) {
            spawnFloatingText(`🔥 ¡LLAMA ÍGNEA (-${aiCalc.fireResidualDmg})!`, target.posicion, '#f97316');
          }
          if (aiCalc.defenderFrozen) {
            spawnFloatingText('❄️ CONGELADO', target.posicion, '#38bdf8');
            triggerBattleMessage(`❄️ ¡Orbe de Hielo rival congeló a ${target.nombre}!`, '#38bdf8');
          }
          if (aiCalc.poisonDmg > 0) {
            spawnFloatingText(`☠️ VENENO (-${aiCalc.poisonDmg})`, target.posicion, '#22c55e');
          }
          if (aiCalc.hasLightning) {
            spawnFloatingText('⚡ DESCARGA ELÉCTRICA', target.posicion, '#facc15');
          }
          if (aiCalc.hasCosmic || aiCalc.hasSingularity) {
            spawnFloatingText('🌌 IMPACTO CÓSMICO', target.posicion, '#c084fc');
          }
          if (aiCalc.vampiricHealAmount > 0) {
            spawnFloatingText(`+${aiCalc.vampiricHealAmount} HP DRENADO`, stillAlive.posicion, '#a855f7');
          }
          if (aiEffectiveSolarLight) {
            const liveAiMaster = unitsRef.current.find((u) => u.dueño === 2 && u.esMaestra);
            if (liveAiMaster && liveAiMaster.hpActual < liveAiMaster.hpMax) {
              spawnFloatingText('☀️ BENDICIÓN RIVAL (+1 HP)', liveAiMaster.posicion, '#fde047');
            }
          }
          const newHp = aiCalc.remainingHp;
          const aiResurrectionKind = aiCalc.resurrectionKind;
          if (aiResurrectionKind) {
            gameAudio.playVictoryFanfare();
            const isPhoenix = aiResurrectionKind === 'PHOENIX';
            spawnFloatingText(
              isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
              target.posicion,
              isPhoenix ? '#f97316' : '#c084fc'
            );
            triggerBattleMessage(
              isPhoenix
                ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
                : `🌑 ¡La Corona del Abismo resucita a ${target.nombre} con 1 HP!`,
              isPhoenix ? '#f97316' : '#c084fc'
            );
          }

          updateUnitsSync((prev) =>
            prev
              .map((u) => {
                if (u.id === target.id) {
                  if (aiResurrectionKind) {
                    return {
                      ...u,
                      hpActual:
                        aiCalc.resurrectionHp ?? (aiResurrectionKind === 'SHADOW_ORB' ? 1 : 10),
                      hasResurrected: true,
                      ...(shieldBroken ? consumeUnitShieldCharge(u) : {}),
                      isFrozen: aiCalc.defenderFrozen ? true : u.isFrozen,
                      frozenTurns: aiCalc.defenderFrozen
                        ? Math.max(u.frozenTurns || 0, 1)
                        : u.frozenTurns,
                      yaSeMovio: aiCalc.defenderFrozen ? true : u.yaSeMovio,
                    };
                  }
                  return {
                    ...u,
                    hpActual: newHp,
                    ...(shieldBroken ? consumeUnitShieldCharge(u) : {}),
                    isFrozen: aiCalc.defenderFrozen ? true : u.isFrozen,
                    frozenTurns: aiCalc.defenderFrozen
                      ? Math.max(u.frozenTurns || 0, 1)
                      : u.frozenTurns,
                    yaSeMovio: aiCalc.defenderFrozen ? true : u.yaSeMovio,
                  };
                }
                if (u.id === stillAlive.id) {
                  const afterVamp = Math.min(u.hpMax, u.hpActual + aiCalc.vampiricHealAmount);
                  const effectiveHp =
                    aiEffectiveSolarLight && u.esMaestra
                      ? Math.min(u.hpMax, afterVamp + 1)
                      : afterVamp;
                  return {
                    ...u,
                    hpActual: effectiveHp,
                    yaSeMovio: true,
                    bonusDamageNextTurn: 0,
                    lastAttackSeq: (u.lastAttackSeq || 0) + 1,
                  };
                }
                if (aiEffectiveSolarLight && u.dueño === 2 && u.esMaestra) {
                  return {
                    ...u,
                    hpActual: Math.min(u.hpMax, u.hpActual + 1),
                  };
                }
                return u;
              })
              .filter((u) => u.hpActual > 0 || u.esMaestra)
          );

          if (aiEffectiveChainLightning) {
            const bounceTargets = unitsRef.current.filter(
              (u) =>
                u.id !== target.id &&
                !u.esMaestra &&
                u.dueño === 1 &&
                getHexDistance(target.posicion, u.posicion) <= 2
            );
            if (bounceTargets.length > 0) {
              bounceTargets.sort(
                (a, b) =>
                  getHexDistance(target.posicion, a.posicion) -
                    getHexDistance(target.posicion, b.posicion) || a.hpActual - b.hpActual
              );
              const sec = bounceTargets[0];
              const bRes = calculateTitanEntryDirectDamageHp(sec, 2);
              updateUnitsSync((prev) =>
                prev
                  .map((u) =>
                    u.id === sec.id
                      ? {
                          ...u,
                          hpActual: bRes.nextHp,
                          ...(bRes.shieldBroken ? consumeUnitShieldCharge(u) : {}),
                          ...(bRes.phoenixResurrected || bRes.shadowOrbResurrected
                            ? { hasResurrected: true }
                            : {}),
                        }
                      : u
                  )
                  .filter((u) => u.hpActual > 0 || u.esMaestra)
              );
              triggerSpellVFX?.('rayo', sec.posicion, '#facc15');
              spawnFloatingText(
                bRes.shieldBroken
                  ? `🛡️ ARCO (-${bRes.effectiveDamage})`
                  : `⚡ ARCO (-${bRes.effectiveDamage})`,
                sec.posicion,
                '#facc15'
              );
              if (bRes.phoenixResurrected || bRes.shadowOrbResurrected) {
                gameAudio.playVictoryFanfare();
                const isPhoenix = bRes.phoenixResurrected;
                spawnFloatingText(
                  isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
                  sec.posicion,
                  isPhoenix ? '#f97316' : '#c084fc'
                );
                triggerBattleMessage(
                  isPhoenix
                    ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
                    : `🌑 ¡La Corona del Abismo resucita a ${sec.nombre} con 1 HP!`,
                  isPhoenix ? '#f97316' : '#c084fc'
                );
              }
            }
          }

          if (newHp <= 0 && target.esMaestra && !aiResurrectionKind) {
            handleMasterDefeated(2);
            isAiRunningRef.current = false;
            setCombatLock(false);
            return;
          }

          const nextStepTimer = window.setTimeout(processNextUnit, 680);
          aiTimeoutsRef.current.push(nextStepTimer);
        } else if (plan.type === 'MOVE' && plan.bestMoveHex !== undefined) {
          const bestMove = plan.bestMoveHex;

          gameAudio.playCrispClick();
          const moveTag =
            plan.role === 'SCREEN_DEFENDER'
              ? `🛡️ Rival posicionó guardia con ${stillAlive.nombre}`
              : plan.role === 'RETREAT_KITE'
              ? `💨 El Soberano rival retrocedió tácticamente`
              : plan.role === 'RUNE_CAPTURER'
              ? `✨ Rival tomó posición rúnica con ${stillAlive.nombre}`
              : `👟 Rival movió a ${stillAlive.nombre}`;
          triggerBattleMessage(moveTag, '#a855f7');

          updateUnitsSync((prev) =>
            prev.map((u) => (u.id === stillAlive.id ? { ...u, posicion: bestMove, yaSeMovio: true } : u))
          );

          const nextStepTimer = window.setTimeout(processNextUnit, 700);
          aiTimeoutsRef.current.push(nextStepTimer);
        } else {
          const nextStepTimer = window.setTimeout(processNextUnit, 220);
          aiTimeoutsRef.current.push(nextStepTimer);
        }
      };

      processNextUnit();
    }, delayMs);
    aiTimeoutsRef.current.push(mainAiTimer);
  };

  if (pendingTitanCutsceneEffect) {
    const titanId = Math.min(6, Math.max(1, aiD1));
    const titan =
      CATALOG_ASCENDED_TITANS.find((t) => t.id === titanId) || CATALOG_ASCENDED_TITANS[0];
    let hasContinued = false;

    const continueAfterCutscene = () => {
      if (hasContinued) return;
      hasContinued = true;
      if (!isAiRunningRef.current || jugadorActivoRef.current !== 2) return;

      const defeatedMasterOnEntry = pendingTitanCutsceneEffect ? pendingTitanCutsceneEffect() : false;
      if (defeatedMasterOnEntry) {
        return;
      }

      deployAiReserveMinion();
      scheduleMainAiPhase(650);
    };

    if (registerAscendedCutsceneCloseCallback) {
      registerAscendedCutsceneCloseCallback(continueAfterCutscene);
    } else {
      const fallbackTimer = window.setTimeout(continueAfterCutscene, 2400);
      aiTimeoutsRef.current.push(fallbackTimer);
    }

    setAscendedCutscene({
      titan,
      ownerName: aiMaster.nombre || 'El Rival',
      isPlayer: false,
    });
    return;
  }

  deployAiReserveMinion();
  scheduleMainAiPhase(850);
}
