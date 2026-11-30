import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

export type ContractMissionType =
  | 'BOARD_BG'
  | 'ASESINO'
  | 'TANQUE'
  | 'MAGO'
  | 'TRAMPERO'
  | 'CAMPEON'
  | 'DUNGEON_ABYSS'
  | 'RECRUIT_HONOR'
  | 'SHADOW_PURGE';

const CONTRACT_FILENAMES: Record<ContractMissionType, string[]> = {
  BOARD_BG: ['tablon_fondo', 'tablon', 'bounty_board'],
  ASESINO: ['icono_mision_asesino', 'mision_asesino', 'asesino'],
  TANQUE: ['icono_mision_tanque', 'mision_tanque', 'tanque'],
  MAGO: ['icono_mision_mago', 'mision_mago', 'mago'],
  TRAMPERO: ['icono_mision_trampero', 'mision_trampero', 'trampero'],
  CAMPEON: ['icono_mision_campeon', 'mision_campeon', 'campeon'],
  DUNGEON_ABYSS: ['icono_mision_calabozo', 'mision_calabozo', 'calabozo_icon'],
  RECRUIT_HONOR: ['icono_mision_recluta', 'mision_recluta', 'icono_honor'],
  SHADOW_PURGE: ['icono_mision_sombras', 'mision_sombras', 'shadow_purge'],
};

export function autoDiscoverContractRepoFiles(): void {}

export function getContractImageCandidateUrls(type: ContractMissionType): string[] {
  const cacheKey = `contract_${type}`;
  const baseNames = CONTRACT_FILENAMES[type] || ['icono_mision'];
  const primary = baseNames[0];

  const remoteUrls: string[] = [];
  const added = new Set<string>();
  const addRemote = (url: string) => {
    if (url && !added.has(url)) {
      added.add(url);
      remoteUrls.push(url);
    }
  };

  baseNames.slice(0, 2).forEach((base) => {
    addRemote(`${MAIN_REPO_CDN}/${base}.webp`);
    addRemote(`${MAIN_REPO_RAW}/${base}.webp`);
  });
  addRemote(`${MAIN_REPO_CDN}/contratos/${primary}.webp`);
  addRemote(`${MAIN_REPO_CDN}/iconos/${primary}.webp`);

  const localUrls = getLocalAssetCandidates(cacheKey, `${primary}.webp`);
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
