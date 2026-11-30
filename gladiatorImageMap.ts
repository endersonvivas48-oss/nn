/**
 * Mapeo de Ilustraciones y Fondos de la Gran Arena y Gladiadores
 * Repositorio oficial unificado: https://github.com/endersonvivas48-oss/main (.webp)
 */

import { buildCascadingAssetUrls } from './assetManager';
import { optimizeCandidateUrls } from './imageOptimizer';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

const REMOTE_COLISEUM_URLS: string[] = [
  `${MAIN_CDN}/coliseo.webp`,
  `${MAIN_RAW}/coliseo.webp`,
  `${MAIN_CDN}/gladiador/coliseo.webp`,
  `${MAIN_RAW}/gladiador/coliseo.webp`,
  `${MAIN_CDN}/assets/coliseo.webp`,
  `${MAIN_RAW}/assets/coliseo.webp`,
];

export const COLISEUM_BACKGROUNDS: string[] = buildCascadingAssetUrls(
  'backgrounds',
  'coliseo.webp',
  REMOTE_COLISEUM_URLS
);

export const DIFFICULTY_BADGES: Record<string, string[]> = {
  NORMAL: buildCascadingAssetUrls('materials', 'normal.webp', [
    `${MAIN_CDN}/normal.webp`,
    `${MAIN_RAW}/normal.webp`,
    `${MAIN_CDN}/gladiador/normal.webp`,
    `${MAIN_RAW}/gladiador/normal.webp`,
  ]),
  HARD: buildCascadingAssetUrls('materials', 'heroico.webp', [
    `${MAIN_CDN}/heroico.webp`,
    `${MAIN_RAW}/heroico.webp`,
    `${MAIN_CDN}/gladiador/heroico.webp`,
    `${MAIN_RAW}/gladiador/heroico.webp`,
  ]),
  TITAN: buildCascadingAssetUrls('materials', 'mitico.webp', [
    `${MAIN_CDN}/mitico.webp`,
    `${MAIN_RAW}/mitico.webp`,
    `${MAIN_CDN}/gladiador/mitico.webp`,
    `${MAIN_RAW}/gladiador/mitico.webp`,
  ]),
};

export const GLADIATOR_KEYS = [
  'sir_gareth',
  'vespera',
  'zephyr',
  'ignis_rex',
  'kaelen',
  'darian',
  'lady_aurelia',
];

