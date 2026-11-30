import { Achievement } from './TrophyModal';
import { AchievementProgression, ColiseumDifficulty, DieData, Orb } from './types';
import { CATALOG_GRIMOIRE_SPELLS } from './gameCatalogData';

// MAPEO DE EQUIVALENCIAS MUTUAMENTE EXCLUYENTES:
// Se excluyen todos los pares con recompensas asimétricas (HP permanente vs. materiales de forja)
// para evitar que cobrar un logro clásico bloquee catalizadores/materiales avanzados o viceversa.
export const MUTUAL_ACHIEVEMENT_LINKS: Record<string, { tieredId: string; levelNumber: number }> = {};

export interface ClassicAchievementSnapshot {
  completedHouseTutorialsCount: number;
  defeatedAlleyOpponentsCount: number;
  campaignsProgress: Record<number, { completed?: boolean }>;
  playerDeck: DieData[];
  maxSpellSlots: number;
  unlockedSpells: string[];
  survivalHighScore: number;
  survivalWave: number;
  isSurvivalMode: boolean;
  orbBank: Orb[];
  masterOrbs?: Orb[];
  forgeInventory: Record<string, number>;
  manaJ1: number;
  myMinionsCount: number;
  totalBankedCount: number;
  isTutorialBattleActive?: boolean;
}

export interface TieredAchievementSnapshot {
  statsWon: number;
  survivalHighScore: number;
  survivalHighScoresByDifficulty?: Partial<Record<ColiseumDifficulty, number>>;
  survivalWave: number;
  isSurvivalMode: boolean;
  survivalDifficulty: ColiseumDifficulty;
  campaignsProgress: Record<number, { completed?: boolean }>;
  unlockedSpells: string[];
  maxSpellSlots: number;
  playerDeck: DieData[];
  forgeMasteryLevel: number;
}

/**
 * Función pura que evalúa los ~30 logros clásicos contra un snapshot de progreso/combate.
 * Retorna la referencia original `prev` si ningún campo cambió.
 */
