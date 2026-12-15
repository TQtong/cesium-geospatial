import type { Cesium3DTileset } from 'cesium'

/** TilesRendererBase@0.4.24 starts at 16 pixels; Globe.tsx's Google auth
 * plugin (also installed by ion for external Google assets) changes it to 20.
 * Cesium must not additionally subtract its fog-based dynamic SSE or relax
 * refinement by screen position. This does not claim identical tile traversal.
 */
export function createSourceTilesetOptions(provider: 'google' | 'generic' = 'generic'): Cesium3DTileset.ConstructorOptions {
  return {
    maximumScreenSpaceError: provider === 'google' ? 20 : 16,
    dynamicScreenSpaceError: false,
    foveatedScreenSpaceError: false
  }
}
