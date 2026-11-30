import { ColiseumDifficulty, DieData, Orb } from './types';
import { MasterCustomizationData } from './MasterPieceModal';
import { dexieStorage } from './dexieStorage';
import { AchievementProgression } from './types';
import { Achievement } from './TrophyModal';
import { DailyContract } from './TavernInterior';

export interface TournamentRollbackSnapshot {
  gold: number;
  deck: DieData[];
  orbs: Orb[];
  maxHp: number;
  level: number;
  exp: number;
  masterAtkBonus: number;
  masterStartingManaBonus: number;
  masterShieldChargeLevel: number;
  unlockedSpells: string[];
  maxSpellSlots: number;
  equippedSpells: string[];
  masterCustomization: MasterCustomizationData;
  forgeInventory: Record<string, number>;
  forgeMasteryLevel: number;
  forgeMasteryExp: number;
  forgeTotalAttempts: number;
  forgeTotalSuccesses: number;
  deckPresets: { name: string; dieIds: string[] }[];
  activeDeckPresetIndex: number | null;
  achievements: Achievement[];
  tieredAchievements: AchievementProgression[];
  dailyContracts: DailyContract[];
  defeatedTournamentContenders: string[];
  statsWon: number;
  statsMinionsSummoned: number;
  statsTitansAwakened: number;
  campaign1LossCount: number;
  survivalHighScore?: number;
  survivalHighScoresByDifficulty?: Record<ColiseumDifficulty, number>;
  statsColiseumLosses?: number;
  completedHouseTutorials?: string[];
}

export interface CampaignProgressData {
  status: 'INACTIVA' | 'EN_PROGRESO' | 'PAUSADA' | 'FINALIZADA';
  phase: 'ALLEY' | 'TOURNAMENT';
  fight: number;
  defeated: string[];
  round: 1 | 2 | 3;
  completed: boolean;
  completionsCount: number;
  claimedReward: boolean;
  campaignLosses: number;
  tournamentSavedSnapshot?: TournamentRollbackSnapshot | null;
  rngState?: {
    seed: number;
    rollCount: number;
    luckModifier: number;
  };
  lastSavedTimestamp?: number;
}

export interface PlayerPersistentState {
  playerName: string;
  playerGold: number;
  playerDeck: DieData[];
  orbBank: Orb[];
  unlockedSpells: string[];
  maxSpellSlots: number;
  equippedSpells: string[];
  activeCampaignIndex: number;
  unlockedCampaigns: number[];
  campaignsProgress: Record<number, CampaignProgressData>;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  alleyCurrentFight: number;
  defeatedAlleyOpponents: string[];
  campaign1LossCount: number;
  survivalHighScore: number;
  survivalHighScoresByDifficulty?: Partial<Record<ColiseumDifficulty, number>>;
  statsWon: number;
  statsCampaignLosses: number;
  statsColiseumLosses: number;
  statsMinionsSummoned: number;
  statsTitansAwakened: number;
  playerExp: number;
  playerLevel: number;
  maxPlayerHp: number;
  masterAtkBonus: number;
  masterStartingManaBonus: number;
  masterShieldChargeLevel: number;
  tournamentRound: 1 | 2 | 3;
  defeatedTournamentContenders?: string[];
  forgeInventory: Record<string, number>;
  forgeMasteryLevel: number;
  forgeMasteryExp: number;
  forgeTotalAttempts: number;
  forgeTotalSuccesses: number;
  masterCustomization: MasterCustomizationData;
  completedHouseTutorials: string[];
  deckPresets?: { name: string; dieIds: string[] }[];
  activeDeckPresetIndex?: number | null;
  dailyContracts?: DailyContract[];
  dailyContractsDate?: string;
}

export interface SavedPlayerProgressData extends Partial<PlayerPersistentState> {
  claimedAchievements?: string[];
  unlockedAchievements?: string[];
  achievementProgress?: Record<string, number>;
  tieredAchievements?: AchievementProgression[];
  statsLost?: number;
  timestamp?: number;
}

export const SAVE_STORAGE_KEY = 'dungeon_dice_save';

