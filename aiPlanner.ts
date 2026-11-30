import { SpecialHexRune, UnitData } from './types';
import { getHexDistance, HEX_MAP } from './hexGrid';
import { getConfig } from './constants';
import {
  calculateAttackDamagePreview,
  calculateSpellDamageWithShield,
  computeReachableMoveHexes,
  getUnitMovementProfile,
  getUnitShieldCharges,
  hasGlacialAuraOrb,
  resolveUnitDefeatResurrection,
} from './tacticalCombatFormulas';
import { getUnitSovereignPassives } from './sovereignPassives';

export type AiTactic =
  | 'AGGRESSIVE_ASSASSIN'
  | 'DEFENSIVE_TANK'
  | 'SPELL_CONTROL'
  | 'TRAP_AMBUSH'
  | 'BALANCED'
  | 'TITAN_COLOSSUS'
  | 'ENDGAME_BOSS';

export type AiStrategicPosture =
  | 'LETHAL_PUSH'
  | 'AGGRESSIVE'
  | 'BALANCED'
  | 'DEFENSIVE_SCREEN'
  | 'DESPERATE_ESCAPE';

export type AiUnitRole =
  | 'LETHAL_FINISHER'
  | 'SHIELD_BREAKER'
  | 'SCREEN_DEFENDER'
  | 'FLANKER'
  | 'RUNE_CAPTURER'
  | 'RETREAT_KITE';

export interface AiUnitActionPlan {
  type: 'ATTACK' | 'MOVE' | 'PASS';
  targetUnit?: UnitData;
  bestMoveHex?: number;
  score?: number;
  role?: AiUnitRole;
}

export interface AiBoardAssessment {
  posture: AiStrategicPosture;
  aiMaster: UnitData | null;
  playerMaster: UnitData | null;
  aiPowerScore: number;
  playerPowerScore: number;
  masterImmediateThreat: number;
  isAiMasterInLethalDanger: boolean;
  isPlayerMasterExposed: boolean;
  threatByHex: Map<number, number>;
  approachPressureByHex: Map<number, number>;
  screenHexes: number[];
  screenHexSet: Set<number>;
  recommendedFocusTargetId: string | null;
  aiDifficulty: number;
}

export type AiSpellId =
  | 'supremo'
  | 'juicio'
  | 'vinculo'
  | 'transposicion'
  | 'rayo'
  | 'escudo'
  | 'prision'
  | 'tormenta'
  | 'ira_ra'
  | 'gravedad';

export interface AiSpellDecision {
  spellId: AiSpellId;
  cost: number;
  score: number;
  targetUnitId?: string;
  targetRow?: number;
  swapAllyId?: string;
  reason: string;
}

export interface AiPlanningContext {
  tactic?: AiTactic;
  cityTimeOfDay?: 0 | 1 | 2;
  specialRunes?: SpecialHexRune[];
  aiMana?: number;
  aiSpells?: string[];
  assessment?: AiBoardAssessment;
  phase?: 'PRE_COMBAT' | 'POST_SUMMON' | 'MID_COMBAT' | 'END_TURN';
  castedTranspositionThisTurn?: boolean;
}

const ALL_HEX_IDS: number[] = Object.keys(HEX_MAP).map((k) => parseInt(k, 10));
const ALL_HEX_ROWS: number[] = Array.from(
  new Set(ALL_HEX_IDS.map((id) => HEX_MAP[id]?.r).filter((r): r is number => r !== undefined))
).sort((a, b) => a - b);

interface BfsMoveResult {
  bestHex: number;
  remainingSteps: number;
  turnsEstimate: number;
}

function isUnitFrozenNextEnemyTurn(u: UnitData): boolean {
  const ft = u.frozenTurns !== undefined ? u.frozenTurns : u.isFrozen ? 1 : 0;
  return Boolean(u.isFrozen || ft > 0);
}

function estimateUnitStrategicValue(u: UnitData): number {
  if (u.esMaestra) return 100;
  const titanBonus = u.esAscendido ? 16 : 0;
  const orbCount = (u.equippedOrbs || u.orbs || []).length;
  const shieldBonus = getUnitShieldCharges(u) * 6;
  const frozenPenalty = isUnitFrozenNextEnemyTurn(u) ? -4 : 0;
  return (
    u.nivel * 3.5 +
    u.daño * 2.1 +
    u.hpActual * 0.8 +
    orbCount * 2.5 +
    titanBonus +
    shieldBonus +
    frozenPenalty
  );
}

/**
 * Capa 1: Evaluación estratégica integral del tablero hexagonal.
 * Analiza amenazas inmediatas de ataque, presión de aproximación en 1-2 turnos,
 * líneas vulnerables a hechizos de área, exposición de Soberanos y hexágonos de pantalla.
 */
