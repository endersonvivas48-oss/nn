/**
 * Manifiesto local verificado (`public/assets/` -> servido en `./assets/...`).
 *
 * Inventario realizado sobre el workspace actual:
 * - `public/assets` no existe en el repositorio actual.
 * - `assets/` únicamente contiene `assets/README.md`.
 * - Subcarpetas inspeccionadas sin archivos locales presentes:
 *   coliseo, dados, forja, gladiadores, hechizos, imagnpc, orbs, trofeos.
 *
 * Regla estricta: NO inventar rutas `./assets/...`. Solo mapear una clave lógica
 * a `./assets/...` si el archivo correspondiente existe realmente en `public/assets/`.
 */
export const LOCAL_ASSET_MANIFEST: Readonly<Record<string, string>> = {};

/**
 * Devuelve únicamente las rutas locales existentes en `LOCAL_ASSET_MANIFEST`
 * para cualquiera de las claves proporcionadas, sin duplicados.
 */
export function getLocalAssetCandidates(...keys: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();

  for (const rawKey of keys) {
    if (!rawKey) continue;
    const localPath = LOCAL_ASSET_MANIFEST[rawKey];
    if (localPath && !seen.has(localPath)) {
      seen.add(localPath);
      out.push(localPath);
    }
  }

  return out;
}
