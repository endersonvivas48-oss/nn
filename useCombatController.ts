import { useCallback, useRef } from 'react';
import {
  DieData,
  DieRarity,
  Orb,
  UnitData,
  SpecialHexRune,
  HexRuneType,
  ColiseumDifficulty,
} from './types';
import { getConfig } from './constants';
import { HEX_MAP, PLAYER_MASTER_START_HEX, AI_MASTER_START_HEX } from './hexGrid';
import { MasterCustomizationData } from './MasterPieceModal';
import {
  AlleyOpponent,
  TournamentContender,
  GladiatorDuelHandicap,
  GLADIATOR_DUEL_HANDICAPS,
} from './campaignData';
import { getColiseumImageCandidateUrls } from './coliseumImageMap';
import { CATALOG_ELEMENT_ORBS, RARIDADES } from './gameCatalogData';
import { AiTactic } from './aiPlanner';
import { hasShieldOrb } from './tacticalCombatFormulas';
import {
  resolveEnemySovereignProfile,
  resolveSovereignPassiveStats,
} from './sovereignPassives';

export function createInitialMasters(): UnitData[] {
  const initialMasterHp = getConfig('masterMaxHp');
  return [
    {
      id: 'master_j2',
      nombre: 'REY CARMESÍ (J2)',
      nivel: 1,
      hpActual: initialMasterHp,
      hpMax: initialMasterHp,
      daño: 6,
      dueño: 2,
      posicion: AI_MASTER_START_HEX,
      yaSeMovio: false,
      esMaestra: true,
      esAscendido: false,
    },
    {
      id: 'master_j1',
      nombre: 'REY CELESTE (J1)',
      nivel: 1,
      hpActual: initialMasterHp,
      hpMax: initialMasterHp,
      daño: 6,
      dueño: 1,
      posicion: PLAYER_MASTER_START_HEX,
      yaSeMovio: false,
      esMaestra: true,
      esAscendido: false,
    },
  ];
}

