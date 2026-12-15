import { Cartesian3, JulianDate, Matrix4, type Viewer } from 'cesium'

/** Explicit CPU values only; never clone a Camera/Scene/Viewer or GPU owner. */
export function captureSourceCamera(viewer: Viewer) {
  const camera = viewer.camera, controls = viewer.scene.screenSpaceCameraController
  return {
    position: Cartesian3.clone(camera.position), direction: Cartesian3.clone(camera.direction),
    up: Cartesian3.clone(camera.up), right: Cartesian3.clone(camera.right),
    transform: Matrix4.clone(camera.transform), frustum: camera.frustum.clone(),
    clock: JulianDate.clone(viewer.clock.currentTime),
    shouldAnimate: viewer.clock.shouldAnimate, multiplier: viewer.clock.multiplier,
    controls: {
      enableInputs: controls.enableInputs, enableTranslate: controls.enableTranslate,
      enableZoom: controls.enableZoom, enableRotate: controls.enableRotate,
      enableTilt: controls.enableTilt, enableLook: controls.enableLook,
      enableCollisionDetection: controls.enableCollisionDetection
    }
  }
}

export function restoreSourceCamera(viewer: Viewer, snapshot: ReturnType<typeof captureSourceCamera>): void {
  const camera = viewer.camera
  camera.lookAtTransform(snapshot.transform)
  Cartesian3.clone(snapshot.position, camera.position)
  Cartesian3.clone(snapshot.direction, camera.direction)
  Cartesian3.clone(snapshot.up, camera.up)
  Cartesian3.clone(snapshot.right, camera.right)
  camera.frustum = snapshot.frustum.clone()
  viewer.clock.currentTime = JulianDate.clone(snapshot.clock)
  viewer.clock.shouldAnimate = snapshot.shouldAnimate
  viewer.clock.multiplier = snapshot.multiplier
  Object.assign(viewer.scene.screenSpaceCameraController, snapshot.controls)
  viewer.scene.requestRender()
}

/** Require new Scene events; a resolved factory or an old canvas image is not enough. */
export function waitForSourceRecoveryFrames(viewer: Viewer, signal: AbortSignal, validFrame: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    let count = 0
    const cleanups: Array<() => void> = []
    const finish = (error?: unknown) => {
      cleanups.splice(0).forEach(remove => remove())
      if (error != null) reject(error)
      else resolve()
    }
    const abort = () => finish(new Error('[CesiumEffects] recovery generation cancelled'))
    if (signal.aborted) { abort(); return }
    cleanups.push(viewer.scene.postRender.addEventListener(() => {
      try {
        count = validFrame() ? count + 1 : 0
        if (count >= 2) finish()
      } catch (error) { finish(error) }
    }))
    cleanups.push(viewer.scene.renderError.addEventListener((_scene, error) => finish(error)))
    signal.addEventListener('abort', abort, { once: true })
    cleanups.push(() => signal.removeEventListener('abort', abort))
    viewer.scene.requestRender()
  })
}
