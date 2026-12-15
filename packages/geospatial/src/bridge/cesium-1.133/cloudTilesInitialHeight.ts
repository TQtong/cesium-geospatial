import type { Viewer } from 'cesium'
import { VERSION } from './privateExports'

/**
 * three-geospatial b012ad06, clouds/3DTilesRenderer-Story.tsx (MIT):
 * adjustHeight=false until the first controls start, then remove that listener.
 * Cesium's existing controller/aggregator supplies the native gesture boundary;
 * this is a one-shot collision gate, not another camera/input implementation.
 */
export function installCloudTilesInitialHeight(viewer: Viewer): () => void {
  const controller = viewer.scene.screenSpaceCameraController as any
  const aggregator = controller._aggregator
  if (VERSION !== '1.133.1' || typeof controller.update !== 'function' ||
      typeof aggregator?.isMoving !== 'function' || typeof aggregator.isButtonDown !== 'function' ||
      typeof aggregator.getButtonPressTime !== 'function') {
    throw new Error('[CesiumEffects] Cesium 1.133.1 initial height bridge signature mismatch')
  }
  const originalUpdate = controller.update
  const updateDescriptor = Object.getOwnPropertyDescriptor(controller, 'update')
  const originalCollision = controller.enableCollisionDetection
  const inputBindings = [
    ['enableRotate', 'rotateEventTypes'], ['enableTranslate', 'translateEventTypes'],
    ['enableZoom', 'zoomEventTypes'], ['enableTilt', 'tiltEventTypes'], ['enableLook', 'lookEventTypes']
  ] as const
  const observedPresses = new Map<string, Date | undefined>()
  for (const [, events] of inputBindings) {
    const value = controller[events]
    for (const binding of value == null ? [] : Array.isArray(value) ? value : [value]) {
      const type = binding.eventType ?? binding
      observedPresses.set(`${type}/${binding.modifier}`, aggregator.getButtonPressTime(type, binding.modifier))
    }
  }
  let waiting = true
  let destroyed = false
  controller.enableCollisionDetection = false

  const nativeInputStarted = (): boolean => {
    let started = false
    for (const [enabled, events] of inputBindings) {
      const value = controller[events]
      const bindings = value == null ? [] : Array.isArray(value) ? value : [value]
      for (const binding of bindings) {
        const type = binding.eventType ?? binding
        const modifier = binding.modifier
        // Press time also covers a click released between two render frames.
        const pressed = aggregator.getButtonPressTime(type, modifier)
        const key = `${type}/${modifier}`
        if (controller.enableInputs && controller[enabled] &&
            (aggregator.isMoving(type, modifier) || aggregator.isButtonDown(type, modifier) ||
             (pressed != null && pressed !== observedPresses.get(key)))) started = true
        // Consume ignored presses too; enabling an action must not replay an
        // earlier click that occurred while native input was disabled.
        observedPresses.set(key, pressed)
      }
    }
    return started
  }
  const update = function(this: any): void {
    if (!destroyed && waiting && nativeInputStarted()) {
      waiting = false
      if (controller.enableCollisionDetection === false) controller.enableCollisionDetection = originalCollision
    }
    originalUpdate.call(this)
  }
  controller.update = update
  return () => {
    if (destroyed) return
    destroyed = true
    if (controller.update === update) {
      if (updateDescriptor != null) Object.defineProperty(controller, 'update', updateDescriptor)
      else delete controller.update
    }
    if (waiting && controller.enableCollisionDetection === false) controller.enableCollisionDetection = originalCollision
    waiting = false
  }
}
