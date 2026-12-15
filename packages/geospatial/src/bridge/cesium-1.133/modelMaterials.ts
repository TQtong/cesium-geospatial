import { Cartesian3, Model } from 'cesium'

interface PrivateMaterial {
  emissiveTexture?: unknown
  emissiveFactor: Cartesian3
}

interface PrivatePrimitive {
  material?: PrivateMaterial
}

interface PrivateNode {
  primitives: PrivatePrimitive[]
}

interface PrivateModel {
  _sceneGraph?: {
    components?: {
      nodes?: PrivateNode[]
    }
  }
}

const sourceDynamicEmissiveMaterials = new WeakMap<object, Set<PrivateMaterial>>()
const sourceDynamicEmissiveIntensity = new WeakMap<object, number>()
const sourceDirectionalShadowCasters = new WeakSet<object>()

/**
 * Cesium 1.133.1 carrier for the mutable `u_emissiveFactor` material objects.
 * The derived Littlest Tokyo GLB initializes this uniform at shader-build time;
 * this bridge only mirrors the source Story's per-frame scalar switch.
 */
export function registerSourceModelEmissive(model: Model): number {
  let materials = sourceDynamicEmissiveMaterials.get(model)
  if (materials == null) {
    const nodes = (model as unknown as PrivateModel)._sceneGraph?.components?.nodes
    if (nodes == null) {
      throw new Error('[CesiumEffects] Cesium 1.133.1 model material signature mismatch')
    }
    materials = new Set<PrivateMaterial>()
    for (const node of nodes) {
      for (const primitive of node.primitives) {
        const material = primitive.material
        if (
          material?.emissiveTexture != null &&
          material.emissiveFactor.x === 0.5 &&
          material.emissiveFactor.y === 0.5 &&
          material.emissiveFactor.z === 0.5
        ) {
          materials.add(material)
        }
      }
    }
    sourceDynamicEmissiveMaterials.set(model, materials)
  }
  sourceDynamicEmissiveIntensity.set(model, 1)
  sourceDirectionalShadowCasters.add(model)
  return materials.size
}

export function setSourceModelEmissiveIntensity(model: Model, intensity: number): void {
  if (!sourceDynamicEmissiveMaterials.has(model)) registerSourceModelEmissive(model)
  sourceDynamicEmissiveIntensity.set(model, intensity)
}

export function getSourceModelEmissiveIntensity(owner: object | undefined): number {
  return owner == null ? 1 : sourceDynamicEmissiveIntensity.get(owner) ?? 1
}

/** Retained for Littlest Tokyo's dynamic emissive scalar carrier. */
export function isSourceDynamicEmissiveModel(owner: object | undefined): boolean {
  return owner != null && sourceDynamicEmissiveMaterials.has(owner)
}

/** Marks a Cesium command owner as one of the source Story's shadow casters. */
export function registerSourceDirectionalShadowCaster(owner: object): void {
  sourceDirectionalShadowCasters.add(owner)
}

export function isSourceDirectionalShadowCaster(owner: object | undefined): boolean {
  return owner != null && sourceDirectionalShadowCasters.has(owner)
}
