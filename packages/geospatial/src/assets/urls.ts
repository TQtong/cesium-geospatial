/** Both the SDK and the gallery accept absolute URLs and document-relative paths. */
export function resolveAssetRoot(assetBaseUrl?: string): string {
  const site = (import.meta.env?.BASE_URL ?? '/').replace(/\/+$/u, '')
  return (assetBaseUrl ?? `${site}/textures/EffectList/three-geospatial`).replace(/\/+$/u, '')
}
