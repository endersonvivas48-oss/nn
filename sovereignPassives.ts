import { ColiseumDifficulty, UnitData } from './types';
import {
  AlleyOpponent,
  GladiatorDuelHandicap,
  TournamentContender,
} from './campaignData';

export interface SovereignPassiveStats {
  bonusHp: number;
  bonusAtk: number;
  startingManaBonus: number;
  startingShieldCharges: number;
  masterExtraMove: number;
  masterRegenPerTurn: number;
  masterFireBurnOnAttack: number;
  masterVampiricHealOnAttack: number;
  spellDamageBonus: number;
  adjacentEnemyAtkPenalty: number;
  damageTakenReduction: number;
  minionBonusHp: number;
  minionBonusAtk: number;
}

export interface MasterTitleDefinition {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
  icon: string;
  color: string;
  passiveName: string;
  flavor: string;
  unlockRequirement: string;
}

export interface MasterHaloDefinition {
  hex: string;
  label: string;
  bg: string;
  tier: 1 | 2 | 3;
  icon: string;
  passiveName: string;
  flavor: string;
  unlockRequirement: string;
}

export const EMPTY_SOVEREIGN_PASSIVES: SovereignPassiveStats = {
  bonusHp: 0,
  bonusAtk: 0,
  startingManaBonus: 0,
  startingShieldCharges: 0,
  masterExtraMove: 0,
  masterRegenPerTurn: 0,
  masterFireBurnOnAttack: 0,
  masterVampiricHealOnAttack: 0,
  spellDamageBonus: 0,
  adjacentEnemyAtkPenalty: 0,
  damageTakenReduction: 0,
  minionBonusHp: 0,
  minionBonusAtk: 0,
};

export const MASTER_TITLES_CATALOG: MasterTitleDefinition[] = [
  {
    id: 'title_guardian_callejuela',
    name: 'Guardián de la Callejuela',
    tier: 1,
    icon: '🛡️',
    color: '#34d399',
    passiveName: 'Bastión del Pueblo',
    flavor: 'Resistencia endurecida que amortigua todos los golpes directos.',
    unlockRequirement: 'Supera los 12 duelos clasificatorios de la Callejuela en cualquier campaña.',
  },
  {
    id: 'title_rey_celeste',
    name: 'Rey Soberano Celeste',
    tier: 1,
    icon: '👑',
    color: '#38bdf8',
    passiveName: 'Linaje Celeste',
    flavor: 'Vitalidad real y flujo inicial de maná para abrir la batalla.',
    unlockRequirement: 'Conquista la Campaña 1 (El Camino al Torneo de Campeones).',
  },
  {
    id: 'title_orden_astral',
    name: 'Comandante de la Orden Astral',
    tier: 2,
    icon: '⚔️',
    color: '#818cf8',
    passiveName: 'Estandarte Astral',
    flavor: 'Fortalece a cada criatura y Titán que invoques al tablero.',
    unlockRequirement: 'Conquista la Campaña 3 (El Torneíllo del Recluta).',
  },
  {
    id: 'title_campeon_dados',
    name: 'Campeón de los Siete Dados',
    tier: 2,
    icon: '🎲',
    color: '#f59e0b',
    passiveName: 'Fervor Marcial',
    flavor: 'Potencia el ataque directo de tu Soberano en primera línea.',
    unlockRequirement: 'Conquista la Campaña 2 (Señores del Calabozo).',
  },
  {
    id: 'title_invocador_legendario',
    name: 'Invocador Legendario',
    tier: 3,
    icon: '🌟',
    color: '#c084fc',
    passiveName: 'Pacto Titánico',
    flavor: 'Barrera arcana inicial en el Soberano y mayor vigor para sus tropas.',
    unlockRequirement: 'Despierta 5 Titanes Ascendidos mediante tiradas triples en combate.',
  },
  {
    id: 'title_trono_dorado',
    name: 'Señor del Trono Dorado',
    tier: 3,
    icon: '✨',
    color: '#fbbf24',
    passiveName: 'Soberanía Áurea',
    flavor: 'Reserva abundante de maná inicial y conjuros ofensivos más letales.',
    unlockRequirement: 'Conquista la Campaña 4 (El Trono de las Sombras).',
  },
];

