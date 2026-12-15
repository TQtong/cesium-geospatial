import type { Texture } from './privateExports'
import { getCesiumTileModels } from './tilesInternals'

/** Cesium 1.133.1 ModelComponents material readers, not feature/property textures. */
export function getCesiumTileMaterialTextures(tile: unknown): Set<Texture> {
  const textures = new Set<Texture>()
  const groups = ['metallicRoughness', 'specularGlossiness', 'specular', 'anisotropy', 'clearcoat']
  for (const model of getCesiumTileModels(tile)) {
    const nodes = model.sceneGraph?.components?.nodes
    if (!Array.isArray(nodes)) throw new Error('[CesiumEffects] tile material component signature mismatch')
    for (const node of nodes) for (const primitive of node.primitives ?? []) {
      const material = primitive.material
      if (material == null) continue
      for (const group of [material, ...groups.map(name => material[name])]) {
        if (group == null) continue
        for (const [name, reader] of Object.entries(group)) {
          if (!name.endsWith('Texture')) continue
          const texture = (reader as { texture?: Texture } | undefined)?.texture
          // Incrementally loaded image readers may not have a GPU texture yet.
          if (texture != null && !texture.isDestroyed()) textures.add(texture)
        }
      }
    }
  }
  return textures
}
