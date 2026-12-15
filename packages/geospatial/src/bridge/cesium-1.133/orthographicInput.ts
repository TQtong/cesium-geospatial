import { CameraEventType, Cartesian2, Cartesian3, Cartesian4, IntersectionTests, Matrix4,
  OrthographicFrustum, Ray, type Viewer } from 'cesium'
import { VERSION } from './privateExports'
import { sourceGlobeClosestPoint } from '../../core/SourceGlobeCameraClipping'
import { sourceGlobeOrthographicZoom } from '../../core/SourceGlobeCameraZoom'

/**
 * Adapt the existing ScreenSpaceCameraController, not a second input system.
 * Its event handler, aggregator, enabled flags, gesture bindings and native
 * rotate/pan/collision processing remain installed. Only orthographic zoom's
 * projection scale is supplied by the source math instead of Camera's
 * distance-to-ground width heuristic. All private access stays in this bridge.
 * Pivot selection and pointer-anchor subtraction adapt 3d-tiles-renderer
 * 0.4.24 (Copyright 2020 California Institute of Technology, Apache-2.0;
 * ../../source-port/3D-TILES-RENDERER-LICENSE.txt).
 */
export function installSourceOrthographicInput(viewer: Viewer): {
  getPivotPoint(result: Cartesian3): Cartesian3
  destroy(): void
} {
  const { camera, scene } = viewer
  const controller = scene.screenSpaceCameraController as any
  const internalCamera = camera as any
  const aggregator = controller._aggregator
  if (VERSION !== '1.133.1' || typeof controller.update !== 'function' ||
      typeof internalCamera._adjustOrthographicFrustum !== 'function' ||
      typeof aggregator?.isMoving !== 'function' || typeof aggregator.getMovement !== 'function' ||
      typeof aggregator.getStartMousePosition !== 'function' || typeof aggregator.getLastMovement !== 'function') {
    throw new Error('[CesiumEffects] Cesium 1.133.1 orthographic input bridge signature mismatch')
  }
  const originalUpdate = controller.update
  const updateDescriptor = Object.getOwnPropertyDescriptor(controller, 'update')
  const originalAdjust = internalCamera._adjustOrthographicFrustum
  const adjustDescriptor = Object.getOwnPropertyDescriptor(camera, '_adjustOrthographicFrustum')
  let lastInteraction: Cartesian3 | undefined
  let destroyed = false
  const managed = (): boolean => !destroyed && camera.frustum instanceof OrthographicFrustum && camera.frustum.near === 0
  const ray = new Ray()
  const center = new Cartesian2()

  function surfaceAt(pixel: Cartesian2): Cartesian3 | undefined {
    const pickRay = camera.getPickRay(pixel, ray)
    if (pickRay == null) return undefined
    let hit = scene.pickPositionSupported ? scene.pickPosition(pixel) : undefined
    const globeHit = scene.globe?.pick(pickRay, scene)
    if (globeHit != null && (hit == null || Cartesian3.distance(globeHit, pickRay.origin) < Cartesian3.distance(hit, pickRay.origin))) hit = globeHit
    if (hit != null) return Cartesian3.clone(hit)
    const intersection = IntersectionTests.rayEllipsoid(pickRay, scene.ellipsoid)
    if (intersection == null) return undefined
    return Ray.getPoint(pickRay, intersection.start > 0 ? intersection.start : intersection.stop, new Cartesian3())
  }

  const adjust = function(this: any, zooming: boolean): void {
    if (managed()) return // Source zoom is independent of translated camera position.
    originalAdjust.call(this, zooming)
  }
  const update = function(this: any): void {
    if (destroyed) return originalUpdate.call(this)
    const active = managed()
    const enabled = this.enableInputs && this.enableZoom
    let delta = 0
    let pointer: Cartesian2 | undefined
    // Match native reactToInput's configured event/modifier selection. There
    // are no DOM listeners, replacement controls or synthetic wheel events.
    const eventTypes = this.zoomEventTypes == null ? [] : Array.isArray(this.zoomEventTypes) ? this.zoomEventTypes : [this.zoomEventTypes]
    for (const eventType of eventTypes) {
      const type = eventType.eventType ?? eventType
      const modifier = eventType.modifier
      if (!enabled || !aggregator.isMoving(type, modifier)) continue
      const movement = aggregator.getMovement(type, modifier)
      pointer = Cartesian2.clone(type === CameraEventType.WHEEL ? aggregator.currentMousePosition : aggregator.getStartMousePosition(type, modifier))
      if (!active) continue
      if (type === CameraEventType.WHEEL) {
        // Undo native aggregator's 7.5 * radians(delta), then apply the
        // source wheel callback's 0.25 gain. Event units remain Cesium's.
        delta += (movement.endPosition.y - movement.startPosition.y) * 180 / (7.5 * Math.PI) * 0.25
      } else if (type === CameraEventType.PINCH) {
        // Native ScreenSpaceEventHandler stores 1/4 of the finger distance.
        delta += 4 * (movement.distance.endPosition.y - movement.distance.startPosition.y)
      } else {
        // Preserve Cesium's configured drag-to-zoom gesture and its sign.
        delta += movement.endPosition.y - movement.startPosition.y
      }
    }
    // Track native rotate/pan start points for the source pivot's last-hit rule.
    for (const type of [CameraEventType.LEFT_DRAG, CameraEventType.MIDDLE_DRAG, CameraEventType.RIGHT_DRAG]) {
      if (this.enableInputs && aggregator.isMoving(type)) pointer ??= Cartesian2.clone(aggregator.getStartMousePosition(type))
    }
    if (pointer != null) lastInteraction = surfaceAt(pointer)
    const savedZoom = this.enableZoom
    if (active) this.enableZoom = false
    try { originalUpdate.call(this) }
    finally { if (active) this.enableZoom = savedZoom }
    if (active) {
      this._lastInertiaZoomMovement = undefined
      for (const eventType of eventTypes) {
        const previous = aggregator.getLastMovement(eventType.eventType ?? eventType, eventType.modifier)
        if (previous != null) previous.valid = false
      }
    }
    if (!active || !enabled || delta === 0 || pointer == null) return
    const frustum = camera.frustum as OrthographicFrustum
    const beforeRay = camera.getPickRay(pointer, ray)
    const before = beforeRay == null ? undefined : Cartesian3.clone(beforeRay.origin)
    const height = sourceGlobeOrthographicZoom(frustum.width! / frustum.aspectRatio!, frustum.aspectRatio!, delta)
    if (!Number.isFinite(height) || height <= 0) throw new Error('[CesiumEffects] invalid source orthographic zoom')
    frustum.width = height * frustum.aspectRatio!
    // Source EnvironmentControls keeps the hovered surface under the pointer
    // by subtracting the two unprojected points. Depth cancels for ortho rays.
    const afterRay = camera.getPickRay(pointer, ray)
    if (lastInteraction != null && before != null && afterRay != null) {
      const worldOffset = Cartesian3.subtract(before, afterRay.origin, new Cartesian3())
      camera.worldToCameraCoordinatesVector(worldOffset, worldOffset)
      Cartesian3.add(camera.position, worldOffset, camera.position)
    }
    // A previous perspective zoom must not resume as inertia after the switch.
    scene.requestRender()
  }
  controller.update = update
  internalCamera._adjustOrthographicFrustum = adjust
  return {
    getPivotPoint(result) {
      center.x = scene.canvas.clientWidth / 2
      center.y = scene.canvas.clientHeight / 2
      const centerHit = surfaceAt(center)
      const origin = camera.positionWC, direction = camera.directionWC
      let candidate = lastInteraction
      if (candidate != null) {
        const ec = Matrix4.multiplyByVector(camera.viewMatrix, new Cartesian4(candidate.x, candidate.y, candidate.z, 1), new Cartesian4())
        const clip = Matrix4.multiplyByVector(camera.frustum.projectionMatrix, ec, ec)
        if (clip.x / clip.w < -1 || clip.x / clip.w > 1 || clip.y / clip.w < -1 || clip.y / clip.w > 1) candidate = undefined
      }
      if (centerHit != null && (candidate == null || Cartesian3.distance(centerHit, origin) < Cartesian3.distance(candidate, origin))) candidate = centerHit
      const estimate = sourceGlobeClosestPoint(origin, direction)
      if (candidate == null || Cartesian3.dot(Cartesian3.subtract(candidate, origin, result), direction) >
          Cartesian3.dot(Cartesian3.subtract(estimate, origin, result), direction)) candidate = estimate
      return Cartesian3.clone(candidate, result)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      lastInteraction = undefined
      if (controller.update === update) {
        if (updateDescriptor != null) Object.defineProperty(controller, 'update', updateDescriptor)
        else delete controller.update
      }
      if (internalCamera._adjustOrthographicFrustum === adjust) {
        if (adjustDescriptor != null) Object.defineProperty(camera, '_adjustOrthographicFrustum', adjustDescriptor)
        else delete internalCamera._adjustOrthographicFrustum
      }
    }
  }
}
