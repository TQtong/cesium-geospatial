import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  Matrix3,
  Matrix4,
  Quaternion,
  Math as CesiumMath,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Transforms,
  Ellipsoid,
  type Viewer
} from 'cesium'
import { applySourceQuaternion, normalizeSourceVector, quaternionFromSourceAxisAngle,
  quaternionFromSourceRotationMatrix, sourceLookAtRotation, composeSourceTransform,
  quaternionFromSourceUnitVectors } from '../source-port/SourceTransformMath'
import { resetCesiumCameraInput } from '../bridge/cesium-1.133/cameraInput'

import {
  createSourceEllipsoidBufferGeometry,
  createSourceSphereBufferGeometry,
  installSourceThreeGeometry,
  intersectSourceThreeMesh,
  SourceThreeArrowCarrier,
  type SourceThreeGeometryCarrier
} from './SourceThreeCoreCarriers'

const EPSILON = 0.000001
const SOURCE_ELLIPSOID_RADII = new Cartesian3(10, 10, 9)

export interface SourcePointOfViewParameters {
  longitude: number
  latitude: number
  distance: number
  heading: number
  pitch: number
  roll: number
}

export interface SourceCoreInstallation {
  destroy(): void
  setWireframe?(enabled: boolean): void
}

function radians(value: number): number {
  return value * (Math.PI / 180)
}

/** Pinned Geodetic.toECEF / Ellipsoid basis / PointOfView.decompose, then a Cesium camera transfer. */
export function applySourcePointOfView(
  viewer: Viewer,
  parameters: SourcePointOfViewParameters,
  alignGlobeInitialUp = false
): void {
  // Keep the reference operation order and its pole behavior, not Cesium's ENU fallback.
  const radii = new Cartesian3(6378137, 6378137, 6356752.3142451793)
  const radiiSquared = Cartesian3.multiplyComponents(radii, radii, new Cartesian3())
  const longitude = radians(parameters.longitude)
  const latitude = radians(parameters.latitude)
  const cosLatitude = Math.cos(latitude)
  const normal = new Cartesian3(
    cosLatitude * Math.cos(longitude),
    cosLatitude * Math.sin(longitude),
    Math.sin(latitude)
  )
  normalizeSourceVector(normal, normal)
  const target = Cartesian3.multiplyComponents(radiiSquared, normal, new Cartesian3())
  Cartesian3.multiplyByScalar(target, 1 / Math.sqrt(Cartesian3.dot(normal, target)), target)
  const up = new Cartesian3(1 / radii.x ** 2, 1 / radii.y ** 2, 1 / radii.z ** 2)
  Cartesian3.multiplyComponents(up, target, up)
  normalizeSourceVector(up, up)
  const east = new Cartesian3(-target.y, target.x, 0)
  normalizeSourceVector(east, east)
  const north = Cartesian3.cross(up, east, new Cartesian3())
  normalizeSourceVector(north, north)
  const heading = radians(parameters.heading)
  const pitch = Math.max(
    -Math.PI / 2 + EPSILON,
    Math.min(Math.PI / 2 - EPSILON, radians(parameters.pitch))
  )
  const offset = Cartesian3.multiplyByScalar(east, Math.cos(heading), new Cartesian3())
  Cartesian3.add(offset, Cartesian3.multiplyByScalar(north, Math.sin(heading), new Cartesian3()), offset)
  Cartesian3.multiplyByScalar(offset, Math.cos(pitch), offset)
  Cartesian3.add(offset, Cartesian3.multiplyByScalar(up, Math.sin(pitch), new Cartesian3()), offset)
  normalizeSourceVector(offset, offset)
  Cartesian3.multiplyByScalar(offset, Math.max(parameters.distance * 1e3, EPSILON), offset)
  const eye = Cartesian3.subtract(target, offset, new Cartesian3())
  if (parameters.roll !== 0) {
    const rollAxis = Cartesian3.subtract(target, eye, new Cartesian3())
    normalizeSourceVector(rollAxis, rollAxis)
    applySourceQuaternion(up, quaternionFromSourceAxisAngle(rollAxis, radians(parameters.roll), new Quaternion()), up)
  }
  const quaternion = new Quaternion()
  quaternionFromSourceRotationMatrix(sourceLookAtRotation(eye, target, up, new Matrix4()), quaternion)
  if (alignGlobeInitialUp) alignSourceInitialGlobeFrame(eye, quaternion)
  // Three camera.up is a lookAt hint, not the rendered quaternion's Y axis.
  // setView converts direction/up through HPR and snaps near-vertical pitches.
  // Write the complete source basis via public Camera fields instead.
  const camera = viewer.camera
  camera.lookAtTransform(Matrix4.IDENTITY)
  Cartesian3.clone(eye, camera.position)
  applySourceQuaternion(new Cartesian3(0, 0, -1), quaternion, camera.direction)
  applySourceQuaternion(Cartesian3.UNIT_Y, quaternion, camera.up)
  applySourceQuaternion(Cartesian3.UNIT_X, quaternion, camera.right)
  viewer.scene.requestRender()
}

