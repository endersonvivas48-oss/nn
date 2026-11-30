import React from 'react';
import { CachedImage } from './CachedImage';

function deriveCanonicalInspectCacheKey(urlList: string[], alt: string): string {
  const httpOrAssetUrl = urlList.find((u) => u && !u.startsWith('blob:') && !u.startsWith('data:'));
  if (httpOrAssetUrl) {
    const cleanPath = httpOrAssetUrl.split('?')[0].split('#')[0];
    const fileName = cleanPath.split('/').pop() || '';
    const baseToken = fileName
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (baseToken) return `inspect_file_${baseToken}`;
  }
  const normAlt = (alt || 'asset')
    .replace(/\[[^\]]*\]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `inspect_${normAlt || 'asset'}`;
}

export function InspectedImageRenderer({
  imgUrl,
  candidateUrls,
  cacheKey: explicitCacheKey,
  alt,
  color,
}: {
  imgUrl: string;
  candidateUrls?: string[];
  cacheKey?: string;
  alt: string;
  color: string;
}) {
  const urlList = (candidateUrls && candidateUrls.length > 0 ? candidateUrls : [imgUrl]).filter(Boolean);
  const cacheKey = explicitCacheKey || deriveCanonicalInspectCacheKey(urlList, alt);

  return (
    <CachedImage
      key={`${cacheKey}_${urlList.join('|')}`}
      cacheKey={cacheKey}
      candidateUrls={urlList}
      alt={alt}
      loading="eager"
      decoding="async"
      className="w-full h-full object-contain filter drop-shadow-2xl"
      fallbackPlaceholder={
        <div className="w-full h-full flex flex-col items-center justify-center p-4">
          <div
            className="w-20 h-20 rounded-full border-2 flex items-center justify-center text-4xl mb-2 shadow-lg"
            style={{ backgroundColor: `${color}20`, borderColor: color }}
          >
            🔮
          </div>
          <span className="font-serif font-black text-sm text-slate-100">{alt}</span>
        </div>
      }
    />
  );
}