export function evaluateClassicAchievements(
  prev: Achievement[],
  snapshot: ClassicAchievementSnapshot
): Achievement[] {
  const {
    completedHouseTutorialsCount,
    defeatedAlleyOpponentsCount,
    campaignsProgress,
    playerDeck,
    maxSpellSlots,
    unlockedSpells,
    survivalHighScore,
    survivalWave,
    isSurvivalMode,
    orbBank,
    masterOrbs = [],
    forgeInventory,
    manaJ1,
    myMinionsCount,
    totalBankedCount,
    isTutorialBattleActive = false,
  } = snapshot;

  const completedWaves = Math.max(
    0,
    survivalHighScore || 0,
    isSurvivalMode && survivalWave > 1 ? survivalWave - 1 : 0
  );

  let anyChanged = false;
  const updated = prev.map((a) => {
    if (isTutorialBattleActive && a.id !== 'ach_all_tutorials') {
      return a;
    }

    let newProgress = a.progress || 0;
    let isNowUnlocked = a.isUnlocked;

    if (a.id === 'ach_all_tutorials') {
      newProgress = Math.max(newProgress, Math.min(12, completedHouseTutorialsCount));
      if (newProgress >= 12) isNowUnlocked = true;
    } else if (a.id === 'ach_alley_first') {
      newProgress = Math.max(newProgress, Math.min(1, defeatedAlleyOpponentsCount));
      if (newProgress >= 1) isNowUnlocked = true;
    } else if (a.id === 'ach_alley_12') {
      newProgress = Math.max(newProgress, Math.min(12, defeatedAlleyOpponentsCount));
      if (newProgress >= 12) isNowUnlocked = true;
    } else if (a.id === 'ach_tourney_champ') {
      if (campaignsProgress[0]?.completed) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_camp_2') {
      if (campaignsProgress[1]?.completed) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_camp_3') {
      if (campaignsProgress[2]?.completed) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_camp_4') {
      if (campaignsProgress[3]?.completed) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_coliseum_first_win') {
      newProgress = Math.min(1, completedWaves);
      if (newProgress >= 1) isNowUnlocked = true;
    } else if (a.id === 'ach_coliseum_wave_3') {
      newProgress = Math.min(3, completedWaves);
      if (newProgress >= 3) isNowUnlocked = true;
    } else if (a.id === 'ach_coliseum_wave_5') {
      newProgress = Math.min(5, completedWaves);
      if (newProgress >= 5) isNowUnlocked = true;
    } else if (a.id === 'ach_coliseum_wave_10') {
      newProgress = Math.min(10, completedWaves);
      if (newProgress >= 10) isNowUnlocked = true;
    } else if (a.id === 'ach_all_campaigns') {
      const completedCount = [0, 1, 2, 3].filter((idx) => campaignsProgress[idx]?.completed).length;
      newProgress = completedCount;
      if (completedCount >= 4) {
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_deck_24') {
      const currentDeckCount = Math.min(24, playerDeck.filter((d) => d.enMazo).length);
      if (currentDeckCount >= 24) isNowUnlocked = true;
      newProgress = isNowUnlocked ? 24 : currentDeckCount;
    } else if (a.id === 'ach_forge_first_die') {
      const hasForgedDie = playerDeck.some((d) => d.id.startsWith('d_forge_'));
      if (hasForgedDie) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_forge_orb_crystal') {
      const hasForgedOrb =
        orbBank.some((o) => o.id.startsWith('o_forge_')) ||
        playerDeck.some((d) => d.attachedOrbs.some((o) => o.id.startsWith('o_forge_'))) ||
        masterOrbs.some((o) => o.id.startsWith('o_forge_'));
      if (hasForgedOrb) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_forge_legendary_throne') {
      const hasThroneDie = playerDeck.some(
        (d) => d.id.startsWith('d_forge_') && d.rarity.name === 'Legendario'
      );
      if (hasThroneDie) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_forge_materials_hoarder') {
      const totalMats = Object.values(forgeInventory).reduce((acc, count) => acc + count, 0);
      newProgress = Math.max(newProgress, Math.min(15, totalMats));
      if (totalMats >= 15) {
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_spell_slot') {
      newProgress = Math.min(2, maxSpellSlots);
      if (maxSpellSlots >= 2) isNowUnlocked = true;
    } else if (a.id === 'ach_max_slots') {
      newProgress = Math.min(4, maxSpellSlots);
      if (maxSpellSlots >= 4) isNowUnlocked = true;
    } else if (a.id === 'ach_all_basic_spells') {
      const basicIds = ['rayo', 'escudo', 'transposicion', 'juicio'];
      const ownedBasics = basicIds.filter((id) => unlockedSpells.includes(id)).length;
      newProgress = ownedBasics;
      if (ownedBasics >= basicIds.length) isNowUnlocked = true;
    } else if (a.id === 'ach_all_advanced_spells') {
      const advIds = ['tormenta', 'vinculo', 'prision', 'ira_ra', 'gravedad', 'supremo'];
      const ownedAdv = advIds.filter((id) => unlockedSpells.includes(id)).length;
      newProgress = ownedAdv;
      if (ownedAdv >= advIds.length) isNowUnlocked = true;
    } else if (a.id === 'ach_all_grimoire_spells') {
      const totalCatalog = Object.keys(CATALOG_GRIMOIRE_SPELLS).length;
      const totalOwned = Object.keys(CATALOG_GRIMOIRE_SPELLS).filter((id) =>
        unlockedSpells.includes(id)
      ).length;
      newProgress = totalOwned;
      if (totalOwned >= totalCatalog) isNowUnlocked = true;
    } else if (a.id === 'ach_mana_surge') {
      newProgress = Math.max(newProgress, Math.min(10, manaJ1));
      if (manaJ1 >= 10) isNowUnlocked = true;
    } else if (a.id === 'ach_minions_4') {
      newProgress = Math.max(newProgress, Math.min(4, myMinionsCount));
      if (myMinionsCount >= 4) isNowUnlocked = true;
    } else if (a.id === 'ach_full_minion_limit') {
      newProgress = Math.max(newProgress, Math.min(6, myMinionsCount));
      if (myMinionsCount >= 6) isNowUnlocked = true;
    } else if (a.id === 'ach_bank_master') {
      newProgress = Math.max(newProgress, Math.min(5, totalBankedCount));
      if (totalBankedCount >= 5) isNowUnlocked = true;
    } else if (a.id === 'ach_orb_collector') {
      const distinctOrbTypes = new Set<string>();
      orbBank.forEach((o) => {
        distinctOrbTypes.add(o.name || o.element || o.id);
      });
      playerDeck.forEach((d) => {
        d.attachedOrbs.forEach((o) => {
          distinctOrbTypes.add(o.name || o.element || o.id);
        });
      });
      masterOrbs.forEach((o) => {
        distinctOrbTypes.add(o.name || o.element || o.id);
      });
      newProgress = Math.max(newProgress, Math.min(4, distinctOrbTypes.size));
      if (distinctOrbTypes.size >= 4) isNowUnlocked = true;
    } else if (a.id === 'ach_legendary_gemmed') {
      let maxDistinctCount = 0;
      playerDeck.forEach((d) => {
        if (d.rarity.name === 'Legendario' && d.attachedOrbs.length > 0) {
          const distinctTypes = new Set(
            d.attachedOrbs.map((o) => (o.element || o.name || '').trim().toLowerCase())
          );
          if (distinctTypes.size > maxDistinctCount) {
            maxDistinctCount = distinctTypes.size;
          }
        }
      });
      newProgress = Math.max(newProgress, Math.min(3, maxDistinctCount));
      if (maxDistinctCount >= 3) {
        isNowUnlocked = true;
      }
    } else if (a.id === 'ach_orb_equip') {
      const hasEquippedOrb = playerDeck.some((d) => d.attachedOrbs.length > 0);
      if (hasEquippedOrb) {
        newProgress = 1;
        isNowUnlocked = true;
      }
    }

    if ((isNowUnlocked || a.isClaimed) && typeof a.maxProgress === 'number' && a.maxProgress > 0) {
      newProgress = Math.max(newProgress, a.maxProgress);
      isNowUnlocked = true;
    }

    if (newProgress !== a.progress || isNowUnlocked !== a.isUnlocked) {
      anyChanged = true;
      return {
        ...a,
        progress: newProgress,
        isUnlocked: isNowUnlocked,
      };
    }
    return a;
  });

  return anyChanged ? updated : prev;
}

/**
 * Función pura que evalúa los logros escalonados de 4 niveles.
 * Retorna la referencia original `prev` si ningún campo cambió.
 */
export function evaluateTieredAchievements(
  prev: AchievementProgression[],
  snapshot: TieredAchievementSnapshot
): AchievementProgression[] {
  const {
    statsWon,
    survivalHighScore,
    survivalHighScoresByDifficulty,
    survivalWave,
    isSurvivalMode,
    survivalDifficulty,
    campaignsProgress,
    unlockedSpells,
    maxSpellSlots,
    playerDeck,
    forgeMasteryLevel,
  } = snapshot;

  let anyChanged = false;
  const updated = prev.map((ach) => {
    let currentVal = ach.currentValue;
    let unlockedLvl = ach.unlockedLevel;

    if (ach.id === 'tiered_maestro_supervivencia') {
      const liveClearedWaves = isSurvivalMode && (survivalWave || 0) > 1 ? (survivalWave || 0) - 1 : 0;
      const normalWaves = Math.max(
        0,
        survivalHighScoresByDifficulty?.NORMAL || 0,
        survivalDifficulty === 'NORMAL' ? liveClearedWaves : 0
      );
      const heroicWaves = Math.max(
        0,
        survivalHighScoresByDifficulty?.HEROICO || 0,
        survivalDifficulty === 'HEROICO' ? liveClearedWaves : 0
      );
      const nightmareWaves = Math.max(
        0,
        survivalHighScoresByDifficulty?.PESADILLA || 0,
        survivalDifficulty === 'PESADILLA' ? liveClearedWaves : 0
      );
      const completedWaves = Math.max(
        0,
        survivalHighScore || 0,
        normalWaves,
        heroicWaves,
        nightmareWaves,
        liveClearedWaves
      );
      currentVal = completedWaves;
      let nextLvl = unlockedLvl;
      if (completedWaves >= 5) {
        nextLvl = Math.max(nextLvl, 1);
      }
      if (nextLvl >= 1 && completedWaves >= 10) {
        nextLvl = Math.max(nextLvl, 2);
      }
      if (nextLvl >= 2 && Math.max(heroicWaves, nightmareWaves) >= 15) {
        nextLvl = Math.max(nextLvl, 3);
      }
      if (nextLvl >= 3 && nightmareWaves >= 20) {
        nextLvl = Math.max(nextLvl, 4);
      }
      unlockedLvl = nextLvl;
    } else if (ach.id === 'tiered_alquimia_prohibida') {
      const spellsCount = unlockedSpells.length;
      currentVal = spellsCount;
      let nextLvl = unlockedLvl;
      if (spellsCount >= 3) {
        nextLvl = Math.max(nextLvl, 1);
      }
      if (nextLvl >= 1 && spellsCount >= 6 && maxSpellSlots >= 2) {
        nextLvl = Math.max(nextLvl, 2);
      }
      if (
        nextLvl >= 2 &&
        spellsCount >= 8 &&
        unlockedSpells.includes('transposicion') &&
        unlockedSpells.includes('tormenta')
      ) {
        nextLvl = Math.max(nextLvl, 3);
      }
      if (nextLvl >= 3 && spellsCount >= 10 && unlockedSpells.includes('supremo')) {
        nextLvl = Math.max(nextLvl, 4);
      }
      unlockedLvl = nextLvl;
    } else if (ach.id === 'tiered_gran_cruzada') {
      const completedCount = [0, 1, 2, 3].filter((idx) => campaignsProgress[idx]?.completed).length;
      currentVal = statsWon;
      let nextLvl = unlockedLvl;
      if (statsWon >= 15) {
        nextLvl = Math.max(nextLvl, 1);
      }
      if (nextLvl >= 1 && statsWon >= 35 && completedCount >= 2) {
        nextLvl = Math.max(nextLvl, 2);
      }
      if (nextLvl >= 2 && statsWon >= 60 && completedCount >= 3) {
        nextLvl = Math.max(nextLvl, 3);
      }
      if (nextLvl >= 3 && statsWon >= 100 && campaignsProgress[3]?.completed) {
        nextLvl = Math.max(nextLvl, 4);
      }
      unlockedLvl = nextLvl;
    } else if (ach.id === 'tiered_senor_de_las_runas') {
      currentVal = forgeMasteryLevel;
      const multiGemmedCount = playerDeck.filter((d) => (d.attachedOrbs?.length || 0) >= 2).length;
      const legendaryTripleGemmedCount = playerDeck.filter(
        (d) => d.rarity?.name === 'Legendario' && (d.attachedOrbs?.length || 0) >= 3
      ).length;
      const activeDeckCount = playerDeck.filter((d) => d.enMazo).length;

      let nextLvl = unlockedLvl;
      if (forgeMasteryLevel >= 3) {
        nextLvl = Math.max(nextLvl, 1);
      }
      if (nextLvl >= 1 && forgeMasteryLevel >= 6 && multiGemmedCount >= 3) {
        nextLvl = Math.max(nextLvl, 2);
      }
      if (nextLvl >= 2 && forgeMasteryLevel >= 9 && legendaryTripleGemmedCount >= 1) {
        nextLvl = Math.max(nextLvl, 3);
      }
      if (nextLvl >= 3 && forgeMasteryLevel >= 12 && (activeDeckCount >= 24 || playerDeck.length >= 24)) {
        nextLvl = Math.max(nextLvl, 4);
      }
      unlockedLvl = nextLvl;
    }

    if (currentVal !== ach.currentValue || unlockedLvl !== ach.unlockedLevel) {
      anyChanged = true;
      return {
        ...ach,
        currentValue: currentVal,
        unlockedLevel: unlockedLvl,
      };
    }
    return ach;
  });

  return anyChanged ? updated : prev;
}

/**
 * Sincroniza de forma pura los cobros mutuos entre logros clásicos y avanzados.
 */
export function syncMutualAchievementClaims(
  classic: Achievement[],
  tiered: AchievementProgression[]
): {
  nextClassic: Achievement[];
  nextTiered: AchievementProgression[];
  classicChanged: boolean;
  tieredChanged: boolean;
} {
  let needsTieredUpdate = false;
  let needsClassicUpdate = false;

  Object.entries(MUTUAL_ACHIEVEMENT_LINKS).forEach(([classicId, link]) => {
    const c = classic.find((a) => a.id === classicId);
    const t = tiered.find((ta) => ta.id === link.tieredId);
    if (c && t) {
      if (c.isClaimed && !t.claimedLevels.includes(link.levelNumber)) {
        needsTieredUpdate = true;
      } else if (t.claimedLevels.includes(link.levelNumber) && !c.isClaimed) {
        needsClassicUpdate = true;
      }
    }
  });

  const nextTiered = needsTieredUpdate
    ? tiered.map((ta) => {
        const linksToApply = Object.entries(MUTUAL_ACHIEVEMENT_LINKS).filter(
          ([classicId, link]) =>
            link.tieredId === ta.id &&
            classic.some((a) => a.id === classicId && a.isClaimed) &&
            !ta.claimedLevels.includes(link.levelNumber)
        );
        if (linksToApply.length === 0) return ta;
        const newLevels = linksToApply.map(([, l]) => l.levelNumber);
        return {
          ...ta,
          claimedLevels: Array.from(new Set([...ta.claimedLevels, ...newLevels])),
        };
      })
    : tiered;

  const nextClassic = needsClassicUpdate
    ? classic.map((a) => {
        const link = MUTUAL_ACHIEVEMENT_LINKS[a.id];
        if (!link) return a;
        const t = nextTiered.find((ta) => ta.id === link.tieredId);
        if (t && t.claimedLevels.includes(link.levelNumber) && !a.isClaimed) {
          return { ...a, isClaimed: true };
        }
        return a;
      })
    : classic;

  return {
    nextClassic,
    nextTiered,
    classicChanged: needsClassicUpdate,
    tieredChanged: needsTieredUpdate,
  };
}