export function getCampaignSaveStorageKey(campaignIndex: number): string {
  return `dungeon_dice_campaign_${campaignIndex}_save`;
}

export function getCampaignIdbSlotKey(campaignIndex: number): string {
  return `campaign_${campaignIndex}_slot`;
}

const campaignSlotMemoryCache = new Map<number, CampaignProgressData>();
const hydratedCampaignSlots = new Set<number>();
const inFlightCampaignSlotReads = new Map<number, Promise<CampaignProgressData | null>>();

function parseCampaignSlotRecord(raw: unknown): CampaignProgressData | null {
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (
      parsed &&
      typeof parsed === 'object' &&
      ('phase' in parsed || 'status' in parsed || 'fight' in parsed)
    ) {
      return parsed as CampaignProgressData;
    }
    return null;
  } catch {
    return null;
  }
}

function pickNewestCampaignSlot(
  ...candidates: Array<CampaignProgressData | null | undefined>
): CampaignProgressData | null {
  let best: CampaignProgressData | null = null;
  let bestTime = -1;
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const ts = typeof cand.lastSavedTimestamp === 'number' ? cand.lastSavedTimestamp : 0;
    if (!best || ts > bestTime) {
      best = cand;
      bestTime = ts;
    }
  }
  return best;
}

function readLocalIndividualCampaignSlot(campaignIndex: number): CampaignProgressData | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const primaryRaw = localStorage.getItem(getCampaignSaveStorageKey(campaignIndex));
    const idbFallbackRaw = localStorage.getItem(
      `idb_fallback_gameProgress_${getCampaignIdbSlotKey(campaignIndex)}`
    );
    return pickNewestCampaignSlot(
      parseCampaignSlotRecord(primaryRaw),
      parseCampaignSlotRecord(idbFallbackRaw)
    );
  } catch {
    return null;
  }
}

function writeLocalCampaignSlot(campaignIndex: number, slotData: CampaignProgressData): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const key = getCampaignSaveStorageKey(campaignIndex);
    const payload = {
      campaignIndex,
      ...slotData,
    };
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Guarda el progreso individual de una campaña específica en su propio slot persistente
 * tanto en localStorage como en IndexedDB (Dexie), esperando a que el commit de IndexedDB finalice.
 */
export async function saveIndividualCampaignProgress(
  campaignIndex: number,
  campaignData: CampaignProgressData,
  extraContext?: {
    playerName?: string;
    playerLevel?: number;
  }
): Promise<boolean> {
  try {
    const key = getCampaignSaveStorageKey(campaignIndex);
    const payload = {
      campaignIndex,
      ...campaignData,
      playerName: extraContext?.playerName || 'Viajero',
      playerLevel: extraContext?.playerLevel || 1,
      lastSavedTimestamp: Date.now(),
    };

    campaignSlotMemoryCache.set(campaignIndex, payload);
    hydratedCampaignSlots.add(campaignIndex);

    let localSlotOk = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(payload));
        localSlotOk = true;
      }
    } catch (_) {}

    const idbSlotOk = await dexieStorage.set(
      'gameProgress',
      getCampaignIdbSlotKey(campaignIndex),
      payload
    );
    return localSlotOk || idbSlotOk;
  } catch (e) {
    console.error(`Error saving individual campaign ${campaignIndex}:`, e);
    return false;
  }
}

/**
 * Carga y reconcilia de forma asíncrona el slot individual de una campaña específica
 * combinando localStorage, caché en memoria y `campaign_${idx}_slot` en IndexedDB,
 * rehidratando localStorage automáticamente si IndexedDB contiene un estado más reciente.
 */
