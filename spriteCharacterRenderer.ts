import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { UniversalAssetCache } from './UniversalAssetCache';
import { drawRoundedRectPath } from './combatBoardAssets';
import { MAIN_CDN, MAIN_RAW } from './assetSources';
import { NpcSpriteProfile, resolveNpcSpriteProfile } from './npcSpriteRegistry';
import { drawIndividualizedNpcSpriteFrame } from './npcSpriteDrawer';

export type CharacterRenderMode = 'SPRITES' | '3D';

export type CharacterSpriteArchetype =
  | 'MASTER'
  | 'TITAN'
  | 'CREATURE_1'
  | 'CREATURE_2'
  | 'CREATURE_3'
  | 'CREATURE_4'
  | 'CREATURE_5'
  | 'CREATURE_6'
  | 'MERCHANT'
  | 'BLACKSMITH'
  | 'TAVERN_KEEPER'
  | 'CHALLENGER'
  | 'CITIZEN'
  | 'PLAYER';

export type CharacterSpriteThemePack = 'REPO_SPRITES';

export type CharacterSpriteAnimState = 'IDLE' | 'WALK' | 'ATTACK' | 'HIT';

export type SpriteSheetLayout = 'SINGLE' | 'STRIP_4X1' | 'GRID_4X2' | 'GRID_4X4' | 'GRID';

export interface CharacterSpriteOptions {
  spriteKey: string;
  archetype: CharacterSpriteArchetype;
  primaryColor: string;
  accentColor: string;
  candidateUrls?: string[];
  badgeText?: string;
  isBossOrMaster?: boolean;
  unitId?: string;
}

const RENDER_MODE_STORAGE_KEY = 'torneo_char_render_mode_v1';

function readInitialRenderMode(): CharacterRenderMode {
  if (typeof window === 'undefined') return 'SPRITES';
  try {
    const saved = window.localStorage.getItem(RENDER_MODE_STORAGE_KEY);
    if (saved === '3D' || saved === 'SPRITES') return saved;
  } catch (_) {}
  return 'SPRITES';
}

let currentCharacterRenderMode: CharacterRenderMode = readInitialRenderMode();
const renderModeListeners = new Set<(mode: CharacterRenderMode) => void>();

export function getCharacterRenderMode(): CharacterRenderMode {
  return currentCharacterRenderMode;
}

export function setCharacterRenderMode(mode: CharacterRenderMode): void {
  if (currentCharacterRenderMode === mode) return;
  currentCharacterRenderMode = mode;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(RENDER_MODE_STORAGE_KEY, mode);
    }
  } catch (_) {}
  renderModeListeners.forEach((cb) => {
    try {
      cb(mode);
    } catch (_) {}
  });
}

export function useCharacterRenderMode(): CharacterRenderMode {
  const [mode, setMode] = useState<CharacterRenderMode>(() => currentCharacterRenderMode);

  useEffect(() => {
    setMode(currentCharacterRenderMode);
    const listener = (nextMode: CharacterRenderMode) => setMode(nextMode);
    renderModeListeners.add(listener);
    return () => {
      renderModeListeners.delete(listener);
    };
  }, []);

  return mode;
}

// ============================================================================
// DESCUBRIMIENTO AUTOMÁTICO DE SPRITES EN https://github.com/endersonvivas48-oss/main
// ============================================================================

const IMAGE_EXT_REGEX = /\.webp$/i;

const NON_CHARACTER_SPRITE_PATH_REGEX =
  /(^|\/)(fondo|bg_|logro_|dado_|de_magma|icono_|campana_|orbe_|materials\/|halos\/|hechizos\/|contratos\/|iconos\/|logro\/|dados\/|orbs\/|backgrounds\/)/i;

const NON_CHARACTER_SPRITE_BASENAME_REGEX =
  /^(house|casa|medieval_house|shop|tienda|forge|forja|forja_fondo|tavern|taberna|arena|coliseo|church|iglesia|fountain|fuente|stall|puesto|lamp|farol|barrel|barril|crate|caja|cajas|pot|maceta|tree|arbol|tablero|floor|piso|cobble|carpet|alfombra|fondo|portada|campamento|codice|libro|logo|menu)(_|\d|$)/i;

const NON_CHARACTER_ID_REGEX =
  /^(house|casa|guide|cit|arena|coliseum|shop|forge|tavern)(_|$)/i;

function isNonCharacterSpritePath(filePath: string): boolean {
  const lower = (filePath || '').toLowerCase();
  if (NON_CHARACTER_SPRITE_PATH_REGEX.test(lower)) return true;
  const filename = lower.split('/').pop() || '';
  const base = normalizeToken(
    filename.replace(/\.[^.]+$/, '').replace(/^(sprite_|spr_)/i, '').replace(/_(4x4|4x2|4x1|sheet|sprite)$/i, '')
  );
  return NON_CHARACTER_SPRITE_BASENAME_REGEX.test(base);
}

interface RepoSpriteIndexState {
  version: number;
  loading: boolean;
  loaded: boolean;
  spriteFiles: string[]; // rutas relativas dentro de endersonvivas48-oss/main
}

const repoIndexState: RepoSpriteIndexState = {
  version: 0,
  loading: false,
  loaded: false,
  spriteFiles: [],
};

const repoIndexListeners = new Set<() => void>();

function notifyRepoIndexListeners(): void {
  repoIndexListeners.forEach((cb) => {
    try {
      cb();
    } catch (_) {}
  });
}

function normalizeToken(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

let repoIndexPromise: Promise<string[]> | null = null;

export function isDedicatedSpriteRepoPath(filePath: string): boolean {
  const lower = (filePath || '').toLowerCase();
  if (!IMAGE_EXT_REGEX.test(lower)) return false;
  if (isNonCharacterSpritePath(lower)) return false;
  if (
    /(^|\/)(sprites?|sprite_sheets?|spritesheets?|sheets?|personajes|characters|hd2d)\//i.test(
      lower
    )
  ) {
    return true;
  }
  const filename = lower.split('/').pop() || '';
  if (/(^|[_-])(sprite|spr|sheet|4x4|4x2|4x1)([_.-]|$)/i.test(filename)) {
    return true;
  }
  if (/^(player_master|rival_master|creature_[1-6]|criatura_[1-6]|titan_[1-6]|npc_)/i.test(filename)) {
    return true;
  }
  return false;
}

