import { Orb, UnitData } from './types';
import { getHexDistance, HEX_MAP } from './hexGrid';
import { getUnitSovereignPassives } from './sovereignPassives';

const matchesOrb = (o: Orb, templateId: string, nameFragment?: string): boolean =>
  o.id === templateId ||
  o.templateId === templateId ||
  Boolean(nameFragment && (o.name || '').toLowerCase().includes(nameFragment));

export function hasIronGuardOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c1_escudo', 'guardia férrea'));
}

export function hasGlacialAuraOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c2_glaciar', 'glacial cero'));
}

export function hasChainLightningOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c2_voltio', 'chispa cósmica'));
}

export function hasCadetManaOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c3_cadete', 'entrenamiento básico'));
}

export function hasSerenityRegenOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c3_luz_guia', 'luz serena'));
}

export function hasShadowResurrectionOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => matchesOrb(o, 'orb_c4_trono_eterno', 'corona del abismo'));
}

export function resolveUnitDefeatResurrection(
  unit: Pick<UnitData, 'esMaestra' | 'esAscendido' | 'ascendidoTipo' | 'hasResurrected' | 'equippedOrbs' | 'orbs'>
): { reviveHp: number; kind: 'PHOENIX' | 'SHADOW_ORB' } | null {
  if (unit.hasResurrected) return null;
  if (!unit.esMaestra && unit.esAscendido && unit.ascendidoTipo === 5) {
    return { reviveHp: 10, kind: 'PHOENIX' };
  }
  const unitOrbs = unit.equippedOrbs || unit.orbs || [];
  if (hasShadowResurrectionOrb(unitOrbs)) {
    return { reviveHp: 1, kind: 'SHADOW_ORB' };
  }
  return null;
}

export function hasExtraMoveOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some((o) => {
    const eff = (o.effect || '').toLowerCase();
    return (
      o.id === 'o3' ||
      o.templateId === 'o3' ||
      o.id === 'recipe_orb_rayo_arcano' ||
      o.templateId === 'recipe_orb_rayo_arcano' ||
      o.element === 'Rayo' ||
      o.id === 'o_v1' ||
      o.templateId === 'o_v1' ||
      o.id === 'orb_c3_viento_puro' ||
      o.templateId === 'orb_c3_viento_puro' ||
      o.id === 'o_r3' ||
      o.templateId === 'o_r3' ||
      eff.includes('+1 movimiento') ||
      eff.includes('+1 casilla') ||
      eff.includes('+1 movilidad')
    );
  });
}

export function hasWindJumpOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some(
    (o) => o.id === 'o5' || o.templateId === 'o5' || o.element === 'Viento'
  );
}

export function getUnitMovementProfile(
  unit: Pick<UnitData, 'esMaestra' | 'esAscendido' | 'nivel' | 'masterTitle' | 'haloColor' | 'equippedOrbs' | 'orbs'>
): {
  maxRange: number;
  canJumpOverUnits: boolean;
} {
  const unitOrbs = unit.equippedOrbs || unit.orbs || [];
  const sovPassives = unit.esMaestra ? getUnitSovereignPassives(unit) : null;
  const baseRange = unit.esMaestra
    ? 1 + (sovPassives?.masterExtraMove || 0)
    : unit.nivel >= 4
    ? 2
    : 1;
  const maxRange = baseRange + (hasExtraMoveOrb(unitOrbs) ? 1 : 0);
  const canJumpOverUnits = Boolean(unit.esAscendido || hasWindJumpOrb(unitOrbs));
  return { maxRange, canJumpOverUnits };
}