export function assessAiBoardSituation(
  unitsSnapshot: UnitData[],
  tactic: AiTactic = 'BALANCED',
  cityTimeOfDay: 0 | 1 | 2 = 0,
  specialRunes: SpecialHexRune[] = [],
  aiMana: number = 0,
  aiSpells: string[] = []
): AiBoardAssessment {
  const aiDifficulty = getConfig('aiDifficulty') || 2;
  const aiMaster = unitsSnapshot.find((u) => u.dueño === 2 && u.esMaestra) || null;
  const playerMaster = unitsSnapshot.find((u) => u.dueño === 1 && u.esMaestra) || null;

  const aiUnits = unitsSnapshot.filter((u) => u.dueño === 2);
  const playerUnits = unitsSnapshot.filter((u) => u.dueño === 1);

  const aiPowerScore = aiUnits.reduce((acc, u) => acc + estimateUnitStrategicValue(u), 0);
  const playerPowerScore = playerUnits.reduce((acc, u) => acc + estimateUnitStrategicValue(u), 0);

  const threatByHex = new Map<number, number>();
  const approachPressureByHex = new Map<number, number>();

  for (const hexId of ALL_HEX_IDS) {
    threatByHex.set(hexId, 0);
    approachPressureByHex.set(hexId, 0);
  }

  // Unidad sintética de referencia para estimar daño proyectado por cada tropa del jugador
  const dummyProbeUnit: UnitData = aiMaster
    ? { ...aiMaster, hasShield: false, shieldCharges: 0 }
    : {
        id: 'probe',
        nombre: 'Probe',
        nivel: 1,
        hpActual: 20,
        hpMax: 20,
        daño: 3,
        dueño: 2,
        posicion: 0,
        yaSeMovio: false,
        esMaestra: false,
        esAscendido: false,
      };

  for (const j1 of playerUnits) {
    if (isUnitFrozenNextEnemyTurn(j1)) continue;
    const approxAtk = calculateAttackDamagePreview(
      j1,
      { ...dummyProbeUnit, posicion: j1.posicion },
      cityTimeOfDay,
      0,
      unitsSnapshot
    ).totalEstimatedDamage;

    const j1Reachable = computeReachableMoveHexes(j1, unitsSnapshot);

    for (const hexId of ALL_HEX_IDS) {
      const d = getHexDistance(j1.posicion, hexId);
      if (d === 1) {
        threatByHex.set(hexId, (threatByHex.get(hexId) ?? 0) + approxAtk);
      } else if (
        j1Reachable.some((moveHex) => getHexDistance(moveHex, hexId) === 1)
      ) {
        approachPressureByHex.set(
          hexId,
          (approachPressureByHex.get(hexId) ?? 0) + approxAtk * 0.7
        );
      }
    }
  }

  let masterImmediateThreat = 0;
  if (aiMaster) {
    for (const j1 of playerUnits) {
      if (isUnitFrozenNextEnemyTurn(j1)) continue;
      if (getHexDistance(j1.posicion, aiMaster.posicion) === 1) {
        const dmg = calculateAttackDamagePreview(
          j1,
          aiMaster,
          cityTimeOfDay,
          0,
          unitsSnapshot
        ).totalEstimatedDamage;
        masterImmediateThreat += dmg;
      }
    }
  }

  const aiMasterShields = aiMaster ? getUnitShieldCharges(aiMaster) : 0;
  const aiMasterHasGravity = Boolean(aiMaster && (aiMaster.gravityTurns || 0) > 0);
  const aiMasterApproachThreat = aiMaster
    ? approachPressureByHex.get(aiMaster.posicion) ?? 0
    : 0;

  const isAiMasterInLethalDanger = Boolean(
    aiMaster &&
      (masterImmediateThreat >= aiMaster.hpActual ||
        (aiMaster.hpActual <= 7 &&
          aiMasterShields === 0 &&
          (masterImmediateThreat > 0 || aiMasterApproachThreat >= 5)))
  );

  // Evaluar si la Maestra del jugador está expuesta o alcanzable para remate
  let isPlayerMasterExposed = false;
  let potentialBurstOnPlayerMaster = 0;
  if (playerMaster && aiMaster) {
    const aiPassives = getUnitSovereignPassives(aiMaster);
    const spellBonus = aiPassives.spellDamageBonus;
    const playerMasterGuards = playerUnits.filter(
      (u) => !u.esMaestra && getHexDistance(u.posicion, playerMaster.posicion) === 1
    ).length;

    let readyAdjacentDmg = 0;
    for (const au of aiUnits) {
      if (!au.yaSeMovio && !au.isFrozen && getHexDistance(au.posicion, playerMaster.posicion) === 1) {
        readyAdjacentDmg += calculateAttackDamagePreview(
          au,
          playerMaster,
          cityTimeOfDay,
          0,
          unitsSnapshot
        ).totalEstimatedDamage;
      }
    }

    let spellBurst = 0;
    const distMasters = getHexDistance(aiMaster.posicion, playerMaster.posicion);
    if (aiSpells.includes('rayo') && aiMana >= 2 && distMasters <= 3) {
      spellBurst += calculateSpellDamageWithShield(playerMaster, 2, spellBonus).effectiveDmg;
    }
    if (aiSpells.includes('tormenta') && aiMana >= 3) {
      spellBurst += calculateSpellDamageWithShield(playerMaster, 1, spellBonus).effectiveDmg;
    }
    if (aiSpells.includes('ira_ra') && aiMana >= 4) {
      spellBurst += calculateSpellDamageWithShield(playerMaster, 4, spellBonus).effectiveDmg;
    }

    potentialBurstOnPlayerMaster = readyAdjacentDmg + spellBurst;
    isPlayerMasterExposed =
      playerMasterGuards <= 1 &&
      (playerMaster.hpActual <= 10 || getUnitShieldCharges(playerMaster) === 0);
  }

  // Determinar postura adaptativa
  let posture: AiStrategicPosture = 'BALANCED';
  if (
    playerMaster &&
    potentialBurstOnPlayerMaster >= playerMaster.hpActual &&
    playerMaster.hpActual > 0
  ) {
    posture = 'LETHAL_PUSH';
  } else if (
    aiMaster &&
    (isAiMasterInLethalDanger ||
      (aiMaster.hpActual <= aiMaster.hpMax * 0.36 &&
        !aiMasterHasGravity &&
        aiMasterApproachThreat > 0))
  ) {
    posture = 'DESPERATE_ESCAPE';
  } else if (
    tactic === 'DEFENSIVE_TANK' ||
    (aiMaster &&
      aiMaster.hpActual <= aiMaster.hpMax * 0.6 &&
      (masterImmediateThreat > 0 || aiMasterApproachThreat >= 4))
  ) {
    posture = 'DEFENSIVE_SCREEN';
  } else if (
    tactic === 'AGGRESSIVE_ASSASSIN' ||
    tactic === 'TITAN_COLOSSUS' ||
    tactic === 'ENDGAME_BOSS' ||
    aiPowerScore > playerPowerScore * 1.2 ||
    isPlayerMasterExposed
  ) {
    posture = 'AGGRESSIVE';
  }

  // Calcular hexágonos de pantalla defensiva (entre aiMaster y las amenazas / Soberano rival)
  const screenHexes: number[] = [];
  const screenHexSet = new Set<number>();
  if (aiMaster) {
    const primaryThreats = playerUnits.filter(
      (u) => !isUnitFrozenNextEnemyTurn(u) && getHexDistance(u.posicion, aiMaster.posicion) <= 4
    );
    const threatAnchor =
      primaryThreats.sort(
        (a, b) =>
          getHexDistance(a.posicion, aiMaster.posicion) -
          getHexDistance(b.posicion, aiMaster.posicion)
      )[0] || playerMaster;

    if (threatAnchor) {
      const distAnchorToMaster = getHexDistance(threatAnchor.posicion, aiMaster.posicion);
      const candidates = ALL_HEX_IDS.filter((hexId) => {
        const dMaster = getHexDistance(aiMaster.posicion, hexId);
        if (dMaster < 1 || dMaster > 2) return false;
        const dAnchor = getHexDistance(threatAnchor.posicion, hexId);
        return dAnchor < distAnchorToMaster;
      }).sort((a, b) => {
        const dA = getHexDistance(a, threatAnchor.posicion);
        const dB = getHexDistance(b, threatAnchor.posicion);
        return dA - dB || getHexDistance(a, aiMaster.posicion) - getHexDistance(b, aiMaster.posicion);
      });
      candidates.forEach((id) => {
        screenHexes.push(id);
        screenHexSet.add(id);
      });
    }
  }

  // Calcular objetivo prioritario de enfoque (Focus Target)
  let recommendedFocusTargetId: string | null = null;
  if (playerUnits.length > 0) {
    const rankedEnemies = [...playerUnits].sort((a, b) => {
      const aThreatToMaster = aiMaster ? Math.max(0, 5 - getHexDistance(a.posicion, aiMaster.posicion)) * 6 : 0;
      const bThreatToMaster = aiMaster ? Math.max(0, 5 - getHexDistance(b.posicion, aiMaster.posicion)) * 6 : 0;
      const aKillableBonus = a.hpActual <= 6 ? 12 : 0;
      const bKillableBonus = b.hpActual <= 6 ? 12 : 0;
      const aMasterBonus = a.esMaestra ? (posture === 'LETHAL_PUSH' || isPlayerMasterExposed ? 38 : 16) : 0;
      const bMasterBonus = b.esMaestra ? (posture === 'LETHAL_PUSH' || isPlayerMasterExposed ? 38 : 16) : 0;
      const aScore = estimateUnitStrategicValue(a) + aThreatToMaster + aKillableBonus + aMasterBonus;
      const bScore = estimateUnitStrategicValue(b) + bThreatToMaster + bKillableBonus + bMasterBonus;
      return bScore - aScore;
    });
    recommendedFocusTargetId = rankedEnemies[0]?.id ?? null;
  }

  // Pequeño ajuste por disponibilidad de runas en valoración futura (mantener parámetro usado)
  void specialRunes;

  return {
    posture,
    aiMaster,
    playerMaster,
    aiPowerScore,
    playerPowerScore,
    masterImmediateThreat,
    isAiMasterInLethalDanger,
    isPlayerMasterExposed,
    threatByHex,
    approachPressureByHex,
    screenHexes,
    screenHexSet,
    recommendedFocusTargetId,
    aiDifficulty,
  };
}

/**
 * Capa 2: Motor sincronizado de hechizos del Grimorio.
 * Evalúa todos los conjuros disponibles del rival considerando:
 * - Remate letal al Soberano del jugador
 * - Ruptura coordinada de Escudos (p.ej. Tormenta antes de ataques cuerpo a cuerpo)
 * - Control de tablero / ejecución por adyacencia (Juicio tras mover, Prisión a Titanes, Ira de Ra en filas óptimas)
 * - Supervivencia sincronizada del Soberano IA (Gravedad + Escudo + Transposición + Vínculo)
 */