/** Initial idle-camera branch of 3d-tiles-renderer 0.4.24:
 * GlobeControls.getUpDirection + EnvironmentControls._alignCameraUp(alpha=1).
 * Copyright 2020 California Institute of Technology, Apache-2.0;
 * ../source-port/3D-TILES-RENDERER-LICENSE.txt.
 * Only the startup pose is transferred. No input handler, orbit controller,
 * fixed gesture pivot or per-frame camera override is installed.
 */
function alignSourceInitialGlobeFrame(eye: Cartesian3, quaternion: Quaternion): void {
  const up = new Cartesian3(eye.x / 6378137 ** 2, eye.y / 6378137 ** 2, eye.z / 6356752.3142451793 ** 2)
  normalizeSourceVector(up, up)
  const matrix = composeSourceTransform(eye, quaternion, new Cartesian3(1, 1, 1), new Matrix4())
  const forward = Matrix4.multiplyByPointAsVector(matrix, new Cartesian3(0, 0, -1), new Cartesian3())
  const left = Matrix4.multiplyByPointAsVector(matrix, new Cartesian3(-1, 0, 0), new Cartesian3())
  normalizeSourceVector(forward, forward)
  normalizeSourceVector(left, left)
  const alpha = Math.max(0, Math.min(1, (1 - Math.abs(Cartesian3.dot(forward, up))) / 0.2))
  const targetLeft = Cartesian3.cross(up, forward, new Cartesian3())
  // Original Vector3.lerp operation order, including its near-pole multiplier.
  targetLeft.x += (left.x - targetLeft.x) * (1 - alpha)
  targetLeft.y += (left.y - targetLeft.y) * (1 - alpha)
  targetLeft.z += (left.z - targetLeft.z) * (1 - alpha)
  normalizeSourceVector(targetLeft, targetLeft)
  const rotation = quaternionFromSourceUnitVectors(left, targetLeft, new Quaternion())
  Quaternion.multiply(rotation, quaternion, quaternion)
}

/** Configure the existing Cesium controller; no second input handler or orbit algorithm. */
export class CesiumPointOfViewInteraction {
  private readonly camera
  private readonly controller
  private readonly savedTransform
  private readonly savedAxis
  private readonly savedFlags
  private installedTransform: Matrix4 | undefined
  private installedAxis: Cartesian3 | undefined
  private installedFlags: typeof this.savedFlags | undefined
  private destroyed = false

  constructor(private readonly viewer: Viewer) {
    this.camera = viewer.camera
    this.controller = viewer.scene.screenSpaceCameraController
    this.savedTransform = Matrix4.clone(this.camera.transform)
    this.savedAxis = this.camera.constrainedAxis == null ? undefined : Cartesian3.clone(this.camera.constrainedAxis)
    this.savedFlags = {
      enableInputs: this.controller.enableInputs,
      enableRotate: this.controller.enableRotate,
      enableTranslate: this.controller.enableTranslate,
      enableTilt: this.controller.enableTilt,
      enableLook: this.controller.enableLook,
      enableZoom: this.controller.enableZoom,
      enableCollisionDetection: this.controller.enableCollisionDetection
    }
  }