export function generateAiCustomDeckAndProfile(
  alleyOpp?: AlleyOpponent,
  tournamentContender?: TournamentContender,
  duelRival?: TournamentContender | null,
  campIdx = 0,
  duelHandicap: GladiatorDuelHandicap = 'NORMAL',
  survivalConfig?: {
    isSurvival: boolean;
    difficulty: ColiseumDifficulty;
    wave: number;
  }
): {
  deck: DieData[];
  orbsPool: Orb[];
  tactics: AiTactic;
  spells: string[];
  startingMana: number;
} {
  let tactics: AiTactic = 'BALANCED';
  let spells: string[] = ['rayo'];
  let orbsPool: Orb[] = [];
  let startingMana = 0;
  let baseDieName = 'Dado Rival';
  let distribution: { count: number; rarity: DieRarity; level: number; orbs: Orb[] }[] = [];

  if (duelRival) {
    tactics =
      duelHandicap === 'TITAN'
        ? 'TITAN_COLOSSUS'
        : duelHandicap === 'HARD'
        ? 'AGGRESSIVE_ASSASSIN'
        : 'BALANCED';
    baseDieName = `Dado de ${duelRival.name.split(' ')[0]}`;
    spells = ['rayo', 'escudo', 'tormenta', 'juicio'];
    startingMana = GLADIATOR_DUEL_HANDICAPS[duelHandicap].startingMana;
    orbsPool = [
      CATALOG_ELEMENT_ORBS[0],
      CATALOG_ELEMENT_ORBS[2],
      CATALOG_ELEMENT_ORBS[3],
      CATALOG_ELEMENT_ORBS[4],
    ];
    distribution = [
      {
        count: 4,
        rarity: RARIDADES.LEGENDARIO,
        level: 4,
        orbs: [CATALOG_ELEMENT_ORBS[3], CATALOG_ELEMENT_ORBS[0]],
      },
      { count: 8, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[2]] },
      { count: 12, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
    ];
  } else if (tournamentContender) {
    baseDieName = `Dado de ${tournamentContender.name.split(' ')[0]}`;
    const round = tournamentContender.phaseRound || 1;

    if (round === 3) {
      tactics = 'ENDGAME_BOSS';
      spells = ['rayo', 'escudo', 'ira_ra', 'supremo', 'tormenta'];
      startingMana = campIdx === 3 ? 5 : 3;
      orbsPool = [CATALOG_ELEMENT_ORBS[7], CATALOG_ELEMENT_ORBS[9], CATALOG_ELEMENT_ORBS[3]];
      distribution = [
        {
          count: 8,
          rarity: RARIDADES.LEGENDARIO,
          level: campIdx === 3 ? 5 : 4,
          orbs: [CATALOG_ELEMENT_ORBS[9], CATALOG_ELEMENT_ORBS[7]],
        },
        { count: 10, rarity: RARIDADES.EPICO, level: 4, orbs: [CATALOG_ELEMENT_ORBS[3]] },
        { count: 6, rarity: RARIDADES.RARO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
      ];
    } else if (round === 2) {
      tactics = tournamentContender.styleArchetype?.includes('Agresiva')
        ? 'AGGRESSIVE_ASSASSIN'
        : 'SPELL_CONTROL';
      spells = ['rayo', 'escudo', 'tormenta', 'juicio'];
      startingMana = 2;
      orbsPool = [CATALOG_ELEMENT_ORBS[2], CATALOG_ELEMENT_ORBS[0], CATALOG_ELEMENT_ORBS[4]];
      distribution = [
        { count: 4, rarity: RARIDADES.LEGENDARIO, level: 4, orbs: [CATALOG_ELEMENT_ORBS[2]] },
        { count: 12, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
        { count: 8, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
      ];
    } else {
      tactics = tournamentContender.styleArchetype?.includes('Tanque')
        ? 'DEFENSIVE_TANK'
        : 'TRAP_AMBUSH';
      spells = ['rayo', 'escudo', 'transposicion'];
      startingMana = 1;
      orbsPool = [CATALOG_ELEMENT_ORBS[5], CATALOG_ELEMENT_ORBS[1], CATALOG_ELEMENT_ORBS[6]];
      distribution = [
        { count: 2, rarity: RARIDADES.LEGENDARIO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[5]] },
        { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[1]] },
        { count: 12, rarity: RARIDADES.RARO, level: 2, orbs: [] },
      ];
    }
  } else if (alleyOpp) {
    baseDieName = `${alleyOpp.deckTheme}`;
    if (alleyOpp.archetype === 'Asesino Sombrío') {
      tactics = 'AGGRESSIVE_ASSASSIN';
      spells = ['rayo', 'transposicion'];
      orbsPool = [CATALOG_ELEMENT_ORBS[4], CATALOG_ELEMENT_ORBS[3]];
      startingMana = campIdx === 3 ? 2 : 1;
      distribution = [
        {
          count: campIdx === 3 ? 6 : campIdx >= 1 ? 4 : 2,
          rarity: RARIDADES.EPICO,
          level: campIdx === 3 ? 4 : 3,
          orbs: [CATALOG_ELEMENT_ORBS[4]],
        },
        { count: 10, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[3]] },
        { count: campIdx === 3 ? 8 : 12, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
      ];
    } else if (alleyOpp.archetype === 'Baluarte de Placas') {
      tactics = 'DEFENSIVE_TANK';
      spells = ['escudo', 'prision'];
      orbsPool = [CATALOG_ELEMENT_ORBS[5], CATALOG_ELEMENT_ORBS[8]];
      startingMana = 1;
      distribution = [
        {
          count: campIdx === 3 ? 5 : campIdx >= 1 ? 3 : 1,
          rarity: RARIDADES.LEGENDARIO,
          level: campIdx === 3 ? 4 : 3,
          orbs: [CATALOG_ELEMENT_ORBS[8]],
        },
        { count: 11, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[5]] },
        { count: campIdx === 3 ? 8 : 12, rarity: RARIDADES.RARO, level: 2, orbs: [] },
      ];
    } else if (alleyOpp.archetype === 'Mago de Escarcha') {
      tactics = 'SPELL_CONTROL';
      spells = ['rayo', 'escudo', 'tormenta', 'juicio'];
      orbsPool = [CATALOG_ELEMENT_ORBS[1], CATALOG_ELEMENT_ORBS[2]];
      startingMana = campIdx === 3 ? 3 : 2;
      distribution = [
        {
          count: campIdx === 3 ? 6 : 4,
          rarity: RARIDADES.EPICO,
          level: 3,
          orbs: [CATALOG_ELEMENT_ORBS[1]],
        },
        { count: 12, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[2]] },
        { count: campIdx === 3 ? 6 : 8, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
      ];
    } else {
      tactics = 'TRAP_AMBUSH';
      spells = ['rayo', 'ira_ra', 'vinculo'];
      orbsPool = [CATALOG_ELEMENT_ORBS[0], CATALOG_ELEMENT_ORBS[6]];
      startingMana = campIdx === 3 ? 2 : 1;
      distribution = [
        {
          count: campIdx === 3 ? 6 : 3,
          rarity: RARIDADES.EPICO,
          level: 3,
          orbs: [CATALOG_ELEMENT_ORBS[0]],
        },
        { count: 10, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[6]] },
        { count: campIdx === 3 ? 8 : 11, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
      ];
    }
  } else if (survivalConfig?.isSurvival) {
    const wave = Math.max(1, survivalConfig.wave);
    const diff = survivalConfig.difficulty;
    baseDieName = `Dado de Arena (Ol.${wave})`;

    if (diff === 'PESADILLA') {
      tactics = wave >= 3 ? 'ENDGAME_BOSS' : 'AGGRESSIVE_ASSASSIN';
      spells = ['rayo', 'escudo', 'tormenta', 'ira_ra', 'supremo'];
      startingMana = Math.min(8, 3 + Math.floor((wave - 1) / 2));
      orbsPool = [
        CATALOG_ELEMENT_ORBS[3],
        CATALOG_ELEMENT_ORBS[7],
        CATALOG_ELEMENT_ORBS[9],
        CATALOG_ELEMENT_ORBS[2],
      ];
      if (wave >= 5) {
        distribution = [
          {
            count: 10,
            rarity: RARIDADES.LEGENDARIO,
            level: 5,
            orbs: [CATALOG_ELEMENT_ORBS[9], CATALOG_ELEMENT_ORBS[3]],
          },
          { count: 10, rarity: RARIDADES.EPICO, level: 4, orbs: [CATALOG_ELEMENT_ORBS[7]] },
          { count: 4, rarity: RARIDADES.RARO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[2]] },
        ];
      } else if (wave >= 3) {
        distribution = [
          {
            count: 6,
            rarity: RARIDADES.LEGENDARIO,
            level: 4,
            orbs: [CATALOG_ELEMENT_ORBS[3], CATALOG_ELEMENT_ORBS[0]],
          },
          { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[2]] },
          { count: 8, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
        ];
      } else {
        distribution = [
          { count: 4, rarity: RARIDADES.LEGENDARIO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
          { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[2]] },
          { count: 10, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
        ];
      }
    } else if (diff === 'HEROICO') {
      tactics =
        wave >= 5 ? 'ENDGAME_BOSS' : wave % 2 === 1 ? 'AGGRESSIVE_ASSASSIN' : 'SPELL_CONTROL';
      spells =
        wave >= 3 ? ['rayo', 'escudo', 'tormenta', 'ira_ra', 'juicio'] : ['rayo', 'escudo', 'tormenta'];
      startingMana = Math.min(6, 2 + Math.floor((wave - 1) / 2));
      orbsPool = [
        CATALOG_ELEMENT_ORBS[0],
        CATALOG_ELEMENT_ORBS[2],
        CATALOG_ELEMENT_ORBS[3],
        CATALOG_ELEMENT_ORBS[4],
      ];
      if (wave >= 5) {
        distribution = [
          {
            count: 6,
            rarity: RARIDADES.LEGENDARIO,
            level: 4,
            orbs: [CATALOG_ELEMENT_ORBS[3], CATALOG_ELEMENT_ORBS[0]],
          },
          { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[2]] },
          { count: 8, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
        ];
      } else if (wave >= 2) {
        distribution = [
          { count: 2, rarity: RARIDADES.LEGENDARIO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[3]] },
          { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
          { count: 12, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[2]] },
        ];
      } else {
        distribution = [
          { count: 6, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
          { count: 10, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
          { count: 8, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
        ];
      }
    } else if (wave >= 8) {
      tactics = 'ENDGAME_BOSS';
      spells = ['rayo', 'escudo', 'tormenta', 'ira_ra', 'juicio'];
      startingMana = Math.min(5, 2 + Math.floor((wave - 6) / 2));
      orbsPool = [CATALOG_ELEMENT_ORBS[3], CATALOG_ELEMENT_ORBS[7], CATALOG_ELEMENT_ORBS[0]];
      distribution = [
        { count: 6, rarity: RARIDADES.LEGENDARIO, level: 4, orbs: [CATALOG_ELEMENT_ORBS[3]] },
        { count: 10, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
        { count: 8, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[2]] },
      ];
    } else if (wave >= 5) {
      tactics = 'SPELL_CONTROL';
      spells = ['rayo', 'escudo', 'tormenta', 'juicio'];
      startingMana = 2;
      orbsPool = [CATALOG_ELEMENT_ORBS[1], CATALOG_ELEMENT_ORBS[2], CATALOG_ELEMENT_ORBS[5]];
      distribution = [
        { count: 3, rarity: RARIDADES.LEGENDARIO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[5]] },
        { count: 9, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[1]] },
        { count: 12, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[2]] },
      ];
    } else if (wave >= 3) {
      tactics = wave % 2 === 0 ? 'AGGRESSIVE_ASSASSIN' : 'DEFENSIVE_TANK';
      spells = ['rayo', 'escudo', 'tormenta'];
      startingMana = 1;
      orbsPool = [CATALOG_ELEMENT_ORBS[0], CATALOG_ELEMENT_ORBS[4], CATALOG_ELEMENT_ORBS[5]];
      distribution = [
        { count: 4, rarity: RARIDADES.EPICO, level: 3, orbs: [CATALOG_ELEMENT_ORBS[0]] },
        { count: 10, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[4]] },
        { count: 10, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
      ];
    } else {
      tactics = 'BALANCED';
      spells = ['rayo', 'escudo'];
      startingMana = 0;
      orbsPool = [CATALOG_ELEMENT_ORBS[0], CATALOG_ELEMENT_ORBS[4]];
      distribution = [
        { count: 8, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[0]] },
        { count: 16, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
      ];
    }
  } else {
    tactics = 'BALANCED';
    spells = ['rayo', 'escudo'];
    distribution = [
      { count: 4, rarity: RARIDADES.RARO, level: 2, orbs: [CATALOG_ELEMENT_ORBS[0]] },
      { count: 20, rarity: RARIDADES.NORMAL, level: 1, orbs: [] },
    ];
  }

  const deck: DieData[] = [];
  let dieCounter = 1;
  distribution.forEach((group) => {
    for (let i = 0; i < group.count; i++) {
      if (deck.length >= 24) break;
      deck.push({
        id: `ai_die_${dieCounter}`,
        name: `${baseDieName} ${dieCounter}`,
        rarity: group.rarity,
        level: group.level,
        attachedOrbs: [...group.orbs],
        enMazo: true,
      });
      dieCounter++;
    }
  });

  while (deck.length < 24) {
    deck.push({
      id: `ai_die_${dieCounter}`,
      name: `${baseDieName} ${dieCounter}`,
      rarity: RARIDADES.NORMAL,
      level: 1,
      attachedOrbs: [],
      enMazo: true,
    });
    dieCounter++;
  }

  const aiDiff = getConfig('aiDifficulty');
  if (aiDiff <= 1) {
    startingMana = Math.max(0, startingMana - 1);
  } else if (aiDiff >= 3) {
    startingMana = Math.min(10, startingMana + 1);
  }

  return { deck, orbsPool, tactics, spells, startingMana };
}

