import { useEffect, useMemo, useState } from 'react';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';
import { resolveNpcSpriteProfile, resolveNpcSpriteProfileBySpeaker } from './npcSpriteRegistry';
import {
  getCachedRepoSpriteFiles,
  getRepoSpriteFilesAsync,
  subscribeRepoSpriteIndex,
} from './spriteCharacterRenderer';

function normalizePortraitToken(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const NON_PORTRAIT_PATH_REGEX =
  /(^|\/)(fondo|bg_|logro_|dado_|de_magma|icono_|campana_|orbe_|house|casa|medieval_|tienda|forja|taberna|coliseo|floor|piso|cobble|carpet|alfombra|tablero|cajas|barril|pot|materials\/|halos\/|hechizos\/|contratos\/|iconos\/|sprites\/|sprite_sheets\/|sheets\/)|(_4x4|_4x2|_4x1|_sheet|sprite_)/i;

function findRepoPortraitMatches(tokens: string[], repoFiles: string[]): string[] {
  if (!repoFiles || repoFiles.length === 0 || tokens.length === 0) return [];
  const scored: Array<{ path: string; score: number }> = [];

  for (const filePath of repoFiles) {
    const lower = filePath.toLowerCase();
    if (!lower.endsWith('.webp')) continue;
    if (NON_PORTRAIT_PATH_REGEX.test(lower)) continue;

    const fileBase = normalizePortraitToken((lower.split('/').pop() || '').replace(/\.webp$/i, ''));
    if (!fileBase) continue;

    let bestScore = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok || tok.length < 3) continue;
      if (fileBase === tok || fileBase === `gladiador_${tok}` || fileBase === `retrato_${tok}`) {
        bestScore = Math.max(bestScore, 200 - i);
      } else if (
        fileBase.startsWith(`${tok}_`) ||
        fileBase.endsWith(`_${tok}`) ||
        (tok.length >= 4 && fileBase.includes(tok))
      ) {
        bestScore = Math.max(bestScore, 110 - i);
      }
    }

    if (bestScore > 0) {
      scored.push({ path: filePath, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const item of scored.slice(0, 8)) {
    const clean = item.path.replace(/^\/+/, '');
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
  }
  return urls;
}

function buildInteriorNpcTokens(id: string, name: string, extraTokens: string[] = []): string[] {
  const tokens: string[] = [];
  const push = (val: string) => {
    const t = normalizePortraitToken(val);
    if (t && t.length >= 3 && !tokens.includes(t)) {
      tokens.push(t);
    }
  };

  extraTokens.forEach(push);

  const prof = resolveNpcSpriteProfile(id, id) || resolveNpcSpriteProfileBySpeaker(name);
  if (prof) {
    push(prof.spriteSlug);
  }

  const cleanName = normalizePortraitToken(name);
  if (cleanName) {
    push(cleanName);
    const words = cleanName
      .split('_')
      .filter((w) => w.length >= 4 && !['maestro', 'capitan', 'trovadora', 'senor', 'guardian', 'heraldo', 'aprendiz', 'custodio', 'tabernero', 'herrero', 'erudita', 'bardo', 'centinela', 'hechicera', 'comandante', 'senescal', 'inquisidor', 'cronista', 'sargento', 'monje', 'sabio', 'alquimista', 'orfebre', 'intendente'].includes(w));
    words.forEach(push);
  }

  if (!/^(house|guide|cit|instructor|res)_\d*$/i.test(id) && !/^house_\d+$/i.test(id)) {
    push(id);
    const strippedId = id.replace(/^(blacksmith|runesmith|smelter|barkeeper|hunter|gambler|minstrel|merchant|gem_collector|apprentice|gladiator|coliseum|arena)_/i, '');
    if (!/^\d+$/.test(strippedId)) {
      push(strippedId);
    }
  }

  return tokens;
}

export function getInteriorNpcPortraitUrls(opts: {
  id: string;
  name: string;
  extraTokens?: string[];
  extraUrls?: string[];
}): string[] {
  const tokens = buildInteriorNpcTokens(opts.id, opts.name, opts.extraTokens);
  const urls: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (u: string) => {
    if (u && !seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  };

  // 1. Coincidencias exactas del árbol en vivo del repositorio (si ya fue indexado)
  const repoFiles = getCachedRepoSpriteFiles();
  findRepoPortraitMatches(tokens, repoFiles).forEach(pushUrl);

  // 2. URLs explícitas prioritarias
  (opts.extraUrls || []).forEach(pushUrl);

  // 3. Rutas canónicas y subcarpetas estándar en endersonvivas48-oss/main
  const folders = ['', 'imagnpc/', 'npc/', 'npcs/', 'gladiador/', 'avatars/', 'retratos/', 'portraits/'];
  tokens.slice(0, 4).forEach((tok) => {
    folders.forEach((folder) => {
      pushUrl(`${MAIN_CDN}/${folder}${tok}.webp`);
      pushUrl(`${MAIN_RAW}/${folder}${tok}.webp`);
    });
    pushUrl(`${MAIN_CDN}/gladiador_${tok}.webp`);
    pushUrl(`${MAIN_RAW}/gladiador_${tok}.webp`);
  });

  const localKeys: string[] = [`portrait_${opts.id}`];
  tokens.forEach((tok) => {
    localKeys.push(`portrait_${tok}`, `imagnpc/${tok}.webp`, `gladiadores/${tok}.webp`, `${tok}.webp`);
  });
  const localUrls = getLocalAssetCandidates(...localKeys);

  return orderRemoteAndLocalCandidates(urls, localUrls);
}

/**
 * Enriquece dinámicamente los candidatos de retrato de cualquier diálogo usando
 * el índice completo de archivos .webp del repositorio en GitHub/jsDelivr.
 */
export function useResolvedDialoguePortraitUrls(
  speaker: string,
  baseCandidates: string[]
): string[] {
  const [repoFiles, setRepoFiles] = useState<string[]>(() => getCachedRepoSpriteFiles());

  useEffect(() => {
    let mounted = true;
    const sync = () => {
      if (mounted) {
        setRepoFiles(getCachedRepoSpriteFiles());
      }
    };
    const unsub = subscribeRepoSpriteIndex(sync);
    if (getCachedRepoSpriteFiles().length === 0) {
      void getRepoSpriteFilesAsync(false).then((files) => {
        if (mounted && files.length > 0) {
          setRepoFiles(files);
        }
      });
    }
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const baseKey = baseCandidates.join('|');

  return useMemo(() => {
    const tokens = buildInteriorNpcTokens(speaker, speaker);
    const repoMatches = findRepoPortraitMatches(tokens, repoFiles);
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const u of [...repoMatches, ...baseCandidates]) {
      if (u && !seen.has(u)) {
        seen.add(u);
        merged.push(u);
      }
    }
    return merged;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speaker, baseKey, repoFiles]);
}