async function fetchRepoSpriteFileList(): Promise<string[]> {
  // 1. Consultar primero GitHub Trees API en vivo para detectar sprites recién subidos al repositorio
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = controller ? setTimeout(() => controller.abort(), 6500) : null;
    const res = await fetch(
      'https://api.github.com/repos/endersonvivas48-oss/main/git/trees/main?recursive=1',
      { mode: 'cors', cache: 'no-store', signal: controller?.signal }
    );
    if (tid) clearTimeout(tid);
    if (res.ok) {
      const json = (await res.json()) as { tree?: Array<{ path?: string; type?: string }> };
      if (Array.isArray(json.tree)) {
        const files = json.tree
          .filter((entry) => entry.type === 'blob' && entry.path && IMAGE_EXT_REGEX.test(entry.path))
          .map((entry) => entry.path!.replace(/^\/+/, ''));
        if (files.length > 0) return files;
      }
    }
  } catch (_) {}

  // 2. Respaldo con jsDelivr data API si GitHub API alcanza su límite temporal
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = controller ? setTimeout(() => controller.abort(), 7000) : null;
    const res = await fetch(
      'https://data.jsdelivr.com/v1/packages/gh/endersonvivas48-oss/main@main/flat',
      { mode: 'cors', signal: controller?.signal }
    );
    if (tid) clearTimeout(tid);
    if (res.ok) {
      const json = (await res.json()) as { files?: Array<{ name?: string }> };
      if (Array.isArray(json.files)) {
        const files = json.files
          .map((f) => (f.name || '').replace(/^\/+/, ''))
          .filter((p) => p && IMAGE_EXT_REGEX.test(p));
        if (files.length > 0) return files;
      }
    }
  } catch (_) {}

  return [];
}

export async function getRepoSpriteFilesAsync(force = false): Promise<string[]> {
  if (typeof window === 'undefined') return [];
  if (repoIndexState.loaded && !force) return repoIndexState.spriteFiles;
  if (repoIndexPromise && !force) return repoIndexPromise;

  repoIndexState.loading = true;
  const p = fetchRepoSpriteFileList()
    .then((allFiles) => {
      repoIndexState.loading = false;
      repoIndexState.loaded = true;
      repoIndexState.spriteFiles = allFiles;
      repoIndexState.version += 1;
      clearUnloadedSpriteEntries();
      notifyRepoIndexListeners();
      return allFiles;
    })
    .catch(() => {
      repoIndexState.loading = false;
      repoIndexState.loaded = true;
      return repoIndexState.spriteFiles;
    })
    .finally(() => {
      if (repoIndexPromise === p) {
        repoIndexPromise = null;
      }
    });

  repoIndexPromise = p;
  return p;
}

function ensureRepoSpriteIndexLoaded(force = false): void {
  void getRepoSpriteFilesAsync(force);
}

export function refreshRepoSprites(): void {
  loadedImageCache.clear();
  loadingImagePromises.clear();
  disposeCharacterSpriteResources();
  ensureRepoSpriteIndexLoaded(true);
}

export function getCachedRepoSpriteFiles(): string[] {
  return repoIndexState.spriteFiles;
}

export function subscribeRepoSpriteIndex(listener: () => void): () => void {
  repoIndexListeners.add(listener);
  return () => {
    repoIndexListeners.delete(listener);
  };
}

export function useRepoSpriteIndexStatus(): {
  loaded: boolean;
  loading: boolean;
  detectedSpriteCount: number;
  version: number;
} {
  const [snap, setSnap] = useState(() => ({
    loaded: repoIndexState.loaded,
    loading: repoIndexState.loading,
    detectedSpriteCount: countDedicatedSpritesInList(repoIndexState.spriteFiles),
    version: repoIndexState.version,
  }));

  useEffect(() => {
    ensureRepoSpriteIndexLoaded(false);
    const update = () => {
      setSnap({
        loaded: repoIndexState.loaded,
        loading: repoIndexState.loading,
        detectedSpriteCount: countDedicatedSpritesInList(repoIndexState.spriteFiles),
        version: repoIndexState.version,
      });
    };
    repoIndexListeners.add(update);
    return () => {
      repoIndexListeners.delete(update);
    };
  }, []);

  return snap;
}

function countDedicatedSpritesInList(files: string[]): number {
  return files.filter((p) => isDedicatedSpriteRepoPath(p)).length;
}

function getArchetypeTokens(
  opts: CharacterSpriteOptions,
  individualProfile: NpcSpriteProfile | null
): string[] {
  const tokens: string[] = [];
  const push = (t: string) => {
    const n = normalizeToken(t);
    if (n && !tokens.includes(n)) tokens.push(n);
  };

  if (individualProfile) {
    push(individualProfile.spriteSlug);
    push(`npc_${individualProfile.spriteSlug}`);
    if (!NON_CHARACTER_ID_REGEX.test(individualProfile.id)) {
      push(individualProfile.id);
    }
    if (
      opts.unitId &&
      opts.unitId !== 'master_j2' &&
      !NON_CHARACTER_ID_REGEX.test(opts.unitId)
    ) {
      push(opts.unitId);
    }
    return tokens;
  }

  if (opts.unitId && !NON_CHARACTER_ID_REGEX.test(opts.unitId)) {
    push(opts.unitId);
    push(opts.unitId.replace(/^(cit|guide|alley|house)_/i, ''));
  }
  if (opts.spriteKey) {
    push(opts.spriteKey);
    const cleanedKey = opts.spriteKey
      .replace(/^unit_inspect_(minion_lvl_|titan_|master_j1|master_j2_[^_]+_)/i, '')
      .replace(/^npc_(cit|guide|alley|house)_/i, '')
      .replace(/^npc_/i, '');
    push(cleanedKey);
  }

  switch (opts.archetype) {
    case 'PLAYER':
      push('player_master');
      push('player');
      push('jugador');
      push('master_avatar');
      push('rey_maestro');
      push('hero');
      break;
    case 'MASTER':
      if (opts.spriteKey.includes('master_j1')) {
        push('player_master');
        push('player');
        push('jugador');
        push('master_avatar');
      } else {
        push('rival_master');
        push('rival');
        push('master_j2');
      }
      break;
    case 'TITAN': {
      const titanMatch = opts.spriteKey.match(/titan_(\d+)/);
      const tNum = titanMatch ? titanMatch[1] : '';
      if (tNum) {
        push(`titan_${tNum}`);
        push(`asc${tNum}`);
        const titanAliases: Record<string, string[]> = {
          '1': ['espectro', 'vacio'],
          '2': ['guardian', 'ra', 'solar'],
          '3': ['devorador', 'sombra'],
          '4': ['tormenta', 'rayo'],
          '5': ['fenix'],
          '6': ['juicio', 'serafin'],
        };
        (titanAliases[tNum] || []).forEach(push);
      }
      push('titan');
      push('ascendido');
      break;
    }
    case 'CREATURE_1':
    case 'CREATURE_2':
    case 'CREATURE_3':
    case 'CREATURE_4':
    case 'CREATURE_5':
    case 'CREATURE_6': {
      const lvl = opts.archetype.replace('CREATURE_', '');
      push(`creature_${lvl}`);
      push(`criatura_${lvl}`);
      push(`l${lvl}`);
      const creatureAliases: Record<string, string[]> = {
        '1': ['infanteria', 'soldado'],
        '2': ['oficial', 'explorador'],
        '3': ['caballero', 'knight'],
        '4': ['arquero', 'archer'],
        '5': ['mago', 'mage'],
        '6': ['reina', 'queen'],
      };
      (creatureAliases[lvl] || []).forEach(push);
      break;
    }
    case 'CHALLENGER':
      push('npc_challenger');
      push('challenger');
      push('retador');
      break;
    case 'MERCHANT':
      push('npc_merchant');
      push('merchant');
      push('mercader');
      break;
    case 'BLACKSMITH':
      push('npc_blacksmith');
      push('blacksmith');
      push('herrero');
      break;
    case 'TAVERN_KEEPER':
      push('npc_tavern');
      push('tavern_keeper');
      push('tabernero');
      break;
    case 'CITIZEN':
      push('npc_citizen');
      push('citizen');
      push('ciudadano');
      break;
  }

  return tokens;
}