  setEnabled(enabled: boolean, target: Cartesian3): void {
    if (this.destroyed) return
    resetCesiumCameraInput(this.controller)
    // Changing only flags leaves Cesium rotating/picking around the Earth.
    // With a target ENU frame, Cesium's own controller rotates about that origin.
    // The input toggle must not change the navigation target. Keep the target
    // frame even when disabled, and restore the host frame only on destroy.
    // Omit the offset so changing this reference preserves the world pose.
    const transform = Transforms.eastNorthUpToFixedFrame(target)
    this.camera.lookAtTransform(transform)
    this.installedTransform = Matrix4.clone(transform, this.installedTransform)
    this.installedAxis = enabled ? Cartesian3.UNIT_Z : this.savedAxis
    this.camera.constrainedAxis = this.installedAxis
    this.installedFlags = {
      enableInputs: enabled,
      enableRotate: enabled,
      enableTranslate: false,
      enableTilt: false,
      enableLook: false,
      enableZoom: enabled,
      // The Core wireframe is not terrain; do not clamp POV positions to Globe height.
      enableCollisionDetection: false
    }
    Object.assign(this.controller, this.installedFlags)
    this.viewer.scene.requestRender()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.viewer.isDestroyed()) return
    // Release only state still owned by this installation.
    if (this.installedFlags != null) {
      for (const key of Object.keys(this.savedFlags) as Array<keyof typeof this.savedFlags>) {
        if (this.controller[key] === this.installedFlags[key]) {
          this.controller[key] = this.savedFlags[key]
        }
      }
    }
    if (this.installedTransform != null && Matrix4.equals(this.camera.transform, this.installedTransform)) {
      this.camera.lookAtTransform(this.savedTransform)
    }
    if (this.installedFlags != null && this.camera.constrainedAxis === this.installedAxis) {
      this.camera.constrainedAxis = this.savedAxis
    }
    this.viewer.scene.requestRender()
  }
}

export function installSourcePointOfViewEllipsoid(viewer: Viewer): SourceCoreInstallation {
  const carrier = installSourceThreeGeometry(
    viewer,
    createSourceEllipsoidBufferGeometry(
      new Cartesian3(6378137, 6378137, 6356752.3142451793),
      200,
      100
    ),
    Color.GRAY,
    Matrix4.IDENTITY,
    { wireframe: true }
  )
  return {
    destroy(): void {
      carrier.destroy()
    }
  }
}

function inverseTransformRay(
  inverseModel: Matrix4,
  origin: Cartesian3,
  direction: Cartesian3
): { origin: Cartesian3; direction: Cartesian3 } {
  return {
    origin: Matrix4.multiplyByPoint(inverseModel, origin, new Cartesian3()),
    direction: Cartesian3.normalize(
      Matrix4.multiplyByPointAsVector(inverseModel, direction, new Cartesian3()),
      new Cartesian3()
    )
  }
}

/** Direct port of `Ellipsoid.getIntersection`. */
function getIntersection(
  origin: Cartesian3,
  direction: Cartesian3,
  radii: Cartesian3,
  result = new Cartesian3()
): Cartesian3 | undefined {
  const reciprocal = new Cartesian3(1 / radii.x, 1 / radii.y, 1 / radii.z)
  const p = Cartesian3.multiplyComponents(reciprocal, origin, new Cartesian3())
  const d = Cartesian3.multiplyComponents(reciprocal, direction, new Cartesian3())
  const p2 = Cartesian3.magnitudeSquared(p)
  const d2 = Cartesian3.magnitudeSquared(d)
  const pd = Cartesian3.dot(p, d)
  const discriminant = pd ** 2 - d2 * (p2 - 1)
  let t: number | undefined
  if (p2 === 1) return Cartesian3.clone(origin, result)
  if (p2 > 1) {
    if (pd >= 0 || discriminant < 0) return
    const q = Math.sqrt(discriminant)
    t = Math.min((-pd - q) / d2, (-pd + q) / d2)
  } else if (p2 < 1) {
    t = (-pd + Math.sqrt(discriminant)) / d2
  } else if (pd < 0) {
    t = -pd / d2
  }
  if (t == null) return
  return Cartesian3.add(
    origin,
    Cartesian3.multiplyByScalar(direction, t, new Cartesian3()),
    result
  )
}

/**
 * Direct Cesium carrier for `usePovControls.tsx`: PointOfView.setFromCamera,
 * WGS84 ray intersection and the source's exact five-line clipboard format.
 */
export function getSourcePointOfViewClipboardText(viewer: Viewer): string | undefined {
  const camera = viewer.camera
  const eye = Cartesian3.clone(camera.positionWC)
  const direction = Cartesian3.normalize(camera.directionWC, new Cartesian3())
  const target = getIntersection(eye, direction, Ellipsoid.WGS84.radii)
  if (target == null) return

  const up = Ellipsoid.WGS84.geodeticSurfaceNormal(target, new Cartesian3())
  const east = Cartesian3.normalize(
    new Cartesian3(-target.y, target.x, 0),
    new Cartesian3()
  )
  const north = Cartesian3.normalize(
    Cartesian3.cross(up, east, new Cartesian3()),
    new Cartesian3()
  )
  const heading = Math.atan2(
    Cartesian3.dot(north, direction),
    Cartesian3.dot(east, direction)
  )
  const pitch = Math.asin(Cartesian3.dot(up, direction))
  const cartographic = Ellipsoid.WGS84.cartesianToCartographic(
    target,
    new Cartographic()
  )
  if (cartographic == null) return

  return [
    `longitude={${CesiumMath.toDegrees(cartographic.longitude).toFixed(4)}}`,
    `latitude={${CesiumMath.toDegrees(cartographic.latitude).toFixed(4)}}`,
    `heading={${Math.round(CesiumMath.toDegrees(heading))}}`,
    `pitch={${Math.round(CesiumMath.toDegrees(pitch))}}`,
    `distance={${Math.round(Cartesian3.distance(eye, target))}}`
  ].join('\n')
}

