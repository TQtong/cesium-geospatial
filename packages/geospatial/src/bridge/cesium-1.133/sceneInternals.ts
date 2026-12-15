import type { Cartesian3, Scene } from 'cesium'

import type { CesiumPrivateContext, CesiumScenePrivate } from './privateTypes'

/**
 * Centralizes selected Cesium 1.133.1 entry reads for source-pass carriers.
 * Returned contexts/views/uniform states are live engine objects, not opaque
 * snapshots. The current startup gate checks only a subset of their surface;
 * see design doc 03 sections 2.1 and 6.1 for remaining boundary requirements.
 */
export function getCesiumContext(scene: Scene): CesiumPrivateContext {
  return (scene as CesiumScenePrivate)._context
}

export function getCesiumRenderView(scene: Scene): CesiumScenePrivate['_view'] {
  return (scene as CesiumScenePrivate)._view
}

export function getCesiumFrameState(scene: Scene): any {
  return (scene as CesiumScenePrivate)._frameState
}

export function getCesiumOpaqueFrustumNearOffset(scene: Scene): number {
  return (scene as CesiumScenePrivate).opaqueFrustumNearOffset
}

export function isCesiumHdr(scene: Scene): boolean {
  return (scene as CesiumScenePrivate)._hdr
}

export function getCesiumUniformState(context: CesiumPrivateContext): any {
  return context.uniformState
}

export function getCesiumUniformCameraPosition(context: CesiumPrivateContext): Cartesian3 {
  return context.uniformState._cameraPosition
}

export function getCesiumShaderCache(context: CesiumPrivateContext): any {
  return context.shaderCache
}

/** Returns Cesium's owner chain without exposing its private `_model` link. */
export function getCesiumCommandOwnerChain(command: any): unknown[] {
  const chain: unknown[] = []
  const visited = new Set<unknown>()
  let owner = command?.owner
  for (let depth = 0; owner != null && depth < 8; depth += 1) {
    if (visited.has(owner)) break
    visited.add(owner)
    chain.push(owner)
    owner = owner.model ?? owner._model ?? owner.primitive ?? owner.owner
  }
  return chain
}