function buildRepoSpriteCandidateUrls(
  opts: CharacterSpriteOptions,
  individualProfile: NpcSpriteProfile | null
): string[] {
  const tokens = getArchetypeTokens(opts, individualProfile);
  const urls: string[] = [];
  const seen = new Set<string>();

  const pushPath = (repoPath: string) => {
    const clean = repoPath.replace(/^\/+/, '');
    if (!clean) return;
    const cdn = `${MAIN_CDN}/${clean}`;
    const raw = `${MAIN_RAW}/${clean}`;
    if (!seen.has(cdn)) {
      seen.add(cdn);
      urls.push(cdn);
    }
    if (!seen.has(raw)) {
      seen.add(raw);
      urls.push(raw);
    }
  };

  // 1. Coincidencias reales detectadas en el árbol del repositorio endersonvivas48-oss/main
  if (repoIndexState.spriteFiles.length > 0) {
    const scoredMatches: Array<{ path: string; score: number }> = [];
    for (const filePath of repoIndexState.spriteFiles) {
      if (isNonCharacterSpritePath(filePath)) continue;
      const lower = filePath.toLowerCase();
      const baseNoExt = normalizeToken(
        (lower.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/_(4x4|4x2|4x1|sheet)$/i, '')
      );
      const baseParts = baseNoExt.split('_').filter(Boolean);
      const inSpriteFolder = /(^|\/)(sprites?|sprite_sheets?|sheets?)\//i.test(lower);
      const hasSpriteKeyword = inSpriteFolder || /sprite/i.test(lower);

      // Para NPCs individualizados solo aceptar archivos de sprite dedicados con su identificador propio
      if (individualProfile && !hasSpriteKeyword && !isDedicatedSpriteRepoPath(filePath)) {
        continue;
      }

      let bestScore = 0;
      for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
        const tok = tokens[tIdx];
        if (!tok) continue;
        if (baseNoExt === tok || baseNoExt === `sprite_${tok}` || baseNoExt === `${tok}_sprite`) {
          bestScore = Math.max(
            bestScore,
            (inSpriteFolder ? 200 : hasSpriteKeyword ? 150 : 90) - tIdx
          );
        } else if (hasSpriteKeyword && tok.length >= 3) {
          const tokMatchedAsSegment =
            baseParts.includes(tok) || (tok.length >= 5 && baseNoExt.includes(tok));
          if (tokMatchedAsSegment) {
            bestScore = Math.max(bestScore, (inSpriteFolder ? 120 : 80) - tIdx);
          }
        }
      }

      if (bestScore > 0) {
        scoredMatches.push({ path: filePath, score: bestScore });
      }
    }

    scoredMatches.sort((a, b) => b.score - a.score);
    scoredMatches.slice(0, 12).forEach((m) => pushPath(m.path));

    // Si el árbol del repositorio ya fue indexado, evitar ráfagas de 404 especulativos para NPCs sin sprite propio
    if (individualProfile && urls.length === 0) {
      return urls;
    }
  }

  // 2. Rutas canónicas en raíz (sin /) y en subcarpeta sprites/ del repo main (solo .webp)
  if (urls.length === 0) {
    tokens.slice(0, 4).forEach((tok) => {
      pushPath(`sprite_${tok}_4x4.webp`);
      pushPath(`sprite_${tok}.webp`);
      pushPath(`${tok}_4x4.webp`);
      pushPath(`sprites/${tok}_4x4.webp`);
      pushPath(`sprites/${tok}.webp`);
      pushPath(`sprites/sprite_${tok}.webp`);
    });
  }

  // 3. Respaldo con las URLs de unidad/retrato solo cuando no existe modelo individual propio
  if (!individualProfile && opts.candidateUrls && opts.candidateUrls.length > 0) {
    for (const u of opts.candidateUrls) {
      if (u && !seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  }

  return urls;
}

// ============================================================================
// DETECCIÓN DE HOJA DE SPRITES (1x1, 4x1, 4x2, 4x4) Y TRANSPARENCIA
// ============================================================================

interface NormalizedBox {
  nx: number;
  ny: number;
  nw: number;
  nh: number;
}

interface AnalyzedSpriteImage {
  img: HTMLImageElement;
  layout: SpriteSheetLayout;
  hasAlphaBackground: boolean;
  cols: number;
  rows: number;
  cellBoxes: Array<Array<NormalizedBox | null>>;
  maxCellPxW: number;
  maxCellPxH: number;
  refCellPxW: number;
  refCellPxH: number;
}

const analyzedImageCache = new Map<string, AnalyzedSpriteImage>();
const loadedImageCache = new Map<string, HTMLImageElement>();
const loadingImagePromises = new Map<string, Promise<HTMLImageElement | null>>();

interface OpaqueBand {
  start: number;
  end: number;
}

function findAxisBands(profile: Float32Array, activeMin: number, activeMax: number): OpaqueBand[] {
  const activeSpan = Math.max(1, activeMax - activeMin + 1);
  const minGap = Math.max(2, Math.floor(activeSpan * 0.012));
  const rawBands: OpaqueBand[] = [];
  let inBand = false;
  let bandStart = activeMin;

  for (let i = activeMin; i <= activeMax; i++) {
    const hasPixels = profile[i] > 0.008;
    if (hasPixels && !inBand) {
      inBand = true;
      bandStart = i;
    } else if (!hasPixels && inBand) {
      rawBands.push({ start: bandStart, end: i - 1 });
      inBand = false;
    }
  }
  if (inBand) {
    rawBands.push({ start: bandStart, end: activeMax });
  }

  if (rawBands.length <= 1) return rawBands;

  const merged: OpaqueBand[] = [{ ...rawBands[0] }];
  for (let i = 1; i < rawBands.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = rawBands[i];
    if (cur.start - prev.end - 1 < minGap) {
      prev.end = cur.end;
    } else {
      merged.push({ ...cur });
    }
  }

  return merged;
}

function findRegularGridEdges(
  profile: Float32Array,
  activeMin: number,
  activeMax: number,
  count: number,
  fullLength: number
): number[] | null {
  if (count <= 1) return [0, fullLength];
  const activeSpan = activeMax - activeMin + 1;
  if (activeSpan < count * 16) return null;

  const searchHalf = Math.max(2, Math.floor(activeSpan * 0.045));
  const edges: number[] = [Math.max(0, activeMin - 1)];

  for (let i = 1; i < count; i++) {
    const target = Math.round(activeMin + (i / count) * activeSpan);
    const lo = Math.max(activeMin + 4, target - searchHalf);
    const hi = Math.min(activeMax - 4, target + searchHalf);
    let bestIdx = target;
    let bestVal = 1;
    for (let k = lo; k <= hi; k++) {
      if (profile[k] < bestVal) {
        bestVal = profile[k];
        bestIdx = k;
      }
    }
    if (bestVal > 0.04) return null;
    edges.push(bestIdx);
  }
  edges.push(Math.min(fullLength, activeMax + 2));

  const sliceWidths: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = edges[i];
    const end = edges[i + 1];
    let sliceOpaque = 0;
    for (let k = start; k < end; k++) {
      if (profile[k] > 0.015) sliceOpaque++;
    }
    if (sliceOpaque < 4) return null;
    sliceWidths.push(sliceOpaque);
  }
  const minSlice = Math.min(...sliceWidths);
  const maxSlice = Math.max(...sliceWidths);
  if (maxSlice > 0 && minSlice / maxSlice < 0.32) return null;

  return edges;
}

