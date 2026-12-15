import type { Camera, Cartesian3, ScreenSpaceCameraController } from 'cesium'
import { VERSION } from './privateExports'

/** Preserve native zoom when identical normalized pick/center vectors round below dot=1. */
export function installCesiumZeroAxisRotationGuard(camera: Camera): () => void {
  if (VERSION !== '1.133.1' || typeof camera.rotate !== 'function') {
    throw new Error('[CesiumEffects] Cesium 1.133.1 camera rotation bridge signature mismatch')
  }
  const original = camera.rotate
  const originalDescriptor = Object.getOwnPropertyDescriptor(camera, 'rotate')
  const guarded = function(this: Camera, axis: Cartesian3, angle?: number): void {
    // 1.133.1 ScreenSpaceCameraController.handleZoom tests 0 < dot < 1 but
    // does not test its cross product. Identical floating-point unit vectors
    // can pass that test with cross=ZERO. There is no rotation in that case;
    // leave native handleZoom running so its subsequent translation is kept.
    // Do not clamp finite nonzero axes, invent a substitute axis, or swallow
    // non-finite inputs/errors from the original Camera implementation.
    if (axis != null && axis.x === 0 && axis.y === 0 && axis.z === 0 &&
        angle != null && Number.isFinite(angle)) return
    original.call(this, axis, angle)
  }
  camera.rotate = guarded
  return () => {
    if (camera.rotate !== guarded) return
    if (originalDescriptor != null) Object.defineProperty(camera, 'rotate', originalDescriptor)
    else delete (camera as Partial<Camera>).rotate
  }
}

/** Discard queued native gestures when the page changes a camera's reference frame. */
export function resetCesiumCameraInput(controller: ScreenSpaceCameraController): void {
  const aggregator = (controller as unknown as {
    _aggregator?: { reset(): void; _lastMovement: Record<string, { valid: boolean }> }
  })._aggregator
  if (VERSION !== '1.133.1' || aggregator == null ||
      typeof aggregator.reset !== 'function' || aggregator._lastMovement == null) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 camera input bridge signature mismatch')
  }
  // reset() discards this frame's pending deltas, but leaves release/inertia
  // history valid. Invalidating those movements prevents a pre-toggle wheel or
  // drag from moving the newly anchored camera. The next native input revalidates it.
  aggregator.reset()
  for (const movement of Object.values(aggregator._lastMovement)) movement.valid = false
}