import { MAIN_CDN as MAIN_CDN_BASE, MAIN_RAW as MAIN_RAW_BASE } from './assetSources';

export interface EnterCombatOptions {
  isSurvival?: boolean;
  survivalDiff?: ColiseumDifficulty;
  survivalWave?: number;
  isGladiatorDuel?: boolean;
  duelRival?: TournamentContender;
  duelHandicap?: GladiatorDuelHandicap;
}

export interface CombatPreparationContext {
  playerDeck: DieData[];
  playerName?: string;
  playerLevel?: number;
  maxPlayerHp: number;
  masterAtkBonus: number;
  masterStartingManaBonus: number;
  masterShieldChargeLevel: number;
  masterCustomization: MasterCustomizationData;
  activeCampaignIndex: number;
  randomFn?: () => number;
  survivalWave: number;
  survivalDifficulty: ColiseumDifficulty;
  isSurvivalMode: boolean;
  isGladiatorDuelMode: boolean;
  gladiatorDuelRival: TournamentContender | null;
  gladiatorDuelHandicap: GladiatorDuelHandicap;
  generateAiCustomDeckAndProfile: (
    alleyOpp?: AlleyOpponent,
    tournamentContender?: TournamentContender,
    duelRival?: TournamentContender | null,
    campIdx?: number,
    duelHandicapOverride?: GladiatorDuelHandicap,
    survivalConfig?: {
      isSurvival: boolean;
      difficulty: ColiseumDifficulty;
      wave: number;
    }
  ) => {
    deck: DieData[];
    orbsPool: Orb[];
    tactics: AiTactic;
    spells: string[];
    startingMana: number;
  };
}