export function computeReachableMoveHexes(
  unit: UnitData,
  unitsSnapshot: UnitData[]
): number[] {
  const { maxRange, canJumpOverUnits } = getUnitMovementProfile(unit);
  const rivalGravityMasters = unitsSnapshot.filter(
    (u) => u.dueño !== unit.dueño && u.esMaestra && (u.gravityTurns || 0) > 0
  );
  const isHexBlockedByRivalGravity = (hexId: number) =>
    rivalGravityMasters.some((gm) => getHexDistance(gm.posicion, hexId) === 1);

  const occupiedSet = new Set<number>(unitsSnapshot.map((u) => u.posicion));
  const allHexIds = Object.keys(HEX_MAP).map((k) => parseInt(k, 10));
  const moves: number[] = [];

  if (canJumpOverUnits) {
    allHexIds.forEach((id) => {
      const dist = getHexDistance(unit.posicion, id);
      if (dist >= 1 && dist <= maxRange && !occupiedSet.has(id) && !isHexBlockedByRivalGravity(id)) {
        moves.push(id);
      }
    });
    return moves;
  }

  const visited = new Set<number>([unit.posicion]);
  let frontier: number[] = [unit.posicion];

  for (let step = 1; step <= maxRange; step++) {
    const nextFrontier: number[] = [];
    allHexIds.forEach((id) => {
      if (visited.has(id) || occupiedSet.has(id) || isHexBlockedByRivalGravity(id)) return;
      const isReachableFromFrontier = frontier.some((prevHex) => getHexDistance(prevHex, id) === 1);
      if (isReachableFromFrontier) {
        visited.add(id);
        moves.push(id);
        nextFrontier.push(id);
      }
    });
    frontier = nextFrontier;
    if (frontier.length === 0) break;
  }

  return moves;
}

export function hasShieldOrb(orbs?: Orb[]): boolean {
  if (!orbs || orbs.length === 0) return false;
  return orbs.some(
    (o) =>
      o.id === 'o9' ||
      o.templateId === 'o9' ||
      o.id === 'orb_c1_escudo' ||
      o.templateId === 'orb_c1_escudo' ||
      o.id === 'recipe_orb_escudo_titan' ||
      o.templateId === 'recipe_orb_escudo_titan' ||
      o.element === 'Metal' ||
      Boolean(o.effect && o.effect.toLowerCase().includes('escudo'))
  );
}

export interface AttackDamageCalculationResult {
  baseAttack: number;
  effectiveDmg: number;
  extraOrbDamage: number;
  weatherTacticalBonus: number;
  lavaDamageBonus: number;
  glacialAuraPenalty: number;
  amethystAuraPenalty: number;
  ironGuardReduction: number;
  sovereignDmgReduction: number;
  shieldReduction: number;
  shieldNote: string;
  shieldBrokenDefender: boolean;
  isMasterShieldFullBlock: boolean;
  fireResidualDmg: number;
  poisonDmg: number;
  totalEstimatedDamage: number;
  remainingHp: number;
  willFall: boolean;
  isPhoenixWillResurrect?: boolean;
  resurrectionKind?: 'PHOENIX' | 'SHADOW_ORB' | null;
  resurrectionHp?: number;
  hasVampiric: boolean;
  masterVampHeal: number;
  hasFrost: boolean;
  defenderFrozen: boolean;
  hasFire: boolean;
  masterFireBurn: number;
  hasPoison: boolean;
  hasLightning: boolean;
  hasChainLightning: boolean;
  hasSolarLight: boolean;
  hasCosmic: boolean;
  hasSingularity: boolean;
  vampiricHealAmount: number;
}

/**
 * Función centralizada y canónica para calcular el daño de ataque cuerpo a cuerpo
 * en armonía estricta entre executeMeleeAttack, combatStateMachine.ts,
 * la tarjeta lateral (CombatArenaView.tsx) y el arco / indicador 3D (Game.tsx).
 */
