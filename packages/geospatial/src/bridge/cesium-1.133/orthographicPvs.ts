import { CullingVolume, Interval, OrthographicFrustum, SceneMode, type Scene } from 'cesium'
import { ClearCommand, Pass, VERSION } from './privateExports'

/**
 * Cesium 1.133.1 View command collection, adapted for a source near=0
 * orthographic camera. Its projection has linear depth, so retain one exact
 * source interval instead of View.updateFrustums' log(far / near) split.
 * Collection/culling and native derived-command execution remain Cesium's.
 * Adapted from CesiumJS View.js (Apache-2.0, Cesium GS, Inc.).
 */
export function installSourceOrthographicPvs(scene: Scene): () => void {
  const view = (scene as any)._defaultView
  if (VERSION !== '1.133.1' || view == null || typeof view.createPotentiallyVisibleSet !== 'function' ||
      !Array.isArray(view.frustumCommandsList) || !Array.isArray(view._commandExtents)) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 orthographic PVS bridge signature mismatch')
  }
  const original = view.createPotentiallyVisibleSet
  const descriptor = Object.getOwnPropertyDescriptor(view, 'createPotentiallyVisibleSet')
  const culling = new CullingVolume()
  const interval = new Interval()
  const bins = { near: 0, far: 0,
    commands: Array.from({ length: Pass.NUMBER_OF_PASSES }, () => [] as any[]),
    indices: Array<number>(Pass.NUMBER_OF_PASSES).fill(0) }
  const wrapper = function(this: any, current: any): void {
    const { frameState } = current
    const { camera, commandList, shadowState } = frameState
    const { frustum, positionWC, directionWC } = camera
    if (!(frustum instanceof OrthographicFrustum) || frustum.near !== 0 || frameState.mode !== SceneMode.SCENE3D) {
      return original.call(this, current)
    }
    if (current.debugShowFrustums) this.debugFrustumStatistics = { totalCommands: 0, commandsInFrustums: {} }
    current._computeCommandList.length = 0
    current._overlayCommandList.length = 0
    bins.near = frustum.near
    bins.far = frustum.far
    bins.indices.fill(0)
    // Release prior command references, including commands now culled/removed.
    for (const commands of bins.commands) commands.length = 0
    this.frustumCommandsList.length = 1
    this.frustumCommandsList[0] = bins
    for (let index = 0; index < 5; index++) culling.planes[index] = frameState.cullingVolume.planes[index]
    let shadowNear = Number.MAX_VALUE, shadowFar = -Number.MAX_VALUE, shadowClosestObjectSize = Number.MAX_VALUE
    for (const command of commandList) {
      const { pass, boundingVolume } = command
      if (pass === Pass.COMPUTE) { current._computeCommandList.push(command); continue }
      if (pass === Pass.OVERLAY) { current._overlayCommandList.push(command); continue }
      let near = frustum.near, far = frustum.far
      if (boundingVolume != null) {
        if (!current.isVisible(culling, command, frameState.occluder)) continue
        const distances = boundingVolume.computePlaneDistances(positionWC, directionWC, interval)
        near = distances.start
        far = distances.stop
        if (shadowState.shadowsEnabled && command.receiveShadows && near < 20000 &&
            !(pass === Pass.GLOBE && near < -100 && far > 100)) {
          if (pass !== Pass.GLOBE && near < 100) shadowClosestObjectSize = Math.min(shadowClosestObjectSize, far - near)
          shadowNear = Math.min(shadowNear, near)
          shadowFar = Math.max(shadowFar, far)
        }
      } else if (!(command instanceof ClearCommand)) {
        // Native unbounded draws span the complete camera interval, including 0.
        near = frustum.near
        far = frustum.far
      }
      const overlaps = near <= bins.far && far >= bins.near
      if (overlaps) bins.commands[pass][bins.indices[pass]++] = command
      if (current.debugShowFrustums) {
        command.debugOverlappingFrustums = overlaps ? 1 : 0
        const stats = this.debugFrustumStatistics
        stats.totalCommands++
        const mask = command.debugOverlappingFrustums
        stats.commandsInFrustums[mask] = (stats.commandsInFrustums[mask] ?? 0) + 1
      }
      current.updateDerivedCommands(command)
    }
    if (shadowState.shadowsEnabled) {
      shadowState.nearPlane = Math.min(Math.max(shadowNear, frustum.near), frustum.far)
      shadowState.farPlane = Math.max(Math.min(shadowFar, frustum.far), shadowState.nearPlane)
      shadowState.closestObjectSize = shadowClosestObjectSize
    }
    for (const extent of this._commandExtents) extent.command = undefined
    frameState.frustumSplits.length = 2
    frameState.frustumSplits[0] = bins.near
    frameState.frustumSplits[1] = bins.far
  }
  view.createPotentiallyVisibleSet = wrapper
  return () => {
    if (view.createPotentiallyVisibleSet !== wrapper) return
    if (descriptor != null) Object.defineProperty(view, 'createPotentiallyVisibleSet', descriptor)
    else delete view.createPotentiallyVisibleSet
    for (const commands of bins.commands) commands.length = 0
  }
}
