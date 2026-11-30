import { optimizeCandidateUrls } from './imageOptimizer';
import {
  MAIN_CDN as MAIN_REPO_CDN,
  MAIN_RAW as MAIN_REPO_RAW,
  orderRemoteAndLocalCandidates,
} from './assetSources';
import { getLocalAssetCandidates } from './localAssetManifest';

const CAMPAIGN_CONFIRMED_FILES: Record<number, string> = {
  0: 'campana_1.webp',
  1: 'campana_2.webp',
  2: 'campana_3.webp',
  3: 'campana_4.webp',
};

export function getCampaignImageCandidateUrls(campaignIndex: number): string[] {
  const cacheKey = `camp_banner_${campaignIndex}`;
  const fileName = CAMPAIGN_CONFIRMED_FILES[campaignIndex] || `campana_${campaignIndex + 1}.webp`;
  const localUrls = getLocalAssetCandidates(cacheKey, `backgrounds/${fileName}`, fileName);

  const remoteUrls: string[] = [
    `${MAIN_REPO_CDN}/${fileName}`,
    `${MAIN_REPO_RAW}/${fileName}`,
  ];

  return optimizeCandidateUrls(cacheKey, orderRemoteAndLocalCandidates(remoteUrls, localUrls));
}
