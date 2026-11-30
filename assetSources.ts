/**
 * Fuente única de verdad para el repositorio oficial unificado de activos remotos
 * (imágenes .webp y modelos 3D .glb): https://github.com/endersonvivas48-oss/main
 */

export const MAIN_CDN = 'https://cdn.jsdelivr.net/gh/endersonvivas48-oss/main@main';
export const MAIN_RAW = 'https://raw.githubusercontent.com/endersonvivas48-oss/main/main';

export const BGM_LIBRARY_BASE = 'https://storage.googleapis.com/assets-gen-playground/musiclibrary';

export function isLocalFileOrigin(): boolean {
  return typeof window !== 'undefined' && window.location?.protocol === 'file:';
}

export function isLocalAssetUrl(url: string): boolean {
  return url.startsWith('./') || url.startsWith('/') || url.startsWith('../');
}

export function buildMainAssetMirrors(paths: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawPath of paths) {
    const cleanPath = rawPath.replace(/^\/+/, '');
    if (!cleanPath) continue;
    const cdnUrl = `${MAIN_CDN}/${cleanPath}`;
    const rawUrl = `${MAIN_RAW}/${cleanPath}`;
    if (!seen.has(cdnUrl)) {
      seen.add(cdnUrl);
      out.push(cdnUrl);
    }
    if (!seen.has(rawUrl)) {
      seen.add(rawUrl);
      out.push(rawUrl);
    }
  }
  return out;
}

export function orderRemoteAndLocalCandidates(
  remoteUrls: string[],
  localUrls: string[] = []
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const u of localUrls) {
    if (u && !seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }

  for (const u of remoteUrls) {
    if (u && !seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }

  return out;
}
