import { KeyboardEventModifier, ScreenSpaceEventType, type ScreenSpaceCameraController } from 'cesium'
import { VERSION } from './privateExports'
import { resetCesiumCameraInput } from './cameraInput'

export interface LocalCameraMotion {
  rotate(x: number, y: number): void
  pan(x: number, y: number): void
  dolly(inward: boolean): void
  pinch(ratio: number, x: number, y: number): void
  update(): void
}

/** Adapt only this controller instance's existing handler; no new DOM listeners. */
export function installCesiumLocalCameraInput(controller: ScreenSpaceCameraController, motion: LocalCameraMotion): {
  reset(): void
  destroy(): void
} {
  const native = controller as any
  const aggregator = native._aggregator
  const handler = aggregator?._eventHandler
  if (VERSION !== '1.133.1' || typeof native.update !== 'function' ||
      typeof aggregator?.isButtonDown !== 'function' || typeof handler?.getInputAction !== 'function' ||
      typeof handler?.setInputAction !== 'function') {
    throw new Error('[CesiumEffects] Cesium 1.133.1 local camera input signature mismatch')
  }
  const originalUpdate = native.update
  const descriptor = Object.getOwnPropertyDescriptor(controller, 'update')
  const restorers: Array<() => void> = []
  let drag: 'rotate' | 'pan' | 'dolly' | 'pinch' | undefined
  let destroyed = false
  function wrap(type: number, modifier: number | undefined, callback: (event: any) => void): void {
    const original = handler.getInputAction(type, modifier)
    if (typeof original !== 'function') throw new Error('[CesiumEffects] missing native local-camera action')
    const wrapped = (event: any): void => {
      original(event)
      if (!destroyed && controller.enableInputs) callback(event)
    }
    handler.setInputAction(wrapped, type, modifier)
    restorers.push(() => {
      if (handler.getInputAction(type, modifier) === wrapped) handler.setInputAction(original, type, modifier)
    })
  }
  try {
    for (const modifier of [undefined, KeyboardEventModifier.SHIFT, KeyboardEventModifier.CTRL, KeyboardEventModifier.ALT]) {
      const modified = modifier === KeyboardEventModifier.SHIFT || modifier === KeyboardEventModifier.CTRL
      for (const [type, action] of [
        [ScreenSpaceEventType.LEFT_DOWN, modified ? 'pan' : 'rotate'],
        [ScreenSpaceEventType.RIGHT_DOWN, modified ? 'rotate' : 'pan'],
        [ScreenSpaceEventType.MIDDLE_DOWN, 'dolly']
      ] as const) wrap(type, modifier, () => { drag = action })
      for (const type of [ScreenSpaceEventType.LEFT_UP, ScreenSpaceEventType.RIGHT_UP, ScreenSpaceEventType.MIDDLE_UP]) {
        wrap(type, modifier, () => { drag = undefined })
      }
      wrap(ScreenSpaceEventType.MOUSE_MOVE, modifier, event => {
        const x = event.endPosition.x - event.startPosition.x
        const y = event.endPosition.y - event.startPosition.y
        if (drag === 'rotate' && controller.enableRotate) motion.rotate(x, y)
        else if (drag === 'pan' && controller.enableTranslate) motion.pan(x, y)
        else if (drag === 'dolly' && controller.enableZoom) { if (y !== 0) motion.dolly(y < 0) }
        else return
        motion.update()
      })
      wrap(ScreenSpaceEventType.WHEEL, modifier, delta => {
        // Cesium's event handler has already normalized wheel units/sign.
        // The source uses one 0.95 step per wheel event, not per render frame.
        if (!controller.enableZoom || (drag != null && drag !== 'rotate')) return
        if (delta !== 0) motion.dolly(delta > 0)
        motion.update()
      })
      wrap(ScreenSpaceEventType.PINCH_START, modifier, () => { drag = 'pinch' })
      wrap(ScreenSpaceEventType.PINCH_END, modifier, () => { drag = undefined })
      wrap(ScreenSpaceEventType.PINCH_MOVE, modifier, event => {
        if (drag !== 'pinch') return
        // The public pinch movement loses horizontal midpoint motion. Recover
        // both midpoints from this SAME native handler's current touch buffers.
        const current = handler._positions?.values
        const previous = handler._previousPositions?.values
        if (current?.length !== 2 || previous?.length !== 2) throw new Error('[CesiumEffects] invalid native pinch positions')
        const x = (current[0].x + current[1].x - previous[0].x - previous[1].x) * 0.5
        const y = (current[0].y + current[1].y - previous[0].y - previous[1].y) * 0.5
        motion.pinch(controller.enableZoom ? event.distance.endPosition.y / event.distance.startPosition.y : 1,
          controller.enableTranslate ? x : 0, controller.enableTranslate ? y : 0)
        motion.update()
      })
    }
  } catch (error) {
    for (const restore of restorers.reverse()) restore()
    throw error
  }
  const update = function(this: any): void {
    if (destroyed) return originalUpdate.call(this)
    // Keep Cesium's bookkeeping and aggregator reset, but do not consume the
    // same event twice or reapply its metre-based native zoom/inertia.
    const enabled = this.enableInputs
    this.enableInputs = false
    try { originalUpdate.call(this) } finally { this.enableInputs = enabled }
    if (enabled) motion.update() // source drei useFrame update, including damping
  }
  native.update = update
  return {
    reset() { drag = undefined; resetCesiumCameraInput(controller) },
    destroy() {
      if (destroyed) return
      destroyed = true
      drag = undefined
      for (const restore of restorers.reverse()) restore()
      if (native.update === update) {
        resetCesiumCameraInput(controller)
        if (descriptor != null) Object.defineProperty(controller, 'update', descriptor)
        else delete native.update
      }
    }
  }
}
