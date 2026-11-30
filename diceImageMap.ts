import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

/**
 * LISTA EXACTA DE LOS 67 ARCHIVOS (.webp) en https://github.com/endersonvivas48-oss/main
 */
export const EXACT_67_DICE_FILES = [
  'dado_alquimico_corrosivo.webp',
  'dado_chispa_electrica.webp',
  'dado_de_acero_punzante.webp',
  'dado_de_acero_sombrio.webp',
  'dado_de_adamantio_abisal.webp',
  'dado_de_bronce_disciplinado.webp',
  'dado_de_caballeria_leve.webp',
  'dado_de_ceniza_astral.webp',
  'dado_de_corona_solar.webp',
  'dado_de_cuarzo_macizo.webp',
  'dado_de_encadenamiento.webp',
  'dado_de_entrenamiento_tactico.webp',
  'dado_de_escarcha_arcana.webp',
  'dado_de_escarcha_profunda.webp',
  'dado_de_escudo_runico.webp',
  'dado_de_granito_colosal.webp',
  'dado_de_grilletes_negros.webp',
  'dado_de_la_diadema_de_aprendiz.webp',
  'dado_de_la_punteria.webp',
  'dado_de_luz_menor.webp',
  'dado_de_madera_pulida.webp',
  'dado_de_magma_primordial.webp',
  'dado_de_muro_bastion.webp',
  'dado_de_obsidiana_del_umbral.webp',
  'dado_de_obsidiana_del_vacio.webp',
  'dado_de_pino_robusto.webp',
  'dado_de_roca_blindado.webp',
  'dado_de_sombras_veloz.webp',
  'dado_de_tormenta_oscura.webp',
  'dado_del_bastion_de_sangre.webp',
  'dado_del_caballero_del_alba.webp',
  'dado_del_cadete_rapido.webp',
  'dado_del_cataclismo_elemental.webp',
  'dado_del_ciclon_cosmico.webp',
  'dado_del_fenix_legendario.webp',
  'dado_del_graduado_ilustre.webp',
  'dado_del_heraldo_del_rey.webp',
  'dado_del_hielo_cosmico.webp',
  'dado_del_laberinto_sombrio.webp',
  'dado_del_nucleo_del_abismo.webp',
  'dado_del_paladin_imperial.webp',
  'dado_del_patriarca_lunar.webp',
  'dado_del_rayo_voraz.webp',
  'dado_del_segador_nocturno.webp',
  'dado_del_sendero_verde.webp',
  'dado_del_soberano_supremo.webp',
  'dado_del_trono_de_las_sombras.webp',
  'dado_del_trueno_arcano.webp',
  'dado_del_tutor_tactico.webp',
  'dado_del_vinculo_carmesi.webp',
  'dado_diagonal_sombra.webp',
  'dado_epico.webp',
  'dado_epico_del_abismo.webp',
  'dado_espectro_de_la_noche.webp',
  'dado_legendario.webp',
  'dado_legendario_del_trono_sombrio.webp',
  'dado_normal.webp',
  'dado_raro.webp',
  'dado_raro_de_cobre.webp',
  'dado_raro_umbrio.webp',
  'dado_reliquia_de_la_danza.webp',
  'dado_santificado.webp',
  'dado_supremo_del_trono_sombrio.webp',
  'dado_trampa_de_acero.webp',
  'dado_venenoso_del_abismo.webp',
  'dado_volatil_de_polvora.webp',
  'de_magma_lvocanico.webp',
];