export const MASTER_HALOS_CATALOG: MasterHaloDefinition[] = [
  {
    hex: '#38bdf8',
    label: 'Rey Celeste',
    bg: 'bg-cyan-500',
    tier: 1,
    icon: '💠',
    passiveName: 'Brisa Astral',
    flavor: 'Agiliza el paso del Soberano y acelera su canalización inicial.',
    unlockRequirement: 'Completa las 12 lecciones prácticas en las Casas de la Ciudadela.',
  },
  {
    hex: '#10b981',
    label: 'Esmeralda Vital',
    bg: 'bg-emerald-500',
    tier: 1,
    icon: '🌿',
    passiveName: 'Aura Regenerativa',
    flavor: 'Sana heridas del Soberano al inicio de cada turno propio.',
    unlockRequirement: 'Gana una batalla manteniendo a tu Soberano intacto (100% HP).',
  },
  {
    hex: '#fbbf24',
    label: 'Aura Solar',
    bg: 'bg-amber-500',
    tier: 2,
    icon: '☀️',
    passiveName: 'Llama del Solsticio',
    flavor: 'Imbuye los golpes del Soberano con fuego solar abrasador.',
    unlockRequirement: 'Supera la Oleada 5 en el Coliseo Infinito (cualquier dificultad).',
  },
  {
    hex: '#ef4444',
    label: 'Carmesí Real',
    bg: 'bg-rose-500',
    tier: 2,
    icon: '🩸',
    passiveName: 'Sed Carmesí',
    flavor: 'Drena vitalidad del enemigo cada vez que el Soberano ataca.',
    unlockRequirement: 'Vence en un Duelo de Gladiadores dentro del Coliseo.',
  },
  {
    hex: '#a855f7',
    label: 'Amatista Arcana',
    bg: 'bg-purple-500',
    tier: 3,
    icon: '🔮',
    passiveName: 'Velo Gravitatorio',
    flavor: 'Amplifica hechizos y debilita el ataque de rivales adyacentes.',
    unlockRequirement: 'Aprende los 10 hechizos del Grimorio Arcano.',
  },
  {
    hex: '#e2e8f0',
    label: 'Acero de Platino',
    bg: 'bg-slate-200',
    tier: 3,
    icon: '🛡️',
    passiveName: 'Égida Inmaculada',
    flavor: 'Blindaje real con escudo arcano inicial y reducción de daño.',
    unlockRequirement: 'Supera la Oleada 10 en Coliseo Normal o la Oleada 5 en Heroico / Pesadilla.',
  },
];

export interface SovereignUnlockSnapshot {
  campaignsProgress?: Record<number, { phase?: string; completed?: boolean; defeated?: string[] }>;
  completedHouseTutorialsCount: number;
  statsTitansAwakened: number;
  survivalHighScore: number;
  survivalHighScoresByDifficulty?: Partial<Record<ColiseumDifficulty, number>>;
  unlockedSpellsCount: number;
  hasUntouchableKingWin?: boolean;
  hasGladiatorDuelWin?: boolean;
  existingUnlockedTitles?: string[];
  existingUnlockedHalos?: string[];
}

