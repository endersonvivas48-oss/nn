import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

const COLISEUM_CONFIRMED: Record<'GENERAL' | 'NORMAL' | 'HEROIC' | 'NIGHTMARE', string> = {
  GENERAL: 'coliseo.webp',
  NORMAL: 'coliseo_normal.webp',
  HEROIC: 'coliseo_heroico.webp',
  NIGHTMARE: 'coliseo_pesadilla.webp',
};

export function autoDiscoverColiseumRepoFiles(): void {}

export function getColiseumImageCandidateUrls(
  type: 'GENERAL' | 'NORMAL' | 'HEROIC' | 'NIGHTMARE'
): string[] {
  const cacheKey = `coli_bg_${type}`;
  const file = COLISEUM_CONFIRMED[type] || 'coliseo.webp';
  const localUrls = getLocalAssetCandidates(cacheKey, `coliseo/${file}`, file);

  const remoteUrls: string[] = [
    `${MAIN_REPO_CDN}/${file}`,
    `${MAIN_REPO_RAW}/${file}`,
  ];

  if (file !== 'coliseo.webp') {
    remoteUrls.push(
      `${MAIN_REPO_CDN}/coliseo.webp`,
      `${MAIN_REPO_RAW}/coliseo.webp`
    );
  }

  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
