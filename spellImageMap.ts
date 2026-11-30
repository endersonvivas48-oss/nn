import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

function cleanSpellToken(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

const CANONICAL_SPELL_TOKENS: Record<string, string[]> = {
  rayo: ['relampago', 'rayo'],
  escudo: ['escudo', 'escudo_arcano'],
  transposicion: ['transposicion', 'teletransporte'],
  juicio: ['juicio', 'juicio_divino'],
  tormenta: ['tormenta', 'tempestad'],
  vinculo: ['vinculo', 'vinculo_vital'],
  prision: ['prision', 'prision_runica'],
  ira_ra: ['ira_ra', 'ira_de_ra'],
  gravedad: ['gravedad', 'singularidad'],
  supremo: ['sentencia_sagrada', 'supremo', 'sentencia'],
  ranura: ['ranura_hechizo', 'ranura_extra'],
};

export function getSpellImageCandidateUrls(spellId: string, spellName?: string): string[] {
  const cleanId = cleanSpellToken(spellId);
  const cleanName = cleanSpellToken(spellName || '');
  const cacheKey = `spell_${cleanId || cleanName}`;

  const baseNames: string[] = [];
  const pushBase = (b: string) => {
    if (b && !baseNames.includes(b)) baseNames.push(b);
  };

  if (cleanId in CANONICAL_SPELL_TOKENS) {
    CANONICAL_SPELL_TOKENS[cleanId].forEach(pushBase);
  }
  if (cleanId.includes('lightning') || cleanId.includes('relampago') || cleanName.includes('relampago')) {
    pushBase('relampago');
    pushBase('rayo');
  }
  if (cleanId.includes('shield') || cleanId.includes('escudo') || cleanName.includes('escudo')) {
    pushBase('escudo');
  }
  if (cleanId.includes('swap') || cleanId.includes('transposicion') || cleanName.includes('transposicion')) {
    pushBase('transposicion');
  }
  if (cleanId.includes('judgment') || cleanId.includes('juicio') || cleanName.includes('juicio')) {
    pushBase('juicio');
  }
  if (cleanId.includes('storm') || cleanId.includes('tormenta') || cleanName.includes('tormenta')) {
    pushBase('tormenta');
  }
  if (cleanId.includes('bond') || cleanId.includes('vinculo') || cleanName.includes('vinculo')) {
    pushBase('vinculo');
  }
  if (cleanId.includes('prison') || cleanId.includes('prision') || cleanName.includes('prision')) {
    pushBase('prision');
  }
  if (cleanId.includes('ra') || cleanId.includes('ira') || cleanName.includes('ira_ra')) {
    pushBase('ira_ra');
  }
  if (cleanId.includes('gravity') || cleanId.includes('gravedad') || cleanName.includes('gravedad')) {
    pushBase('gravedad');
  }
  if (cleanId.includes('sentencia') || cleanId.includes('supremo') || cleanName.includes('sentencia_sagrada')) {
    pushBase('sentencia_sagrada');
    pushBase('supremo');
  }
  if (cleanId.includes('ranura') || cleanId.includes('slot') || cleanName.includes('ranura')) {
    pushBase('ranura_hechizo');
  }

  pushBase(cleanId);
  if (cleanName) pushBase(cleanName);

  const primary = baseNames[0] || cleanId || 'relampago';

  const remoteUrls: string[] = [];
  const added = new Set<string>();
  const addRemote = (u: string) => {
    if (u && !added.has(u)) {
      added.add(u);
      remoteUrls.push(u);
    }
  };

  baseNames.slice(0, 2).forEach((base) => {
    addRemote(`${MAIN_REPO_CDN}/${base}.webp`);
    addRemote(`${MAIN_REPO_RAW}/${base}.webp`);
  });
  addRemote(`${MAIN_REPO_CDN}/hechizos/${primary}.webp`);
  addRemote(`${MAIN_REPO_CDN}/grimorio/${primary}.webp`);

  const localUrls = getLocalAssetCandidates(
    cacheKey,
    `hechizos/${primary}.webp`,
    `${primary}.webp`,
    `hechizos/${cleanId}.webp`,
    `${cleanId}.webp`
  );
  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
