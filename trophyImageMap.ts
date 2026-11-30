import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

/**
 * Mapeo exacto de cada Achievement ID al archivo .webp en https://github.com/endersonvivas48-oss/main
 */
export const EXACT_LOGRO_FILES: Record<string, string> = {
  // Triples y daño
  ach_triple: 'logro_triple.webp',
  ach_damage_10: 'logro_damage_10.webp',

  // Ejército y tropas
  ach_minions_4: 'logro_legion.webp',
  ach_full_minion_limit: 'logro_legion.webp',
  ach_untouchable_king: 'logro_rey_intacto.webp',
  ach_bank_master: 'logro_reserva.webp',
  ach_all_tutorials: 'logro_all_tutorials.webp',

  // Campaña y callejuelas
  ach_alley_first: 'logro_primer_duelo.webp',
  ach_alley_12: 'logro_rey_callejuelas.webp',
  ach_tourney_champ: 'logro_campeon_campana1.webp',
  ach_camp_2: 'logro_senor_calabozo.webp',
  ach_camp_3: 'logro_graduado_recluta.webp',
  ach_camp_4: 'logro_emperador_abismo.webp',
  ach_all_campaigns: 'logro_todas_campanas.webp',

  // Coliseo / Arena
  ach_coliseum_first_win: 'logro_bautismo_arena.webp',
  ach_coliseum_wave_3: 'logro_coliseo_gladiador.webp',
  ach_coliseum_wave_5: 'logro_coliseo_veterano.webp',
  ach_coliseum_wave_10: 'logro_coliseo_leyenda.webp',

  // Forja y orbes
  ach_orb_equip: 'logro_forja_orbes.webp',
  ach_orb_collector: 'logro_forja_orbes.webp',
  ach_legendary_gemmed: 'logro_dado_legendario_engarce.webp',
  ach_deck_24: 'logro_arsenal_completo.webp',
  ach_forge_first_die: 'logro_herrero_sombras.webp',
  ach_forge_orb_crystal: 'logro_forja_orbes.webp',
  ach_forge_legendary_throne: 'logro_dado_legendario_engarce.webp',
  ach_forge_materials_hoarder: 'logro_magnate_minerales.webp',

  // Grimorio y Magia
  ach_spell_slot: 'logro_mente_expandida.webp',
  ach_max_slots: 'logro_grimorio_supremo.webp',
  ach_all_basic_spells: 'logro_erudito_fundamentos.webp',
  ach_all_advanced_spells: 'logro_maestro_alta_magia.webp',
  ach_all_grimoire_spells: 'logro_archimago_cosmos.webp',
  ach_mana_surge: 'logro_sobrecarga_mana.webp',

  // Contratos (reutilizan medallas acordes)
  ach_contract_first_claim: 'logro_primer_duelo.webp',
  ach_contract_five_claims: 'logro_arsenal_completo.webp',
  ach_contract_master_slayer: 'logro_coliseo_gladiador.webp',
  ach_contract_coliseum_glory: 'logro_coliseo_leyenda.webp',
  ach_contract_abyss_clear: 'logro_emperador_abismo.webp',
  ach_contract_recruit_clear: 'logro_graduado_recluta.webp',
  ach_contract_shadow_clear: 'logro_herrero_sombras.webp',
};

export function getTrophyBadgeCandidateUrls(trophyId: string): string[] {
  const exactFile = EXACT_LOGRO_FILES[trophyId] || `${trophyId}.webp`;
  const cleanBase = exactFile.replace(/\.[^/.]+$/, '');
  const cacheKey = `trophy_badge_${cleanBase}`;

  const remoteUrls: string[] = [
    `${MAIN_REPO_CDN}/${cleanBase}.webp`,
    `${MAIN_REPO_RAW}/${cleanBase}.webp`,
    `${MAIN_REPO_CDN}/logro/${cleanBase}.webp`,
    `${MAIN_REPO_RAW}/logro/${cleanBase}.webp`,
    `${MAIN_REPO_CDN}/logro_primer_duelo.webp`,
    `${MAIN_REPO_CDN}/coliseo.webp`,
  ];

  const localUrls = getLocalAssetCandidates(
    cacheKey,
    `trophy_${trophyId}`,
    `trofeos/${cleanBase}.webp`,
    `${cleanBase}.webp`
  );
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}

export function getTrophyBackgroundCandidateUrls(): string[] {
  const cacheKey = 'trophy_hall_bg';
  const localUrls = getLocalAssetCandidates(cacheKey, 'trofeos/fondo_logros.webp', 'fondo_logros.webp');
  const remoteUrls: string[] = [
    `${MAIN_REPO_CDN}/fondo_logros.webp`,
    `${MAIN_REPO_RAW}/fondo_logros.webp`,
    `${MAIN_REPO_CDN}/logro/fondo_logros.webp`,
    `${MAIN_REPO_RAW}/logro/fondo_logros.webp`,
  ];

  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