export function evaluateSovereignUnlocks(snap: SovereignUnlockSnapshot): {
  unlockedTitles: string[];
  unlockedHalos: string[];
  newlyUnlockedTitles: MasterTitleDefinition[];
  newlyUnlockedHalos: MasterHaloDefinition[];
} {
  const prevTitles = new Set(snap.existingUnlockedTitles || []);
  const prevHalos = new Set((snap.existingUnlockedHalos || []).map((h) => h.toLowerCase()));

  const nextTitles = new Set(prevTitles);
  const nextHalos = new Set(prevHalos);

  const campProgress = snap.campaignsProgress || {};
  const hasClearedAnyAlley = Object.values(campProgress).some(
    (p) =>
      Boolean(p?.completed) ||
      p?.phase === 'TOURNAMENT' ||
      (Array.isArray(p?.defeated) && p.defeated.length >= 12)
  );

  if (hasClearedAnyAlley) nextTitles.add('Guardián de la Callejuela');
  if (campProgress[0]?.completed) nextTitles.add('Rey Soberano Celeste');
  if (campProgress[2]?.completed) nextTitles.add('Comandante de la Orden Astral');
  if (campProgress[1]?.completed) nextTitles.add('Campeón de los Siete Dados');
  if (snap.statsTitansAwakened >= 5) nextTitles.add('Invocador Legendario');
  if (campProgress[3]?.completed) nextTitles.add('Señor del Trono Dorado');

  if (snap.completedHouseTutorialsCount >= 12) nextHalos.add('#38bdf8');
  if (snap.hasUntouchableKingWin) nextHalos.add('#10b981');
  const maxWaveAny = Math.max(
    snap.survivalHighScore || 0,
    snap.survivalHighScoresByDifficulty?.NORMAL || 0,
    snap.survivalHighScoresByDifficulty?.HEROICO || 0,
    snap.survivalHighScoresByDifficulty?.PESADILLA || 0
  );
  if (maxWaveAny >= 5) nextHalos.add('#fbbf24');
  if (snap.hasGladiatorDuelWin) nextHalos.add('#ef4444');
  if (snap.unlockedSpellsCount >= 10) nextHalos.add('#a855f7');
  const hasPlatinumColiseum =
    maxWaveAny >= 10 ||
    (snap.survivalHighScoresByDifficulty?.HEROICO || 0) >= 5 ||
    (snap.survivalHighScoresByDifficulty?.PESADILLA || 0) >= 5;
  if (hasPlatinumColiseum) nextHalos.add('#e2e8f0');

  const canonicalTitleOrder = MASTER_TITLES_CATALOG.map((t) => t.name).filter((name) =>
    nextTitles.has(name)
  );
  const canonicalHaloOrder = MASTER_HALOS_CATALOG.map((h) => h.hex).filter((hex) =>
    nextHalos.has(hex.toLowerCase())
  );

  const newlyUnlockedTitles = MASTER_TITLES_CATALOG.filter(
    (t) => nextTitles.has(t.name) && !prevTitles.has(t.name)
  );
  const newlyUnlockedHalos = MASTER_HALOS_CATALOG.filter(
    (h) => nextHalos.has(h.hex.toLowerCase()) && !prevHalos.has(h.hex.toLowerCase())
  );

  return {
    unlockedTitles: canonicalTitleOrder,
    unlockedHalos: canonicalHaloOrder,
    newlyUnlockedTitles,
    newlyUnlockedHalos,
  };
}

export function getSovereignRankTier(level: number): 1 | 2 | 3 {
  if (level >= 12) return 3;
  if (level >= 6) return 2;
  return 1;
}

export function getTitlePassiveAtLevel(
  titleName: string | undefined,
  level: number
): SovereignPassiveStats & { def: MasterTitleDefinition | null; summaryLines: string[] } {
  if (!titleName) {
    return { ...EMPTY_SOVEREIGN_PASSIVES, def: null, summaryLines: [] };
  }
  const rank = getSovereignRankTier(level);
  const def =
    MASTER_TITLES_CATALOG.find(
      (t) => t.name.toLowerCase() === titleName.trim().toLowerCase()
    ) || null;
  if (!def) {
    return { ...EMPTY_SOVEREIGN_PASSIVES, def: null, summaryLines: [] };
  }

  const stats: SovereignPassiveStats = { ...EMPTY_SOVEREIGN_PASSIVES };
  const summaryLines: string[] = [];

  switch (def.id) {
    case 'title_rey_celeste': {
      stats.bonusHp = rank === 3 ? 4 : rank === 2 ? 3 : 2;
      stats.startingManaBonus = 1;
      summaryLines.push(`+${stats.bonusHp} HP Máx`, `+1 Maná inicial`);
      break;
    }
    case 'title_guardian_callejuela': {
      stats.bonusHp = rank === 3 ? 8 : rank === 2 ? 6 : 4;
      stats.damageTakenReduction = 1;
      summaryLines.push(`+${stats.bonusHp} HP Máx`, `-1 Daño recibido`);
      break;
    }
    case 'title_campeon_dados': {
      stats.bonusAtk = rank === 3 ? 4 : rank === 2 ? 3 : 2;
      summaryLines.push(`+${stats.bonusAtk} ATK Soberano`);
      break;
    }
    case 'title_orden_astral': {
      stats.minionBonusHp = rank;
      stats.minionBonusAtk = rank === 3 ? 2 : 1;
      summaryLines.push(
        `Criaturas invocadas +${stats.minionBonusHp} HP / +${stats.minionBonusAtk} ATK`
      );
      break;
    }
    case 'title_trono_dorado': {
      stats.startingManaBonus = rank === 3 ? 3 : 2;
      stats.spellDamageBonus = 1;
      stats.bonusHp = rank === 3 ? 4 : rank === 2 ? 2 : 0;
      if (stats.bonusHp > 0) summaryLines.push(`+${stats.bonusHp} HP Máx`);
      summaryLines.push(`+${stats.startingManaBonus} Maná inicial`, `+1 Daño Hechizos`);
      break;
    }
    case 'title_invocador_legendario': {
      stats.startingShieldCharges = rank === 3 ? 2 : 1;
      stats.minionBonusHp = rank === 3 ? 4 : rank === 2 ? 3 : 2;
      summaryLines.push(
        `+${stats.startingShieldCharges} Escudo inicial`,
        `Criaturas invocadas +${stats.minionBonusHp} HP`
      );
      break;
    }
  }

  return { ...stats, def, summaryLines };
}