function getSurfaceNormal(position: Cartesian3, radii: Cartesian3, result = new Cartesian3()): Cartesian3 {
  result.x = position.x / radii.x ** 2
  result.y = position.y / radii.y ** 2
  result.z = position.z / radii.z ** 2
  return Cartesian3.normalize(result, result)
}

/** Direct Cartesian3 port of helpers/projectOnEllipsoidSurface.ts. */
function projectOnEllipsoidSurface(
  position: Cartesian3,
  radii: Cartesian3,
  result = new Cartesian3()
): Cartesian3 | undefined {
  const { x, y, z } = position
  const rx = 1 / radii.x ** 2
  const ry = 1 / radii.y ** 2
  const rz = 1 / radii.z ** 2
  const x2 = x * x * rx
  const y2 = y * y * ry
  const z2 = z * z * rz
  const normSquared = x2 + y2 + z2
  const ratio = Math.sqrt(1 / normSquared)
  if (!Number.isFinite(ratio)) return
  const intersection = Cartesian3.multiplyByScalar(position, ratio, new Cartesian3())
  if (normSquared < 0.1) return Cartesian3.clone(intersection, result)
  const gradient = Cartesian3.multiplyComponents(
    intersection,
    new Cartesian3(rx, ry, rz),
    intersection
  )
  Cartesian3.multiplyByScalar(gradient, 2, gradient)
  let lambda = ((1 - ratio) * Cartesian3.magnitude(position)) / (Cartesian3.magnitude(gradient) / 2)
  let correction = 0
  let sx = 0
  let sy = 0
  let sz = 0
  let error = 0
  do {
    lambda -= correction
    sx = 1 / (1 + lambda * rx)
    sy = 1 / (1 + lambda * ry)
    sz = 1 / (1 + lambda * rz)
    const sx2 = sx * sx
    const sy2 = sy * sy
    const sz2 = sz * sz
    error = x2 * sx2 + y2 * sy2 + z2 * sz2 - 1
    correction = error / (
      (x2 * sx2 * sx * rx + y2 * sy2 * sy * ry + z2 * sz2 * sz * rz) * -2
    )
  } while (Math.abs(error) > 1e-12)
  return Cartesian3.fromElements(x * sx, y * sy, z * sz, result)
}

function getEastNorthUpVectors(position: Cartesian3): [Cartesian3, Cartesian3, Cartesian3] {
  const up = getSurfaceNormal(position, SOURCE_ELLIPSOID_RADII)
  const east = Cartesian3.normalize(new Cartesian3(-position.y, position.x, 0), new Cartesian3())
  const north = Cartesian3.normalize(Cartesian3.cross(up, east, new Cartesian3()), new Cartesian3())
  return [east, north, up]
}

function getOsculatingSphereCenter(
  surfacePosition: Cartesian3,
  radius: number,
  result = new Cartesian3()
): Cartesian3 {
  const a2 = SOURCE_ELLIPSOID_RADII.x ** 2
  const b2 = SOURCE_ELLIPSOID_RADII.z ** 2
  const normal = Cartesian3.normalize(
    new Cartesian3(
      surfacePosition.x / a2,
      surfacePosition.y / a2,
      surfacePosition.z / b2
    ),
    new Cartesian3()
  )
  return Cartesian3.add(
    Cartesian3.multiplyByScalar(normal, -radius, result),
    surfacePosition,
    result
  )
}

function setCarrierLocalMatrix(
  carrier: SourceThreeGeometryCarrier,
  anchor: Matrix4,
  local: Matrix4
): void {
  carrier.setModelMatrix(Matrix4.multiply(
    anchor,
    local,
    new Matrix4()
  ))
}

function setCarrierLocalPosition(
  carrier: SourceThreeGeometryCarrier,
  anchor: Matrix4,
  local: Cartesian3
): void {
  setCarrierLocalMatrix(carrier, anchor, Matrix4.fromTranslation(local, new Matrix4()))
}

