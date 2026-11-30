// Mapeo EXACTO y DIRECTO para Orbes (.webp)
// Repositorio oficial unificado: https://github.com/endersonvivas48-oss/main

import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

export const CONFIRMED_ORB_FILES = [
  'agil.webp',
  'alba.webp',
  'bastion.webp',
  'cefiro.webp',
  'chispa.webp',
  'cosmico.webp',
  'entrenamiento.webp',
  'forja_rayo.webp',
  'forja_vampirico.webp',
  'fuego.webp',
  'fuego_vivo.webp',
  'glacial_cero.webp',
  'guardia.webp',
  'hielo.webp',
  'luz.webp',
  'metal.webp',
  'rayo.webp',
  'sangre.webp',
  'serena.webp',
  'singularidad.webp',
  'sombra.webp',
  'tierra.webp',
  'vampirico.webp',
  'veneno.webp',
  'viento.webp',
];

export function getExactOrbFileName(name: string, element?: string, orbId?: string): string {
  const n = (name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const e = (element || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const id = (orbId || '').toLowerCase();

  // Prioridad máxima: Orbes exclusivos cristalizados en la Gran Forja
  if (
    id.includes('forja_rayo') ||
    id.includes('recipe_orb_rayo_arcano') ||
    n.includes('forja rayo') ||
    n.includes('rayo celestial')
  ) {
    return 'forja_rayo.webp';
  }
  if (
    id.includes('forja_vamp') ||
    id.includes('recipe_orb_vampirico') ||
    n.includes('forja vamp') ||
    n.includes('vampirico de las sombras')
  ) {
    return 'forja_vampirico.webp';
  }

  if (n.includes('fuego vivo')) return 'fuego_vivo.webp';
  if (n.includes('glacial cero') || n.includes('glacial')) return 'glacial_cero.webp';
  if (n.includes('alba')) return 'alba.webp';
  if (n.includes('bastion')) return 'bastion.webp';
  if (n.includes('cefiro')) return 'cefiro.webp';
  if (n.includes('chispa')) return 'chispa.webp';
  if (n.includes('entrenamiento')) return 'entrenamiento.webp';
  if (n.includes('guardia')) return 'guardia.webp';
  if (n.includes('agil')) return 'agil.webp';
  if (n.includes('serena')) return 'serena.webp';
  if (
    n.includes('sangre') ||
    n.includes('abisal') ||
    id.includes('sangre') ||
    id.includes('abisal') ||
    n.includes('vampir') ||
    id.includes('vampir')
  ) {
    if (n.includes('sangre') || n.includes('abisal') || id.includes('sangre') || id.includes('abisal')) {
      return 'sangre.webp';
    }
    return 'vampirico.webp';
  }
  if (n.includes('singularidad')) return 'singularidad.webp';
  if (n.includes('sombra') || n.includes('corona')) return 'sombra.webp';

  if (n.includes('fuego') || e.includes('fuego')) return 'fuego.webp';
  if (n.includes('hielo') || e.includes('hielo')) return 'hielo.webp';
  if (n.includes('rayo') || e.includes('rayo') || e.includes('electric')) return 'rayo.webp';
  if (n.includes('vampir') || n.includes('oscur') || e.includes('vampir') || e.includes('oscur')) return 'vampirico.webp';
  if (n.includes('viento') || e.includes('viento') || e.includes('aire')) return 'viento.webp';
  if (n.includes('tierra') || e.includes('tierra')) return 'tierra.webp';
  if (n.includes('veneno') || e.includes('venen')) return 'veneno.webp';
  if (n.includes('luz') || e.includes('luz') || e.includes('sagrad')) return 'luz.webp';
  if (n.includes('metal') || e.includes('metal') || e.includes('acero')) return 'metal.webp';
  if (n.includes('cosm') || e.includes('cosm')) return 'cosmico.webp';

  return 'fuego.webp';
}

export function getOrbImageCacheKey(name: string, element?: string, orbId?: string): string {
  const exactFile = getExactOrbFileName(name, element, orbId);
  return `orb_${exactFile}`;
}

export function getOrbAllCandidateUrls(name: string, element: string, orbId?: string): string[] {
  const cacheKey = getOrbImageCacheKey(name, element, orbId);
  const exactFile = getExactOrbFileName(name, element, orbId);

  const remoteUrls: string[] = [
    `${MAIN_REPO_CDN}/${exactFile}`,
    `${MAIN_REPO_RAW}/${exactFile}`,
    `${MAIN_REPO_CDN}/orbs/${exactFile}`,
    `${MAIN_REPO_RAW}/orbs/${exactFile}`,
    `${MAIN_REPO_CDN}/orbess/${exactFile}`,
    `${MAIN_REPO_CDN}/assets/orbs/${exactFile}`,
  ];

  const lower = (name || '').toLowerCase();
  if (lower.includes('sangre') || lower.includes('abisal')) {
    if (exactFile !== 'sangre.webp') {
      remoteUrls.push(
        `${MAIN_REPO_CDN}/sangre.webp`,
        `${MAIN_REPO_RAW}/sangre.webp`,
        `${MAIN_REPO_CDN}/orbs/sangre.webp`
      );
    }
    if (exactFile !== 'vampirico.webp') {
      remoteUrls.push(
        `${MAIN_REPO_CDN}/vampirico.webp`,
        `${MAIN_REPO_RAW}/vampirico.webp`,
        `${MAIN_REPO_CDN}/orbs/vampirico.webp`
      );
    }
  }

  const localUrls = getLocalAssetCandidates(cacheKey, `orbs/${exactFile}`, exactFile);
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