export function getHaloPassiveAtLevel(
  haloColor: string | undefined,
  level: number
): SovereignPassiveStats & { def: MasterHaloDefinition | null; summaryLines: string[] } {
  if (!haloColor) {
    return { ...EMPTY_SOVEREIGN_PASSIVES, def: null, summaryLines: [] };
  }
  const rank = getSovereignRankTier(level);
  const def =
    MASTER_HALOS_CATALOG.find(
      (h) => h.hex.toLowerCase() === haloColor.trim().toLowerCase()
    ) || null;
  if (!def) {
    return { ...EMPTY_SOVEREIGN_PASSIVES, def: null, summaryLines: [] };
  }

  const stats: SovereignPassiveStats = { ...EMPTY_SOVEREIGN_PASSIVES };
  const summaryLines: string[] = [];

  switch (def.hex) {
    case '#38bdf8': {
      stats.masterExtraMove = 1;
      stats.startingManaBonus = rank === 3 ? 2 : 1;
      stats.bonusHp = rank === 3 ? 2 : rank === 2 ? 1 : 0;
      summaryLines.push(`+1 Movilidad Soberano`, `+${stats.startingManaBonus} Maná inicial`);
      if (stats.bonusHp > 0) summaryLines.push(`+${stats.bonusHp} HP Máx`);
      break;
    }
    case '#10b981': {
      stats.bonusHp = rank === 3 ? 7 : rank === 2 ? 5 : 3;
      stats.masterRegenPerTurn = rank === 3 ? 2 : 1;
      summaryLines.push(`+${stats.bonusHp} HP Máx`, `Regenera +${stats.masterRegenPerTurn} HP/turno`);
      break;
    }
    case '#fbbf24': {
      stats.bonusAtk = rank;
      stats.masterFireBurnOnAttack = 1;
      summaryLines.push(`+${stats.bonusAtk} ATK Soberano`, `+1 Daño Ígneo al atacar`);
      break;
    }
    case '#ef4444': {
      stats.bonusAtk = rank;
      stats.masterVampiricHealOnAttack = rank === 3 ? 3 : 2;
      summaryLines.push(
        `+${stats.bonusAtk} ATK Soberano`,
        `Robo de Vida +${stats.masterVampiricHealOnAttack} HP`
      );
      break;
    }
    case '#a855f7': {
      stats.spellDamageBonus = rank === 3 ? 2 : 1;
      stats.adjacentEnemyAtkPenalty = rank === 3 ? 2 : 1;
      stats.bonusHp = rank === 3 ? 4 : rank === 2 ? 2 : 0;
      if (stats.bonusHp > 0) summaryLines.push(`+${stats.bonusHp} HP Máx`);
      summaryLines.push(
        `+${stats.spellDamageBonus} Daño Hechizos`,
        `-${stats.adjacentEnemyAtkPenalty} ATK a rivales adyacentes`
      );
      break;
    }
    case '#e2e8f0': {
      stats.bonusHp = rank === 3 ? 6 : rank === 2 ? 4 : 2;
      stats.startingShieldCharges = 1;
      stats.damageTakenReduction = rank === 3 ? 2 : 1;
      summaryLines.push(
        `+${stats.bonusHp} HP Máx`,
        `+1 Escudo inicial`,
        `-${stats.damageTakenReduction} Daño recibido`
      );
      break;
    }
  }

  return { ...stats, def, summaryLines };
}