export function calculateAttackDamagePreview(
  attacker: UnitData,
  defender: UnitData,
  cityTimeOfDay: 0 | 1 | 2 = 0,
  extraBonusDamage: number = 0,
  unitsSnapshot?: UnitData[]
): AttackDamageCalculationResult {
  const attackerOrbs = attacker.equippedOrbs || attacker.orbs || [];
  const defenderOrbs = defender.equippedOrbs || defender.orbs || [];

  const hasVampiric = attackerOrbs.some(
    (o) =>
      matchesOrb(o, 'o4') ||
      matchesOrb(o, 'orb_c4_vampiro', 'sangre abisal') ||
      matchesOrb(o, 'orb_c4_trono_eterno', 'corona del abismo') ||
      o.element === 'Oscuro' ||
      (o.effect && o.effect.includes('Roba')) ||
      (o.effect && o.effect.includes('Robo'))
  );
  const hasFrost = attackerOrbs.some(
    (o) => matchesOrb(o, 'o2') || matchesOrb(o, 'orb_c2_glaciar', 'glacial cero') || o.element === 'Hielo'
  );
  const hasFire = attackerOrbs.some(
    (o) => matchesOrb(o, 'o1') || matchesOrb(o, 'orb_c2_ignis', 'fuego vivo') || o.element === 'Fuego'
  );
  const hasPoison = attackerOrbs.some(
    (o) => matchesOrb(o, 'o7') || o.element === 'Veneno'
  );
  const hasLightning = attackerOrbs.some(
    (o) =>
      matchesOrb(o, 'o3') ||
      matchesOrb(o, 'recipe_orb_rayo_arcano', 'rayo arcano') ||
      matchesOrb(o, 'orb_c2_voltio', 'chispa cósmica') ||
      o.element === 'Rayo'
  );
  const hasChainLightning = hasChainLightningOrb(attackerOrbs);
  const hasSolarLight = attackerOrbs.some(
    (o) => matchesOrb(o, 'o8') || o.element === 'Luz'
  );
  const hasCosmic = attackerOrbs.some(
    (o) => matchesOrb(o, 'o10') || o.element === 'Cosmico'
  );
  const hasSingularity = attackerOrbs.some(
    (o) => matchesOrb(o, 'orb_c4_agujero_negro', 'singularidad gravitatoria')
  );

  let extraOrbDamage = 0;
  if (hasSolarLight) extraOrbDamage += 1;
  if (hasCosmic) extraOrbDamage += 2;
  if (hasSingularity) extraOrbDamage += 3;

  let weatherTacticalBonus = 0;
  if (cityTimeOfDay === 1 && hasFire) {
    weatherTacticalBonus += 1;
  } else if (cityTimeOfDay === 2 && (hasVampiric || hasFrost)) {
    weatherTacticalBonus += 1;
  }

  const attackerSovPassives = attacker.esMaestra ? getUnitSovereignPassives(attacker) : null;
  const defenderSovPassives = defender.esMaestra ? getUnitSovereignPassives(defender) : null;

  const glacialAuraPenalty =
    unitsSnapshot &&
    unitsSnapshot.some(
      (u) =>
        u.dueño !== attacker.dueño &&
        getHexDistance(attacker.posicion, u.posicion) === 1 &&
        hasGlacialAuraOrb(u.equippedOrbs || u.orbs)
    )
      ? 2
      : 0;

  const amethystAuraPenalty = unitsSnapshot
    ? unitsSnapshot.reduce((maxPen, u) => {
        if (
          u.dueño !== attacker.dueño &&
          u.esMaestra &&
          getHexDistance(attacker.posicion, u.posicion) === 1
        ) {
          const pen = getUnitSovereignPassives(u).adjacentEnemyAtkPenalty;
          return Math.max(maxPen, pen);
        }
        return maxPen;
      }, 0)
    : 0;

  const lavaDamageBonus = attacker.bonusDamageNextTurn || 0;
  const rawAttack =
    (attacker.daño || 1) +
    lavaDamageBonus +
    extraOrbDamage +
    weatherTacticalBonus +
    extraBonusDamage -
    glacialAuraPenalty -
    amethystAuraPenalty;
  const baseAttack = Math.max(1, rawAttack);

  let effectiveDmg = baseAttack;
  let shieldReduction = 0;
  let ironGuardReduction = 0;
  let sovereignDmgReduction = 0;
  let shieldNote = '';
  const shieldBrokenDefender = getUnitShieldCharges(defender) > 0;

  if (shieldBrokenDefender) {
    if (defender.esMaestra) {
      shieldReduction = effectiveDmg;
      effectiveDmg = 0;
      shieldNote = ' (Escudo: 0 Daño)';
    } else {
      shieldReduction = Math.min(4, effectiveDmg);
      effectiveDmg = Math.max(0, baseAttack - 4);
      shieldNote = ' (Escudo -4)';
    }
  }

  if (hasIronGuardOrb(defenderOrbs) && effectiveDmg > 0) {
    ironGuardReduction = 1;
    effectiveDmg = Math.max(0, effectiveDmg - 1);
    shieldNote = `${shieldNote} (Guardia -1)`;
  }

  const sovReduction = defenderSovPassives?.damageTakenReduction || 0;
  if (sovReduction > 0 && effectiveDmg > 0) {
    sovereignDmgReduction = Math.min(effectiveDmg, sovReduction);
    effectiveDmg = Math.max(0, effectiveDmg - sovereignDmgReduction);
    shieldNote = `${shieldNote} (Aura -${sovereignDmgReduction})`;
  }

  const isMasterShieldFullBlock = shieldBrokenDefender && defender.esMaestra && effectiveDmg === 0;
  const masterFireBurn = attackerSovPassives?.masterFireBurnOnAttack || 0;
  const fireResidualDmg =
    (hasFire || masterFireBurn > 0) && !isMasterShieldFullBlock
      ? (hasFire ? 1 : 0) + masterFireBurn
      : 0;
  const poisonDmg = hasPoison && !isMasterShieldFullBlock ? 1 : 0;
  const defenderFrozen = hasFrost && !isMasterShieldFullBlock;
  const totalEstimatedDamage = effectiveDmg + fireResidualDmg + poisonDmg;
  const remainingHp = Math.max(0, defender.hpActual - totalEstimatedDamage);
  const resurrectionInfo = remainingHp <= 0 ? resolveUnitDefeatResurrection(defender) : null;
  const isPhoenixWillResurrect = resurrectionInfo?.kind === 'PHOENIX';
  const willFall = remainingHp <= 0 && !resurrectionInfo;

  const vampiricHealBase = hasVampiric ? (cityTimeOfDay === 2 ? 3 : 2) : 0;
  const masterVampHeal = attackerSovPassives?.masterVampiricHealOnAttack || 0;
  const totalVampPotential = vampiricHealBase + masterVampHeal;
  const vampiricHealAmount =
    totalVampPotential > 0 && !isMasterShieldFullBlock && attacker.hpActual < attacker.hpMax
      ? Math.min(attacker.hpMax - attacker.hpActual, totalVampPotential)
      : 0;

  return {
    baseAttack,
    effectiveDmg,
    extraOrbDamage,
    weatherTacticalBonus,
    lavaDamageBonus,
    glacialAuraPenalty,
    amethystAuraPenalty,
    ironGuardReduction,
    sovereignDmgReduction,
    shieldReduction,
    shieldNote,
    shieldBrokenDefender,
    isMasterShieldFullBlock,
    fireResidualDmg,
    poisonDmg,
    totalEstimatedDamage,
    remainingHp,
    willFall,
    isPhoenixWillResurrect,
    resurrectionKind: resurrectionInfo?.kind ?? null,
    resurrectionHp: resurrectionInfo?.reviveHp,
    hasVampiric,
    masterVampHeal,
    hasFrost,
    defenderFrozen,
    hasFire,
    masterFireBurn,
    hasPoison,
    hasLightning,
    hasChainLightning,
    hasSolarLight,
    hasCosmic,
    hasSingularity,
    vampiricHealAmount,
  };
}