function cleanToken(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

function findBestMatchingExactFile(query: string, dieRarity?: string): string | null {
  const cleanQ = cleanToken(query);
  if (!cleanQ) return null;

  // 1. Coincidencia exacta de archivo en la lista de los 67 dados (prioridad máxima para evitar colisiones por subcadena)
  for (const f of EXACT_67_DICE_FILES) {
    const fClean = cleanToken(f.replace(/\.webp$/i, ''));
    if (fClean === cleanQ) return f;
  }

  // 2. Coincidencia exacta normalizada sin prefijos "dado_", "de_", "del_"
  const qWithoutDado = cleanQ.replace(/^(?:dado_|del_|de_)+/, '');
  for (const f of EXACT_67_DICE_FILES) {
    const fClean = cleanToken(f.replace(/\.webp$/i, ''));
    const fWithoutDado = fClean.replace(/^(?:dado_|del_|de_)+/, '');

    if (fWithoutDado === qWithoutDado && fWithoutDado.length > 2) return f;
  }

  // 3. Alias parciales por tokens temáticos específicos y nombres de personajes (solo si no hubo match exacto)
  if (cleanQ.includes('caballero') || cleanQ.includes('alba')) return 'dado_del_caballero_del_alba.webp';
  if (cleanQ.includes('cadete')) return 'dado_del_cadete_rapido.webp';
  if (cleanQ.includes('tutor')) return 'dado_del_tutor_tactico.webp';
  if (cleanQ.includes('graduado')) return 'dado_del_graduado_ilustre.webp';
  if (cleanQ.includes('heraldo')) return 'dado_del_heraldo_del_rey.webp';
  if (cleanQ.includes('paladin')) return 'dado_del_paladin_imperial.webp';
  if (cleanQ.includes('diadema')) return 'dado_de_la_diadema_de_aprendiz.webp';
  if (cleanQ.includes('segador')) return 'dado_del_segador_nocturno.webp';
  if (cleanQ.includes('patriarca')) return 'dado_del_patriarca_lunar.webp';
  if (cleanQ.includes('soberano')) return 'dado_del_soberano_supremo.webp';
  if (cleanQ.includes('espectro')) return 'dado_espectro_de_la_noche.webp';
  if (cleanQ.includes('fenix')) return 'dado_del_fenix_legendario.webp';
  if (cleanQ.includes('ciclon')) return 'dado_del_ciclon_cosmico.webp';
  if (cleanQ.includes('cataclismo')) return 'dado_del_cataclismo_elemental.webp';
  if (cleanQ.includes('bastion')) return 'dado_del_bastion_de_sangre.webp';
  if (cleanQ.includes('vinculo')) return 'dado_del_vinculo_carmesi.webp';
  if (cleanQ.includes('alquimico')) return 'dado_alquimico_corrosivo.webp';
  if (cleanQ.includes('chispa')) return 'dado_chispa_electrica.webp';
  if (cleanQ.includes('escarcha')) return 'dado_de_escarcha_profunda.webp';
  if (cleanQ.includes('magma')) return 'de_magma_lvocanico.webp';
  if (cleanQ.includes('santificado')) return 'dado_santificado.webp';
  if (cleanQ.includes('punteria')) return 'dado_de_la_punteria.webp';
  if (cleanQ.includes('encadenamiento')) return 'dado_de_encadenamiento.webp';
  if (cleanQ.includes('entrenamiento')) return 'dado_de_entrenamiento_tactico.webp';
  if (cleanQ.includes('rayo_voraz') || cleanQ.includes('voraz')) return 'dado_del_rayo_voraz.webp';
  if (cleanQ.includes('trueno_arcano')) return 'dado_del_trueno_arcano.webp';
  if (cleanQ.includes('laberinto')) return 'dado_del_laberinto_sombrio.webp';
  if (cleanQ.includes('nucleo') || cleanQ.includes('abismo')) return 'dado_del_nucleo_del_abismo.webp';
  if (cleanQ.includes('hielo_cosmico')) return 'dado_del_hielo_cosmico.webp';
  if (cleanQ.includes('trono_de_las_sombras') || cleanQ.includes('trono_sombrio')) {
    if (dieRarity === 'Legendario' || cleanQ.includes('legendario')) return 'dado_legendario_del_trono_sombrio.webp';
    if (cleanQ.includes('supremo')) return 'dado_supremo_del_trono_sombrio.webp';
    return 'dado_del_trono_de_las_sombras.webp';
  }

  // 4. Verificación por Rareza explícita SOLO si no hubo coincidencia temática específica
  const isEpicQuery = cleanQ.includes('epico') || dieRarity === 'Épico';
  const isLegendaryQuery = cleanQ.includes('legendario') || dieRarity === 'Legendario';
  const isRareQuery = cleanQ.includes('raro') || dieRarity === 'Raro';

  if (isLegendaryQuery) {
    if (cleanQ.includes('trono')) return 'dado_legendario_del_trono_sombrio.webp';
    if (cleanQ.includes('fenix')) return 'dado_del_fenix_legendario.webp';
    return 'dado_legendario.webp';
  }

  if (isEpicQuery) {
    if (cleanQ.includes('abismo')) return 'dado_epico_del_abismo.webp';
    return 'dado_epico.webp';
  }

  if (isRareQuery) {
    if (cleanQ.includes('cobre')) return 'dado_raro_de_cobre.webp';
    if (cleanQ.includes('umbrio')) return 'dado_raro_umbrio.webp';
    return 'dado_raro.webp';
  }

  // 5. Mapeo genérico por defecto para dados numerados "Dado 1", "Dado 5", "d_5", etc.
  if (cleanQ.includes('normal') || /^dado_\d+$/.test(cleanQ) || /^d_\d+$/.test(cleanQ) || /^dado\d+$/.test(cleanQ)) {
    return 'dado_normal.webp';
  }

  return null;
}

function resolveMatchedDieFile(dieName: string, dieId?: string, dieRarity?: string): string {
  const cleanName = cleanToken(dieName);
  const cleanId = cleanToken(dieId || '');

  // Prioridad 1: Buscar coincidencia de nombre exacto o token temático específico (ej. "Caballero del Alba")
  let matchedFile =
    findBestMatchingExactFile(dieName, dieRarity) ||
    findBestMatchingExactFile(dieId || '', dieRarity);

  // Si no se encontró un dado temático concreto, resolver por rareza
  if (!matchedFile) {
    const isExplicitEpic =
      cleanName.includes('epico') ||
      cleanId.includes('epico') ||
      dieRarity === 'Épico';

    const isExplicitLegendary =
      cleanName.includes('legendario') ||
      cleanId.includes('legendario') ||
      dieRarity === 'Legendario';

    const isExplicitRare =
      cleanName.includes('raro') ||
      cleanId.includes('raro') ||
      dieRarity === 'Raro';

    if (isExplicitLegendary) {
      if (cleanName.includes('trono') || cleanId.includes('trono')) {
        matchedFile = 'dado_legendario_del_trono_sombrio.webp';
      } else if (cleanName.includes('fenix') || cleanId.includes('fenix')) {
        matchedFile = 'dado_del_fenix_legendario.webp';
      } else {
        matchedFile = 'dado_legendario.webp';
      }
    } else if (isExplicitEpic) {
      if (cleanName.includes('abismo') || cleanId.includes('abismo')) {
        matchedFile = 'dado_epico_del_abismo.webp';
      } else {
        matchedFile = 'dado_epico.webp';
      }
    } else if (isExplicitRare) {
      if (cleanName.includes('cobre') || cleanId.includes('cobre')) {
        matchedFile = 'dado_raro_de_cobre.webp';
      } else if (cleanName.includes('umbrio') || cleanId.includes('umbrio')) {
        matchedFile = 'dado_raro_umbrio.webp';
      } else {
        matchedFile = 'dado_raro.webp';
      }
    } else {
      matchedFile = 'dado_normal.webp';
    }
  }

  return matchedFile;
}

/**
 * Clave de caché canónica y reutilizable por tipo/nombre del dado y rareza
 * (independiente de IDs únicos de instancia o índice en el mazo).
 */
export function getDieImageCacheKey(dieName: string, dieId?: string, dieRarity?: string): string {
  const matchedFile = resolveMatchedDieFile(dieName, dieId, dieRarity);
  const fileBaseToken = cleanToken(matchedFile.replace(/\.[^/.]+$/, ''));
  const rarityToken = cleanToken(dieRarity || '');
  return rarityToken ? `die_${fileBaseToken}_${rarityToken}` : `die_${fileBaseToken}`;
}

export function getDieImageCandidateUrls(dieName: string, dieId?: string, dieRarity?: string): string[] {
  const cacheKey = getDieImageCacheKey(dieName, dieId, dieRarity);
  const matchedFile = resolveMatchedDieFile(dieName, dieId, dieRarity);

  const candidateNames: string[] = [matchedFile];

  if (matchedFile === 'dado_espectro_de_la_noche.webp') {
    candidateNames.push('dado_espectral_de_la_noche.webp', 'dado_espectro_nocturno.webp');
  } else if (matchedFile === 'dado_normal.webp') {
    candidateNames.push('normal.webp');
  } else if (matchedFile === 'dado_epico.webp') {
    candidateNames.push('dado_epico_del_abismo.webp', 'epico.webp');
  } else if (matchedFile === 'dado_legendario.webp') {
    candidateNames.push('dado_legendario_del_trono_sombrio.webp', 'legendario.webp');
  } else if (matchedFile === 'dado_raro.webp') {
    candidateNames.push('dado_raro_de_cobre.webp', 'raro.webp');
  }

  const remoteUrls: string[] = [];
  const added = new Set<string>();
  const addRemote = (u: string) => {
    if (u && !added.has(u)) {
      added.add(u);
      remoteUrls.push(u);
    }
  };

  candidateNames.forEach((file) => {
    addRemote(`${MAIN_REPO_CDN}/${file}`);
    addRemote(`${MAIN_REPO_RAW}/${file}`);
  });
  addRemote(`${MAIN_REPO_CDN}/dado/${matchedFile}`);
  addRemote(`${MAIN_REPO_CDN}/dados/${matchedFile}`);

  const localUrls = getLocalAssetCandidates(cacheKey, `dados/${matchedFile}`, matchedFile);
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