export interface CombinedSovereignPassives extends SovereignPassiveStats {
  rankTier: 1 | 2 | 3;
  titleDef: MasterTitleDefinition | null;
  haloDef: MasterHaloDefinition | null;
  titleSummaryLines: string[];
  haloSummaryLines: string[];
}

export function resolveSovereignPassiveStats(
  titleName: string | undefined,
  haloColor: string | undefined,
  level: number = 1
): CombinedSovereignPassives {
  const titleRes = getTitlePassiveAtLevel(titleName, level);
  const haloRes = getHaloPassiveAtLevel(haloColor, level);

  return {
    rankTier: getSovereignRankTier(level),
    titleDef: titleRes.def,
    haloDef: haloRes.def,
    titleSummaryLines: titleRes.summaryLines,
    haloSummaryLines: haloRes.summaryLines,
    bonusHp: titleRes.bonusHp + haloRes.bonusHp,
    bonusAtk: titleRes.bonusAtk + haloRes.bonusAtk,
    startingManaBonus: titleRes.startingManaBonus + haloRes.startingManaBonus,
    startingShieldCharges: titleRes.startingShieldCharges + haloRes.startingShieldCharges,
    masterExtraMove: titleRes.masterExtraMove + haloRes.masterExtraMove,
    masterRegenPerTurn: titleRes.masterRegenPerTurn + haloRes.masterRegenPerTurn,
    masterFireBurnOnAttack: titleRes.masterFireBurnOnAttack + haloRes.masterFireBurnOnAttack,
    masterVampiricHealOnAttack:
      titleRes.masterVampiricHealOnAttack + haloRes.masterVampiricHealOnAttack,
    spellDamageBonus: titleRes.spellDamageBonus + haloRes.spellDamageBonus,
    adjacentEnemyAtkPenalty: titleRes.adjacentEnemyAtkPenalty + haloRes.adjacentEnemyAtkPenalty,
    damageTakenReduction: titleRes.damageTakenReduction + haloRes.damageTakenReduction,
    minionBonusHp: titleRes.minionBonusHp + haloRes.minionBonusHp,
    minionBonusAtk: titleRes.minionBonusAtk + haloRes.minionBonusAtk,
  };
}

export function getUnitSovereignPassives(
  unit?: Pick<UnitData, 'esMaestra' | 'nivel' | 'masterTitle' | 'haloColor'> | null
): CombinedSovereignPassives {
  if (!unit || !unit.esMaestra) {
    return {
      ...EMPTY_SOVEREIGN_PASSIVES,
      rankTier: 1,
      titleDef: null,
      haloDef: null,
      titleSummaryLines: [],
      haloSummaryLines: [],
    };
  }
  return resolveSovereignPassiveStats(unit.masterTitle, unit.haloColor, unit.nivel || 1);
}

function mapColorToHaloHex(colorHex: string | undefined, enemyLevel: number): string | undefined {
  if (enemyLevel < 4) return undefined;
  const c = (colorHex || '').toLowerCase();

  let preferred = '#38bdf8';
  if (['#10b981', '#15803d', '#047857', '#a3e635'].includes(c)) {
    preferred = '#10b981';
  } else if (['#fbbf24', '#f59e0b', '#eab308', '#facc15'].includes(c)) {
    preferred = '#fbbf24';
  } else if (
    ['#ef4444', '#f43f5e', '#dc2626', '#e11d48', '#f97316', '#ea580c', '#991b1b', '#ec4899'].includes(c)
  ) {
    preferred = '#ef4444';
  } else if (
    ['#a855f7', '#8b5cf6', '#7c3aed', '#9333ea', '#6366f1', '#d946ef', '#c084fc', '#701a75', '#1e1b4b'].includes(c)
  ) {
    preferred = '#a855f7';
  } else if (['#e2e8f0', '#64748b', '#475569', '#94a3b8', '#09090b'].includes(c)) {
    preferred = '#e2e8f0';
  }

  const def = MASTER_HALOS_CATALOG.find((h) => h.hex === preferred);
  if (!def) return '#38bdf8';

  // Niveles 4-5: solo aureolas Tier 1; Niveles 6-9: hasta Tier 2; Nivel 10+: todas (incluyendo Tier 3)
  if (enemyLevel < 6 && def.tier > 1) {
    return preferred === '#10b981' || preferred === '#e2e8f0' ? '#10b981' : '#38bdf8';
  }
  if (enemyLevel < 10 && def.tier > 2) {
    return preferred === '#a855f7' ? '#ef4444' : '#fbbf24';
  }
  return preferred;
}

