import type { Viewer } from 'cesium'
import { getCesiumContext } from './sceneInternals'

/** A driver may lose its buffer before delivering the queued lost event.
 * Cesium 1.133 otherwise attempts zero-sized framebuffer allocation in that gap.
 * Stop only submissions to the lost context; the canvas event owns recovery.
 */
export function installContextLossRenderGuard(viewer: Viewer): () => void {
  const widget = viewer.cesiumWidget
  const gl = getCesiumContext(viewer.scene)._gl
  const original = widget.render
  const guarded: typeof original = function () {
    if (gl.isContextLost()) {
      viewer.useDefaultRenderLoop = false
      return
    }
    return original.call(widget)
  }
  widget.render = guarded
  return () => { if (widget.render === guarded) widget.render = original }
}