export async function loadIndividualCampaignProgressAsync(
  campaignIndex: number
): Promise<CampaignProgressData | null> {
  const existingInFlight = inFlightCampaignSlotReads.get(campaignIndex);
  if (existingInFlight) {
    return existingInFlight;
  }

  let promise: Promise<CampaignProgressData | null> | null = null;
  promise = (async () => {
    const localSlot = readLocalIndividualCampaignSlot(campaignIndex);
    const cachedMemSlot = campaignSlotMemoryCache.get(campaignIndex) || null;
    let idbSlot: CampaignProgressData | null = null;

    try {
      const rawIdb = await dexieStorage.get<CampaignProgressData>(
        'gameProgress',
        getCampaignIdbSlotKey(campaignIndex)
      );
      idbSlot = parseCampaignSlotRecord(rawIdb);
    } catch (_) {}

    hydratedCampaignSlots.add(campaignIndex);
    const newest = pickNewestCampaignSlot(idbSlot, localSlot, cachedMemSlot);
    if (!newest) {
      return null;
    }

    campaignSlotMemoryCache.set(campaignIndex, newest);
    const localTime = localSlot?.lastSavedTimestamp || 0;
    const newestTime = newest.lastSavedTimestamp || 0;
    if (!localSlot || newestTime > localTime) {
      writeLocalCampaignSlot(campaignIndex, newest);
    }

    return newest;
  })().finally(() => {
    if (inFlightCampaignSlotReads.get(campaignIndex) === promise) {
      inFlightCampaignSlotReads.delete(campaignIndex);
    }
  });

  inFlightCampaignSlotReads.set(campaignIndex, promise);
  return promise;
}

/**
 * Carga de forma síncrona el archivo de guardado individual de una campaña específica
 * reconciliando localStorage (clave principal y respaldo idb_fallback) con el caché hidratado
 * desde IndexedDB, y disparando una hidratación asíncrona en segundo plano si aún no se consultó IDB.
 */
export function loadIndividualCampaignProgress(campaignIndex: number): CampaignProgressData | null {
  try {
    const localSlot = readLocalIndividualCampaignSlot(campaignIndex);
    const cachedMemSlot = campaignSlotMemoryCache.get(campaignIndex) || null;

    if (!hydratedCampaignSlots.has(campaignIndex) && typeof window !== 'undefined') {
      void loadIndividualCampaignProgressAsync(campaignIndex);
    }

    const newest = pickNewestCampaignSlot(cachedMemSlot, localSlot);
    if (newest) {
      campaignSlotMemoryCache.set(campaignIndex, newest);
      const localTime = localSlot?.lastSavedTimestamp || 0;
      const newestTime = newest.lastSavedTimestamp || 0;
      if (!localSlot || newestTime > localTime) {
        writeLocalCampaignSlot(campaignIndex, newest);
      }
    }
    return newest;
  } catch {
    return null;
  }
}

/**
 * Guarda el progreso completo en localStorage e IndexedDB mediante Dexie,
 * esperando a que todas las transacciones se completen antes de reportar éxito.
 */
export async function savePlayerProgressToStorage(
  state: PlayerPersistentState,
  achievements: Achievement[],
  tieredAchievements: AchievementProgression[]
): Promise<boolean> {
  try {
    const achievementProgress: Record<string, number> = {};
    achievements.forEach((a) => {
      if (typeof a.progress === 'number' && a.progress > 0) {
        achievementProgress[a.id] = a.progress;
      }
    });

    const saveData = {
      ...state,
      claimedAchievements: achievements.filter((a) => a.isClaimed).map((a) => a.id),
      unlockedAchievements: achievements.filter((a) => a.isUnlocked || a.isClaimed).map((a) => a.id),
      achievementProgress,
      tieredAchievements,
      timestamp: Date.now(),
    };

    let localSaveOk = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saveData));
        localSaveOk = true;
      }
    } catch (_) {}

    // Sincronizar claves auxiliares únicamente en el acto de guardado manual unificado
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('HEX_COMPLETED_HOUSE_TUTORIALS', JSON.stringify(state.completedHouseTutorials || []));
        localStorage.setItem('dungeon_dice_defeated_tourney', JSON.stringify(state.defeatedTournamentContenders || []));
        if (state.deckPresets) {
          localStorage.setItem('dungeon_dice_presets', JSON.stringify(state.deckPresets));
        }
        if (state.dailyContracts && state.dailyContractsDate) {
          localStorage.setItem('dungeon_dice_contracts_date', state.dailyContractsDate);
          localStorage.setItem('dungeon_dice_active_contracts', JSON.stringify(state.dailyContracts));
        }
      }
    } catch (_) {}

    const idbWrites: Promise<boolean>[] = [
      dexieStorage.set('gameProgress', 'main_save', saveData),
      dexieStorage.set('inventory', 'player_deck', state.playerDeck),
      dexieStorage.set('inventory', 'player_orbs', state.orbBank),
      dexieStorage.set('inventory', 'forge_inventory', state.forgeInventory),
      dexieStorage.set('customization', 'master_piece', state.masterCustomization),
      dexieStorage.set('customization', 'tiered_achievements', tieredAchievements),
    ];

    const campaignWrites: Promise<boolean>[] = [];
    if (state.campaignsProgress) {
      Object.entries(state.campaignsProgress).forEach(([idxStr, campData]) => {
        const campIdx = parseInt(idxStr, 10);
        if (!isNaN(campIdx) && campData) {
          campaignWrites.push(
            saveIndividualCampaignProgress(campIdx, campData, {
              playerName: state.playerName,
              playerLevel: state.playerLevel,
            })
          );
        }
      });
    }

    const [idbResults] = await Promise.all([
      Promise.all(idbWrites),
      Promise.all(campaignWrites),
    ]);
    const idbMainSaveOk = idbResults[0] === true;

    return localSaveOk || idbMainSaveOk;
  } catch (e) {
    console.error('Error saving game progress:', e);
    return false;
  }
}

