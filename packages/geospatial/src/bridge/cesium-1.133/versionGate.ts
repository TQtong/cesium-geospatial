import type { Scene } from 'cesium'

import { VERSION } from './privateExports'
import type { CesiumScenePrivate } from './privateTypes'

const SUPPORTED_VERSION = '1.133.1'

function requireFunction(value: unknown, label: string): void {
  if (typeof value !== 'function') {
    throw new Error(`[CesiumEffects] Cesium ${SUPPORTED_VERSION} private bridge missing ${label}`)
  }
}

/**
 * Checks the version and the selected startup members below, not the full
 * private surface or its behavior. Shader anchors are checked later by the
 * per-command adapters because programs do not exist at startup. See design
 * doc 03 section 6.1 for unchecked members and the separate offline hash gate.
 */
export function assertCesiumPrivateBridge(scene: Scene): void {
  if (VERSION !== SUPPORTED_VERSION) {
    throw new Error(`[CesiumEffects] Cesium ${VERSION} != ${SUPPORTED_VERSION}`)
  }
  const privateScene = scene as CesiumScenePrivate
  const context = privateScene._context
  const view = privateScene._view
  const stages = privateScene.postProcessStages
  if (context == null || view == null || stages == null) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 private scene surface is incomplete')
  }
  requireFunction(context.createViewportQuadCommand, 'Context.createViewportQuadCommand')
  requireFunction(context.uniformState?.updatePass, 'UniformState.updatePass')
  requireFunction(context.uniformState?.updateFrustum, 'UniformState.updateFrustum')
  requireFunction(context.shaderCache?.getDerivedShaderProgram, 'ShaderCache.getDerivedShaderProgram')
  requireFunction(context.shaderCache?.createDerivedShaderProgram, 'ShaderCache.createDerivedShaderProgram')
  requireFunction(stages.execute, 'PostProcessStageCollection.execute')
  requireFunction(stages.copy, 'PostProcessStageCollection.copy')
  requireFunction(stages.add, 'PostProcessStageCollection.add')
  requireFunction(stages.remove, 'PostProcessStageCollection.remove')
  requireFunction(stages.getStageByName, 'PostProcessStageCollection.getStageByName')
  if (!Array.isArray(view.frustumCommandsList)) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 private bridge missing View.frustumCommandsList')
  }
  if (!Number.isFinite(privateScene.opaqueFrustumNearOffset)) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 private bridge missing opaqueFrustumNearOffset')
  }
}
