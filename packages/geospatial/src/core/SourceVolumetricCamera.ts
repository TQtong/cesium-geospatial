import { Cartesian3, Matrix3, Matrix4, type Viewer } from 'cesium'
import { installCesiumLocalCameraInput } from '../bridge/cesium-1.133'

/** Local Y-up reference for Cesium's existing Camera/ScreenSpaceCameraController. */
export class SourceVolumetricCamera {
  // Native controller's local Z maps to the source world's Y-up. The box and
  // source camera remain in their original coordinates; no Earth translation.
  private readonly transform = Matrix4.fromRotationTranslation(Matrix3.fromRotationX(-Math.PI / 2))
  private readonly inverse = Matrix4.inverseTransformation(this.transform, new Matrix4())
  private readonly savedTransform: Matrix4
  private readonly savedAxis: Cartesian3 | undefined
  private readonly savedCollision: boolean
  private readonly savedMinimumZoom: number
  private readonly input: ReturnType<typeof installCesiumLocalCameraInput>
  private readonly target = new Cartesian3()
  private readonly panOffset = new Cartesian3()
  private thetaDelta = 0
  private phiDelta = 0
  private scale = 1
  private destroyed = false

  constructor(private readonly viewer: Viewer) {
    this.savedTransform = Matrix4.clone(viewer.camera.transform)
    this.savedAxis = viewer.camera.constrainedAxis
    this.savedCollision = viewer.scene.screenSpaceCameraController.enableCollisionDetection
    this.savedMinimumZoom = viewer.scene.screenSpaceCameraController.minimumZoomDistance
    this.input = installCesiumLocalCameraInput(viewer.scene.screenSpaceCameraController, {
      rotate: (x, y) => {
        this.thetaDelta -= 2 * Math.PI * x / viewer.scene.canvas.clientHeight
        this.phiDelta -= 2 * Math.PI * y / viewer.scene.canvas.clientHeight
      },
      pan: (x, y) => this.pan(x, y),
      dolly: inward => { this.scale = inward ? this.scale * Math.pow(0.95, 1) : this.scale / Math.pow(0.95, 1) },
      pinch: (ratio, x, y) => { this.scale /= Math.pow(ratio, 1); this.pan(x, y) },
      update: () => this.update()
    })
  }

  reset(position: readonly number[], direction: readonly number[], up: readonly number[]): void {
    if (this.destroyed) throw new Error('[CesiumEffects] volumetric camera released')
    const camera = this.viewer.camera
    this.input.reset()
    Cartesian3.clone(Cartesian3.ZERO, this.target)
    Cartesian3.clone(Cartesian3.ZERO, this.panOffset)
    this.thetaDelta = this.phiDelta = 0
    this.scale = 1
    camera.lookAtTransform(this.transform)
    // Preserve the source basis directly, avoiding setView's near-pole HPR
    // reconstruction around the WGS84 frame at this local metre-scale position.
    Matrix4.multiplyByPoint(this.inverse, new Cartesian3(position[0], position[1], position[2]), camera.position)
    Matrix4.multiplyByPointAsVector(this.inverse, new Cartesian3(direction[0], direction[1], direction[2]), camera.direction)
    Matrix4.multiplyByPointAsVector(this.inverse, new Cartesian3(up[0], up[1], up[2]), camera.up)
    Cartesian3.cross(camera.direction, camera.up, camera.right)
    camera.constrainedAxis = Cartesian3.UNIT_Z
    const controller = this.viewer.scene.screenSpaceCameraController
    controller.enableCollisionDetection = false
    controller.minimumZoomDistance = 0
    this.viewer.scene.requestRender()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.viewer.isDestroyed()) return
    this.input.destroy()
    const { camera, scene } = this.viewer
    if (Matrix4.equals(camera.transform, this.transform)) camera.lookAtTransform(this.savedTransform)
    if (camera.constrainedAxis === Cartesian3.UNIT_Z) camera.constrainedAxis = this.savedAxis
    const controller = scene.screenSpaceCameraController
    if (controller.enableCollisionDetection === false) controller.enableCollisionDetection = this.savedCollision
    if (controller.minimumZoomDistance === 0) controller.minimumZoomDistance = this.savedMinimumZoom
  }

  // Perspective/Y-up branches of three-stdlib 2.36.1 OrbitControls:
  // pan, spherical update, makeSafe, damping (drei default .05), dolly.
  // This ports the source math only; input remains the existing Cesium
  // controller and camera. MIT: ../source-port/THREE-STDLIB-LICENSE.txt.
  private pan(x: number, y: number): void {
    const camera = this.viewer.camera
    const distance = Cartesian3.distance(camera.positionWC, this.target)
    const projection = camera.frustum.projectionMatrix
    const targetDistance = distance / projection[5] // distance * tan(verticalFov / 2)
    const factor = 2 * targetDistance / this.viewer.scene.canvas.clientHeight
    Cartesian3.add(this.panOffset, Cartesian3.multiplyByScalar(camera.rightWC, -x * factor, new Cartesian3()), this.panOffset)
    Cartesian3.add(this.panOffset, Cartesian3.multiplyByScalar(camera.upWC, y * factor, new Cartesian3()), this.panOffset)
  }

  private update(): void {
    if (this.destroyed) return
    const camera = this.viewer.camera
    const offset = Cartesian3.subtract(camera.positionWC, this.target, new Cartesian3())
    let radius = Cartesian3.magnitude(offset)
    let theta = radius === 0 ? 0 : Math.atan2(offset.x, offset.z)
    let phi = radius === 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, offset.y / radius)))
    theta += this.thetaDelta * 0.05
    phi += this.phiDelta * 0.05
    phi = Math.max(0, Math.min(Math.PI, phi))
    phi = Math.max(1e-6, Math.min(Math.PI - 1e-6, phi)) // source Spherical.makeSafe
    Cartesian3.add(this.target, Cartesian3.multiplyByScalar(this.panOffset, 0.05, new Cartesian3()), this.target)
    radius = Math.max(0, Math.min(Infinity, radius * this.scale))
    const sinPhiRadius = Math.sin(phi) * radius
    Cartesian3.fromElements(sinPhiRadius * Math.sin(theta), Math.cos(phi) * radius, sinPhiRadius * Math.cos(theta), offset)
    const position = Cartesian3.add(this.target, offset, new Cartesian3())
    const backward = Cartesian3.clone(offset)
    if (Cartesian3.magnitudeSquared(backward) === 0) backward.z = 1
    Cartesian3.normalize(backward, backward)
    const right = Cartesian3.normalize(Cartesian3.cross(Cartesian3.UNIT_Y, backward, new Cartesian3()), new Cartesian3())
    const up = Cartesian3.cross(backward, right, new Cartesian3())
    camera.worldToCameraCoordinatesPoint(position, camera.position)
    camera.worldToCameraCoordinatesVector(Cartesian3.negate(backward, backward), camera.direction)
    camera.worldToCameraCoordinatesVector(right, camera.right)
    camera.worldToCameraCoordinatesVector(up, camera.up)
    this.thetaDelta *= 1 - 0.05
    this.phiDelta *= 1 - 0.05
    Cartesian3.multiplyByScalar(this.panOffset, 1 - 0.05, this.panOffset)
    this.scale = 1
    this.viewer.scene.requestRender()
  }
}
