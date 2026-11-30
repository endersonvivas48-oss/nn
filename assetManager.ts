import { optimizeCandidateUrls } from './imageOptimizer';
import { MAIN_CDN, MAIN_RAW, orderRemoteAndLocalCandidates } from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

/**
 * Gestor Unificado de Assets Híbridos (Asset Manager)
 * Prioriza rutas locales verificadas en `LOCAL_ASSET_MANIFEST` (`./assets/...`)
 * y cae en cascada a https://github.com/endersonvivas48-oss/main (.webp).
 */

export function buildCascadingAssetUrls(
  subfolder: 'backgrounds' | 'avatars' | 'halos' | 'dice' | 'orbs' | 'materials',
  filename: string,
  remoteUrls: string[] = []
): string[] {
  const cleanName = filename.trim().toLowerCase().replace(/\.[^/.]+$/, '.webp');
  const cacheKey = `asset_${subfolder}_${cleanName}`;
  const localUrls = getLocalAssetCandidates(cacheKey, `${subfolder}/${cleanName}`, cleanName);
  const fallbackMain = [`${MAIN_CDN}/${cleanName}`, `${MAIN_RAW}/${cleanName}`];
  const resolvedRemoteUrls = remoteUrls.length > 0 ? remoteUrls : fallbackMain;
  const orderedCandidates = orderRemoteAndLocalCandidates(resolvedRemoteUrls, localUrls);
  return optimizeCandidateUrls(cacheKey, orderedCandidates);
}