export interface SpellDamageResult {
  effectiveDmg: number;
  shieldBroken: boolean;
  remainingHp: number;
}

export function getUnitShieldCharges(unit: Pick<UnitData, 'hasShield' | 'shieldCharges'>): number {
  if (!unit.hasShield && !(unit.shieldCharges && unit.shieldCharges > 0)) return 0;
  return Math.max(1, unit.shieldCharges ?? 1);
}

export function consumeUnitShieldCharge(unit: Pick<UnitData, 'hasShield' | 'shieldCharges'>): {
  hasShield: boolean;
  shieldCharges: number;
} {
  const remaining = Math.max(0, getUnitShieldCharges(unit) - 1);
  return {
    hasShield: remaining > 0,
    shieldCharges: remaining,
  };
}

/**
 * Resolución canónica de daño de hechizos considerando el estado `hasShield`
 * (compartida entre hechizos del jugador y de la IA).
 * - En Pieza Maestra: el Escudo absorbe el 100% del daño del hechizo y se consume.
 * - En criaturas estándar: el Escudo absorbe hasta 4 puntos de daño y se consume.
 */
export function calculateSpellDamageWithShield(
  target: UnitData,
  rawDamage: number,
  spellDamageBonus: number = 0
): SpellDamageResult {
  const shieldBroken = getUnitShieldCharges(target) > 0;
  let effectiveDmg = Math.max(0, rawDamage + spellDamageBonus);

  if (shieldBroken) {
    effectiveDmg = target.esMaestra ? 0 : Math.max(0, effectiveDmg - 4);
  }
  if (effectiveDmg > 0 && hasIronGuardOrb(target.equippedOrbs || target.orbs)) {
    effectiveDmg = Math.max(0, effectiveDmg - 1);
  }
  const sovReduction = target.esMaestra ? getUnitSovereignPassives(target).damageTakenReduction : 0;
  if (effectiveDmg > 0 && sovReduction > 0) {
    effectiveDmg = Math.max(0, effectiveDmg - sovReduction);
  }

  const remainingHp = Math.max(0, target.hpActual - effectiveDmg);
  return {
    effectiveDmg,
    shieldBroken,
    remainingHp,
  };
}