export interface PreparedCombatSetup {
  shuffledPlayerDeck: DieData[];
  shuffledAiDeck: DieData[];
  initialUnits: UnitData[];
  specialRunes: SpecialHexRune[];
  playerStartingMana: number;
  aiStartingMana: number;
  aiTactics: AiTactic;
  aiSpells: string[];
  battleTitle: string;
  battleSubtitle: string;
  battleAccent: string;
  battleBgUrl: string;
  battleBgCandidates: string[];
  effectiveIsSurvival: boolean;
  effectiveSurvivalDiff: ColiseumDifficulty;
  effectiveSurvivalWave: number;
  effectiveIsGladiator: boolean;
  effectiveGladiatorRival: TournamentContender | null;
  effectiveGladiatorHandicap: GladiatorDuelHandicap;
}

export function prepareCombatSetup(
  opponentId: string,
  alleyOpp: AlleyOpponent | undefined,
  tournamentContender: TournamentContender | undefined,
  options: EnterCombatOptions | undefined,
  ctx: CombatPreparationContext
): PreparedCombatSetup {
  const effectiveIsSurvival =
    options?.isSurvival !== undefined
      ? Boolean(options.isSurvival)
      : opponentId.startsWith('survival_wave_');
  const effectiveSurvivalDiff = options?.survivalDiff || ctx.survivalDifficulty;
  const effectiveSurvivalWave =
    options?.survivalWave !== undefined ? options.survivalWave : ctx.survivalWave;
  const effectiveIsGladiator =
    options?.isGladiatorDuel !== undefined
      ? Boolean(options.isGladiatorDuel)
      : opponentId.startsWith('duel_');
  const effectiveGladiatorRival = effectiveIsGladiator
    ? options?.duelRival !== undefined
      ? options.duelRival
      : ctx.gladiatorDuelRival
    : null;
  const effectiveGladiatorHandicap = effectiveIsGladiator
    ? options?.duelHandicap || ctx.gladiatorDuelHandicap
    : ctx.gladiatorDuelHandicap;

  const rand = ctx.randomFn || Math.random;
  const activeDeck = ctx.playerDeck.filter((d) => d.enMazo);
  const battleDeck = activeDeck.length > 0 ? [...activeDeck] : [...ctx.playerDeck.slice(0, 24)];

  const shuffledPlayer = [...battleDeck];
  for (let i = shuffledPlayer.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffledPlayer[i], shuffledPlayer[j]] = [shuffledPlayer[j], shuffledPlayer[i]];
  }

  const aiConfig = ctx.generateAiCustomDeckAndProfile(
    alleyOpp,
    tournamentContender,
    effectiveIsGladiator ? effectiveGladiatorRival : null,
    ctx.activeCampaignIndex,
    effectiveIsGladiator ? effectiveGladiatorHandicap : undefined,
    effectiveIsSurvival
      ? {
          isSurvival: true,
          difficulty: effectiveSurvivalDiff,
          wave: effectiveSurvivalWave,
        }
      : undefined
  );

  const shuffledAI = [...aiConfig.deck];
  for (let i = shuffledAI.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffledAI[i], shuffledAI[j]] = [shuffledAI[j], shuffledAI[i]];
  }

  const baseMasterHp = getConfig('masterMaxHp');
  const initialUnits: UnitData[] = [
    {
      id: 'master_j2',
      nombre: 'REY CARMESÍ (J2)',
      nivel: 1,
      hpActual: baseMasterHp,
      hpMax: baseMasterHp,
      daño: 6,
      dueño: 2,
      posicion: AI_MASTER_START_HEX,
      yaSeMovio: false,
      esMaestra: true,
      esAscendido: false,
    },
    {
      id: 'master_j1',
      nombre: 'REY CELESTE (J1)',
      nivel: 1,
      hpActual: baseMasterHp,
      hpMax: baseMasterHp,
      daño: 6,
      dueño: 1,
      posicion: PLAYER_MASTER_START_HEX,
      yaSeMovio: false,
      esMaestra: true,
      esAscendido: false,
    },
  ];

  let playerStartingMana = Math.min(10, ctx.masterStartingManaBonus);
  const playerMaster = initialUnits.find((u) => u.dueño === 1 && u.esMaestra);
  if (playerMaster) {
    const resolvedPlayerLevel = Math.max(1, ctx.playerLevel || 1);
    const attachedOrbs = ctx.masterCustomization?.attachedOrbs || [];
    const masterOrbBonusHp = attachedOrbs.reduce((acc, o) => acc + (o.bonusHp || 0), 0);
    const masterOrbBonusAtk = attachedOrbs.reduce((acc, o) => acc + (o.bonusAtk || 0), 0);
    const unlockedTitleSet = new Set(ctx.masterCustomization?.unlockedTitles || []);
    const unlockedHaloSet = new Set(
      (ctx.masterCustomization?.unlockedHalos || []).map((h) => h.toLowerCase())
    );
    const rawTitle = ctx.masterCustomization?.title || '';
    const rawHalo = ctx.masterCustomization?.avatarColor || '';
    const playerTitle = rawTitle && unlockedTitleSet.has(rawTitle) ? rawTitle : '';
    const playerHaloColor =
      rawHalo && unlockedHaloSet.has(rawHalo.toLowerCase()) ? rawHalo : '';
    const playerPassives = resolveSovereignPassiveStats(
      playerTitle || undefined,
      playerHaloColor || undefined,
      resolvedPlayerLevel
    );
    const effectiveMasterHp = ctx.maxPlayerHp + masterOrbBonusHp + playerPassives.bonusHp;

    playerMaster.nivel = resolvedPlayerLevel;
    playerMaster.masterTitle = playerTitle || undefined;
    playerMaster.haloColor = playerHaloColor || undefined;
    playerMaster.hpMax = effectiveMasterHp;
    playerMaster.hpActual = effectiveMasterHp;
    playerMaster.daño = 6 + ctx.masterAtkBonus + masterOrbBonusAtk + playerPassives.bonusAtk;
    playerMaster.nombre = (playerTitle || ctx.playerName || 'SOBERANO (J1)').toUpperCase();
    playerMaster.equippedOrbs = [...attachedOrbs];
    playerStartingMana = Math.min(
      10,
      ctx.masterStartingManaBonus + playerPassives.startingManaBonus
    );

    const masterHasShieldOrb = hasShieldOrb(attachedOrbs);
    const totalInitialShieldCharges =
      ctx.masterShieldChargeLevel +
      (masterHasShieldOrb ? 1 : 0) +
      playerPassives.startingShieldCharges;
    if (totalInitialShieldCharges > 0) {
      playerMaster.hasShield = true;
      playerMaster.shieldCharges = totalInitialShieldCharges;
    }
  }

  let effectiveAiStartingMana = aiConfig.startingMana;
  const aiMaster = initialUnits.find((u) => u.dueño === 2 && u.esMaestra);
  if (aiMaster) {
    if (effectiveIsGladiator && effectiveGladiatorRival) {
      const handicapCfg = GLADIATOR_DUEL_HANDICAPS[effectiveGladiatorHandicap];
      aiMaster.nombre = effectiveGladiatorRival.name;
      aiMaster.hpMax = effectiveGladiatorRival.masterHp + handicapCfg.extraHp;
      aiMaster.hpActual = effectiveGladiatorRival.masterHp + handicapCfg.extraHp;
      aiMaster.daño = effectiveGladiatorRival.masterAtk + handicapCfg.extraAtk;
      if (handicapCfg.passiveShield) {
        aiMaster.hasShield = true;
        aiMaster.shieldCharges = 1;
      }
    } else if (effectiveIsSurvival) {
      const waveIdx = Math.max(1, effectiveSurvivalWave);
      const waveHpScale = (waveIdx - 1) * 2;
      if (effectiveSurvivalDiff === 'PESADILLA') {
        aiMaster.nombre = `REY CARMESÍ ABISAL (OL.${waveIdx})`;
        aiMaster.hpMax = 24 + waveHpScale + (waveIdx - 1);
        aiMaster.hpActual = aiMaster.hpMax;
        aiMaster.daño = 7 + Math.floor(waveIdx / 2);
        if (waveIdx >= 3) {
          aiMaster.hasShield = true;
          aiMaster.shieldCharges = 1;
        }
      } else if (effectiveSurvivalDiff === 'HEROICO') {
        aiMaster.nombre = `SEÑOR HEROICO (OL.${waveIdx})`;
        aiMaster.hpMax = 22 + waveHpScale + Math.floor((waveIdx - 1) / 2);
        aiMaster.hpActual = aiMaster.hpMax;
        aiMaster.daño = 6 + Math.floor(waveIdx / 2);
      } else {
        aiMaster.nombre = `CAMPEÓN DE ARENA (OL.${waveIdx})`;
        aiMaster.hpMax = 20 + waveHpScale;
        aiMaster.hpActual = aiMaster.hpMax;
        aiMaster.daño = 6 + Math.floor((waveIdx - 1) / 3);
      }
    } else if (alleyOpp) {
      aiMaster.nombre = alleyOpp.masterName;
      aiMaster.hpMax = alleyOpp.masterHp;
      aiMaster.hpActual = alleyOpp.masterHp;
      aiMaster.daño = alleyOpp.masterAtk;
    } else if (tournamentContender) {
      aiMaster.nombre = tournamentContender.name;
      aiMaster.hpMax = tournamentContender.masterHp;
      aiMaster.hpActual = tournamentContender.masterHp;
      aiMaster.daño = tournamentContender.masterAtk;
    } else if (opponentId === 'challenger_2') {
      aiMaster.nombre = 'VALERIA (ESCARCHA)';
    }

    const enemyProfile = resolveEnemySovereignProfile({
      opponentId,
      alleyOpp,
      tournamentContender,
      activeCampaignIndex: ctx.activeCampaignIndex,
      isSurvival: effectiveIsSurvival,
      survivalDiff: effectiveSurvivalDiff,
      survivalWave: effectiveSurvivalWave,
      isGladiatorDuel: effectiveIsGladiator,
      gladiatorRival: effectiveGladiatorRival,
      gladiatorHandicap: effectiveGladiatorHandicap,
    });
    aiMaster.nivel = enemyProfile.level;
    aiMaster.masterTitle = enemyProfile.title;
    aiMaster.haloColor = enemyProfile.haloColor;
    const enemyPassives = resolveSovereignPassiveStats(
      enemyProfile.title,
      enemyProfile.haloColor,
      enemyProfile.level
    );
    aiMaster.hpMax += enemyPassives.bonusHp;
    aiMaster.hpActual = aiMaster.hpMax;
    aiMaster.daño += enemyPassives.bonusAtk;
    effectiveAiStartingMana = Math.min(
      10,
      effectiveAiStartingMana + enemyPassives.startingManaBonus
    );
    if (enemyPassives.startingShieldCharges > 0) {
      const nextCharges =
        (aiMaster.shieldCharges ?? (aiMaster.hasShield ? 1 : 0)) +
        enemyPassives.startingShieldCharges;
      aiMaster.hasShield = true;
      aiMaster.shieldCharges = nextCharges;
    }
  }

  const isColiseumLateStage =
    effectiveIsSurvival &&
    (effectiveSurvivalDiff === 'PESADILLA' ? effectiveSurvivalWave >= 3 : effectiveSurvivalWave >= 5);
  const shouldSpawnRunes =
    ctx.activeCampaignIndex === 1 || ctx.activeCampaignIndex === 3 || isColiseumLateStage;

  const specialRunes: SpecialHexRune[] = [];
  if (shouldSpawnRunes) {
    const candidateHexIds = Object.keys(HEX_MAP)
      .map(Number)
      .filter((id) => id >= 12 && id <= 48 && id !== PLAYER_MASTER_START_HEX && id !== AI_MASTER_START_HEX);

    for (let i = candidateHexIds.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [candidateHexIds[i], candidateHexIds[j]] = [candidateHexIds[j], candidateHexIds[i]];
    }

    const count = rand() < 0.5 ? 2 : 3;
    const runeTypes: HexRuneType[] = ['LAVA', 'HEAL', 'MANA'];

    for (let idx = 0; idx < count; idx++) {
      const rType = runeTypes[idx % runeTypes.length];
      const hexTarget = candidateHexIds[idx];

      if (rType === 'LAVA') {
        specialRunes.push({
          hexId: hexTarget,
          type: 'LAVA',
          title: 'Runa de Fuego (Lava)',
          desc: '+2 Daño en el siguiente ataque, pero sufre 1 de quemadura al finalizar turno.',
          color: '#ea580c',
          emissive: '#f97316',
          symbol: '🔥',
        });
      } else if (rType === 'HEAL') {
        specialRunes.push({
          hexId: hexTarget,
          type: 'HEAL',
          title: 'Runa de Curación (Fuente de Manantial)',
          desc: 'Restaura +2 HP a la unidad que termine su turno en esta casilla.',
          color: '#059669',
          emissive: '#10b981',
          symbol: '💧',
        });
      } else if (rType === 'MANA') {
        specialRunes.push({
          hexId: hexTarget,
          type: 'MANA',
          title: 'Runa de Maná Cósmico',
          desc: 'Otorga +1 de Maná instantáneo al Invocador.',
          color: '#0284c7',
          emissive: '#38bdf8',
          symbol: '⚡',
        });
      }
    }
  }

  let battleTitle = 'Combate Táctico';
  let battleSubtitle = 'Preparando tablero y modelos 3D...';
  let battleAccent = '#38bdf8';
  let battleBgCandidates: string[] = [
    ...getColiseumImageCandidateUrls('NORMAL'),
    `${MAIN_CDN_BASE}/coliseo.webp`,
    `${MAIN_RAW_BASE}/coliseo.webp`,
  ];

  if (effectiveIsSurvival) {
    const diffLabel =
      effectiveSurvivalDiff === 'PESADILLA'
        ? 'Pesadilla'
        : effectiveSurvivalDiff === 'HEROICO'
        ? 'Heroico'
        : 'Normal';
    battleTitle = `Coliseo de Campeones`;
    battleSubtitle = `Dificultad ${diffLabel} • Oleada ${effectiveSurvivalWave}`;
    battleAccent =
      effectiveSurvivalDiff === 'PESADILLA'
        ? '#f43f5e'
        : effectiveSurvivalDiff === 'HEROICO'
        ? '#fbbf24'
        : '#38bdf8';

    const diffKey =
      effectiveSurvivalDiff === 'PESADILLA'
        ? 'NIGHTMARE'
        : effectiveSurvivalDiff === 'HEROICO'
        ? 'HEROIC'
        : 'NORMAL';

    battleBgCandidates = [
      ...getColiseumImageCandidateUrls(diffKey),
      ...getColiseumImageCandidateUrls('GENERAL'),
    ];
  } else if (effectiveIsGladiator && effectiveGladiatorRival) {
    battleTitle = `Duelo: ${effectiveGladiatorRival.name}`;
    battleSubtitle = `Coliseo de Gladiadores [${effectiveGladiatorHandicap}]`;
    battleAccent = '#f59e0b';
    battleBgCandidates = [
      ...getColiseumImageCandidateUrls('HEROIC'),
      ...getColiseumImageCandidateUrls('GENERAL'),
    ];
  } else if (tournamentContender) {
    battleTitle = `${tournamentContender.name}`;
    battleSubtitle = `Gran Torneo • Ronda ${tournamentContender.phaseRound || 1}`;
    battleAccent = '#f59e0b';
    battleBgCandidates = [
      ...getColiseumImageCandidateUrls('NORMAL'),
      ...getColiseumImageCandidateUrls('GENERAL'),
    ];
  } else if (alleyOpp) {
    battleTitle = `${alleyOpp.name}`;
    battleSubtitle = `Duelo Callejero • ${alleyOpp.archetype}`;
    battleAccent = alleyOpp.avatarColor || '#38bdf8';
    battleBgCandidates = [
      `${MAIN_CDN_BASE}/campamento.webp`,
      `${MAIN_RAW_BASE}/campamento.webp`,
      `${MAIN_CDN_BASE}/coliseo.webp`,
      `${MAIN_RAW_BASE}/coliseo.webp`,
    ];
  }

  return {
    shuffledPlayerDeck: shuffledPlayer,
    shuffledAiDeck: shuffledAI,
    initialUnits,
    specialRunes,
    playerStartingMana,
    aiStartingMana: effectiveAiStartingMana,
    aiTactics: aiConfig.tactics,
    aiSpells: aiConfig.spells,
    battleTitle,
    battleSubtitle,
    battleAccent,
    battleBgUrl: battleBgCandidates[0],
    battleBgCandidates,
    effectiveIsSurvival,
    effectiveSurvivalDiff,
    effectiveSurvivalWave,
    effectiveIsGladiator,
    effectiveGladiatorRival,
    effectiveGladiatorHandicap,
  };
}