function pickTitleForArchetypeAndLevel(
  archetypeHint: string,
  enemyLevel: number
): string | undefined {
  if (enemyLevel <= 1) return undefined;
  const norm = archetypeHint.toLowerCase();

  // Niveles 2-5: títulos de rango inicial (Tier 1)
  if (enemyLevel < 6) {
    if (norm.includes('baluarte') || norm.includes('tanque') || norm.includes('escudo') || norm.includes('placas')) {
      return 'Guardián de la Callejuela';
    }
    return 'Rey Soberano Celeste';
  }

  // Niveles 6-9: títulos tácticos intermedios (Tier 1-2)
  if (enemyLevel < 10) {
    if (norm.includes('asesino') || norm.includes('agres') || norm.includes('furia') || norm.includes('carga')) {
      return 'Campeón de los Siete Dados';
    }
    if (norm.includes('mago') || norm.includes('trampa') || norm.includes('invoc') || norm.includes('enjambre')) {
      return 'Comandante de la Orden Astral';
    }
    if (norm.includes('baluarte') || norm.includes('tanque') || norm.includes('hierro') || norm.includes('placas')) {
      return 'Guardián de la Callejuela';
    }
    return 'Rey Soberano Celeste';
  }

  // Niveles 10-20: acceso completo según estilo (incluye Tier 3)
  if (enemyLevel >= 14 && (norm.includes('emperador') || norm.includes('legado') || norm.includes('prohibid') || norm.includes('suprem') || norm.includes('titan'))) {
    return 'Invocador Legendario';
  }
  if (norm.includes('archimago') || norm.includes('mago') || norm.includes('alquim') || norm.includes('ira') || norm.includes('dominio') || norm.includes('ruina')) {
    return 'Señor del Trono Dorado';
  }
  if (norm.includes('invoc') || norm.includes('trampa') || norm.includes('enjambre') || norm.includes('orden')) {
    return 'Comandante de la Orden Astral';
  }
  if (norm.includes('asesino') || norm.includes('rey caído') || norm.includes('fantasma') || norm.includes('tormenta')) {
    return 'Campeón de los Siete Dados';
  }
  if (norm.includes('baluarte') || norm.includes('inmortal') || norm.includes('hierro') || norm.includes('placas')) {
    return enemyLevel >= 13 ? 'Invocador Legendario' : 'Guardián de la Callejuela';
  }
  return enemyLevel >= 12 ? 'Señor del Trono Dorado' : 'Comandante de la Orden Astral';
}

export interface EnemySovereignProfile {
  level: number;
  title?: string;
  haloColor?: string;
}