/**
 * Resolución canónica del daño directo de entrada de Titanes (#3 y #4) y efectos directos (como Arco Voltaico):
 * - Considera y consume `hasShield` / `shieldCharges` (Maestra: 100% mitigado; Súbdito: -4 de daño).
 * - Aplica reducción pasiva del Orbe de la Guardia Férrea (-1).
 * - Respeta la resurrección única del Fénix Eterno (#5 -> 10 HP) y del Orbe Corona del Abismo (1 HP).
 */
export function calculateTitanEntryDirectDamageHp(
  target: Pick<
    UnitData,
    'hpActual' | 'esMaestra' | 'nivel' | 'masterTitle' | 'haloColor' | 'esAscendido' | 'ascendidoTipo' | 'hasResurrected' | 'hasShield' | 'shieldCharges' | 'equippedOrbs' | 'orbs'
  >,
  damage: number = 2
): {
  nextHp: number;
  effectiveDamage: number;
  shieldBroken: boolean;
  defeatedMinion: boolean;
  defeatedMaster: boolean;
  phoenixResurrected: boolean;
  shadowOrbResurrected: boolean;
} {
  const shieldBroken = getUnitShieldCharges(target) > 0;
  let effectiveDamage = Math.max(0, damage);
  if (shieldBroken) {
    effectiveDamage = target.esMaestra ? 0 : Math.max(0, effectiveDamage - 4);
  }
  if (effectiveDamage > 0 && hasIronGuardOrb(target.equippedOrbs || target.orbs)) {
    effectiveDamage = Math.max(0, effectiveDamage - 1);
  }
  const sovReduction = target.esMaestra ? getUnitSovereignPassives(target).damageTakenReduction : 0;
  if (effectiveDamage > 0 && sovReduction > 0) {
    effectiveDamage = Math.max(0, effectiveDamage - sovReduction);
  }
  const rawRemaining = Math.max(0, target.hpActual - effectiveDamage);
  const resurrection = rawRemaining <= 0 ? resolveUnitDefeatResurrection(target) : null;
  if (resurrection) {
    return {
      nextHp: resurrection.reviveHp,
      effectiveDamage,
      shieldBroken,
      defeatedMinion: false,
      defeatedMaster: false,
      phoenixResurrected: resurrection.kind === 'PHOENIX',
      shadowOrbResurrected: resurrection.kind === 'SHADOW_ORB',
    };
  }
  if (target.esMaestra) {
    return {
      nextHp: rawRemaining,
      effectiveDamage,
      shieldBroken,
      defeatedMinion: false,
      defeatedMaster: rawRemaining <= 0,
      phoenixResurrected: false,
      shadowOrbResurrected: false,
    };
  }
  return {
    nextHp: rawRemaining,
    effectiveDamage,
    shieldBroken,
    defeatedMinion: rawRemaining <= 0,
    defeatedMaster: false,
    phoenixResurrected: false,
    shadowOrbResurrected: false,
  };
}