/**
 * Lee de forma síncrona el archivo de guardado principal desde localStorage
 */
export function loadPlayerProgressFromStorage(): SavedPlayerProgressData | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.playerName) {
      // Migración defensiva para partidas antiguas cuyos campos solo existían en claves auxiliares
      if (parsed.completedHouseTutorials === undefined) {
        try {
          const legacyTuts = localStorage.getItem('HEX_COMPLETED_HOUSE_TUTORIALS');
          if (legacyTuts) parsed.completedHouseTutorials = JSON.parse(legacyTuts);
        } catch (_) {}
      }
      if (parsed.defeatedTournamentContenders === undefined) {
        try {
          const legacyTourney = localStorage.getItem('dungeon_dice_defeated_tourney');
          if (legacyTourney) parsed.defeatedTournamentContenders = JSON.parse(legacyTourney);
        } catch (_) {}
      }
      if (parsed.deckPresets === undefined) {
        try {
          const legacyPresets = localStorage.getItem('dungeon_dice_presets');
          if (legacyPresets) parsed.deckPresets = JSON.parse(legacyPresets);
        } catch (_) {}
      }
      if (parsed.masterCustomization === undefined) {
        try {
          const legacyCustom = localStorage.getItem('dungeon_dice_master_customization');
          if (legacyCustom) parsed.masterCustomization = JSON.parse(legacyCustom);
        } catch (_) {}
      }
      if (parsed.tieredAchievements === undefined) {
        try {
          const legacyTiered = localStorage.getItem('dungeon_dice_tiered_achievements');
          if (legacyTiered) parsed.tieredAchievements = JSON.parse(legacyTiered);
        } catch (_) {}
      }

      // Si existen guardados individuales más recientes para alguna campaña, reconciliarlos
      const activeCampIdx = typeof parsed.activeCampaignIndex === 'number' ? parsed.activeCampaignIndex : 0;
      [0, 1, 2, 3].forEach((campIdx) => {
        const indSave = loadIndividualCampaignProgress(campIdx);
        if (indSave && parsed.campaignsProgress) {
          const currentMain = parsed.campaignsProgress[campIdx];
          const indTime = indSave.lastSavedTimestamp || 0;
          const mainTime = currentMain?.lastSavedTimestamp || parsed.timestamp || 0;
          if (indTime > mainTime) {
            const mergedCamp = {
              ...currentMain,
              ...indSave,
            };
            parsed.campaignsProgress[campIdx] = mergedCamp;
            if (campIdx === activeCampIdx) {
              if (mergedCamp.phase) parsed.campaignPhase = mergedCamp.phase;
              if (mergedCamp.fight !== undefined) parsed.alleyCurrentFight = mergedCamp.fight;
              if (Array.isArray(mergedCamp.defeated)) {
                parsed.defeatedAlleyOpponents = [...mergedCamp.defeated];
              }
              if (mergedCamp.round !== undefined) parsed.tournamentRound = mergedCamp.round;
            }
          }
        }
      });
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Carga y reconcilia de forma asíncrona la partida guardada combinando localStorage
 * y el respaldo completo de IndexedDB (gameProgress/main_save, slots de campaña,
 * inventory/* y customization/*). Si localStorage fue vaciado o está desactualizado,
 * recupera íntegramente el progreso desde IndexedDB y rehidrata localStorage.
 */
export async function loadPlayerProgressFromStorageAsync(): Promise<SavedPlayerProgressData | null> {
  const localData = loadPlayerProgressFromStorage();

  let idbMainSave: SavedPlayerProgressData | null = null;
  let idbDeck: DieData[] | null = null;
  let idbOrbs: Orb[] | null = null;
  let idbForgeInventory: Record<string, number> | null = null;
  let idbMasterPiece: MasterCustomizationData | null = null;
  let idbTieredAchievements: AchievementProgression[] | null = null;
  let idbCampaignSlots: Array<CampaignProgressData | null> = [null, null, null, null];

  try {
    const [
      mainSave,
      deck,
      orbs,
      forgeInv,
      masterPiece,
      tieredAch,
      c0,
      c1,
      c2,
      c3,
    ] = await Promise.all([
      dexieStorage.get<SavedPlayerProgressData>('gameProgress', 'main_save'),
      dexieStorage.get<DieData[]>('inventory', 'player_deck'),
      dexieStorage.get<Orb[]>('inventory', 'player_orbs'),
      dexieStorage.get<Record<string, number>>('inventory', 'forge_inventory'),
      dexieStorage.get<MasterCustomizationData>('customization', 'master_piece'),
      dexieStorage.get<AchievementProgression[]>('customization', 'tiered_achievements'),
      loadIndividualCampaignProgressAsync(0),
      loadIndividualCampaignProgressAsync(1),
      loadIndividualCampaignProgressAsync(2),
      loadIndividualCampaignProgressAsync(3),
    ]);

    idbMainSave = mainSave && typeof mainSave === 'object' && mainSave.playerName ? mainSave : null;
    idbDeck = Array.isArray(deck) ? deck : null;
    idbOrbs = Array.isArray(orbs) ? orbs : null;
    idbForgeInventory = forgeInv && typeof forgeInv === 'object' ? forgeInv : null;
    idbMasterPiece = masterPiece && typeof masterPiece === 'object' ? masterPiece : null;
    idbTieredAchievements = Array.isArray(tieredAch) ? tieredAch : null;
    idbCampaignSlots = [c0, c1, c2, c3];
  } catch (_) {}

  if (!localData && !idbMainSave) {
    return null;
  }

  const localTime = localData?.timestamp || 0;
  const idbTime = idbMainSave?.timestamp || 0;
  const shouldPreferIdbMain = Boolean(idbMainSave && (!localData || idbTime > localTime));

  const baseSave = shouldPreferIdbMain
    ? { ...idbMainSave }
    : { ...localData };

  // Completar inventarios o personalización desde los almacenes dedicados de IndexedDB si faltan o si se recuperó desde IndexedDB
  if ((!Array.isArray(baseSave.playerDeck) || baseSave.playerDeck.length === 0) && idbDeck && idbDeck.length > 0) {
    baseSave.playerDeck = idbDeck;
  }
  if (!Array.isArray(baseSave.orbBank) && idbOrbs) {
    baseSave.orbBank = idbOrbs;
  }
  if ((!baseSave.forgeInventory || Object.keys(baseSave.forgeInventory).length === 0) && idbForgeInventory) {
    baseSave.forgeInventory = idbForgeInventory;
  }
  if (idbMasterPiece && (!baseSave.masterCustomization || shouldPreferIdbMain)) {
    baseSave.masterCustomization = idbMasterPiece;
  }
  if (idbTieredAchievements && idbTieredAchievements.length > 0 && (!baseSave.tieredAchievements || shouldPreferIdbMain)) {
    baseSave.tieredAchievements = idbTieredAchievements;
  }

  // Reconciliar slots individuales de campañas desde localStorage e IndexedDB eligiendo el más reciente
  const existingProgress =
    baseSave.campaignsProgress && typeof baseSave.campaignsProgress === 'object'
      ? baseSave.campaignsProgress
      : {};
  const mergedCampaignsProgress: Record<number, CampaignProgressData> = {
    ...existingProgress,
  };
  const activeCampIdx =
    typeof baseSave.activeCampaignIndex === 'number' ? baseSave.activeCampaignIndex : 0;

  [0, 1, 2, 3].forEach((campIdx) => {
    const currentMain = mergedCampaignsProgress[campIdx];
    const localSlot = readLocalIndividualCampaignSlot(campIdx);
    const idbSlot = idbCampaignSlots[campIdx];

    const localSlotTime = localSlot?.lastSavedTimestamp || 0;
    const idbSlotTime = idbSlot?.lastSavedTimestamp || 0;
    const mainCampTime = currentMain?.lastSavedTimestamp || baseSave.timestamp || 0;

    const newestSlot = pickNewestCampaignSlot(
      idbSlot,
      localSlot,
      campaignSlotMemoryCache.get(campIdx)
    );
    const newestSlotTime = Math.max(
      localSlotTime,
      idbSlotTime,
      newestSlot?.lastSavedTimestamp || 0
    );

    if (newestSlot) {
      campaignSlotMemoryCache.set(campIdx, newestSlot);
      if (!localSlot || newestSlotTime > localSlotTime) {
        writeLocalCampaignSlot(campIdx, newestSlot);
      }
      if (!currentMain || newestSlotTime > mainCampTime) {
        const mergedCamp = {
          ...currentMain,
          ...newestSlot,
        };
        mergedCampaignsProgress[campIdx] = mergedCamp;
        if (campIdx === activeCampIdx) {
          if (mergedCamp.phase) baseSave.campaignPhase = mergedCamp.phase;
          if (mergedCamp.fight !== undefined) baseSave.alleyCurrentFight = mergedCamp.fight;
          if (Array.isArray(mergedCamp.defeated)) {
            baseSave.defeatedAlleyOpponents = [...mergedCamp.defeated];
          }
          if (mergedCamp.round !== undefined) baseSave.tournamentRound = mergedCamp.round;
        }
      }
    } else if (currentMain) {
      campaignSlotMemoryCache.set(campIdx, currentMain);
      if (!localSlot) {
        writeLocalCampaignSlot(campIdx, currentMain);
      }
    }
  });

  if (Object.keys(mergedCampaignsProgress).length > 0) {
    baseSave.campaignsProgress = mergedCampaignsProgress;
  }

  // Si localStorage había perdido el guardado principal, rehidratarlo de inmediato desde IndexedDB
  if (!localData && baseSave && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(baseSave));
      if (Array.isArray(baseSave.completedHouseTutorials)) {
        localStorage.setItem('HEX_COMPLETED_HOUSE_TUTORIALS', JSON.stringify(baseSave.completedHouseTutorials));
      }
      if (Array.isArray(baseSave.defeatedTournamentContenders)) {
        localStorage.setItem('dungeon_dice_defeated_tourney', JSON.stringify(baseSave.defeatedTournamentContenders));
      }
      if (baseSave.masterCustomization) {
        localStorage.setItem('dungeon_dice_master_customization', JSON.stringify(baseSave.masterCustomization));
      }
      if (Array.isArray(baseSave.tieredAchievements)) {
        localStorage.setItem('dungeon_dice_tiered_achievements', JSON.stringify(baseSave.tieredAchievements));
      }
      if (Array.isArray(baseSave.deckPresets)) {
        localStorage.setItem('dungeon_dice_presets', JSON.stringify(baseSave.deckPresets));
      }
      if (Array.isArray(baseSave.dailyContracts) && baseSave.dailyContractsDate) {
        localStorage.setItem('dungeon_dice_contracts_date', baseSave.dailyContractsDate);
        localStorage.setItem('dungeon_dice_active_contracts', JSON.stringify(baseSave.dailyContracts));
      }
    } catch (_) {}
  }

  return baseSave;
}