function bandsToUniformEdges(bands: OpaqueBand[], fullLength: number): number[] {
  const edges: number[] = [0];
  for (let i = 0; i < bands.length - 1; i++) {
    edges.push(Math.round((bands[i].end + 1 + bands[i + 1].start) * 0.5));
  }
  edges.push(fullLength);
  return edges;
}

function analyzeLoadedSpriteImage(img: HTMLImageElement, srcUrl: string): AnalyzedSpriteImage {
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const urlLower = (srcUrl || '').toLowerCase();

  let hasAlphaBackground = false;
  let probeData: Uint8ClampedArray | null = null;
  let sampleW = 0;
  let sampleH = 0;

  try {
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
    sampleW = Math.max(32, Math.round(img.naturalWidth * scale));
    sampleH = Math.max(32, Math.round(img.naturalHeight * scale));
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = sampleW;
    probeCanvas.height = sampleH;
    const pCtx = probeCanvas.getContext('2d');
    if (pCtx) {
      pCtx.drawImage(img, 0, 0, sampleW, sampleH);
      const data = pCtx.getImageData(0, 0, sampleW, sampleH).data;
      probeData = data;

      const alphaAt = (x: number, y: number) => {
        const cx = Math.max(0, Math.min(sampleW - 1, x));
        const cy = Math.max(0, Math.min(sampleH - 1, y));
        return data[(cy * sampleW + cx) * 4 + 3];
      };

      const cornerSamples = [
        alphaAt(1, 1),
        alphaAt(sampleW - 2, 1),
        alphaAt(1, sampleH - 2),
        alphaAt(sampleW - 2, sampleH - 2),
      ];
      hasAlphaBackground = cornerSamples.some((a) => a < 220);
    }
  } catch (_) {
    hasAlphaBackground = /\.webp(?:[?#]|$)/i.test(urlLower);
  }

  let cols = 1;
  let rows = 1;
  let colEdges: number[] = [0, Math.max(1, sampleW)];
  let rowEdges: number[] = [0, Math.max(1, sampleH)];

  const explicitDimMatch = urlLower.match(/(?:^|[^a-z0-9])([1-8])x([1-8])(?:[^a-z0-9]|$)/);
  if (explicitDimMatch) {
    const ec = parseInt(explicitDimMatch[1], 10);
    const er = parseInt(explicitDimMatch[2], 10);
    if (ec * er > 1) {
      cols = ec;
      rows = er;
      colEdges = Array.from({ length: cols + 1 }, (_, i) => Math.round((i / cols) * sampleW));
      rowEdges = Array.from({ length: rows + 1 }, (_, i) => Math.round((i / rows) * sampleH));
    }
  } else if (hasAlphaBackground && probeData && sampleW > 0 && sampleH > 0) {
    const colProfile = new Float32Array(sampleW);
    const rowProfile = new Float32Array(sampleH);
    let activeMinX = sampleW;
    let activeMaxX = -1;
    let activeMinY = sampleH;
    let activeMaxY = -1;

    for (let y = 0; y < sampleH; y++) {
      let rowOpaqueCount = 0;
      const rowOffset = y * sampleW;
      for (let x = 0; x < sampleW; x++) {
        if (probeData[(rowOffset + x) * 4 + 3] > 36) {
          rowOpaqueCount++;
          colProfile[x] += 1;
          if (x < activeMinX) activeMinX = x;
          if (x > activeMaxX) activeMaxX = x;
          if (y < activeMinY) activeMinY = y;
          if (y > activeMaxY) activeMaxY = y;
        }
      }
      rowProfile[y] = rowOpaqueCount / sampleW;
    }
    for (let x = 0; x < sampleW; x++) {
      colProfile[x] /= sampleH;
    }

    if (activeMaxX > activeMinX && activeMaxY > activeMinY) {
      const xBands = findAxisBands(colProfile, activeMinX, activeMaxX);
      const yBands = findAxisBands(rowProfile, activeMinY, activeMaxY);

      const isUniformBands = (bands: OpaqueBand[], minRatio: number, minSpanPx: number) => {
        if (bands.length <= 1 || bands.length > 8) return false;
        const spans = bands.map((b) => b.end - b.start + 1);
        const minS = Math.min(...spans);
        const maxS = Math.max(...spans);
        return minS >= minSpanPx && maxS > 0 && minS / maxS >= minRatio;
      };

      if (isUniformBands(xBands, 0.45, Math.max(10, Math.floor(sampleW * 0.06)))) {
        cols = xBands.length;
        colEdges = bandsToUniformEdges(xBands, sampleW);
      } else {
        for (const candidateCols of [6, 5, 4, 3, 2]) {
          const regEdges = findRegularGridEdges(
            colProfile,
            activeMinX,
            activeMaxX,
            candidateCols,
            sampleW
          );
          if (regEdges) {
            cols = candidateCols;
            colEdges = regEdges;
            break;
          }
        }
      }

      if (isUniformBands(yBands, cols > 1 ? 0.45 : 0.62, Math.max(10, Math.floor(sampleH * 0.06)))) {
        rows = yBands.length;
        rowEdges = bandsToUniformEdges(yBands, sampleH);
      } else {
        for (const candidateRows of [6, 5, 4, 3, 2]) {
          const regEdges = findRegularGridEdges(
            rowProfile,
            activeMinY,
            activeMaxY,
            candidateRows,
            sampleH
          );
          if (regEdges && (cols > 1 || candidateRows >= 3)) {
            rows = candidateRows;
            rowEdges = regEdges;
            break;
          }
        }
      }

      // Evitar falsos positivos de cuadrícula en sprites 1x1 con armas separadas, capas o aureolas flotantes
      if (cols === 1 && rows > 1 && (rows === 2 || ratio <= 1.35)) {
        rows = 1;
        rowEdges = [0, sampleH];
      }
      if (rows === 1 && cols === 2 && ratio < 1.65) {
        cols = 1;
        colEdges = [0, sampleW];
      }
    }
  } else if (ratio >= 3.2) {
    cols = 4;
    rows = 1;
    colEdges = Array.from({ length: 5 }, (_, i) => Math.round((i / 4) * sampleW));
    rowEdges = [0, sampleH];
  } else if (ratio >= 1.65 && ratio <= 2.4 && img.naturalWidth >= 400) {
    cols = 4;
    rows = 2;
    colEdges = Array.from({ length: 5 }, (_, i) => Math.round((i / 4) * sampleW));
    rowEdges = Array.from({ length: 3 }, (_, i) => Math.round((i / 2) * sampleH));
  }

  const extractCellBox = (
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): NormalizedBox | null => {
    if (!probeData || sampleW <= 0 || sampleH <= 0) return null;
    let minX = x1;
    let minY = y1;
    let maxX = x0 - 1;
    let maxY = y0 - 1;
    let count = 0;

    let coreMinX = x1;
    let coreMinY = y1;
    let coreMaxX = x0 - 1;
    let coreMaxY = y0 - 1;
    let coreCount = 0;

    for (let y = y0; y < y1; y++) {
      const rowOffset = y * sampleW;
      for (let x = x0; x < x1; x++) {
        const a = probeData[(rowOffset + x) * 4 + 3];
        if (a > 40) {
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (a > 118) {
            coreCount++;
            if (x < coreMinX) coreMinX = x;
            if (x > coreMaxX) coreMaxX = x;
            if (y < coreMinY) coreMinY = y;
            if (y > coreMaxY) coreMaxY = y;
          }
        }
      }
    }

    if (count < 10 || maxX < minX || maxY < minY) return null;

    let finalMinX = minX;
    let finalMinY = minY;
    let finalMaxX = maxX;
    let finalMaxY = maxY;

    // Si un halo/resplandor tenue (>40 alpha) expande desproporcionadamente la caja respecto al núcleo sólido,
    // ajustar el recorte al núcleo sólido con un margen moderado para evitar sprites diminutos.
    if (coreCount >= 16 && coreMaxX >= coreMinX && coreMaxY >= coreMinY) {
      const fullW = maxX + 1 - minX;
      const fullH = maxY + 1 - minY;
      const coreW = coreMaxX + 1 - coreMinX;
      const coreH = coreMaxY + 1 - coreMinY;
      if (fullW * fullH > coreW * coreH * 2.25) {
        const padX = Math.max(2, Math.round(coreW * 0.14));
        const padY = Math.max(2, Math.round(coreH * 0.12));
        finalMinX = Math.max(x0, coreMinX - padX);
        finalMaxX = Math.min(x1 - 1, coreMaxX + padX);
        finalMinY = Math.max(y0, coreMinY - padY);
        finalMaxY = Math.min(y1 - 1, coreMaxY + padY);
      }
    }

    return {
      nx: finalMinX / sampleW,
      ny: finalMinY / sampleH,
      nw: (finalMaxX + 1 - finalMinX) / sampleW,
      nh: (finalMaxY + 1 - finalMinY) / sampleH,
    };
  };

  let cellBoxes: Array<Array<NormalizedBox | null>> = [];
  let maxCellPxW = 0;
  let maxCellPxH = 0;
  let populatedCount = 0;

  if (hasAlphaBackground && probeData && sampleW > 0 && sampleH > 0) {
    for (let r = 0; r < rows; r++) {
      const rowArr: Array<NormalizedBox | null> = [];
      const y0 = Math.max(0, rowEdges[r] ?? 0);
      const y1 = Math.min(sampleH, rowEdges[r + 1] ?? sampleH);
      for (let c = 0; c < cols; c++) {
        const x0 = Math.max(0, colEdges[c] ?? 0);
        const x1 = Math.min(sampleW, colEdges[c + 1] ?? sampleW);
        const cellBox = extractCellBox(x0, y0, x1, y1);
        if (cellBox) {
          rowArr.push(cellBox);
          populatedCount++;
          maxCellPxW = Math.max(maxCellPxW, cellBox.nw * img.naturalWidth);
          maxCellPxH = Math.max(maxCellPxH, cellBox.nh * img.naturalHeight);
        } else {
          rowArr.push(null);
        }
      }
      cellBoxes.push(rowArr);
    }

    // Validar que una cuadrícula autodetectada realmente tenga múltiples fotogramas coherentes
    if (!explicitDimMatch && (cols > 1 || rows > 1) && populatedCount > 0) {
      let minPopulatedH = Infinity;
      for (let r = 0; r < cellBoxes.length; r++) {
        for (let c = 0; c < cellBoxes[r].length; c++) {
          const b = cellBoxes[r][c];
          if (b) minPopulatedH = Math.min(minPopulatedH, b.nh * img.naturalHeight);
        }
      }
      if (populatedCount < 2 || (maxCellPxH > 0 && minPopulatedH / maxCellPxH < 0.38)) {
        cols = 1;
        rows = 1;
        const singleBox = extractCellBox(0, 0, sampleW, sampleH);
        cellBoxes = [[singleBox]];
        populatedCount = singleBox ? 1 : 0;
        maxCellPxW = singleBox ? singleBox.nw * img.naturalWidth : 0;
        maxCellPxH = singleBox ? singleBox.nh * img.naturalHeight : 0;
      }
    }
  }

  let layout: SpriteSheetLayout = 'SINGLE';
  if (cols === 4 && rows === 4) {
    layout = 'GRID_4X4';
  } else if (cols === 4 && rows === 2) {
    layout = 'GRID_4X2';
  } else if (cols === 4 && rows === 1) {
    layout = 'STRIP_4X1';
  } else if (cols > 1 || rows > 1) {
    layout = 'GRID';
  }

  // Fallback si no se encontraron cajas o hubo bloqueo CORS
  if (populatedCount === 0) {
    cellBoxes = [];
    cols = layout === 'SINGLE' ? 1 : cols;
    rows = layout === 'SINGLE' ? 1 : rows;
    for (let r = 0; r < rows; r++) {
      const rowArr: Array<NormalizedBox | null> = [];
      for (let c = 0; c < cols; c++) {
        const nw = 1 / cols;
        const nh = 1 / rows;
        rowArr.push({ nx: c * nw, ny: r * nh, nw, nh });
        maxCellPxW = Math.max(maxCellPxW, nw * img.naturalWidth);
        maxCellPxH = Math.max(maxCellPxH, nh * img.naturalHeight);
      }
      cellBoxes.push(rowArr);
    }
  }

  // Calcular dimensiones de referencia (mediana de celdas base para que un ataque ancho no encoja el sprite en reposo)
  const row0Widths: number[] = [];
  const row0Heights: number[] = [];
  const allWidths: number[] = [];
  const allHeights: number[] = [];
  for (let r = 0; r < cellBoxes.length; r++) {
    for (let c = 0; c < cellBoxes[r].length; c++) {
      const b = cellBoxes[r][c];
      if (!b) continue;
      const pw = b.nw * img.naturalWidth;
      const ph = b.nh * img.naturalHeight;
      allWidths.push(pw);
      allHeights.push(ph);
      if (r === 0) {
        row0Widths.push(pw);
        row0Heights.push(ph);
      }
    }
  }
  const pickMedian = (arr: number[], fallback: number): number => {
    if (arr.length === 0) return fallback;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.5)];
  };
  const refCellPxW = pickMedian(row0Widths.length > 0 ? row0Widths : allWidths, maxCellPxW);
  const refCellPxH = pickMedian(row0Heights.length > 0 ? row0Heights : allHeights, maxCellPxH);

  return {
    img,
    layout,
    hasAlphaBackground,
    cols,
    rows,
    cellBoxes,
    maxCellPxW: Math.max(1, maxCellPxW),
    maxCellPxH: Math.max(1, maxCellPxH),
    refCellPxW: Math.max(1, refCellPxW),
    refCellPxH: Math.max(1, refCellPxH),
  };
}