export function getGladiatorPortraitUrls(contenderId: string, name?: string): string[] {
  const cleanId = (contenderId || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace('contender_', '')
    .replace('gladiador_', '')
    .replace('tourney_', '');
  const cleanName = (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let specificKey = '';
  if (cleanId === 'st_p5' || cleanName.includes('archimago malakar')) specificKey = 'archimago_malakar';
  else if (cleanId === 'st_p7' || cleanName.includes('vespera la cruel')) specificKey = 'vespera_cruel';
  else if (cleanId.includes('kaelen') || cleanName.includes('kaelen')) specificKey = 'kaelen';
  else if (cleanId.includes('gareth') || cleanName.includes('gareth')) specificKey = 'sir_gareth';
  else if (cleanId.includes('vespera') || cleanName.includes('vespera')) specificKey = 'vespera';
  else if (cleanId.includes('zephyr') || cleanName.includes('zephyr')) specificKey = 'zephyr';
  else if (cleanId.includes('ignis') || cleanName.includes('ignis')) specificKey = 'ignis_rex';
  else if (cleanId.includes('aurelia') || cleanName.includes('aurelia')) specificKey = 'lady_aurelia';
  else if (cleanId.includes('darian') || cleanName.includes('darian')) specificKey = 'darian';
  else if (cleanId.includes('thorin') || cleanName.includes('thorin')) specificKey = 'thorin';
  else if (cleanId.includes('grom') || cleanName.includes('grom')) specificKey = 'grom';
  else if (cleanId.includes('sariel') || cleanName.includes('sariel')) specificKey = 'sariel';
  else if (cleanId.includes('varek') || cleanName.includes('varek')) specificKey = 'varek';
  else if (cleanId.includes('lyanna') || cleanName.includes('lyanna')) specificKey = 'lyanna';
  else if (cleanId.includes('aldous') || cleanName.includes('aldous')) specificKey = 'aldous';
  else if (cleanId.includes('morvath') || cleanName.includes('morvath')) specificKey = 'morvath';
  else if (cleanId.includes('silas') || cleanName.includes('silas')) specificKey = 'silas';
  else if (cleanId.includes('nyx') || cleanName.includes('nyx')) specificKey = 'nyx';
  else if (cleanId.includes('balthazar') || cleanName.includes('balthazar')) specificKey = 'balthazar';
  else if (cleanId.includes('pyros') || cleanName.includes('pyros')) specificKey = 'pyros';
  else if (cleanId.includes('glaciella') || cleanName.includes('glaciella')) specificKey = 'glaciella';
  else if (cleanId.includes('electra') || cleanName.includes('electra')) specificKey = 'electra';
  else if (cleanId.includes('terrax') || cleanName.includes('terrax')) specificKey = 'terrax';
  else if (cleanId.includes('azrael') || cleanName.includes('azrael')) specificKey = 'azrael';
  else if (cleanId.includes('valeria') || cleanName.includes('valeria')) specificKey = 'valeria';
  else if (cleanId.includes('inmortal') || cleanName.includes('inmortal')) specificKey = 'inmortal';
  else if (cleanId.includes('campeon') || cleanName.includes('campeon')) specificKey = 'campeon';
  else if (cleanId.includes('emperador') || cleanName.includes('emperador')) specificKey = 'emperador';
  else if (cleanId.includes('pablito') || cleanName.includes('pablito')) specificKey = 'pablito';
  else if (cleanId.includes('lucas') || cleanName.includes('lucas')) specificKey = 'lucas';
  else if (cleanId.includes('nico') || cleanName.includes('nico')) specificKey = 'nico';
  else if (cleanId.includes('dario') || cleanName.includes('dario')) specificKey = 'dario';
  else if (cleanId.includes('tomas') || cleanName.includes('tomas')) specificKey = 'tomas';
  else if (cleanId.includes('bruno') || cleanName.includes('bruno')) specificKey = 'bruno';
  else if (cleanId.includes('carla') || cleanName.includes('carla')) specificKey = 'carla';
  else if (cleanId.includes('oliver') || cleanName.includes('oliver')) specificKey = 'oliver';
  else if (cleanId.includes('mateo') || cleanName.includes('mateo')) specificKey = 'mateo';
  else if (cleanId.includes('guillermo') || cleanName.includes('guillermo')) specificKey = 'guillermo';
  else if (cleanId.includes('clara') || cleanName.includes('clara')) specificKey = 'sor_clara';
  else if (cleanId.includes('roldan') || cleanName.includes('roldan')) specificKey = 'roldan';
  else if (cleanId.includes('malakor') || cleanName.includes('malakor')) specificKey = 'malakor';
  else if (cleanId.includes('krag') || cleanName.includes('krag')) specificKey = 'krag';
  else if (cleanId.includes('sylvanor') || cleanName.includes('sylvanor')) specificKey = 'sylvanor';
  else if (cleanId.includes('vaelen') || cleanName.includes('vaelen')) specificKey = 'archidruida_vaelen';
  else if (cleanId.includes('moros') || cleanName.includes('moros')) specificKey = 'moros';
  else if (cleanId.includes('helios') || cleanName.includes('helios')) specificKey = 'helios';
  else if (cleanId.includes('mortis') || cleanName.includes('mortis')) specificKey = 'mortis';
  else if (cleanId.includes('korthak') || cleanName.includes('korthak')) specificKey = 'korthak';
  else if (cleanId.includes('syra') || cleanName.includes('syra')) specificKey = 'syra';
  else if (cleanId.includes('valdor') || cleanName.includes('valdor')) specificKey = 'valdor';
  else if (cleanId.includes('thorgar') || cleanName.includes('thorgar')) specificKey = 'thorgar';
  else if (cleanId.includes('morvathus') || cleanName.includes('morvathus')) specificKey = 'morvathus';
  else if (cleanId.includes('gorgoroth') || cleanName.includes('gorgoroth')) specificKey = 'gorgoroth';
  else if (cleanId.includes('belial') || cleanName.includes('belial')) specificKey = 'belial';
  else if (cleanId.includes('azmodan') || cleanName.includes('azmodan')) specificKey = 'azmodan';
  else if (cleanId.includes('kaelith') || cleanName.includes('kaelith')) specificKey = 'kaelith';
  else if (cleanId.includes('asesino') || cleanName.includes('asesino de sombras')) specificKey = 'asesino_sombras';
  else if (cleanId.includes('elementos') || cleanName.includes('elementos')) specificKey = 'senor_elementos';
  else if (cleanId.includes('invocador') || cleanName.includes('invocador supremo')) specificKey = 'invocador_supremo';
  else if (cleanId.includes('archimago') || cleanName.includes('el archimago')) specificKey = 'archimago';
  else if (cleanId.includes('verdugo') || cleanName.includes('verdugo')) specificKey = 'verdugo';
  else if (cleanId.includes('entusiasta') || cleanName.includes('entusiasta')) specificKey = 'recluta_entusiasta';
  else if (cleanId.includes('miedoso') || cleanName.includes('miedoso')) specificKey = 'escudero_miedoso';
  else if (cleanId.includes('cazador') || cleanName.includes('despistado')) specificKey = 'cazador_despistado';
  else if (cleanId.includes('coleccionista') || cleanName.includes('coleccionista')) specificKey = 'coleccionista_fichas';
  else if (cleanId.includes('mago_novato') || cleanName.includes('mago novato')) specificKey = 'mago_novato';
  else if (cleanId.includes('impulsivo') || cleanName.includes('impulsivo')) specificKey = 'caballero_impulsivo';
  else if (cleanId.includes('gran_maestro') || cleanName.includes('gran maestro de la arena')) specificKey = 'gran_maestro_arena';
  else if (cleanId.includes('hierro') || cleanName.includes('estratega de hierro')) specificKey = 'estratega_hierro';
  else if (cleanId.includes('fantasma') || cleanName.includes('fantasma del relampago')) specificKey = 'fantasma_relampago';
  else if (cleanId.includes('devorador') || cleanName.includes('devorador de almas')) specificKey = 'devorador_almas';
  else if (cleanId.includes('dominio') || cleanName.includes('maestro del dominio')) specificKey = 'maestro_dominio';
  else if (cleanId.includes('rey_caido') || cleanName.includes('rey caido')) specificKey = 'rey_caido';
  else if (cleanId.includes('ruina') || cleanName.includes('heraldo de la ruina')) specificKey = 'heraldo_ruina';
  else specificKey = cleanId;

  const targetKey = specificKey || cleanId || 'gladiador_1';
  const aliasMap: Record<string, string[]> = {
    sir_gareth: ['gareth'],
    zephyr: ['zephyrus', 'monje_zephyr'],
    ignis_rex: ['ignis', 'ignis_el_invicto'],
    lady_aurelia: ['aurelia'],
    aldous: ['hermano_aldous'],
    vespera_cruel: ['vespera'],
    archidruida_vaelen: ['vaelen'],
  };
  const keysToTry = [targetKey, ...(aliasMap[targetKey] || [])];

  const remote: string[] = [];
  keysToTry.forEach((k) => {
    remote.push(
      `${MAIN_CDN}/${k}.webp`,
      `${MAIN_RAW}/${k}.webp`,
      `${MAIN_CDN}/gladiador_${k}.webp`,
      `${MAIN_RAW}/gladiador_${k}.webp`,
      `${MAIN_CDN}/gladiador/${k}.webp`,
      `${MAIN_RAW}/gladiador/${k}.webp`,
      `${MAIN_CDN}/imagnpc/${k}.webp`,
      `${MAIN_RAW}/imagnpc/${k}.webp`
    );
  });

  const cacheKey = `portrait_${targetKey}`;
  const localKeys = [cacheKey];
  keysToTry.forEach((k) => {
    localKeys.push(
      `gladiadores/${k}.webp`,
      `imagnpc/${k}.webp`,
      `gladiador_${k}.webp`,
      `${k}.webp`
    );
  });
  const localUrls = getLocalAssetCandidates(...localKeys);
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remote, localUrls));
}
