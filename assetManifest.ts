import { EXACT_67_DICE_FILES, getDieImageCacheKey } from './diceImageMap';
import { CONFIRMED_ORB_FILES } from './irvbeOrbImages';
import { FORGE_MATERIALS } from './forgeSystemData';
import { EXACT_LOGRO_FILES } from './trophyImageMap';
import {
  CATALOG_CREATURES_J1,
  CATALOG_CREATURES_J2,
  CATALOG_ASCENDED_TITANS,
  CATALOG_GRIMOIRE_SPELLS,
} from './gameCatalogData';
import { resolveMobileGlbUrls, isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { LOCAL_ASSET_MANIFEST, getLocalAssetCandidates } from './localAssetManifest';

export { LOCAL_ASSET_MANIFEST, getLocalAssetCandidates };

/**
 * MANIFIESTO CANÓNICO DE RUTAS REALES DE ASSETS (assetManifest.ts)
 * Centraliza los activos verificados del juego exclusivamente desde
 * https://github.com/endersonvivas48-oss/main (imágenes .webp y modelos 3D .glb).
 */

export interface AssetEntry {
  primary: string;
  fallback: string;
}

export interface AssetDownloadItem {
  id: string;
  name: string;
  urls: string[];
  type: string;
  extraCacheKeys?: string[];
}

/**
 * Tabla de rutas canónicas verificadas (.webp en repositorio main)
 */
export const ASSET_MANIFEST: Record<string, AssetEntry> = {
  // --- FONDOS Y ESCENARIOS ---
  bg_title: {
    primary: `${MAIN_CDN}/portada.webp`,
    fallback: `${MAIN_RAW}/portada.webp`,
  },
  bg_campaign_hub: {
    primary: `${MAIN_CDN}/campamento.webp`,
    fallback: `${MAIN_RAW}/campamento.webp`,
  },
  bg_coliseum: {
    primary: `${MAIN_CDN}/coliseo.webp`,
    fallback: `${MAIN_RAW}/coliseo.webp`,
  },
  bg_tavern: {
    primary: `${MAIN_CDN}/taberna.webp`,
    fallback: `${MAIN_RAW}/taberna.webp`,
  },
  bg_shop: {
    primary: `${MAIN_CDN}/tienda.webp`,
    fallback: `${MAIN_RAW}/tienda.webp`,
  },
  bg_workshop: {
    primary: `${MAIN_CDN}/forja.webp`,
    fallback: `${MAIN_RAW}/forja.webp`,
  },
  bg_save_stone: {
    primary: `${MAIN_CDN}/fondo_guardar_piedra.webp`,
    fallback: `${MAIN_RAW}/fondo_guardar_piedra.webp`,
  },

  // --- ICONOS DE MENÚ ---
  icon_audio: {
    primary: `${MAIN_CDN}/icono_audio.webp`,
    fallback: `${MAIN_RAW}/icono_audio.webp`,
  },
  icon_ficha_maestra: {
    primary: `${MAIN_CDN}/icono_ficha_maestra.webp`,
    fallback: `${MAIN_RAW}/icono_ficha_maestra.webp`,
  },
  icon_trophies: {
    primary: `${MAIN_CDN}/icono_trofeos.webp`,
    fallback: `${MAIN_RAW}/icono_trofeos.webp`,
  },
  icon_advanced_achievements: {
    primary: `${MAIN_CDN}/icono_avanzados.webp`,
    fallback: `${MAIN_RAW}/icono_avanzados.webp`,
  },
  icon_stats: {
    primary: `${MAIN_CDN}/icono_estadisticas.webp`,
    fallback: `${MAIN_RAW}/icono_estadisticas.webp`,
  },
  icon_display: {
    primary: `${MAIN_CDN}/icono_pantalla.webp`,
    fallback: `${MAIN_RAW}/icono_pantalla.webp`,
  },
  icon_save: {
    primary: `${MAIN_CDN}/icono_guardar.webp`,
    fallback: `${MAIN_RAW}/icono_guardar.webp`,
  },
  icon_camp_exit: {
    primary: `${MAIN_CDN}/icono_salir_campamento.webp`,
    fallback: `${MAIN_RAW}/icono_salir_campamento.webp`,
  },
  icon_exit: {
    primary: `${MAIN_CDN}/icono_salir.webp`,
    fallback: `${MAIN_RAW}/icono_salir.webp`,
  },

  // --- FIGURAS Y CRIATURAS J1 ---
  figure_l1: { primary: `${MAIN_CDN}/l1.webp`, fallback: `${MAIN_RAW}/l1.webp` },
  figure_l2: { primary: `${MAIN_CDN}/l2.webp`, fallback: `${MAIN_RAW}/l2.webp` },
  figure_l3: { primary: `${MAIN_CDN}/l3.webp`, fallback: `${MAIN_RAW}/l3.webp` },
  figure_l4: { primary: `${MAIN_CDN}/l4.webp`, fallback: `${MAIN_RAW}/l4.webp` },
  figure_l5: { primary: `${MAIN_CDN}/l5.webp`, fallback: `${MAIN_RAW}/l5.webp` },
  figure_l6: { primary: `${MAIN_CDN}/l6.webp`, fallback: `${MAIN_RAW}/l6.webp` },

  // --- FIGURAS Y CRIATURAS J2 / RIVALES ---
  figure_j2_l1: { primary: `${MAIN_CDN}/l1.webp`, fallback: `${MAIN_RAW}/l1.webp` },
  figure_j2_l2: { primary: `${MAIN_CDN}/l2.webp`, fallback: `${MAIN_RAW}/l2.webp` },
  figure_j2_l3: { primary: `${MAIN_CDN}/l3.webp`, fallback: `${MAIN_RAW}/l3.webp` },
  figure_j2_l4: { primary: `${MAIN_CDN}/l4.webp`, fallback: `${MAIN_RAW}/l4.webp` },
  figure_j2_l5: { primary: `${MAIN_CDN}/l5.webp`, fallback: `${MAIN_RAW}/l5.webp` },
  figure_j2_l6: { primary: `${MAIN_CDN}/l6.webp`, fallback: `${MAIN_RAW}/l6.webp` },

  // --- LOGO OFICIAL DEL JUEGO ---
  game_logo: {
    primary: `${MAIN_CDN}/logo.webp`,
    fallback: `${MAIN_RAW}/logo.webp`,
  },
};

/**
 * Retorna las URLs limpias y optimizadas para un activo dado:
 * primero las URLs locales existentes en `LOCAL_ASSET_MANIFEST` y después las remotas.
 */
export function getCanonicalAssetUrls(key: string, defaultUrl?: string): string[] {
  const localUrls = getLocalAssetCandidates(key);
  const entry = ASSET_MANIFEST[key];
  if (entry) {
    return orderRemoteAndLocalCandidates([entry.primary, entry.fallback], localUrls);
  }
  if (defaultUrl) {
    if (defaultUrl.includes('raw.githubusercontent.com')) {
      const cdnMirror = defaultUrl.replace(
        /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/,
        'https://cdn.jsdelivr.net/gh/$1/$2@$3/$4'
      );
      return orderRemoteAndLocalCandidates([cdnMirror, defaultUrl], localUrls);
    }
    return orderRemoteAndLocalCandidates([defaultUrl], localUrls);
  }
  return localUrls;
}

function formatAssetTitle(token: string): string {
  return token
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function dedupeUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    if (u && !seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }
  return out;
}

function buildCompleteDiskAssetManifest(): AssetDownloadItem[] {
  const items: AssetDownloadItem[] = [];
  const seenIds = new Set<string>();

  const pushItem = (item: AssetDownloadItem) => {
    if (!item.id || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    items.push({ ...item, urls: dedupeUrls(item.urls) });
  };

  // 1. Fondos Panorámicos, Campañas y Logo (.webp en repo main)
  const bgAndLogoItems: AssetDownloadItem[] = [
    {
      id: 'bg_logo',
      name: 'Logo Oficial Torneo de Campeones',
      type: 'Logo',
      extraCacheKeys: ['game_logo'],
      urls: [ASSET_MANIFEST.game_logo.primary, ASSET_MANIFEST.game_logo.fallback],
    },
    {
      id: 'bg_camp',
      name: 'Fondo Campamento de Guerra',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_campaign'],
      urls: [`${MAIN_CDN}/campamento.webp`, `${MAIN_RAW}/campamento.webp`],
    },
    {
      id: 'coli_bg_GENERAL',
      name: 'Fondo Gran Coliseo',
      type: 'Fondo',
      extraCacheKeys: ['bg_coliseum'],
      urls: [
        `${MAIN_CDN}/coliseo.webp`,
        `${MAIN_RAW}/coliseo.webp`,
        `${MAIN_CDN}/coliseo_fondo.webp`,
        `${MAIN_RAW}/coliseo_fondo.webp`,
      ],
    },
    {
      id: 'coli_bg_NORMAL',
      name: 'Fondo Coliseo Normal',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/coliseo_normal.webp`,
        `${MAIN_RAW}/coliseo_normal.webp`,
        `${MAIN_CDN}/coliseo.webp`,
      ],
    },
    {
      id: 'coli_bg_HEROIC',
      name: 'Fondo Coliseo Heroico',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/coliseo_heroico.webp`,
        `${MAIN_RAW}/coliseo_heroico.webp`,
        `${MAIN_CDN}/coliseo.webp`,
      ],
    },
    {
      id: 'coli_bg_NIGHTMARE',
      name: 'Fondo Coliseo Pesadilla',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/coliseo_pesadilla.webp`,
        `${MAIN_RAW}/coliseo_pesadilla.webp`,
        `${MAIN_CDN}/coliseo.webp`,
      ],
    },
    {
      id: 'bg_tienda',
      name: 'Fondo Tienda Arcana',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_shop'],
      urls: [
        `${MAIN_CDN}/tienda.webp`,
        `${MAIN_RAW}/tienda.webp`,
        `${MAIN_CDN}/tienda_fondo.webp`,
        `${MAIN_RAW}/tienda_fondo.webp`,
        `${MAIN_CDN}/solomon.webp`,
        `${MAIN_RAW}/solomon.webp`,
      ],
    },
    {
      id: 'bg_solomon',
      name: 'Fondo Bazar de Solomon',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/solomon.webp`,
        `${MAIN_RAW}/solomon.webp`,
        `${MAIN_CDN}/tienda.webp`,
        `${MAIN_RAW}/tienda.webp`,
      ],
    },
    {
      id: 'bg_workshop',
      name: 'Fondo Taller de Dados',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/forja.webp`,
        `${MAIN_RAW}/forja.webp`,
        `${MAIN_CDN}/forja_fondo.webp`,
        `${MAIN_RAW}/forja_fondo.webp`,
        `${MAIN_CDN}/fondo_taller.webp`,
        `${MAIN_RAW}/fondo_taller.webp`,
        `${MAIN_CDN}/taller.webp`,
        `${MAIN_RAW}/taller.webp`,
      ],
    },
    {
      id: 'bg_forge_exclusivo',
      name: 'Fondo Gran Fragua Alquímica',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_forge'],
      urls: [
        `${MAIN_CDN}/forja_fondo.webp`,
        `${MAIN_RAW}/forja_fondo.webp`,
        `${MAIN_CDN}/forja.webp`,
      ],
    },
    {
      id: 'bg_tavern',
      name: 'Fondo Taberna Astral',
      type: 'Fondo',
      urls: [
        `${MAIN_CDN}/taberna.webp`,
        `${MAIN_RAW}/taberna.webp`,
        `${MAIN_CDN}/taberna_fondo.webp`,
        `${MAIN_RAW}/taberna_fondo.webp`,
        `${MAIN_CDN}/fondo_taberna.webp`,
        `${MAIN_RAW}/fondo_taberna.webp`,
      ],
    },
    {
      id: 'bg_codex',
      name: 'Fondo Códice del Destino',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_codex'],
      urls: [`${MAIN_CDN}/codice.webp`, `${MAIN_RAW}/codice.webp`],
    },
    {
      id: 'bg_libro',
      name: 'Fondo Grimorio de Hechizos',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_spellbook'],
      urls: [`${MAIN_CDN}/libro.webp`, `${MAIN_RAW}/libro.webp`],
    },
    {
      id: 'bg_menu_city',
      name: 'Fondo Ciudadela y Menú',
      type: 'Fondo',
      extraCacheKeys: ['hub_bg_city'],
      urls: [
        `${MAIN_CDN}/fondo_cyty.webp`,
        `${MAIN_RAW}/fondo_cyty.webp`,
        `${MAIN_CDN}/menu.webp`,
        `${MAIN_RAW}/menu.webp`,
      ],
    },
    {
      id: 'trophy_hall_bg',
      name: 'Fondo Salón de Trofeos',
      type: 'Fondo',
      extraCacheKeys: ['bg_trophy', 'bg_trophy_tiered'],
      urls: [`${MAIN_CDN}/fondo_logros.webp`, `${MAIN_RAW}/fondo_logros.webp`],
    },
    ...[0, 1, 2, 3].map((idx) => ({
      id: `camp_banner_${idx}`,
      name: `Banner Campaña ${idx + 1}`,
      type: 'Fondo',
      urls: [`${MAIN_CDN}/campana_${idx + 1}.webp`, `${MAIN_RAW}/campana_${idx + 1}.webp`],
    })),
  ];
  bgAndLogoItems.forEach(pushItem);

  // 2. Modelos 3D GLB Oficiales (en móvil únicamente las variantes *_mobile.glb utilizadas)
  const isMobile = isMobileOptimizationTarget();
  const glbModels: AssetDownloadItem[] = [
    { id: 'floor_3d', name: 'Modelo 3D Suelo Ciudadela (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/floor.glb`, `${MAIN_RAW}/floor.glb`] },
    { id: 'iglesia_3d', name: 'Modelo 3D Santuario y Capilla (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/iglesis.glb`, `${MAIN_RAW}/iglesis.glb`, `${MAIN_CDN}/iglesia.glb`] },
    { id: 'taverna_3d', name: 'Modelo 3D Taberna (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/taverna.glb`, `${MAIN_RAW}/taverna.glb`, `${MAIN_CDN}/taberna.glb`, `${MAIN_RAW}/taberna.glb`, `${MAIN_CDN}/tavern.glb`, `${MAIN_RAW}/tavern.glb`] },
    { id: 'forja_3d', name: 'Modelo 3D Forja (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/forja.glb`, `${MAIN_RAW}/forja.glb`] },
    { id: 'tienda_3d', name: 'Modelo 3D Tienda (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/temd.glb`, `${MAIN_RAW}/temd.glb`, `${MAIN_CDN}/tienda.glb`] },
    { id: 'coliseo_3d', name: 'Modelo 3D Coliseo (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/coli.glb`, `${MAIN_RAW}/coli.glb`, `${MAIN_CDN}/coliseo.glb`] },
    { id: 'tablero_3d', name: 'Modelo 3D Tablero de Batalla (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/tablero.glb`, `${MAIN_RAW}/tablero.glb`] },
    { id: 'fuente_3d', name: 'Modelo 3D Fuente Plaza (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/medieval_fountain_empty.glb`, `${MAIN_RAW}/medieval_fountain_empty.glb`] },
  ];
  if (!isMobile) {
    glbModels.push(
      { id: 'casa_3d', name: 'Modelo 3D Casa Medieval (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/medieval_house.glb`, `${MAIN_RAW}/medieval_house.glb`] },
      { id: 'puesto_3d', name: 'Modelo 3D Puesto Mercado (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/medieval_stall.glb`, `${MAIN_RAW}/medieval_stall.glb`] },
      { id: 'farol_3d', name: 'Modelo 3D Farol Medieval (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/medieval_lamp_post.glb`, `${MAIN_RAW}/medieval_lamp_post.glb`, `${MAIN_CDN}/medieval_lamppost.glb`] },
      { id: 'cajas_3d', name: 'Modelo 3D Cajas (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/cajas.glb`, `${MAIN_RAW}/cajas.glb`, `${MAIN_CDN}/caja.glb`] },
      { id: 'barril_3d', name: 'Modelo 3D Barriles (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/barrel.glb`, `${MAIN_RAW}/barrel.glb`, `${MAIN_CDN}/barril.glb`] },
      { id: 'maceta_3d', name: 'Modelo 3D Macetero Ornamental (GLB)', type: 'Modelo 3D', urls: [`${MAIN_CDN}/pot-v1.glb`, `${MAIN_RAW}/pot-v1.glb`, `${MAIN_CDN}/pot.glb`] }
    );
  }
  glbModels.forEach((item) => pushItem({ ...item, urls: resolveMobileGlbUrls(item.urls) }));

  // 3. 67 Dados Reales de Combate (.webp en repo main)
  EXACT_67_DICE_FILES.forEach((file) => {
    const base = file.replace(/\.[^/.]+$/, '');
    const title = formatAssetTitle(file);
    const keyNormal = getDieImageCacheKey(title, base);
    const extraDieNames =
      base === 'dado_espectro_de_la_noche'
        ? [
            'dado_espectral_de_la_noche.webp',
            'dado_de_espectro_de_la_noche.webp',
            'dado_espectro_nocturno.webp',
          ]
        : [];
    const dieCandidateFiles = [`${base}.webp`, ...extraDieNames];
    const dieUrls: string[] = [];
    dieCandidateFiles.forEach((f) => {
      dieUrls.push(
        `${MAIN_CDN}/${f}`,
        `${MAIN_RAW}/${f}`,
        `${MAIN_CDN}/dado/${f}`,
        `${MAIN_CDN}/dados/${f}`
      );
    });
    pushItem({
      id: keyNormal,
      name: title,
      type: 'Dado',
      extraCacheKeys: [
        `die_${base}_normal`,
        `die_${base}_raro`,
        `die_${base}_epico`,
        `die_${base}_legendario`,
      ],
      urls: dieUrls,
    });
  });

  // 4. 25 Orbes Elementales (.webp en repo main)
  CONFIRMED_ORB_FILES.forEach((file) => {
    const base = file.replace(/\.[^/.]+$/, '');
    const extraOrbUrls =
      base === 'sangre'
        ? [
            `${MAIN_CDN}/orbe_sangre.webp`,
            `${MAIN_RAW}/orbe_sangre.webp`,
            `${MAIN_CDN}/orbe_de_sangre.webp`,
            `${MAIN_RAW}/orbe_de_sangre.webp`,
          ]
        : [];
    pushItem({
      id: `orb_${base}.webp`,
      name: `Orbe ${formatAssetTitle(file)}`,
      type: 'Orbe',
      urls: [
        `${MAIN_CDN}/${base}.webp`,
        `${MAIN_RAW}/${base}.webp`,
        `${MAIN_CDN}/orbs/${base}.webp`,
        `${MAIN_RAW}/orbs/${base}.webp`,
        `${MAIN_CDN}/orbess/${base}.webp`,
        `${MAIN_CDN}/assets/orbs/${base}.webp`,
        ...extraOrbUrls,
      ],
    });
  });

  // 5. Criaturas J1, J2 y Titanes Ascendidos (.webp en repo main)
  CATALOG_CREATURES_J1.forEach((c) => {
    pushItem({
      id: `codex_j1_${c.id}`,
      name: c.nombre,
      type: 'Criatura',
      urls: [`${MAIN_CDN}/${c.id}.webp`, `${MAIN_RAW}/${c.id}.webp`],
    });
  });
  CATALOG_CREATURES_J2.forEach((c) => {
    const shortId = c.id.replace('j2_', '');
    pushItem({
      id: `codex_j2_${c.id}`,
      name: c.nombre,
      type: 'Criatura',
      urls: [
        `${MAIN_CDN}/${c.id}.webp`,
        `${MAIN_RAW}/${c.id}.webp`,
        `${MAIN_CDN}/${shortId}.webp`,
        `${MAIN_RAW}/${shortId}.webp`,
      ],
    });
  });
  CATALOG_ASCENDED_TITANS.forEach((t) => {
    pushItem({
      id: `codex_titan_${t.id}`,
      name: t.name,
      type: 'Titán',
      urls: [`${MAIN_CDN}/asc${t.id}.webp`, `${MAIN_RAW}/asc${t.id}.webp`],
    });
  });

  // 6. Retratos de Gladiadores, Rivales y NPCs (.webp en repo main)
  const portraitKeys: Array<{ key: string; label: string; aliases?: string[] }> = [
    { key: 'kaelen', label: 'Kaelen Daga-Veloz' },
    { key: 'sir_gareth', label: 'Sir Gareth', aliases: ['gareth'] },
    { key: 'vespera', label: 'Vespera' },
    { key: 'zephyr', label: 'Zephyrus / Monje Zephyr', aliases: ['zephyrus', 'monje_zephyr'] },
    { key: 'ignis_rex', label: 'Ignis el Invicto', aliases: ['ignis', 'ignis_el_invicto'] },
    { key: 'lady_aurelia', label: 'Lady Aurelia', aliases: ['aurelia'] },
    { key: 'darian', label: 'Lord Darian' },
    { key: 'thorin', label: 'Thorin Rompeacero' },
    { key: 'grom', label: 'Grom el Rompemuros' },
    { key: 'sariel', label: 'Sariel Canto-Helado' },
    { key: 'varek', label: 'Varek el Trampero' },
    { key: 'lyanna', label: 'Lyanna Espada Danzante' },
    { key: 'aldous', label: 'Hermano Aldous', aliases: ['hermano_aldous'] },
    { key: 'morvath', label: 'Morvath Alquimista' },
    { key: 'silas', label: 'Silas Garras de Acero' },
    { key: 'nyx', label: 'Nyx la Sombra Ciega' },
    { key: 'balthazar', label: 'Balthazar el Gólem' },
    { key: 'pyros', label: 'Pyros el Ígneo' },
    { key: 'glaciella', label: 'Glaciella Escarcha-Cero' },
    { key: 'electra', label: 'Electra Chispa-Voraz' },
    { key: 'terrax', label: 'Terrax Rompecorazas' },
    { key: 'malakor', label: 'Malakor Sombradiagonal' },
    { key: 'krag', label: 'Krag el Fortificador' },
    { key: 'valeria', label: 'Valeria Cuerda-Tensa' },
    { key: 'sylvanor', label: 'Sylvanor el Tejedalaberintos' },
    { key: 'archidruida_vaelen', label: 'Archidruida Vaelen', aliases: ['vaelen'] },
    { key: 'moros', label: 'Gran Inquisidor Moros' },
    { key: 'helios', label: 'Helios el Consumidor' },
    { key: 'azrael', label: 'Azrael Señor del Calabozo' },
    { key: 'inmortal', label: 'El Inmortal', aliases: ['el_inmortal'] },
    { key: 'asesino_sombras', label: 'El Asesino de Sombras' },
    { key: 'senor_elementos', label: 'El Señor de los Elementos' },
    { key: 'invocador_supremo', label: 'El Invocador Supremo' },
    { key: 'archimago', label: 'El Archimago' },
    { key: 'verdugo', label: 'El Verdugo' },
    { key: 'campeon', label: 'El Campeón Definitivo', aliases: ['el_campeon'] },
    { key: 'pablito', label: 'Pablito el Recluta' },
    { key: 'lucas', label: 'Lucas el Granjero' },
    { key: 'nico', label: 'Nico el Aprendiz' },
    { key: 'dario', label: 'Dario Manos-Torpes' },
    { key: 'tomas', label: 'Capitán Tomás', aliases: ['capitan_tomas'] },
    { key: 'bruno', label: 'Sargento Bruno', aliases: ['sargento_bruno'] },
    { key: 'carla', label: 'Carla la Ballestera' },
    { key: 'oliver', label: 'Oliver el Explorador' },
    { key: 'mateo', label: 'Mateo Chisporroteo' },
    { key: 'guillermo', label: 'Guillermo el Cauteloso' },
    { key: 'sor_clara', label: 'Sor Clara la Sanadora', aliases: ['clara'] },
    { key: 'roldan', label: 'Capitán Roldán', aliases: ['capitan_roldan'] },
    { key: 'recluta_entusiasta', label: 'El Recluta Entusiasta' },
    { key: 'escudero_miedoso', label: 'El Escudero Miedoso' },
    { key: 'cazador_despistado', label: 'El Cazador Despistado' },
    { key: 'coleccionista_fichas', label: 'El Coleccionista de Fichas' },
    { key: 'mago_novato', label: 'El Mago Novato' },
    { key: 'caballero_impulsivo', label: 'El Caballero Impulsivo' },
    { key: 'gran_maestro_arena', label: 'El Gran Maestro de la Arena' },
    { key: 'mortis', label: 'Vigilante Mortis' },
    { key: 'korthak', label: 'Vigilante Korthak' },
    { key: 'syra', label: 'Vigilante Syra la Silente' },
    { key: 'valdor', label: 'Comandante Valdor' },
    { key: 'archimago_malakar', label: 'Archimago Malakar' },
    { key: 'thorgar', label: 'Archimago Thorgar' },
    { key: 'vespera_cruel', label: 'Archimaga Vespera la Cruel', aliases: ['vespera'] },
    { key: 'morvathus', label: 'Gran Archimago Morvathus' },
    { key: 'gorgoroth', label: 'Senescal Gorgoroth' },
    { key: 'belial', label: 'Senescal Belial' },
    { key: 'azmodan', label: 'Senescal Azmodán' },
    { key: 'kaelith', label: 'Kaelith el Señor de la Purga' },
    { key: 'estratega_hierro', label: 'El Estratega de Hierro' },
    { key: 'fantasma_relampago', label: 'El Fantasma del Relámpago' },
    { key: 'devorador_almas', label: 'El Devorador de Almas' },
    { key: 'maestro_dominio', label: 'El Maestro del Dominio' },
    { key: 'rey_caido', label: 'El Rey Caído' },
    { key: 'heraldo_ruina', label: 'El Heraldo de la Ruina' },
    { key: 'emperador', label: 'El Emperador del Legado', aliases: ['el_emperador'] },
    { key: 'master_avatar', label: 'Rey Soberano (Avatar)' },
    { key: 'garrick_intendente', label: 'Intendente Garrick', aliases: ['garrick'] },
    { key: 'valerius', label: 'Heraldo Valerius', aliases: ['herald_valerius', 'heraldo_valerius'] },
    { key: 'eldrin', label: 'Custodio Eldrin', aliases: ['custodio_eldrin'] },
    { key: 'borin', label: 'Aprendiz Borin', aliases: ['aprendiz_borin'] },
    { key: 'brom', label: 'Tabernero Brom', aliases: ['tabernero_brom'] },
    { key: 'hermano_aldous', label: 'Capellán Aldous', aliases: ['aldous', 'capellan_aldous'] },
    { key: 'darren', label: 'Herrero Darren', aliases: ['herrero_darren'] },
    { key: 'selene', label: 'Erudita Selene', aliases: ['erudita_selene'] },
    { key: 'alistair', label: 'Bardo Alistair', aliases: ['bardo_alistair'] },
    { key: 'vaelor', label: 'Centinela Vaelor', aliases: ['centinela_vaelor'] },
    { key: 'vulkan', label: 'Maestro Forjador Vulkan', aliases: ['forjador', 'maestro_vulkan'] },
    { key: 'brant', label: 'Brant el Grabador', aliases: ['brant_el_grabador', 'brant_grabador'] },
    { key: 'tarek', label: 'Tarek el Fundidor', aliases: ['tarek_el_fundidor', 'tarek_fundidor'] },
    { key: 'valen', label: 'Capitán Valen', aliases: ['capitan_valen', 'cazador_valen'] },
    { key: 'darek', label: 'Darek el Tahúr', aliases: ['darek_el_tahur', 'darek_tahur'] },
    { key: 'lyra', label: 'Trovadora Lyra', aliases: ['trovadora_lyra', 'lyra_trovadora'] },
    { key: 'silas_joyero', label: 'Silas el Joyero', aliases: ['silas_el_joyero'] },
    { key: 'milo', label: 'Milo el Aprendiz', aliases: ['milo_el_aprendiz', 'milo_aprendiz'] },
    { key: 'heraldo', label: 'Heraldo Máximo de la Arena', aliases: ['heraldo_maximo'] },
    { key: 'brutus', label: 'Brutus el Invicto', aliases: ['brutus_el_invicto'] },
    { key: 'guardian_foso', label: 'Guardián del Foso Infinito', aliases: ['guardian_del_foso'] },
    { key: 'roderic', label: 'Maestro Roderic', aliases: ['maestro_roderic'] },
    { key: 'caelen', label: 'Alquimista Caelen', aliases: ['alquimista_caelen'] },
    { key: 'theron', label: 'Comandante Theron', aliases: ['comandante_theron'] },
    { key: 'morgana', label: 'Hechicera Morgana', aliases: ['hechicera_morgana'] },
    { key: 'torin', label: 'Sargento Torin', aliases: ['sargento_torin'] },
    { key: 'solomon', label: 'Mercader Solomon' },
    { key: 'titan', label: 'Titán Ascendido (Avatar)', aliases: ['titanes', 'ascendido'] },
  ];
  portraitKeys.forEach(({ key, label, aliases = [] }) => {
    const tokens = [key, ...aliases];
    const portraitUrls: string[] = [];
    tokens.forEach((tok) => {
      portraitUrls.push(
        `${MAIN_CDN}/${tok}.webp`,
        `${MAIN_RAW}/${tok}.webp`,
        `${MAIN_CDN}/gladiador_${tok}.webp`,
        `${MAIN_RAW}/gladiador_${tok}.webp`,
        `${MAIN_CDN}/gladiador/${tok}.webp`,
        `${MAIN_RAW}/gladiador/${tok}.webp`,
        `${MAIN_CDN}/imagnpc/${tok}.webp`,
        `${MAIN_RAW}/imagnpc/${tok}.webp`
      );
    });
    pushItem({
      id: `portrait_${key}`,
      name: label,
      type: 'Retrato',
      urls: portraitUrls,
    });
  });

  // 7. Insignias de Logros (únicas), Hechizos del Grimorio, Materiales de Forja e Iconos (.webp en repo main)
  const seenTrophyFiles = new Set<string>();
  Object.entries(EXACT_LOGRO_FILES).forEach(([achId, file]) => {
    if (seenTrophyFiles.has(file)) return;
    seenTrophyFiles.add(file);
    const base = file.replace(/\.[^/.]+$/, '');
    pushItem({
      id: `trophy_${achId}`,
      name: `Insignia ${formatAssetTitle(file)}`,
      type: 'Logro',
      urls: [
        `${MAIN_CDN}/${base}.webp`,
        `${MAIN_RAW}/${base}.webp`,
        `${MAIN_CDN}/logro/${base}.webp`,
        `${MAIN_RAW}/logro/${base}.webp`,
      ],
    });
  });

  Object.values(CATALOG_GRIMOIRE_SPELLS).forEach((sp) => {
    const fileToken =
      sp.id === 'rayo'
        ? 'relampago'
        : sp.id === 'supremo'
        ? 'sentencia_sagrada'
        : sp.id;
    pushItem({
      id: `spell_${sp.id}`,
      name: `Hechizo: ${sp.name}`,
      type: 'Hechizo',
      extraCacheKeys: [`codex_spell_${sp.id}`],
      urls: [
        `${MAIN_CDN}/${fileToken}.webp`,
        `${MAIN_RAW}/${fileToken}.webp`,
        `${MAIN_CDN}/hechizos/${fileToken}.webp`,
        `${MAIN_CDN}/grimorio/${fileToken}.webp`,
        `${MAIN_CDN}/${sp.id}.webp`,
        `${MAIN_RAW}/${sp.id}.webp`,
      ],
    });
  });

  Object.values(FORGE_MATERIALS).forEach((mat) => {
    pushItem({
      id: `forge_mat_card_${mat.id}`,
      name: mat.name,
      type: 'Forja',
      extraCacheKeys: [`forge_cat_${mat.id}`],
      urls: [
        `${MAIN_CDN}/materials/${mat.id}.webp`,
        `${MAIN_RAW}/materials/${mat.id}.webp`,
        `${MAIN_CDN}/${mat.id}.webp`,
        `${MAIN_RAW}/${mat.id}.webp`,
      ],
    });
  });

  const uiIconFiles = [
    'icono_salir',
    'icono_guardar',
    'icono_reanudar',
    'icono_campana',
    'icono_coliseo',
    'icono_taller',
    'icono_forja',
    'icono_tienda',
    'icono_codice',
    'icono_grimorio',
    'icono_audio',
    'icono_ficha_maestra',
    'icono_trofeos',
    'icono_avanzados',
    'icono_estadisticas',
    'icono_pantalla',
    'icono_salir_campamento',
  ];
  uiIconFiles.forEach((iconBase) => {
    pushItem({
      id: `hub_icon_${iconBase}`,
      name: `Icono ${formatAssetTitle(iconBase)}`,
      type: 'Icono',
      urls: [
        `${MAIN_CDN}/${iconBase}.webp`,
        `${MAIN_RAW}/${iconBase}.webp`,
        `${MAIN_CDN}/iconos/${iconBase}.webp`,
        `${MAIN_RAW}/iconos/${iconBase}.webp`,
      ],
    });
  });

  return items;
}

export interface SpriteSlotManifestDef {
  id: string;
  name: string;
  tokens: string[];
}

export const CANONICAL_SPRITE_SLOTS: SpriteSlotManifestDef[] = [
  { id: 'sprite_player_master', name: 'Sprite Rey Soberano (Jugador)', tokens: ['player_master', 'player', 'hero'] },
  { id: 'sprite_rival_master', name: 'Sprite Soberano Rival (J2)', tokens: ['rival_master', 'rival'] },
  { id: 'sprite_creature_1', name: 'Sprite Criatura Lv.1 (Infantería)', tokens: ['creature_1', 'criatura_1', 'infanteria'] },
  { id: 'sprite_creature_2', name: 'Sprite Criatura Lv.2 (Oficial)', tokens: ['creature_2', 'criatura_2', 'oficial'] },
  { id: 'sprite_creature_3', name: 'Sprite Criatura Lv.3 (Caballero)', tokens: ['creature_3', 'criatura_3', 'caballero'] },
  { id: 'sprite_creature_4', name: 'Sprite Criatura Lv.4 (Arquero/Mago)', tokens: ['creature_4', 'criatura_4', 'arquero'] },
  { id: 'sprite_creature_5', name: 'Sprite Criatura Lv.5 (Mago/Alado)', tokens: ['creature_5', 'criatura_5', 'mago'] },
  { id: 'sprite_creature_6', name: 'Sprite Criatura Lv.6 (Reina Astral)', tokens: ['creature_6', 'criatura_6', 'reina'] },
  { id: 'sprite_titan_1', name: 'Sprite Titán 1 (Espectro del Vacío)', tokens: ['titan_1', 'espectro'] },
  { id: 'sprite_titan_2', name: 'Sprite Titán 2 (Guardián de Ra)', tokens: ['titan_2', 'guardian'] },
  { id: 'sprite_titan_3', name: 'Sprite Titán 3 (Devorador)', tokens: ['titan_3', 'devorador'] },
  { id: 'sprite_titan_4', name: 'Sprite Titán 4 (Tormenta)', tokens: ['titan_4', 'tormenta'] },
  { id: 'sprite_titan_5', name: 'Sprite Titán 5 (Fénix Eterno)', tokens: ['titan_5', 'fenix'] },
  { id: 'sprite_titan_6', name: 'Sprite Titán 6 (Señor del Juicio)', tokens: ['titan_6', 'juicio'] },
  { id: 'sprite_npc_challenger', name: 'Sprite Retador de Callejuela', tokens: ['npc_challenger', 'challenger', 'retador'] },
  { id: 'sprite_npc_merchant', name: 'Sprite Mercader', tokens: ['npc_merchant', 'merchant', 'mercader'] },
  { id: 'sprite_npc_blacksmith', name: 'Sprite Herrero', tokens: ['npc_blacksmith', 'blacksmith', 'herrero'] },
  { id: 'sprite_npc_tavern', name: 'Sprite Tabernero', tokens: ['npc_tavern', 'tavern_keeper', 'tabernero'] },
  { id: 'sprite_npc_citizen', name: 'Sprite Ciudadano e Instructor', tokens: ['npc_citizen', 'citizen', 'ciudadano'] },
];

export function buildCanonicalSpriteDiskItems(): AssetDownloadItem[] {
  return CANONICAL_SPRITE_SLOTS.map((slot) => {
    const urls: string[] = [];
    slot.tokens.forEach((tok) => {
      urls.push(
        `${MAIN_CDN}/sprite_${tok}_4x4.webp`,
        `${MAIN_RAW}/sprite_${tok}_4x4.webp`,
        `${MAIN_CDN}/sprite_${tok}.webp`,
        `${MAIN_RAW}/sprite_${tok}.webp`,
        `${MAIN_CDN}/${tok}_4x4.webp`,
        `${MAIN_RAW}/${tok}_4x4.webp`,
        `${MAIN_CDN}/sprites/${tok}.webp`,
        `${MAIN_RAW}/sprites/${tok}.webp`,
        `${MAIN_CDN}/sprites/sprite_${tok}.webp`
      );
    });
    return {
      id: slot.id,
      name: slot.name,
      type: 'Sprite',
      urls: dedupeUrls(urls),
    };
  });
}

export function buildSpriteDiskItemsFromRepoPaths(repoSpritePaths: string[]): AssetDownloadItem[] {
  if (!repoSpritePaths || repoSpritePaths.length === 0) {
    return buildCanonicalSpriteDiskItems();
  }
  const seen = new Set<string>();
  const out: AssetDownloadItem[] = [];
  for (const rawPath of repoSpritePaths) {
    const cleanPath = rawPath.replace(/^\/+/, '');
    if (!cleanPath || !/\.webp$/i.test(cleanPath) || seen.has(cleanPath)) continue;
    seen.add(cleanPath);
    const filename = cleanPath.split('/').pop() || cleanPath;
    const cleanId = cleanPath.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    out.push({
      id: `repo_sprite_${cleanId}`,
      name: `Sprite: ${formatAssetTitle(filename)}`,
      type: 'Sprite',
      urls: dedupeUrls([`${MAIN_CDN}/${cleanPath}`, `${MAIN_RAW}/${cleanPath}`]),
    });
  }
  return out.length > 0 ? out : buildCanonicalSpriteDiskItems();
}

/**
 * Manifiesto completo de recursos para almacenamiento local en disco (usado por DiskCacheModal)
 */
export const CRITICAL_ASSET_MANIFEST: AssetDownloadItem[] = buildCompleteDiskAssetManifest();