export function planBestAiSpell(
  unitsSnapshot: UnitData[],
  aiMana: number,
  aiSpells: string[],
  context: AiPlanningContext = {}
): AiSpellDecision | null {
  if (aiMana < 2 || !aiSpells || aiSpells.length === 0) return null;

  const tactic = context.tactic || 'BALANCED';
  const cityTimeOfDay = context.cityTimeOfDay ?? 0;
  const phase = context.phase || 'PRE_COMBAT';
  const assessment =
    context.assessment ||
    assessAiBoardSituation(
      unitsSnapshot,
      tactic,
      cityTimeOfDay,
      context.specialRunes || [],
      aiMana,
      aiSpells
    );

  const aiMaster = unitsSnapshot.find((u) => u.dueño === 2 && u.esMaestra);
  const playerMaster = unitsSnapshot.find((u) => u.dueño === 1 && u.esMaestra);
  if (!aiMaster || !playerMaster) return null;

  const aiPassives = getUnitSovereignPassives(aiMaster);
  const spellDmgBonus = aiPassives.spellDamageBonus;
  const aiMinions = unitsSnapshot.filter((u) => u.dueño === 2 && !u.esMaestra);
  const aiAllies = unitsSnapshot.filter((u) => u.dueño === 2);
  const playerMinions = unitsSnapshot.filter((u) => u.dueño === 1 && !u.esMaestra);
  const playerAllies = unitsSnapshot.filter((u) => u.dueño === 1);
  const distMasters = getHexDistance(aiMaster.posicion, playerMaster.posicion);

  const readyAiAttackersAdjacentToPlayerMaster = aiAllies.filter(
    (au) =>
      !au.yaSeMovio &&
      !au.isFrozen &&
      getHexDistance(au.posicion, playerMaster.posicion) === 1
  );

  const candidates: AiSpellDecision[] = [];

  // 1) SUPREMO / SENTENCIA SAGRADA (5M)
  if (aiSpells.includes('supremo') && aiMana >= 5 && playerMinions.length > 0) {
    const strongest = [...playerMinions].sort(
      (a, b) => b.nivel - a.nivel || b.hpActual - a.hpActual
    )[0];
    if (strongest) {
      const rev = resolveUnitDefeatResurrection(strongest);
      const threatensMaster = getHexDistance(strongest.posicion, aiMaster.posicion) <= 2;
      let score = 0;
      if (strongest.esAscendido) {
        score = rev ? 115 : 210;
      } else if (strongest.nivel >= 4) {
        score = rev ? 90 : 155;
      } else if (strongest.nivel === 3) {
        score = rev ? 55 : 105;
      } else if (threatensMaster && assessment.isAiMasterInLethalDanger) {
        score = 120;
      }
      if (threatensMaster) score += 45;
      if (tactic === 'ENDGAME_BOSS' || tactic === 'SPELL_CONTROL') score += 25;
      if (phase === 'END_TURN' && strongest.nivel <= 2 && !threatensMaster) score -= 40;

      if (score >= 95) {
        candidates.push({
          spellId: 'supremo',
          cost: 5,
          score,
          targetUnitId: strongest.id,
          reason: `Eliminar amenaza principal (${strongest.nombre})`,
        });
      }
    }
  }

  // 2) JUICIO (4M): Ejecuta criatura rival adyacente a cualquier unidad aliada
  if (aiSpells.includes('juicio') && aiMana >= 4 && playerMinions.length > 0) {
    const adjacentTargets = playerMinions.filter((pm) =>
      aiAllies.some((au) => getHexDistance(au.posicion, pm.posicion) === 1)
    );
    if (adjacentTargets.length > 0) {
      const scoredTargets = adjacentTargets
        .map((pm) => {
          const rev = resolveUnitDefeatResurrection(pm);
          const threatensMaster = getHexDistance(pm.posicion, aiMaster.posicion) <= 2;
          const shields = getUnitShieldCharges(pm);
          let sc = pm.nivel * 22 + pm.daño * 10 + pm.hpActual * 4 + shields * 18;
          if (pm.esAscendido) sc += 75;
          if (threatensMaster) sc += 45;
          if (rev) sc -= 55;
          if (pm.hpActual <= 4 && shields === 0) sc -= 35; // no desperdiciar Juicio en ficha moribunda
          return { pm, sc };
        })
        .sort((a, b) => b.sc - a.sc);

      const best = scoredTargets[0];
      if (best && best.sc >= 95) {
        candidates.push({
          spellId: 'juicio',
          cost: 4,
          score: best.sc,
          targetUnitId: best.pm.id,
          reason: `Ejecución táctica por adyacencia sobre ${best.pm.nombre}`,
        });
      }
    }
  }

  // 3) IRA DE RA (4M): Evaluar TODAS las filas del tablero, no solo la del Soberano jugador
  if (aiSpells.includes('ira_ra') && aiMana >= 4) {
    let bestRow = -999;
    let bestRowScore = -Infinity;
    let killsPlayerMaster = false;

    for (const r of ALL_HEX_ROWS) {
      const unitsInRow = unitsSnapshot.filter((u) => HEX_MAP[u.posicion]?.r === r);
      const j1InRow = unitsInRow.filter((u) => u.dueño === 1);
      if (j1InRow.length === 0) continue;

      let rowScore = 0;
      let aiMasterDies = false;
      let playerMasterDies = false;

      for (const u of unitsInRow) {
        const res = calculateSpellDamageWithShield(u, 4, spellDmgBonus);
        const rev = res.remainingHp <= 0 ? resolveUnitDefeatResurrection(u) : null;
        if (u.dueño === 1) {
          if (u.esMaestra) {
            if (res.remainingHp <= 0 && !rev) {
              playerMasterDies = true;
              rowScore += 980;
            } else {
              rowScore += res.effectiveDmg * 24 + (res.shieldBroken ? 45 : 0);
            }
          } else {
            if (res.remainingHp <= 0 && !rev) {
              rowScore += 55 + u.nivel * 14;
            } else {
              rowScore += res.effectiveDmg * 15 + (res.shieldBroken ? 28 : 0);
            }
          }
        } else {
          if (u.esMaestra) {
            if (res.remainingHp <= 0 && !rev) {
              aiMasterDies = true;
            } else {
              rowScore -= res.effectiveDmg * 38 + (res.shieldBroken ? 40 : 0);
            }
          } else {
            if (res.remainingHp <= 0 && !rev) {
              rowScore -= 48 + u.nivel * 12;
            } else {
              rowScore -= res.effectiveDmg * 14;
            }
          }
        }
      }

      // Nunca suicidar a la propia Maestra (ni empatar salvo que no haya otra salida: prohibido)
      if (aiMasterDies) continue;

      if (tactic === 'TRAP_AMBUSH' || tactic === 'ENDGAME_BOSS') rowScore += 25;
      if (rowScore > bestRowScore) {
        bestRowScore = rowScore;
        bestRow = r;
        killsPlayerMaster = playerMasterDies;
      }
    }

    if (bestRow !== -999 && (killsPlayerMaster || bestRowScore >= 95)) {
      candidates.push({
        spellId: 'ira_ra',
        cost: 4,
        score: bestRowScore,
        targetRow: bestRow,
        reason: killsPlayerMaster
          ? `Remate letal con Ira de Ra en fila ${bestRow}`
          : `Castigo multiobjetivo con Ira de Ra en fila ${bestRow}`,
      });
    }
  }

  // 4) TORMENTA (3M): Daño global + ruptura sincronizada de Escudo antes de combates
  if (aiSpells.includes('tormenta') && aiMana >= 3) {
    let stormScore = 0;
    let killsPlayerMaster = false;
    let stripsPlayerMasterShield = false;
    let enemiesHit = 0;

    for (const u of playerAllies) {
      const res = calculateSpellDamageWithShield(u, 1, spellDmgBonus);
      const rev = res.remainingHp <= 0 ? resolveUnitDefeatResurrection(u) : null;
      enemiesHit++;
      if (u.esMaestra) {
        if (res.remainingHp <= 0 && !rev) {
          killsPlayerMaster = true;
          stormScore += 990;
        } else {
          stormScore += res.effectiveDmg * 20;
          if (res.shieldBroken) {
            stripsPlayerMasterShield = true;
            stormScore += readyAiAttackersAdjacentToPlayerMaster.length > 0 ? 185 : 70;
          }
        }
      } else {
        if (res.remainingHp <= 0 && !rev) {
          stormScore += 55 + u.nivel * 10;
        } else {
          stormScore += res.effectiveDmg * 12 + (res.shieldBroken ? 32 : 0);
        }
      }
    }

    if (tactic === 'SPELL_CONTROL' || tactic === 'ENDGAME_BOSS') stormScore += 18;
    if (
      killsPlayerMaster ||
      stripsPlayerMasterShield ||
      (enemiesHit >= 2 && stormScore >= 72)
    ) {
      candidates.push({
        spellId: 'tormenta',
        cost: 3,
        score: stormScore,
        reason: killsPlayerMaster
          ? 'Tormenta letal sobre el Soberano rival'
          : stripsPlayerMasterShield
          ? 'Tormenta rompe el Escudo del Soberano rival antes del asalto'
          : `Tormenta global sobre ${enemiesHit} unidades rivales`,
      });
    }
  }

  // 5) RELÁMPAGO / RAYO (2M): Rematar Soberano, rematar esbirro peligroso o desgaste táctico
  if (aiSpells.includes('rayo') && aiMana >= 2) {
    const rayTargets = playerAllies.filter(
      (u) => getHexDistance(aiMaster.posicion, u.posicion) <= 3
    );
    let bestRayTarget: UnitData | null = null;
    let bestRayScore = -Infinity;

    for (const target of rayTargets) {
      const res = calculateSpellDamageWithShield(target, 2, spellDmgBonus);
      const rev = res.remainingHp <= 0 ? resolveUnitDefeatResurrection(target) : null;
      let sc = 0;

      if (target.esMaestra) {
        if (res.remainingHp <= 0 && !rev) {
          sc = 995;
        } else if (res.shieldBroken) {
          sc = readyAiAttackersAdjacentToPlayerMaster.length > 0 ? 175 : 68;
        } else {
          sc = res.effectiveDmg * 20;
          if (tactic === 'AGGRESSIVE_ASSASSIN') sc += 38;
          if (assessment.posture === 'LETHAL_PUSH' || assessment.posture === 'AGGRESSIVE') sc += 22;
          if (phase === 'PRE_COMBAT' && aiMana < 4 && aiSpells.includes('ira_ra')) sc -= 15;
        }
      } else {
        if (res.remainingHp <= 0 && !rev) {
          sc = 75 + target.nivel * 12 + target.daño * 6;
          if (getHexDistance(target.posicion, aiMaster.posicion) <= 2) sc += 30;
        } else if (res.shieldBroken) {
          sc = 45 + target.nivel * 6;
        } else {
          sc = res.effectiveDmg * 10 + (target.hpActual <= 4 ? 20 : 0);
        }
      }

      if (sc > bestRayScore) {
        bestRayScore = sc;
        bestRayTarget = target;
      }
    }

    if (bestRayTarget && bestRayScore >= 65) {
      candidates.push({
        spellId: 'rayo',
        cost: 2,
        score: bestRayScore,
        targetUnitId: bestRayTarget.id,
        reason: bestRayTarget.esMaestra
          ? 'Descarga de Relámpago sobre Soberano rival'
          : `Relámpago táctico sobre ${bestRayTarget.nombre}`,
      });
    }
  }

  // 6) GRAVEDAD (3M): Campo repulsor cuando enemigos cercan o amenazan al Soberano IA
  if (
    aiSpells.includes('gravedad') &&
    aiMana >= 3 &&
    (aiMaster.gravityTurns || 0) === 0
  ) {
    const adjacentEnemies = playerMinions.filter(
      (u) => getHexDistance(aiMaster.posicion, u.posicion) === 1
    ).length;
    const nearbyEnemies = playerMinions.filter(
      (u) => getHexDistance(aiMaster.posicion, u.posicion) <= 2
    ).length;

    let gravScore = 0;
    if (adjacentEnemies > 0) {
      gravScore += adjacentEnemies * 72 + 65;
    } else if (nearbyEnemies >= 2) {
      gravScore += nearbyEnemies * 38 + 30;
    }
    if (assessment.isAiMasterInLethalDanger) gravScore += 95;
    if (aiMaster.hpActual <= aiMaster.hpMax * 0.6) gravScore += 35;
    if (tactic === 'DEFENSIVE_TANK' || tactic === 'SPELL_CONTROL') gravScore += 20;
    if (phase === 'PRE_COMBAT' && aiMinions.length === 0 && nearbyEnemies === 0) gravScore = 0;

    if (gravScore >= 95) {
      candidates.push({
        spellId: 'gravedad',
        cost: 3,
        score: gravScore,
        targetUnitId: aiMaster.id,
        reason: 'Activar campo gravitatorio protector y repeler atacantes',
      });
    }
  }

  // 7) ESCUDO (2M): Proteger al Soberano amenazado o a un Titán/vanguardia clave
  if (aiSpells.includes('escudo') && aiMana >= 2) {
    const masterCharges = getUnitShieldCharges(aiMaster);
    const masterThreat =
      assessment.masterImmediateThreat + (assessment.approachPressureByHex.get(aiMaster.posicion) ?? 0);

    if (masterCharges === 0 && (masterThreat > 0 || tactic === 'DEFENSIVE_TANK' || aiMaster.hpActual <= aiMaster.hpMax * 0.7)) {
      let masterShieldScore = 62 + masterThreat * 7;
      if (assessment.isAiMasterInLethalDanger) masterShieldScore += 95;
      if (tactic === 'DEFENSIVE_TANK') masterShieldScore += 45;
      if (phase === 'END_TURN' && masterThreat > 0) masterShieldScore += 25;

      candidates.push({
        spellId: 'escudo',
        cost: 2,
        score: masterShieldScore,
        targetUnitId: aiMaster.id,
        reason: 'Escudo Sagrado sobre Soberano rival amenazado',
      });
    } else if (phase === 'END_TURN' || aiMana >= 5) {
      // Proteger a la unidad aliada más valiosa en primera línea sin escudo
      const exposedCarry = [...aiMinions]
        .filter((m) => getUnitShieldCharges(m) === 0 && (m.esAscendido || m.nivel >= 4))
        .sort((a, b) => {
          const thA = assessment.threatByHex.get(a.posicion) ?? 0;
          const thB = assessment.threatByHex.get(b.posicion) ?? 0;
          return thB + b.daño * 2 - (thA + a.daño * 2);
        })[0];

      if (exposedCarry) {
        const carryThreat = assessment.threatByHex.get(exposedCarry.posicion) ?? 0;
        if (carryThreat >= 3) {
          candidates.push({
            spellId: 'escudo',
            cost: 2,
            score: 74 + Math.min(40, carryThreat * 4),
            targetUnitId: exposedCarry.id,
            reason: `Escudo táctico sobre vanguardia ${exposedCarry.nombre}`,
          });
        }
      }
    }
  }

  // 8) PRISIÓN (3M): Inmovilizar por 2 turnos a la mayor amenaza no congelada del jugador
  if (aiSpells.includes('prision') && aiMana >= 3) {
    const prisonCandidates = playerMinions.filter((pm) => !isUnitFrozenNextEnemyTurn(pm));
    if (prisonCandidates.length > 0) {
      const bestPrison = prisonCandidates
        .map((pm) => {
          const distMaster = getHexDistance(pm.posicion, aiMaster.posicion);
          let sc = pm.nivel * 14 + pm.daño * 11 + (pm.esAscendido ? 65 : 0);
          if (distMaster <= 2) sc += 45;
          if (pm.hpActual <= 3) sc -= 30;
          return { pm, sc };
        })
        .sort((a, b) => b.sc - a.sc)[0];

      if (bestPrison && bestPrison.sc >= 82) {
        candidates.push({
          spellId: 'prision',
          cost: 3,
          score: bestPrison.sc,
          targetUnitId: bestPrison.pm.id,
          reason: `Inmovilizar amenaza (${bestPrison.pm.nombre}) con Prisión`,
        });
      }
    }
  }

  // 9) VÍNCULO (2M): Sacrificar esbirro débil para curar +5 HP al Soberano cuando sea crítico
  if (
    aiSpells.includes('vinculo') &&
    aiMana >= 2 &&
    aiMaster.hpActual <= aiMaster.hpMax - 4 &&
    (aiMaster.hpActual <= aiMaster.hpMax * 0.58 || assessment.isAiMasterInLethalDanger)
  ) {
    const sacrifice = [...aiMinions]
      .filter((m) => !m.esAscendido)
      .sort((a, b) => a.nivel - b.nivel || a.hpActual - b.hpActual)[0];
    if (sacrifice) {
      let vincScore = 70 + (aiMaster.hpMax - aiMaster.hpActual) * 4 - sacrifice.nivel * 10;
      if (assessment.isAiMasterInLethalDanger) vincScore += 80;
      if (vincScore >= 75) {
        candidates.push({
          spellId: 'vinculo',
          cost: 2,
          score: vincScore,
          targetUnitId: sacrifice.id,
          reason: `Sacrificar ${sacrifice.nombre} para curar +5 HP al Soberano`,
        });
      }
    }
  }

  // 10) TRANSPOSICIÓN (3M): Escape defensivo del Soberano O reposicionamiento agresivo
  if (!context.castedTranspositionThisTurn && aiSpells.includes('transposicion') && aiMana >= 3) {
    const currentThreat =
      assessment.masterImmediateThreat + (assessment.approachPressureByHex.get(aiMaster.posicion) ?? 0);

    // 10a) Escape defensivo si está acorralado / en peligro
    if (
      (aiMaster.hpActual <= aiMaster.hpMax * 0.5 || assessment.isAiMasterInLethalDanger) &&
      currentThreat > 0
    ) {
      const safeAllies = aiMinions
        .filter((am) => {
          const allyThreat =
            (assessment.threatByHex.get(am.posicion) ?? 0) +
            (assessment.approachPressureByHex.get(am.posicion) ?? 0);
          return allyThreat < currentThreat * 0.4;
        })
        .sort((a, b) => {
          const thA = assessment.threatByHex.get(a.posicion) ?? 0;
          const thB = assessment.threatByHex.get(b.posicion) ?? 0;
          return thA - thB || getHexDistance(b.posicion, playerMaster.posicion) - getHexDistance(a.posicion, playerMaster.posicion);
        });

      if (safeAllies[0]) {
        const swapAlly = safeAllies[0];
        let escScore = 110 + (assessment.isAiMasterInLethalDanger ? 105 : 0);
        if (swapAlly.esAscendido) escScore -= 25;
        candidates.push({
          spellId: 'transposicion',
          cost: 3,
          score: escScore,
          swapAllyId: swapAlly.id,
          reason: `Escape táctico intercambiando con ${swapAlly.nombre}`,
        });
      }
    }

    // 10b) Transposición ofensiva: si el Soberano jugador está muy herido y un aliado avanzado acerca a distancia de Rayo/asalto
    if (
      (tactic === 'AGGRESSIVE_ASSASSIN' || assessment.isPlayerMasterExposed) &&
      aiMana >= 5 &&
      aiSpells.includes('rayo') &&
      distMasters > 3 &&
      playerMaster.hpActual <= 6
    ) {
      const forwardAlly = aiMinions
        .filter(
          (am) =>
            getHexDistance(am.posicion, playerMaster.posicion) <= 3 &&
            (assessment.threatByHex.get(am.posicion) ?? 0) < aiMaster.hpActual
        )
        .sort(
          (a, b) =>
            getHexDistance(a.posicion, playerMaster.posicion) -
            getHexDistance(b.posicion, playerMaster.posicion)
        )[0];

      if (forwardAlly) {
        candidates.push({
          spellId: 'transposicion',
          cost: 3,
          score: 145,
          swapAllyId: forwardAlly.id,
          reason: `Avance ofensivo con Transposición para poner a tiro al Soberano rival`,
        });
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}

/**
 * Capa 3: Puntuación táctica de casillas de invocación hexagonal.
 * Anticipa efectos de entrada de Titanes (Tormenta #4 AoE, Devorador #3),
 * bloqueos de pantalla defensiva, control de runas y dispersión contra área de fila.
 */
export function scoreAiSummonHex(
  hexId: number,
  unitsSnapshot: UnitData[],
  assessment: AiBoardAssessment,
  options: {
    titanId?: number;
    specialRunes?: SpecialHexRune[];
    hasGlacialAura?: boolean;
    unitHp?: number;
  } = {}
): number {
  const { titanId, specialRunes = [], hasGlacialAura = false, unitHp = 8 } = options;
  const playerUnits = unitsSnapshot.filter((u) => u.dueño === 1);
  const aiUnits = unitsSnapshot.filter((u) => u.dueño === 2);
  const aiMaster = assessment.aiMaster;
  const playerMaster = assessment.playerMaster;

  let score = 0;

  // Progreso hacia el Soberano o foco objetivo
  if (playerMaster) {
    const dMaster = getHexDistance(hexId, playerMaster.posicion);
    score += Math.max(0, 12 - dMaster) * (assessment.posture === 'AGGRESSIVE' || assessment.posture === 'LETHAL_PUSH' ? 8 : 5);
  }

  // Pantalla defensiva frente a amenazas próximas al Soberano IA
  if (assessment.screenHexSet.has(hexId)) {
    const screenWeight =
      assessment.posture === 'DESPERATE_ESCAPE' || assessment.posture === 'DEFENSIVE_SCREEN'
        ? 45
        : 22;
    score += screenWeight;
  }

  // Sinergia específica de entrada de Titanes
  if (titanId === 4) {
    // Titán de la Tormenta: daña y congela a TODAS las unidades J1 adyacentes
    const adjacentEnemies = playerUnits.filter((u) => getHexDistance(hexId, u.posicion) === 1);
    adjacentEnemies.forEach((enemy) => {
      score += 48 + enemy.nivel * 10 + (enemy.esMaestra ? 45 : 0);
    });
  } else if (titanId === 3) {
    // Devorador de Sombras: golpea al enemigo más cercano (-2 HP directo)
    if (playerUnits.length > 0) {
      const nearest = [...playerUnits].sort(
        (a, b) => getHexDistance(hexId, a.posicion) - getHexDistance(hexId, b.posicion)
      )[0];
      if (nearest) {
        if (nearest.hpActual <= 2 && getUnitShieldCharges(nearest) === 0) {
          score += 60;
        } else if (nearest.esMaestra && getUnitShieldCharges(nearest) === 0) {
          score += 35;
        }
      }
    }
  }

  // Sinergia de Aura Glacial (-2 ATK a rivales adyacentes)
  if (hasGlacialAura) {
    const adjEnemies = playerUnits.filter((u) => getHexDistance(hexId, u.posicion) === 1);
    score += adjEnemies.length * 24;
  }

  // Valor por captura de Runas Especiales
  const rune = specialRunes.find((r) => r.hexId === hexId);
  if (rune) {
    if (rune.type === 'MANA') score += 32;
    else if (rune.type === 'LAVA' && unitHp >= 7) score += 22;
    else if (rune.type === 'HEAL') score += 12; // bloquea curación al rival
  }

  // Evitar alinearse innecesariamente en la misma fila que aiMaster (vulnerabilidad a Ira de Ra)
  const hexRow = HEX_MAP[hexId]?.r;
  if (aiMaster && hexRow !== undefined && HEX_MAP[aiMaster.posicion]?.r === hexRow) {
    const sameRowAllies = aiUnits.filter((u) => HEX_MAP[u.posicion]?.r === hexRow).length;
    if (sameRowAllies >= 2) score -= 14;
  }

  // Preferencia suave por centro táctico en tablero hexagonal (menos encerrado que bordes)
  const coord = HEX_MAP[hexId];
  if (coord) {
    const distFromCenter = (Math.abs(coord.q) + Math.abs(coord.q + coord.r) + Math.abs(coord.r)) / 2;
    score += Math.max(0, 4 - distFromCenter) * 2.5;
  }

  return score;
}

/**
 * Ejecuta BFS multi-origen desde todas las casillas adyacentes válidas a `targetEnemy`
 * sobre el grafo de hexágonos transitables (evitando obstáculos, unidades y campo de Gravedad).
 */
function findShortestBfsMoveToEnemy(
  aiU: UnitData,
  targetEnemy: UnitData,
  unitsSnapshot: UnitData[],
  validMoves: number[],
  validMovesSet: Set<number>
): BfsMoveResult | null {
  const currentPos = aiU.posicion;
  const { maxRange, canJumpOverUnits } = getUnitMovementProfile(aiU);

  const rivalGravityMasters = unitsSnapshot.filter(
    (u) => u.dueño !== aiU.dueño && u.esMaestra && (u.gravityTurns || 0) > 0
  );
  const isBlockedByGravity = (hexId: number) =>
    rivalGravityMasters.some((gm) => getHexDistance(gm.posicion, hexId) === 1);

  const occupiedOtherSet = new Set<number>();
  for (const u of unitsSnapshot) {
    if (u.posicion !== currentPos) {
      occupiedOtherSet.add(u.posicion);
    }
  }

  const goalHexes = ALL_HEX_IDS.filter(
    (hexId) =>
      getHexDistance(hexId, targetEnemy.posicion) === 1 &&
      !occupiedOtherSet.has(hexId) &&
      !isBlockedByGravity(hexId)
  );

  if (goalHexes.length === 0) {
    return null;
  }

  const distMap = new Map<number, number>();
  const queue: number[] = [];

  for (const g of goalHexes) {
    distMap.set(g, 0);
    queue.push(g);
  }

  let head = 0;
  while (head < queue.length) {
    const node = queue[head++];
    const nextDist = (distMap.get(node) ?? 0) + 1;

    for (const prevHex of ALL_HEX_IDS) {
      if (distMap.has(prevHex)) continue;
      const hexStepDist = getHexDistance(node, prevHex);
      if (canJumpOverUnits) {
        if (hexStepDist < 1 || hexStepDist > maxRange) continue;
      } else {
        if (hexStepDist !== 1) continue;
      }

      if (prevHex !== currentPos) {
        if (occupiedOtherSet.has(prevHex) || isBlockedByGravity(prevHex)) continue;
      }

      distMap.set(prevHex, nextDist);
      queue.push(prevHex);
    }
  }

  const originDist = distMap.get(currentPos);
  const candidateMoves = validMoves.filter((m) => {
    const d = distMap.get(m);
    if (d === undefined) return false;
    if (originDist !== undefined && d >= originDist) return false;
    return validMovesSet.has(m);
  });

  if (candidateMoves.length === 0) {
    return null;
  }

  candidateMoves.sort((a, b) => {
    const distDiff = (distMap.get(a) ?? Infinity) - (distMap.get(b) ?? Infinity);
    if (distDiff !== 0) return distDiff;
    const directDiff =
      getHexDistance(a, targetEnemy.posicion) - getHexDistance(b, targetEnemy.posicion);
    if (directDiff !== 0) return directDiff;
    return getHexDistance(currentPos, b) - getHexDistance(currentPos, a);
  });

  const bestHex = candidateMoves[0];
  const remainingSteps = distMap.get(bestHex) ?? Infinity;
  const turnsEstimate = canJumpOverUnits
    ? remainingSteps === 0
      ? 1
      : 1 + remainingSteps
    : 1 + Math.ceil(remainingSteps / Math.max(1, maxRange));

  return {
    bestHex,
    remainingSteps,
    turnsEstimate,
  };
}

/**
 * Capa 4: Planificador táctico contextual por unidad.
 * Evalúa ataques con sinergia de ruptura de escudo, supervivencia del Soberano,
 * rutas BFS anti-oscilación, pantallas hexagonales, flanqueo y control de runas.
 */
export function planAiUnitAction(
  aiU: UnitData,
  unitsSnapshot: UnitData[],
  context: AiPlanningContext = {}
): AiUnitActionPlan {
  const currentPos = aiU.posicion;
  const tactic = context.tactic || 'BALANCED';
  const cityTimeOfDay = context.cityTimeOfDay ?? 0;
  const specialRunes = context.specialRunes || [];
  const assessment =
    context.assessment ||
    assessAiBoardSituation(
      unitsSnapshot,
      tactic,
      cityTimeOfDay,
      specialRunes,
      context.aiMana ?? 0,
      context.aiSpells ?? []
    );

  const playerUnits = unitsSnapshot.filter((u) => u.dueño === 1);
  if (playerUnits.length === 0) {
    return { type: 'PASS', score: 0 };
  }

  const aiUnits = unitsSnapshot.filter((u) => u.dueño === 2);
  const readyAlliesCount = aiUnits.filter(
    (u) => u.id !== aiU.id && !u.yaSeMovio && !u.isFrozen
  ).length;
  const validMoves = computeReachableMoveHexes(aiU, unitsSnapshot);
  const validMovesSet = new Set(validMoves);

  // 1. Evaluar todos los ataques cuerpo a cuerpo adyacentes (dist === 1)
  const adjacentEnemies = playerUnits.filter(
    (u) => getHexDistance(currentPos, u.posicion) === 1
  );

  let bestAttackPlan: AiUnitActionPlan | null = null;
  if (adjacentEnemies.length > 0) {
    const scoredAttacks = adjacentEnemies.map((enemy) => {
      const calc = calculateAttackDamagePreview(aiU, enemy, cityTimeOfDay, 0, unitsSnapshot);
      const rev = calc.remainingHp <= 0 ? resolveUnitDefeatResurrection(enemy) : null;
      const cleanKill = calc.remainingHp <= 0 && !rev;

      let atkScore = 0;
      let role: AiUnitRole = 'FLANKER';

      if (enemy.esMaestra) {
        if (cleanKill) {
          atkScore = 10000;
          role = 'LETHAL_FINISHER';
        } else if (calc.isMasterShieldFullBlock) {
          // Romper el escudo de la Maestra rival vale mucho SI hay otro atacante listo o hechizo;
          // pero si la unidad atacante tiene muchísimo daño y hay un aliado más débil listo, preferir romper con el débil.
          const weakerReadyAllyAdjacent = aiUnits.some(
            (ally) =>
              ally.id !== aiU.id &&
              !ally.yaSeMovio &&
              !ally.isFrozen &&
              getHexDistance(ally.posicion, enemy.posicion) === 1 &&
              ally.daño < aiU.daño
          );
          atkScore = weakerReadyAllyAdjacent ? 65 : 155 + readyAlliesCount * 35;
          role = 'SHIELD_BREAKER';
        } else {
          atkScore =
            180 +
            calc.totalEstimatedDamage * 18 +
            (enemy.hpActual <= 10 ? 55 : 0) +
            (tactic === 'AGGRESSIVE_ASSASSIN' ? 30 : 0);
          role = 'LETHAL_FINISHER';
        }
      } else {
        // Esbirro enemigo
        const threatToAiMaster = assessment.aiMaster
          ? Math.max(0, 4 - getHexDistance(enemy.posicion, assessment.aiMaster.posicion))
          : 0;
        atkScore =
          70 +
          calc.totalEstimatedDamage * 12 +
          enemy.nivel * 11 +
          threatToAiMaster * 22 +
          (enemy.esAscendido ? 42 : 0) +
          (calc.shieldBrokenDefender ? 28 : 0) +
          (calc.defenderFrozen ? 24 : 0) +
          (cleanKill ? 85 + enemy.daño * 8 : 0);

        // Pequeño incentivo de no desperdiciar enorme daño si sobremata por mucho y otro esbirro amenaza
        if (cleanKill && calc.totalEstimatedDamage > enemy.hpActual + 5) {
          atkScore -= 12;
        }
      }

      atkScore += calc.vampiricHealAmount * 10;
      if (calc.hasChainLightning && !calc.isMasterShieldFullBlock) atkScore += 32;

      return { enemy, atkScore, cleanKill, role };
    });

    scoredAttacks.sort((a, b) => b.atkScore - a.atkScore);
    const topAtk = scoredAttacks[0];
    bestAttackPlan = {
      type: 'ATTACK',
      targetUnit: topAtk.enemy,
      score: topAtk.atkScore,
      role: topAtk.role,
    };

    // Si es remate letal inmediato, devolver de inmediato
    if (topAtk.atkScore >= 9000) {
      return bestAttackPlan;
    }

    // Si es la Pieza Maestra IA y está en peligro mortal sin poder asegurar una baja salvadora,
    // considerar retirada estratégica si existe una casilla claramente más segura.
    const shouldConsiderRetreat =
      aiU.esMaestra &&
      assessment.isAiMasterInLethalDanger &&
      !topAtk.cleanKill &&
      validMoves.length > 0;

    if (!shouldConsiderRetreat) {
      // Para unidades estándar o Maestra sana, atacar al objetivo mejor puntuado
      return bestAttackPlan;
    }
  }

  // 2. Evaluar retirada defensiva de Soberano herido si está bajo amenaza letal
  if (aiU.esMaestra && validMoves.length > 0 && assessment.posture === 'DESPERATE_ESCAPE') {
    const currentRisk =
      (assessment.threatByHex.get(currentPos) ?? 0) +
      (assessment.approachPressureByHex.get(currentPos) ?? 0) * 0.5;

    let bestEscapeHex: number | null = null;
    let bestEscapeScore = -Infinity;

    for (const moveHex of validMoves) {
      const moveRisk =
        (assessment.threatByHex.get(moveHex) ?? 0) +
        (assessment.approachPressureByHex.get(moveHex) ?? 0) * 0.5;
      if (moveRisk >= currentRisk) continue;

      let escScore = (currentRisk - moveRisk) * 28;
      // Mantener distancia <= 3 del rival si tiene Relámpago y maná, pero priorizando supervivencia
      if (
        assessment.playerMaster &&
        (context.aiSpells || []).includes('rayo') &&
        (context.aiMana ?? 0) >= 2 &&
        getHexDistance(moveHex, assessment.playerMaster.posicion) <= 3
      ) {
        escScore += 16;
      }
      // Acercarse a guardianes aliados
      const adjacentAllies = aiUnits.filter(
        (au) => au.id !== aiU.id && getHexDistance(au.posicion, moveHex) === 1
      ).length;
      escScore += adjacentAllies * 14;

      const rune = specialRunes.find((r) => r.hexId === moveHex);
      if (rune?.type === 'HEAL') escScore += 28;
      if (rune?.type === 'MANA') escScore += 18;

      if (escScore > bestEscapeScore) {
        bestEscapeScore = escScore;
        bestEscapeHex = moveHex;
      }
    }

    if (bestEscapeHex !== null && bestEscapeScore > (bestAttackPlan?.score ?? 0) * 0.35) {
      return {
        type: 'MOVE',
        bestMoveHex: bestEscapeHex,
        score: 260 + bestEscapeScore,
        role: 'RETREAT_KITE',
      };
    }

    if (bestAttackPlan) {
      return bestAttackPlan;
    }
  }

  if (bestAttackPlan) {
    return bestAttackPlan;
  }

  // 3. No hay enemigos adyacentes (o no se atacó): evaluar movimiento táctico multi-capa
  if (validMoves.length === 0) {
    return { type: 'PASS', score: 0 };
  }

  const aiMaster = assessment.aiMaster;
  const playerMaster = assessment.playerMaster;
  const unitOrbs = aiU.equippedOrbs || aiU.orbs || [];
  const unitHasGlacial = hasGlacialAuraOrb(unitOrbs);

  // Calcular mejores rutas BFS reales hacia cada enemigo alcanzable
  const bfsPaths = new Map<string, BfsMoveResult>();
  for (const enemy of playerUnits) {
    const res = findShortestBfsMoveToEnemy(aiU, enemy, unitsSnapshot, validMoves, validMovesSet);
    if (res) {
      bfsPaths.set(enemy.id, res);
    }
  }

  // Determinar qué casillas de `validMoves` contribuyen a acercar al mejor objetivo BFS
  const moveScores = new Map<number, { score: number; role: AiUnitRole }>();

  for (const hexId of validMoves) {
    let score = 0;
    let role: AiUnitRole = 'FLANKER';

    // 3a) Progreso real BFS hacia enemigos prioritarios
    let bestTargetGain = -Infinity;
    for (const enemy of playerUnits) {
      const bfs = bfsPaths.get(enemy.id);
      if (bfs && bfs.bestHex === hexId) {
        const reachesNow = bfs.remainingSteps === 0;
        let targetGain = Math.max(0, 14 - bfs.turnsEstimate * 4) * 10;

        if (enemy.esMaestra) {
          targetGain += reachesNow ? 145 : 70;
          if (assessment.posture === 'LETHAL_PUSH' || assessment.posture === 'AGGRESSIVE') {
            targetGain += 45;
          }
        } else if (enemy.id === assessment.recommendedFocusTargetId) {
          targetGain += reachesNow ? 95 : 42;
        } else {
          targetGain += reachesNow ? 65 : 22;
        }

        if (targetGain > bestTargetGain) {
          bestTargetGain = targetGain;
        }
      } else {
        // Evaluar también reducción de distancia directa hacia objetivos clave (para flanqueo alternativo)
        const curD = getHexDistance(currentPos, enemy.posicion);
        const newD = getHexDistance(hexId, enemy.posicion);
        if (newD < curD) {
          const fallbackGain =
            (enemy.esMaestra ? 28 : enemy.id === assessment.recommendedFocusTargetId ? 20 : 12) +
            (newD === 1 ? 35 : 0);
          if (fallbackGain > bestTargetGain) {
            bestTargetGain = fallbackGain;
          }
        }
      }
    }
    if (bestTargetGain > -Infinity) {
      score += bestTargetGain;
    }

    // 3b) Rol de Pantalla Defensiva: si la Maestra IA está presionada, cubrir hexágonos de pantalla
    if (
      !aiU.esMaestra &&
      assessment.screenHexSet.has(hexId) &&
      (assessment.posture === 'DEFENSIVE_SCREEN' ||
        assessment.posture === 'DESPERATE_ESCAPE' ||
        tactic === 'DEFENSIVE_TANK')
    ) {
      const screenBonus = assessment.isAiMasterInLethalDanger ? 95 : 58;
      score += screenBonus;
      role = 'SCREEN_DEFENDER';
    }

    // 3c) Sinergia de Aura Glacial (-2 ATK a rivales adyacentes) y presión adyacente para futuro Juicio
    const enemiesAdjacentToHex = playerUnits.filter(
      (e) => getHexDistance(hexId, e.posicion) === 1
    );
    if (enemiesAdjacentToHex.length > 0) {
      if (unitHasGlacial) {
        score += enemiesAdjacentToHex.length * 26;
      }
      if ((context.aiSpells || []).includes('juicio') && (context.aiMana ?? 0) >= 4) {
        const hasJuicioVictim = enemiesAdjacentToHex.some((e) => !e.esMaestra && e.nivel >= 3);
        if (hasJuicioVictim) {
          score += 55;
        }
      }
    }

    // 3d) Control de Runas Especiales
    const rune = specialRunes.find((r) => r.hexId === hexId);
    if (rune) {
      if (rune.type === 'MANA') {
        const needMana = (context.aiMana ?? 0) < 5 ? 48 : 24;
        score += needMana;
        role = 'RUNE_CAPTURER';
      } else if (rune.type === 'HEAL' && aiU.hpActual <= aiU.hpMax * 0.72) {
        score += 52;
        role = 'RUNE_CAPTURER';
      } else if (rune.type === 'LAVA' && aiU.hpActual >= 6 && !aiU.esMaestra) {
        score += 24;
      }
    }

    // 3e) Seguridad / Exposición ante amenazas inmediatas (especialmente para la Maestra IA)
    const hexImmediateThreat = assessment.threatByHex.get(hexId) ?? 0;
    if (aiU.esMaestra) {
      if (hexImmediateThreat >= aiU.hpActual && getUnitShieldCharges(aiU) === 0) {
        score -= 220; // Nunca caminar voluntariamente hacia muerte segura de la Maestra
      } else if (hexImmediateThreat > 0) {
        score -= hexImmediateThreat * 8;
      }
      // Mantener rango de Relámpago si el Soberano rival es objetivo y estamos saludables
      if (
        playerMaster &&
        (context.aiSpells || []).includes('rayo') &&
        getHexDistance(hexId, playerMaster.posicion) <= 3 &&
        aiU.hpActual > aiU.hpMax * 0.55
      ) {
        score += 22;
      }
    } else if (hexImmediateThreat >= aiU.hpActual && !aiU.esAscendido && enemiesAdjacentToHex.length === 0) {
      // Evitar regalar un esbirro sin presionar a nadie
      score -= 18;
    }

    // 3f) Disciplina de formación hexagonal: evitar apelotonamiento en la misma fila de la Maestra IA
    if (aiMaster && !aiU.esMaestra) {
      const myRow = HEX_MAP[hexId]?.r;
      const aiMasterRow = HEX_MAP[aiMaster.posicion]?.r;
      if (myRow !== undefined && myRow === aiMasterRow) {
        score -= 8;
      }
    }

    moveScores.set(hexId, { score, role });
  }

  // Filtrar movimientos que realmente aportan valor positivo (sin oscilar sin sentido)
  const rankedMoves = [...validMoves].sort((a, b) => {
    const sA = moveScores.get(a)?.score ?? -Infinity;
    const sB = moveScores.get(b)?.score ?? -Infinity;
    return sB - sA;
  });

  const bestMoveHex = rankedMoves[0];
  const bestMoveMeta = moveScores.get(bestMoveHex);
  if (bestMoveHex !== undefined && bestMoveMeta && bestMoveMeta.score > 0) {
    return {
      type: 'MOVE',
      bestMoveHex,
      score: bestMoveMeta.score,
      role: bestMoveMeta.role,
    };
  }

  // Fallback si todos los enemigos están completamente rodeados y ningún hex puntuó positivo:
  const fallbackTargets = [...playerUnits].sort((a, b) => {
    const aGravity = a.esMaestra && (a.gravityTurns || 0) > 0;
    const bGravity = b.esMaestra && (b.gravityTurns || 0) > 0;
    if (aGravity !== bGravity) return aGravity ? 1 : -1;
    return getHexDistance(currentPos, a.posicion) - getHexDistance(currentPos, b.posicion);
  });

  for (const fallbackTarget of fallbackTargets) {
    const currentDist = getHexDistance(currentPos, fallbackTarget.posicion);
    const closerMoves = validMoves.filter(
      (m) => getHexDistance(m, fallbackTarget.posicion) < currentDist
    );
    if (closerMoves.length > 0) {
      closerMoves.sort(
        (a, b) =>
          getHexDistance(a, fallbackTarget.posicion) -
            getHexDistance(b, fallbackTarget.posicion) ||
          getHexDistance(currentPos, b) - getHexDistance(currentPos, a)
      );
      return {
        type: 'MOVE',
        bestMoveHex: closerMoves[0],
        score: 10,
        role: 'FLANKER',
      };
    }
  }

  return { type: 'PASS', score: 0 };
}

/**
 * Selecciona de forma coordinada qué unidad aliada de la IA debe actuar a continuación
 * y su plan óptimo (p.ej. remate letal primero, rompe-escudos antes que golpe pesado,
 * despejar cuellos de botella antes de avanzar retaguardia).
 */
export function selectNextAiUnitAndPlan(
  readyAiUnits: UnitData[],
  unitsSnapshot: UnitData[],
  context: AiPlanningContext = {}
): { unit: UnitData; plan: AiUnitActionPlan } | null {
  if (readyAiUnits.length === 0) return null;

  const tactic = context.tactic || 'BALANCED';
  const cityTimeOfDay = context.cityTimeOfDay ?? 0;
  const specialRunes = context.specialRunes || [];
  const assessment =
    context.assessment ||
    assessAiBoardSituation(
      unitsSnapshot,
      tactic,
      cityTimeOfDay,
      specialRunes,
      context.aiMana ?? 0,
      context.aiSpells ?? []
    );

  const enrichedContext: AiPlanningContext = {
    ...context,
    assessment,
  };

  let bestChoice: { unit: UnitData; plan: AiUnitActionPlan; priority: number } | null = null;

  for (const unit of readyAiUnits) {
    const plan = planAiUnitAction(unit, unitsSnapshot, enrichedContext);
    let priority = plan.score ?? 0;

    if (plan.type === 'ATTACK') {
      priority += 500;
      if (plan.role === 'LETHAL_FINISHER') priority += 400;
      else if (plan.role === 'SHIELD_BREAKER') {
        // Si hay otro aliado listo adyacente al mismo objetivo, el de menor ATK rompe el escudo primero
        priority += Math.max(0, 320 - unit.daño * 12);
      }
    } else if (plan.type === 'MOVE') {
      if (plan.role === 'RETREAT_KITE') priority += 420;
      else if (plan.role === 'SCREEN_DEFENDER') priority += 200;
      else priority += 120;
      // Desatascar vanguardia antes que retaguardia: las unidades más cercanas al frente mueven antes
      if (assessment.playerMaster) {
        const dist = getHexDistance(unit.posicion, assessment.playerMaster.posicion);
        priority += Math.max(0, 10 - dist) * 4;
      }
    } else {
      priority = -100;
    }

    if (!bestChoice || priority > bestChoice.priority) {
      bestChoice = { unit, plan, priority };
    }
  }

  return bestChoice ? { unit: bestChoice.unit, plan: bestChoice.plan } : null;
}
