import { optimizeCandidateUrls } from './imageOptimizer';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

export const FORGE_BACKGROUND_CANDIDATES: string[] = [
  `${MAIN_CDN}/forja_fondo.webp`,
  `${MAIN_RAW}/forja_fondo.webp`,
  `${MAIN_CDN}/forja.webp`,
  `${MAIN_RAW}/forja.webp`,
];

export function getForgeBackgroundCandidateUrls(): string[] {
  const localUrls = getLocalAssetCandidates(
    'bg_forge_exclusivo',
    'forja/forja_fondo.webp',
    'forja_fondo.webp'
  );
  return optimizeCandidateUrls(
    'bg_forge_exclusivo',
    orderRemoteAndLocalCandidates(FORGE_BACKGROUND_CANDIDATES, localUrls)
  );
}

/**
 * Lista oficial de materiales y minerales de la Gran Forja
 */
export const FORGE_MATERIAL_KEYS = [
  'obsidiana_sombras',
  'polvo_astral',
  'lingote_runico',
  'chispa_vacio',
  'cristal_eterio',
  'lagrima_fenix',
  'piedra_filosofal_astral',
  'nucleo_adamantio_puro',
  'esencia_del_titan_belico',
  'orbe_de_ranura_ancestral',
];

export function getForgeMaterialImageUrls(matId: string, _name?: string): string[] {
  const clean = (matId || '').toLowerCase().trim();
  const cacheKey = `forge_mat_card_${clean}`;
  const localUrls = getLocalAssetCandidates(
    cacheKey,
    `forja/${clean}.webp`,
    `materials/${clean}.webp`,
    `${clean}.webp`
  );
  const remote = [
    `${MAIN_CDN}/materials/${clean}.webp`,
    `${MAIN_RAW}/materials/${clean}.webp`,
    `${MAIN_CDN}/${clean}.webp`,
    `${MAIN_RAW}/${clean}.webp`,
  ];
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remote, localUrls));
}

export function getForgeFailImageUrls(type: 'DIE' | 'ORB'): string[] {
  const baseName = type === 'ORB' ? 'orbe_fallo' : 'dado_fallo';
  const cacheKey = `forge_fail_${type}`;
  const localUrls = getLocalAssetCandidates(cacheKey, `forja/${baseName}.webp`, `${baseName}.webp`);
  const remote = [
    `${MAIN_CDN}/${baseName}.webp`,
    `${MAIN_RAW}/${baseName}.webp`,
    `${MAIN_CDN}/materials/${baseName}.webp`,
    `${MAIN_CDN}/forja.webp`,
    `${MAIN_RAW}/forja.webp`,
  ];
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remote, localUrls));
}