function getOrLoadRepoSprite(
  cacheKey: string,
  candidateUrls: string[],
  onLoaded: () => void
): AnalyzedSpriteImage | null {
  const existingAnalysis = analyzedImageCache.get(cacheKey);
  if (existingAnalysis && existingAnalysis.img.complete && existingAnalysis.img.naturalWidth > 0) {
    return existingAnalysis;
  }

  if (!loadingImagePromises.has(cacheKey)) {
    const promise = (async (): Promise<HTMLImageElement | null> => {
      if (!candidateUrls || candidateUrls.length === 0) return null;
      let resolvedUrl: string | null = null;
      try {
        resolvedUrl = await UniversalAssetCache.getAssetUrl(cacheKey, candidateUrls);
      } catch (_) {
        resolvedUrl = null;
      }
      if (!resolvedUrl) return null;

      return await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
            loadedImageCache.set(cacheKey, img);
            const originalSourceUrl = UniversalAssetCache.getResolvedSourceUrl(cacheKey) || resolvedUrl!;
            analyzedImageCache.set(cacheKey, analyzeLoadedSpriteImage(img, originalSourceUrl));
            resolve(img);
          } else {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = resolvedUrl!;
      });
    })();

    loadingImagePromises.set(cacheKey, promise);
  }

  loadingImagePromises.get(cacheKey)?.then((img) => {
    if (img) onLoaded();
  });

  return null;
}

