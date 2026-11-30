/**
 * Mapeo y Fallback URLs para la Personalización de la Ficha Maestra y Titanes:
 * Repositorio oficial unificado: https://github.com/endersonvivas48-oss/main (.webp)
 */

import { buildCascadingAssetUrls } from './assetManager';
import { optimizeCandidateUrls } from './imageOptimizer';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

const REMOTE_BACKGROUND_URLS: string[] = [
  `${MAIN_CDN}/master_throne.webp`,
  `${MAIN_RAW}/master_throne.webp`,
  `${MAIN_CDN}/fondo.webp`,
  `${MAIN_RAW}/fondo.webp`,
  `${MAIN_CDN}/trono.webp`,
  `${MAIN_RAW}/trono.webp`,
  `${MAIN_CDN}/throne.webp`,
  `${MAIN_RAW}/throne.webp`,
  `${MAIN_CDN}/piezam.webp`,
  `${MAIN_RAW}/piezam.webp`,
];

export const MASTER_BACKGROUND_CANDIDATES: string[] = buildCascadingAssetUrls(
  'backgrounds',
  'master_throne.webp',
  REMOTE_BACKGROUND_URLS
);

const REMOTE_AVATAR_URLS: string[] = [
  `${MAIN_CDN}/master_avatar.webp`,
  `${MAIN_RAW}/master_avatar.webp`,
  `${MAIN_CDN}/titan.webp`,
  `${MAIN_RAW}/titan.webp`,
  `${MAIN_CDN}/titanes.webp`,
  `${MAIN_RAW}/titanes.webp`,
  `${MAIN_CDN}/rey_maestro.webp`,
  `${MAIN_RAW}/rey_maestro.webp`,
  `${MAIN_CDN}/ficha.webp`,
  `${MAIN_RAW}/ficha.webp`,
  `${MAIN_CDN}/rey.webp`,
  `${MAIN_RAW}/rey.webp`,
];

export const MASTER_AVATAR_CANDIDATES: string[] = buildCascadingAssetUrls(
  'avatars',
  'master_avatar.webp',
  REMOTE_AVATAR_URLS
);

export function getTitanAscendedCandidateUrls(): string[] {
  const localUrls = getLocalAssetCandidates('portrait_titan', 'avatars/titan.webp', 'titan.webp');
  const remote = [
    `${MAIN_CDN}/titan.webp`,
    `${MAIN_RAW}/titan.webp`,
    `${MAIN_CDN}/titanes.webp`,
    `${MAIN_RAW}/titanes.webp`,
    `${MAIN_CDN}/ascendido.webp`,
    `${MAIN_RAW}/ascendido.webp`,
    `${MAIN_CDN}/master_avatar.webp`,
    `${MAIN_RAW}/master_avatar.webp`,
  ];
  return optimizeCandidateUrls('portrait_titan', orderRemoteAndLocalCandidates(remote, localUrls));
}

export function getHaloCandidateUrls(colorKey: string): string[] {
  const map: Record<string, { name: string; altNames: string[] }> = {
    '#38bdf8': { name: 'halo_celeste', altNames: ['celeste', 'halo_cyan', 'cyan', 'halo1', '1'] },
    '#fbbf24': { name: 'halo_solar', altNames: ['solar', 'halo_oro', 'oro', 'gold', 'halo2', '2'] },
    '#10b981': { name: 'halo_esmeralda', altNames: ['esmeralda', 'halo_verde', 'verde', 'green', 'halo3', '3'] },
    '#ef4444': { name: 'halo_carmesi', altNames: ['carmesi', 'halo_rojo', 'rojo', 'red', 'halo4', '4'] },
    '#a855f7': { name: 'halo_amatista', altNames: ['amatista', 'halo_purpura', 'purpura', 'purple', 'halo5', '5'] },
    '#e2e8f0': { name: 'halo_platino', altNames: ['platino', 'halo_blanco', 'blanco', 'white', 'halo6', '6'] },
  };

  const item = map[colorKey] || map['#38bdf8'];
  const allNames = [item.name, ...item.altNames];

  const remoteHaloUrls: string[] = [];

  allNames.slice(0, 3).forEach((n) => {
    remoteHaloUrls.push(
      `${MAIN_CDN}/${n}.webp`,
      `${MAIN_RAW}/${n}.webp`,
      `${MAIN_CDN}/halos/${n}.webp`,
      `${MAIN_RAW}/halos/${n}.webp`
    );
  });

  return buildCascadingAssetUrls('halos', `${item.name}.webp`, remoteHaloUrls);
}
