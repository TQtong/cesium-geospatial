import { getCesiumCommandOwnerChain } from '../bridge/cesium-1.133'

const lightingMaskSelection = new WeakSet<object>()

/** Cesium counterpart of postprocessing.Selection used by the source LightingMaskPass. */
export function addLightingMaskSelection(object: object): void {
  lightingMaskSelection.add(object)
}

export function hasLightingMaskSelection(object: unknown): boolean {
  return typeof object === 'object' && object != null && lightingMaskSelection.has(object)
}

export function isLightingMaskCommand(command: any): boolean {
  for (const owner of getCesiumCommandOwnerChain(command)) {
    if (hasLightingMaskSelection(owner)) return true
  }
  return false
}