export function resolveEnemySovereignProfile(params: {
  opponentId?: string;
  alleyOpp?: AlleyOpponent;
  tournamentContender?: TournamentContender;
  activeCampaignIndex?: number;
  isSurvival?: boolean;
  survivalDiff?: ColiseumDifficulty;
  survivalWave?: number;
  isGladiatorDuel?: boolean;
  gladiatorRival?: TournamentContender | null;
  gladiatorHandicap?: GladiatorDuelHandicap;
  isTutorial?: boolean;
}): EnemySovereignProfile {
  const {
    opponentId,
    alleyOpp,
    tournamentContender,
    activeCampaignIndex = 0,
    isSurvival = false,
    survivalDiff = 'NORMAL',
    survivalWave = 1,
    isGladiatorDuel = false,
    gladiatorRival,
    gladiatorHandicap = 'NORMAL',
    isTutorial = false,
  } = params;

  if (isTutorial) {
    return { level: 1, title: undefined, haloColor: undefined };
  }

  let level = 3;
  let colorHint = '#f43f5e';
  let archetypeHint = '';

  if (isGladiatorDuel && gladiatorRival) {
    const round = gladiatorRival.phaseRound || 1;
    const rid = gladiatorRival.id || '';
    const campTier = rid.startsWith('st_t_')
      ? 3
      : rid.startsWith('dl_t_')
      ? 1
      : rid.startsWith('rec_t_')
      ? 2
      : 0;
    const baseByCamp: Record<number, number> = { 0: 10, 1: 14, 2: 6, 3: 18 };
    const handicapExtra = gladiatorHandicap === 'TITAN' ? 4 : gladiatorHandicap === 'HARD' ? 2 : 0;
    level = Math.min(20, (baseByCamp[campTier] ?? 10) + (round - 1) * 2 + handicapExtra);
    colorHint = gladiatorRival.avatarColor;
    archetypeHint = `${gladiatorRival.title} ${gladiatorRival.styleArchetype || ''} ${gladiatorRival.specialAura}`;
  } else if (isSurvival) {
    const w = Math.max(1, survivalWave);
    if (survivalDiff === 'PESADILLA') {
      level = Math.min(20, 9 + w * 2);
      const colors = ['#ef4444', '#a855f7', '#fbbf24', '#e2e8f0'];
      const styles = ['Archimago Supremo', 'Asesino Sombrío', 'Baluarte de Placas', 'Emperador Titán'];
      colorHint = colors[(w - 1) % colors.length];
      archetypeHint = styles[(w - 1) % styles.length];
    } else if (survivalDiff === 'HEROICO') {
      level = Math.min(20, 5 + w * 2);
      const colors = ['#fbbf24', '#ef4444', '#38bdf8', '#a855f7'];
      const styles = ['Campeón Arena', 'Mago Control', 'Baluarte Hierro', 'Invocador Supremo'];
      colorHint = colors[(w - 1) % colors.length];
      archetypeHint = styles[(w - 1) % styles.length];
    } else {
      level = Math.min(20, 1 + w);
      const colors = ['#38bdf8', '#10b981', '#fbbf24', '#ef4444'];
      const styles = ['Guerrero Arena', 'Baluarte Placas', 'Asesino', 'Mago'];
      colorHint = colors[(w - 1) % colors.length];
      archetypeHint = styles[(w - 1) % styles.length];
    }
  } else if (tournamentContender) {
    const round = tournamentContender.phaseRound || 1;
    const tid = tournamentContender.id || '';
    const campTier = tid.startsWith('st_t_')
      ? 3
      : tid.startsWith('dl_t_')
      ? 1
      : tid.startsWith('rec_t_')
      ? 2
      : tid.startsWith('tourney_')
      ? 0
      : activeCampaignIndex;

    if (campTier === 2) {
      level = round === 1 ? 6 : round === 2 ? 7 : 8;
    } else if (campTier === 0) {
      level = round === 1 ? 10 : round === 2 ? 12 : 14;
    } else if (campTier === 1) {
      level = round === 1 ? 14 : round === 2 ? 15 : 17;
    } else {
      level = round === 1 ? 18 : round === 2 ? 19 : 20;
    }
    colorHint = tournamentContender.avatarColor;
    archetypeHint = `${tournamentContender.name} ${tournamentContender.title} ${tournamentContender.styleArchetype || ''} ${tournamentContender.specialAura}`;
  } else if (alleyOpp) {
    const match = (alleyOpp.id || '').match(/(\d+)$/);
    const fightNum = match ? Math.max(1, Math.min(12, parseInt(match[1], 10))) : 1;
    const aid = alleyOpp.id || '';
    const campTier = aid.startsWith('st_p')
      ? 3
      : aid.startsWith('dl_q')
      ? 1
      : aid.startsWith('rec_')
      ? 2
      : aid.startsWith('alley_')
      ? 0
      : activeCampaignIndex;

    if (campTier === 2) {
      level = Math.min(6, 1 + Math.floor(fightNum / 2));
    } else if (campTier === 0) {
      level = Math.min(9, 1 + Math.ceil(fightNum * 0.65));
    } else if (campTier === 1) {
      level = Math.min(13, 5 + Math.ceil(fightNum * 0.65));
    } else {
      level = Math.min(17, 9 + Math.ceil(fightNum * 0.65));
    }
    colorHint = alleyOpp.avatarColor;
    archetypeHint = `${alleyOpp.archetype} ${alleyOpp.title} ${alleyOpp.deckTheme}`;
  } else if (opponentId === 'challenger_2') {
    level = 3;
    colorHint = '#38bdf8';
    archetypeHint = 'Mago de Escarcha';
  }

  return {
    level,
    title: pickTitleForArchetypeAndLevel(archetypeHint, level),
    haloColor: mapColorToHaloHex(colorHint, level),
  };
}
