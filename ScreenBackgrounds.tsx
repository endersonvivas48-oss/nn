import React from 'react';
import { getCachedVerifiedUrl } from './imageOptimizer';
import { CachedImage } from './CachedImage';
import { getCampaignImageCandidateUrls } from './campaignImageMap';
import {
  MAIN_RAW as MAIN_RAW_BASE,
  MAIN_CDN as MAIN_CDN_BASE,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

export { MAIN_RAW_BASE, MAIN_CDN_BASE };

export function FullscreenCodexBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_codex') || `${MAIN_CDN_BASE}/codice.webp`,
      `${MAIN_CDN_BASE}/codice.webp`,
      `${MAIN_RAW_BASE}/codice.webp`,
    ],
    getLocalAssetCandidates('bg_codex', 'backgrounds/codice.webp', 'codice.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_codex"
      candidateUrls={candidateUrls}
      alt="Códice de Criaturas"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenLibroBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_libro') || `${MAIN_CDN_BASE}/libro.webp`,
      `${MAIN_CDN_BASE}/libro.webp`,
      `${MAIN_RAW_BASE}/libro.webp`,
    ],
    getLocalAssetCandidates('bg_libro', 'backgrounds/libro.webp', 'libro.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_libro"
      candidateUrls={candidateUrls}
      alt="Libro de Hechizos"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-45 contrast-105 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenCampBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_camp') || `${MAIN_CDN_BASE}/campamento.webp`,
      `${MAIN_CDN_BASE}/campamento.webp`,
      `${MAIN_RAW_BASE}/campamento.webp`,
    ],
    getLocalAssetCandidates('bg_camp', 'bg_campaign_hub', 'backgrounds/campamento.webp', 'campamento.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_camp"
      candidateUrls={candidateUrls}
      alt="Campamento de Guerra"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenShopBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_solomon') || `${MAIN_CDN_BASE}/solomon.webp`,
      `${MAIN_CDN_BASE}/solomon.webp`,
      `${MAIN_RAW_BASE}/solomon.webp`,
      `${MAIN_CDN_BASE}/tienda.webp`,
      `${MAIN_RAW_BASE}/tienda.webp`,
    ],
    getLocalAssetCandidates('bg_solomon', 'bg_shop', 'backgrounds/solomon.webp', 'backgrounds/tienda.webp', 'solomon.webp', 'tienda.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_solomon"
      candidateUrls={candidateUrls}
      alt="La Tienda de Solomon"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenGameLogo({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_logo') || `${MAIN_CDN_BASE}/logo.webp`,
      `${MAIN_CDN_BASE}/logo.webp`,
      `${MAIN_RAW_BASE}/logo.webp`,
    ],
    getLocalAssetCandidates('bg_logo', 'game_logo', 'backgrounds/logo.webp', 'logo.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_logo"
      candidateUrls={candidateUrls}
      alt="Dungeon Dice Battle: El Legado"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-95 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenWorkshopBackground({ className = '' }: { className?: string }) {
  const workshopSpecificCandidates = [
    `${MAIN_CDN_BASE}/forja.webp`,
    `${MAIN_RAW_BASE}/forja.webp`,
    `${MAIN_CDN_BASE}/forja_fondo.webp`,
    `${MAIN_RAW_BASE}/forja_fondo.webp`,
    `${MAIN_CDN_BASE}/fondo_taller.webp`,
    `${MAIN_RAW_BASE}/fondo_taller.webp`,
    `${MAIN_CDN_BASE}/taller.webp`,
    `${MAIN_RAW_BASE}/taller.webp`,
  ];
  const cachedUrl = getCachedVerifiedUrl('bg_workshop');
  const remoteCandidateUrls =
    cachedUrl && !cachedUrl.includes('taller_dados_fondo')
      ? [cachedUrl, ...workshopSpecificCandidates.filter((u) => u !== cachedUrl)]
      : workshopSpecificCandidates;
  const candidateUrls = orderRemoteAndLocalCandidates(
    remoteCandidateUrls,
    getLocalAssetCandidates('bg_workshop', 'backgrounds/forja.webp', 'forja/forja.webp', 'forja.webp', 'taller.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_workshop"
      candidateUrls={candidateUrls}
      alt="Taller de Dados"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

export function FullscreenForgeBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      `${MAIN_CDN_BASE}/forja_fondo.webp`,
      `${MAIN_RAW_BASE}/forja_fondo.webp`,
      `${MAIN_CDN_BASE}/forja.webp`,
      `${MAIN_RAW_BASE}/forja.webp`,
    ],
    getLocalAssetCandidates('bg_forge_exclusivo', 'forja/forja_fondo.webp', 'backgrounds/forja_fondo.webp', 'forja_fondo.webp', 'forja.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_forge_exclusivo"
      candidateUrls={candidateUrls}
      alt="Gran Forja"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

const MENU_BG_CANDIDATES = [
  `${MAIN_CDN_BASE}/fondo_cyty.webp`,
  `${MAIN_RAW_BASE}/fondo_cyty.webp`,
  `${MAIN_CDN_BASE}/menu.webp`,
  `${MAIN_RAW_BASE}/menu.webp`,
];

export function FullscreenMenuBackground({ className = '' }: { className?: string }) {
  const candidateUrls = orderRemoteAndLocalCandidates(
    [
      getCachedVerifiedUrl('bg_menu_city') || MENU_BG_CANDIDATES[0],
      ...MENU_BG_CANDIDATES,
    ],
    getLocalAssetCandidates('bg_menu_city', 'backgrounds/fondo_cyty.webp', 'fondo_cyty.webp', 'menu.webp')
  );

  return (
    <CachedImage
      cacheKey="bg_menu_city"
      candidateUrls={candidateUrls}
      alt="Fondo Menú Ciudad"
      className={`absolute inset-0 w-full h-full object-cover object-center filter brightness-90 transition-opacity duration-300 pointer-events-none select-none ${className}`}
    />
  );
}

const CAMPAIGN_LOADING_META: ReadonlyArray<{ title: string; accent: string }> = [
  { title: 'El Camino al Torneo', accent: '#f59e0b' },
  { title: 'Señores del Calabozo', accent: '#c084fc' },
  { title: 'Torneíllo del Recluta', accent: '#34d399' },
  { title: 'Trono de las Sombras', accent: '#f43f5e' },
];

export function buildCampaignLoadingMeta(campaignIdx: number) {
  const meta = CAMPAIGN_LOADING_META[campaignIdx];
  const candidates = getCampaignImageCandidateUrls(campaignIdx);
  return {
    num: campaignIdx + 1,
    title: meta?.title || `Campaña ${campaignIdx + 1}`,
    accent: meta?.accent || '#f59e0b',
    bgUrl: candidates[0] || '',
  };
}