// ============================================================================
// RENDERIZADO DE SPRITES EN CANVAS PARA THREE.Sprite
// ============================================================================

interface CachedSpriteTextureEntry {
  key: string;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  hasImage: boolean;
}

const spriteTextureCache = new Map<string, CachedSpriteTextureEntry>();
const SPRITE_W = 320;
const SPRITE_H = 320;
export const SPRITE_CANVAS_ASPECT = SPRITE_W / SPRITE_H;

function clearUnloadedSpriteEntries(): void {
  const toDelete: string[] = [];
  spriteTextureCache.forEach((entry, k) => {
    if (!entry.hasImage) {
      try {
        entry.texture.dispose();
      } catch (_) {}
      toDelete.push(k);
    }
  });
  toDelete.forEach((k) => spriteTextureCache.delete(k));
  loadingImagePromises.clear();
}

interface FrameMotion {
  bobY: number;
  shiftX: number;
  slashStep: boolean;
}

function resolveFrameMotion(animState: CharacterSpriteAnimState, frameIdx: number): FrameMotion {
  if (animState === 'WALK') {
    const f = ((frameIdx % 4) + 4) % 4;
    return {
      bobY: f % 2 === 1 ? -9 : 0,
      shiftX: f === 0 ? -3 : f === 2 ? 3 : 0,
      slashStep: false,
    };
  }
  if (animState === 'ATTACK') {
    const f = ((frameIdx % 3) + 3) % 3;
    return {
      bobY: f === 1 ? -5 : 0,
      shiftX: f === 0 ? -6 : f === 1 ? 9 : 3,
      slashStep: f >= 1,
    };
  }
  if (animState === 'HIT') {
    return {
      bobY: 3,
      shiftX: -7,
      slashStep: false,
    };
  }
  return {
    bobY: 0,
    shiftX: 0,
    slashStep: false,
  };
}

function traceStandeeShieldPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w * 0.5;
  const topArchY = y + h * 0.11;
  const shoulderY = y + h * 0.18;
  const hipY = y + h * 0.76;
  const footHalfW = w * 0.24;

  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.quadraticCurveTo(x + w * 0.88, topArchY - h * 0.03, x + w, shoulderY);
  ctx.lineTo(x + w * 0.96, hipY);
  ctx.quadraticCurveTo(x + w * 0.86, y + h * 0.92, cx + footHalfW, y + h);
  ctx.lineTo(cx - footHalfW, y + h);
  ctx.quadraticCurveTo(x + w * 0.14, y + h * 0.92, x + w * 0.04, hipY);
  ctx.lineTo(x, shoulderY);
  ctx.quadraticCurveTo(x + w * 0.12, topArchY - h * 0.03, cx, y);
  ctx.closePath();
}