export function installSourceEllipsoidCase(
  viewer: Viewer,
  mode: 'enu' | 'osculating-sphere',
  anchorPosition: Cartesian3
): SourceCoreInstallation {
  const anchor = Transforms.eastNorthUpToFixedFrame(anchorPosition)
  const inverseAnchor = Matrix4.inverseTransformation(anchor, new Matrix4())
  const ellipsoid = installSourceThreeGeometry(
    viewer,
    createSourceEllipsoidBufferGeometry(SOURCE_ELLIPSOID_RADII, 90, 45),
    Color.YELLOW,
    anchor,
    { wireframe: true, raycast: true }
  )
  const point = installSourceThreeGeometry(
    viewer,
    createSourceSphereBufferGeometry(0.1),
    Color.RED,
    anchor,
    { wireframe: false }
  )
  let sphere: SourceThreeGeometryCarrier | undefined
  const arrows: SourceThreeArrowCarrier[] = []
  if (mode === 'enu') {
    for (const color of [Color.RED, Color.GREEN, Color.BLUE]) {
      arrows.push(new SourceThreeArrowCarrier(viewer, anchor, color))
    }
  } else {
    const sphereRotation = Matrix4.fromRotationTranslation(
      Matrix3.fromRotationX(Math.PI / 2),
      Cartesian3.ZERO,
      new Matrix4()
    )
    sphere = installSourceThreeGeometry(
      viewer,
      createSourceSphereBufferGeometry(1, 90, 45),
      Color.CYAN,
      Matrix4.multiply(anchor, sphereRotation, new Matrix4()),
      { wireframe: true }
    )
    arrows.push(new SourceThreeArrowCarrier(viewer, anchor, Color.RED))
  }

  // The page owns initial/reset camera setup from the same source scenario.
  // Configure only the existing native controller's local-model constraints.
  const controller = viewer.scene.screenSpaceCameraController
  const savedCollision = controller.enableCollisionDetection
  const savedAxis = viewer.camera.constrainedAxis
  controller.enableCollisionDetection = false
  viewer.camera.constrainedAxis = Cartesian3.UNIT_Z

  const handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
  handler.setInputAction((movement: { endPosition: Cartesian2 }) => {
    const ray = viewer.camera.getPickRay(movement.endPosition)
    if (ray == null) return
    const localRay = inverseTransformRay(inverseAnchor, ray.origin, ray.direction)
    const position = intersectSourceThreeMesh(
      ellipsoid.mesh!,
      localRay.origin,
      localRay.direction
    )
    if (position == null) return
    setCarrierLocalPosition(point, anchor, position)
    if (mode === 'enu') {
      const [east, north, up] = getEastNorthUpVectors(position)
      arrows[0].set(position, east)
      arrows[1].set(position, north)
      arrows[2].set(position, up)
    } else {
      const surfacePosition = projectOnEllipsoidSurface(position, SOURCE_ELLIPSOID_RADII)
      if (surfacePosition == null) return
      setCarrierLocalPosition(point, anchor, surfacePosition)
      const normal = getSurfaceNormal(surfacePosition, SOURCE_ELLIPSOID_RADII)
      arrows[0].set(surfacePosition, normal)
      const center = getOsculatingSphereCenter(surfacePosition, 9.5)
      const rotationScale = Matrix4.multiply(
        Matrix4.fromRotationTranslation(
          Matrix3.fromRotationX(Math.PI / 2),
          center,
          new Matrix4()
        ),
        Matrix4.fromUniformScale(9.5, new Matrix4()),
        new Matrix4()
      )
      setCarrierLocalMatrix(sphere!, anchor, rotationScale)
    }
    viewer.scene.requestRender()
  }, ScreenSpaceEventType.MOUSE_MOVE)

  return {
    setWireframe(enabled: boolean): void {
      ellipsoid.setWireframe(enabled)
      sphere?.setWireframe(enabled)
    },
    destroy(): void {
      if (!handler.isDestroyed()) handler.destroy()
      if (!viewer.isDestroyed()) {
        if (controller.enableCollisionDetection === false) controller.enableCollisionDetection = savedCollision
        if (viewer.camera.constrainedAxis === Cartesian3.UNIT_Z) viewer.camera.constrainedAxis = savedAxis
      }
      for (const arrow of arrows) arrow.destroy()
      ellipsoid.destroy()
      point.destroy()
      sphere?.destroy()
    }
  }
}