function drawBadgePill(ctx: CanvasRenderingContext2D, badgeText: string, accentColor: string): void {
  const cx = SPRITE_W * 0.5;
  ctx.save();
  const pillW = Math.min(112, Math.max(48, badgeText.length * 10.5 + 16));
  const pillH = 23;
  const pillX = cx - pillW * 0.5;
  const pillY = SPRITE_H - 31;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 9);
  ctx.fillStyle = 'rgba(4, 11, 26, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, cx, pillY + pillH * 0.5 + 1);
  ctx.restore();
}

function drawSlashArc(ctx: CanvasRenderingContext2D, accentColor: string, cx: number, cy: number): void {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx + 18, cy, 46, -Math.PI * 0.42, Math.PI * 0.36);
  ctx.stroke();
  ctx.restore();
}

function drawLoadingPlaceholderEmblem(
  ctx: CanvasRenderingContext2D,
  opts: CharacterSpriteOptions,
  motion: FrameMotion
): void {
  const cx = SPRITE_W * 0.5 + motion.shiftX;
  const cy = SPRITE_H * 0.5 + motion.bobY;

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.beginPath();
  ctx.ellipse(SPRITE_W * 0.5, SPRITE_H - 20, 44, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const glow = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy - 10, 68);
  glow.addColorStop(0, `${opts.accentColor}55`);
  glow.addColorStop(0.65, `${opts.primaryColor}20`);
  glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(10, 10, SPRITE_W - 20, SPRITE_H - 20);

  ctx.fillStyle = opts.primaryColor;
  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy - 42, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawRoundedRectPath(ctx, cx - 26, cy - 16, 52, 68, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderRepoSpriteFrame(
  canvas: HTMLCanvasElement,
  opts: CharacterSpriteOptions,
  animState: CharacterSpriteAnimState,
  frameIdx: number,
  flipX: boolean,
  analyzed: AnalyzedSpriteImage | null,
  individualProfile: NpcSpriteProfile | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
  const motion = resolveFrameMotion(animState, frameIdx);

  if (!analyzed || !analyzed.img.complete || analyzed.img.naturalWidth <= 0) {
    if (individualProfile) {
      drawIndividualizedNpcSpriteFrame(
        canvas,
        individualProfile,
        animState,
        frameIdx,
        flipX,
        opts.badgeText
      );
      return;
    }
    drawLoadingPlaceholderEmblem(ctx, opts, motion);
    if (opts.badgeText) drawBadgePill(ctx, opts.badgeText, opts.accentColor);
    return;
  }

  const { img, layout, hasAlphaBackground, cols, rows, cellBoxes, refCellPxW, refCellPxH } = analyzed;

  ctx.save();
  if (flipX) {
    ctx.translate(SPRITE_W, 0);
    ctx.scale(-1, 1);
  }

  const cx = SPRITE_W * 0.5;

  // Si es una imagen rectangular opaca (sin fondo transparente, p. ej. retrato JPG de respaldo),
  // recortarla suavemente como estandarte elegante sin bordes cuadrados duros.
  if (!hasAlphaBackground && layout === 'SINGLE') {
    const cardH = SPRITE_H - 30;
    const cardW = Math.round(cardH * 0.72);
    const cardX = Math.round(cx - cardW * 0.5) + motion.shiftX;
    const cardY = 14 + motion.bobY;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, SPRITE_H - 14, 54, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    traceStandeeShieldPath(ctx, cardX, cardY, cardW, cardH);
    ctx.shadowColor = opts.accentColor;
    ctx.shadowBlur = opts.isBossOrMaster ? 16 : 11;
    ctx.fillStyle = '#040b1a';
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceStandeeShieldPath(ctx, cardX, cardY, cardW, cardH);
    ctx.clip();

    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = cardW / cardH;
    let drawW = cardW;
    let drawH = cardH;
    let drawX = cardX;
    let drawY = cardY;

    if (imgRatio > boxRatio) {
      drawH = cardH;
      drawW = drawH * imgRatio;
      drawX = cx + motion.shiftX - drawW * 0.5;
    } else {
      drawW = cardW;
      drawH = drawW / imgRatio;
      drawY = cardY - Math.max(0, (drawH - cardH) * 0.14);
    }

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    traceStandeeShieldPath(ctx, cardX, cardY, cardW, cardH);
    ctx.lineWidth = opts.isBossOrMaster ? 5 : 3.8;
    ctx.strokeStyle = opts.accentColor;
    ctx.stroke();

    if (motion.slashStep) drawSlashArc(ctx, opts.accentColor, cx, cardY + cardH * 0.5);
    ctx.restore();
    if (opts.badgeText) drawBadgePill(ctx, opts.badgeText, opts.accentColor);
    return;
  }

  // Sprite transparente (1x1 o hoja de sprites 4x1 / 4x2 / 4x3 / 4x4 / etc.)
  let col = 0;
  let row = 0;

  if (rows === 1 && cols > 1) {
    row = 0;
    col = animState === 'IDLE' ? 0 : animState === 'HIT' ? cols - 1 : ((frameIdx % cols) + cols) % cols;
  } else if (rows === 2) {
    if (animState === 'IDLE') {
      row = 0;
      col = 0;
    } else if (animState === 'WALK') {
      row = 0;
      col = ((frameIdx % cols) + cols) % cols;
    } else if (animState === 'ATTACK') {
      row = 1;
      col = ((frameIdx % Math.max(1, cols - 1)) + Math.max(1, cols - 1)) % Math.max(1, cols - 1);
    } else {
      row = 1;
      col = cols - 1;
    }
  } else if (rows === 3) {
    if (animState === 'IDLE') {
      row = 0;
      col = 0;
    } else if (animState === 'WALK') {
      row = 1;
      col = ((frameIdx % cols) + cols) % cols;
    } else if (animState === 'ATTACK') {
      row = 2;
      col = ((frameIdx % cols) + cols) % cols;
    } else {
      row = 2;
      col = cols - 1;
    }
  } else if (rows >= 4) {
    if (animState === 'IDLE') {
      row = 0;
      col = 0;
    } else {
      col = ((frameIdx % cols) + cols) % cols;
      row = animState === 'WALK' ? 1 : animState === 'ATTACK' ? 2 : Math.min(rows - 1, 3);
    }
  }

  let selectedBox: NormalizedBox | null = cellBoxes[row]?.[col] ?? null;
  if (!selectedBox && cellBoxes[row]) {
    selectedBox = cellBoxes[row].find((b) => b !== null) ?? null;
  }
  if (!selectedBox) {
    for (let r = 0; r < cellBoxes.length; r++) {
      const found = cellBoxes[r].find((b) => b !== null);
      if (found) {
        selectedBox = found;
        break;
      }
    }
  }

  const box: NormalizedBox = selectedBox || {
    nx: col / Math.max(1, cols),
    ny: row / Math.max(1, rows),
    nw: 1 / Math.max(1, cols),
    nh: 1 / Math.max(1, rows),
  };

  const sx = box.nx * img.naturalWidth;
  const sy = box.ny * img.naturalHeight;
  const srcW = Math.max(1, box.nw * img.naturalWidth);
  const srcH = Math.max(1, box.nh * img.naturalHeight);

  const hasBadge = Boolean(opts.badgeText);
  const maxW = SPRITE_W - 14;
  const maxH = hasBadge ? SPRITE_H - 40 : SPRITE_H - 16;
  const baseScale = Math.min(maxW / Math.max(1, refCellPxW), maxH / Math.max(1, refCellPxH));
  const uniformScale = Math.min(baseScale, maxW / Math.max(1, srcW), maxH / Math.max(1, srcH));
  const drawW = srcW * uniformScale;
  const drawH = srcH * uniformScale;

  const baseBottomY = hasBadge ? SPRITE_H - 26 : SPRITE_H - 8;
  const drawX = cx - drawW * 0.5 + (layout === 'SINGLE' ? motion.shiftX : 0);
  const drawY = baseBottomY - drawH + (layout === 'SINGLE' ? motion.bobY : 0);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
  ctx.beginPath();
  ctx.ellipse(cx, baseBottomY - 2, Math.min(SPRITE_W * 0.34, drawW * 0.46), 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = opts.accentColor;
  ctx.shadowBlur = opts.isBossOrMaster ? 14 : 9;
  ctx.drawImage(img, sx, sy, srcW, srcH, drawX, drawY, drawW, drawH);

  if (layout === 'SINGLE' && motion.slashStep) {
    drawSlashArc(ctx, opts.accentColor, cx, SPRITE_H * 0.5);
  }

  ctx.restore();

  if (opts.badgeText) {
    drawBadgePill(ctx, opts.badgeText, opts.accentColor);
  }
}

export function getCharacterSpriteFrameTexture(
  opts: CharacterSpriteOptions,
  repoVersion: number,
  animState: CharacterSpriteAnimState = 'IDLE',
  frameIdx: number = 0,
  flipX: boolean = false
): THREE.CanvasTexture {
  const normalizedFrame =
    animState === 'WALK'
      ? ((frameIdx % 4) + 4) % 4
      : animState === 'ATTACK'
      ? ((frameIdx % 3) + 3) % 3
      : 0;

  const individualProfile =
    opts.archetype === 'PLAYER' || opts.spriteKey.includes('master_j1')
      ? null
      : resolveNpcSpriteProfile(opts.unitId, opts.spriteKey);

  const repoCandidates = buildRepoSpriteCandidateUrls(opts, individualProfile);
  const profileToken = individualProfile ? individualProfile.spriteSlug : opts.archetype;
  const assetCacheId = `repo_char_sprite2_v${repoVersion}_${opts.spriteKey}_${profileToken}`;
  const fullKey = `v${repoVersion}|${opts.spriteKey}|${profileToken}|${opts.primaryColor}|${
    opts.accentColor
  }|${opts.badgeText || ''}|${animState}|${normalizedFrame}|${flipX ? 'L' : 'R'}`;

  let entry = spriteTextureCache.get(fullKey);
  if (!entry) {
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_W;
    canvas.height = SPRITE_H;

    const existingAnalyzed = analyzedImageCache.get(assetCacheId) ?? null;
    renderRepoSpriteFrame(
      canvas,
      opts,
      animState,
      normalizedFrame,
      flipX,
      existingAnalyzed,
      individualProfile
    );

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.userData = texture.userData || {};
    texture.userData.sharedAsset = true;
    texture.needsUpdate = true;

    entry = {
      key: fullKey,
      canvas,
      texture,
      hasImage: Boolean(existingAnalyzed),
    };
    spriteTextureCache.set(fullKey, entry);

    const targetEntry = entry;
    if (!existingAnalyzed && repoCandidates.length > 0) {
      getOrLoadRepoSprite(assetCacheId, repoCandidates, () => {
        const loaded = analyzedImageCache.get(assetCacheId);
        if (!loaded || spriteTextureCache.get(targetEntry.key) !== targetEntry) return;
        renderRepoSpriteFrame(
          targetEntry.canvas,
          opts,
          animState,
          normalizedFrame,
          flipX,
          loaded,
          individualProfile
        );
        targetEntry.hasImage = true;
        targetEntry.texture.needsUpdate = true;
      });
    }
  }

  return entry.texture;
}

export interface CharacterSpriteFrameResolver {
  initialTexture: THREE.CanvasTexture;
  getFrameTexture: (
    animState: CharacterSpriteAnimState,
    frameIdx: number,
    flipX?: boolean
  ) => THREE.CanvasTexture;
}

/**
 * Hook que devuelve un resolvedor de fotogramas seguro para usar dentro de useFrame
 * usando los sprites remotos del repositorio https://github.com/endersonvivas48-oss/main.
 */
export function useCharacterSpriteAnimator(
  opts: CharacterSpriteOptions
): CharacterSpriteFrameResolver {
  const [repoVersion, setRepoVersion] = useState<number>(() => repoIndexState.version);

  useEffect(() => {
    ensureRepoSpriteIndexLoaded(false);
    const listener = () => setRepoVersion(repoIndexState.version);
    repoIndexListeners.add(listener);
    return () => {
      repoIndexListeners.delete(listener);
    };
  }, []);

  const stateRef = useRef({ opts, repoVersion });
  stateRef.current = { opts, repoVersion };

  const initialTexture = getCharacterSpriteFrameTexture(opts, repoVersion, 'IDLE', 0, false);

  const resolverRef = useRef<CharacterSpriteFrameResolver | null>(null);
  if (!resolverRef.current) {
    resolverRef.current = {
      initialTexture,
      getFrameTexture: (animState, frameIdx, flipX = false) => {
        const cur = stateRef.current;
        return getCharacterSpriteFrameTexture(
          cur.opts,
          cur.repoVersion,
          animState,
          frameIdx,
          flipX
        );
      },
    };
  } else {
    resolverRef.current.initialTexture = initialTexture;
  }

  return resolverRef.current;
}

export function disposeCharacterSpriteResources(): void {
  spriteTextureCache.forEach((entry) => {
    try {
      entry.texture.dispose();
    } catch (_) {}
  });
  spriteTextureCache.clear();
  analyzedImageCache.clear();
  loadedImageCache.clear();
  loadingImagePromises.clear();
}
