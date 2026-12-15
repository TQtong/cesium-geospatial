import {
  Cartesian3,
  Math as CesiumMath,
  OrthographicFrustum,
  PerspectiveFrustum,
  type Viewer
} from 'cesium'
import { createSourceOrthographicFrustum } from '../bridge/cesium-1.133/zeroNearOrthographicFrustum'
import { installSourceOrthographicPvs } from '../bridge/cesium-1.133/orthographicPvs'
import { installSourceOrthographicInput } from '../bridge/cesium-1.133/orthographicInput'
import { sourceGlobePerspectiveClipping, sourceGlobeOrthographicAdjustment } from './SourceGlobeCameraClipping'

export type SourceCameraTransitionMode = 'perspective' | 'orthographic'

interface SourcePerspectiveState {
  position: Cartesian3
  direction: Cartesian3
  up: Cartesian3
  right: Cartesian3
  fovY: number
  aspect: number
  near: number
  far: number
}

interface SourceOrthographicState {
  position: Cartesian3
  direction: Cartesian3
  up: Cartesian3
  right: Cartesian3
  verticalHeight: number
  aspect: number
  near: number
  far: number
}

const scratch = new Cartesian3()
const scratch2 = new Cartesian3()
const transitionPosition = new Cartesian3()

function cloneEndpoint<T extends SourcePerspectiveState | SourceOrthographicState>(state: T | undefined): T | undefined {
  return state == null ? undefined : { ...state, position: Cartesian3.clone(state.position),
    direction: Cartesian3.clone(state.direction), up: Cartesian3.clone(state.up), right: Cartesian3.clone(state.right) }
}

export interface SourceCameraTransitionRecovery {
  alpha: number
  target: number
  fixedPoint: Cartesian3
  perspective?: SourcePerspectiveState
  orthographic?: SourceOrthographicState
  savedEnableInputs: boolean
  ownsInputPause: boolean
}

/** Convert Three PerspectiveCamera's vertical FOV to Cesium's major-axis FOV. */
export function sourceVerticalFovToCesiumFov(fovY: number, aspect: number): number {
  return aspect > 1 ? 2 * Math.atan(Math.tan(fovY * 0.5) * aspect) : fovY
}

/** Keep the source vertical FOV. Fiber's camera aspect uses the measured CSS
 * layout, which can be fractional even when its render target is integer-sized.
 * Other carriers retain their existing drawing-buffer size contract. */
export function installSourceVerticalFieldOfView(
  viewer: Viewer,
  fovY: number,
  canUpdate: () => boolean = () => true,
  aspectSource: 'drawing-buffer' | 'css-layout' = 'drawing-buffer'
): () => void {
  const update = (): void => {
    if (!canUpdate()) return
    const frustum = viewer.camera.frustum
    if (!(frustum instanceof PerspectiveFrustum)) return
    const css = aspectSource === 'css-layout' ? viewer.scene.canvas.getBoundingClientRect() : undefined
    const width = css?.width ?? viewer.scene.drawingBufferWidth
    const height = css?.height ?? viewer.scene.drawingBufferHeight
    if (width <= 0 || height <= 0) return
    const aspect = width / height
    frustum.aspectRatio = aspect
    frustum.fov = sourceVerticalFovToCesiumFov(fovY, aspect)
  }
  update()
  const remove = viewer.scene.preUpdate.addEventListener(update)
  return () => { remove() }
}

function cloneBasis(viewer: Viewer): Pick<
  SourcePerspectiveState,
  'position' | 'direction' | 'up' | 'right'
> {
  const camera = viewer.camera
  return {
    position: Cartesian3.clone(camera.positionWC),
    direction: Cartesian3.clone(camera.directionWC),
    up: Cartesian3.clone(camera.upWC),
    right: Cartesian3.clone(camera.rightWC)
  }
}

function localOffset(
  position: Cartesian3,
  fixedPoint: Cartesian3,
  right: Cartesian3,
  up: Cartesian3,
  direction: Cartesian3,
  result: Cartesian3
): Cartesian3 {
  Cartesian3.subtract(position, fixedPoint, scratch)
  result.x = Cartesian3.dot(scratch, right)
  result.y = Cartesian3.dot(scratch, up)
  result.z = -Cartesian3.dot(scratch, direction)
  return result
}

function worldOffset(
  local: Cartesian3,
  fixedPoint: Cartesian3,
  right: Cartesian3,
  up: Cartesian3,
  direction: Cartesian3,
  result: Cartesian3
): Cartesian3 {
  Cartesian3.multiplyByScalar(right, local.x, result)
  Cartesian3.multiplyByScalar(up, local.y, scratch)
  Cartesian3.add(result, scratch, result)
  Cartesian3.multiplyByScalar(direction, -local.z, scratch)
  Cartesian3.add(result, scratch, result)
  return Cartesian3.add(result, fixedPoint, result)
}

/**
 * Cesium carrier for 3d-tiles-renderer 0.4.24 CameraTransitionManager.
 * The 200 ms alpha, 50 m positional offset, projection-height matching,
 * one-degree transition FOV and near/far interpolation are source behavior.
 */
export class SourceCameraTransition {
  readonly duration = 200
  readonly orthographicOffset = 50

  private readonly viewer: Viewer
  private readonly fixedPoint: Cartesian3
  private readonly removePreUpdate: () => void
  private readonly initialFrustum: PerspectiveFrustum
  private perspective?: SourcePerspectiveState
  private orthographic?: SourceOrthographicState
  private alpha = 0
  private target = 0
  private previousTime = performance.now()
  private savedEnableInputs = true
  private ownsInputPause = false
  private destroyed = false
  private previousAspect: number
  private readonly removeOrthographicPvs?: () => void
  private readonly orthographicInput?: ReturnType<typeof installSourceOrthographicInput>

  constructor(viewer: Viewer, fixedPoint: Cartesian3, private readonly globe = false) {
    this.viewer = viewer
    this.fixedPoint = Cartesian3.clone(fixedPoint)
    this.previousAspect = this.aspect()
    this.initialFrustum = (viewer.camera.frustum as PerspectiveFrustum).clone()
    if (globe) {
      this.removeOrthographicPvs = installSourceOrthographicPvs(viewer.scene)
      try { this.orthographicInput = installSourceOrthographicInput(viewer) }
      catch (error) { this.removeOrthographicPvs(); throw error }
    }
    this.removePreUpdate = viewer.scene.preUpdate.addEventListener(() => this.update())
  }

  get mode(): SourceCameraTransitionMode {
    return this.target === 0 ? 'perspective' : 'orthographic'
  }

  get animating(): boolean {
    return this.alpha !== 0 && this.alpha !== 1
  }

  setMode(mode: SourceCameraTransitionMode): void {
    if (mode === this.mode || this.destroyed) return
    this.orthographicInput?.getPivotPoint(this.fixedPoint)
    // Source _getFromCamera() selects the previous transition's endpoint,
    // never the temporary perspective camera rendered between endpoints.
    const fromPerspective = this.alpha === this.target ? this.target === 0 : this.target > this.alpha
    if (fromPerspective) this.syncFromPerspective(this.animating ? this.perspective : undefined)
    else this.syncFromOrthographic(this.animating ? this.orthographic : undefined)
    // Source CameraTransition wrapper adjusts both synchronized endpoints
    // before toggling; never adjust the temporary transition camera.
    if (this.globe) {
      Object.assign(this.perspective!, sourceGlobePerspectiveClipping(this.perspective!.position))
      Object.assign(this.orthographic!, sourceGlobeOrthographicAdjustment(this.orthographic!))
    }
    this.target = mode === 'orthographic' ? 1 : 0
    this.previousTime = performance.now()
    if (this.alpha === this.target) {
      this.restoreInputs()
      this.viewer.scene.requestRender()
      return
    }
    if (!this.ownsInputPause) {
      this.savedEnableInputs = this.viewer.scene.screenSpaceCameraController.enableInputs
      this.ownsInputPause = true
    }
    this.viewer.scene.screenSpaceCameraController.enableInputs = false
    this.viewer.scene.requestRender()
  }

  /** Page reset is an immediate source-camera restore, not another animation. */
  resetPerspective(): void {
    if (this.destroyed) return
    this.alpha = 0
    this.target = 0
    this.perspective = undefined
    this.orthographic = undefined
    this.viewer.camera.frustum = this.initialFrustum.clone()
    this.restoreInputs()
    this.viewer.scene.requestRender()
  }

  captureRecoveryState(): SourceCameraTransitionRecovery {
    return { alpha: this.alpha, target: this.target, fixedPoint: Cartesian3.clone(this.fixedPoint),
      perspective: cloneEndpoint(this.perspective), orthographic: cloneEndpoint(this.orthographic),
      savedEnableInputs: this.savedEnableInputs, ownsInputPause: this.ownsInputPause }
  }

  restoreRecoveryState(state: SourceCameraTransitionRecovery): void {
    this.alpha = state.alpha
    this.target = state.target
    Cartesian3.clone(state.fixedPoint, this.fixedPoint)
    this.perspective = cloneEndpoint(state.perspective)
    this.orthographic = cloneEndpoint(state.orthographic)
    this.savedEnableInputs = state.savedEnableInputs
    this.ownsInputPause = state.ownsInputPause
    this.previousTime = performance.now()
    this.previousAspect = this.aspect()
    if (this.ownsInputPause) this.viewer.scene.screenSpaceCameraController.enableInputs = false
  }

  private restoreInputs(): void {
    if (!this.ownsInputPause) return
    this.viewer.scene.screenSpaceCameraController.enableInputs = this.savedEnableInputs
    this.ownsInputPause = false
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.removePreUpdate()
    this.removeOrthographicPvs?.()
    this.orthographicInput?.destroy()
    this.restoreInputs()
  }

  private syncFromPerspective(sourceState?: SourcePerspectiveState): void {
    const basis = sourceState ?? cloneBasis(this.viewer)
    const frustum = this.viewer.camera.frustum as PerspectiveFrustum
    const aspect = this.aspect()
    const fovY = sourceState?.fovY ?? frustum.fovy ?? CesiumMath.toRadians(60)
    this.perspective = {
      ...basis,
      fovY,
      aspect,
      near: sourceState?.near ?? frustum.near,
      far: sourceState?.far ?? frustum.far
    }
    const distance = Math.abs(
      Cartesian3.dot(
        Cartesian3.subtract(basis.position, this.fixedPoint, scratch),
        basis.direction
      )
    )
    const projectionHeight = 2 * Math.tan(fovY * 0.5) * distance
    const position = Cartesian3.add(
      basis.position,
      Cartesian3.multiplyByScalar(basis.direction, -this.orthographicOffset, scratch),
      new Cartesian3()
    )
    this.orthographic = {
      ...basis,
      position,
      verticalHeight: projectionHeight,
      aspect,
      // OrthographicCamera defaults used by CameraTransitionManager 0.4.24.
      near: this.orthographic?.near ?? 0.1,
      far: this.orthographic?.far ?? 2000
    }
  }

  private syncFromOrthographic(sourceState?: SourceOrthographicState): void {
    const basis = sourceState ?? cloneBasis(this.viewer)
    const frustum = this.viewer.camera.frustum as OrthographicFrustum
    const aspect = this.aspect()
    const verticalHeight = sourceState?.verticalHeight ?? (frustum.width ?? 2) / aspect
    const fovY = this.perspective?.fovY ?? CesiumMath.toRadians(60)
    const distance = Math.abs(
      Cartesian3.dot(
        Cartesian3.subtract(basis.position, this.fixedPoint, scratch),
        basis.direction
      )
    )
    const targetDistance = verticalHeight * 0.5 / Math.tan(fovY * 0.5)
    const perspectivePosition = Cartesian3.add(
      basis.position,
      Cartesian3.multiplyByScalar(basis.direction, distance - targetDistance, scratch),
      new Cartesian3()
    )
    this.perspective = {
      position: perspectivePosition,
      direction: basis.direction,
      up: basis.up,
      right: basis.right,
      fovY,
      aspect,
      near: this.perspective?.near ?? 1,
      far: this.perspective?.far ?? 5e8
    }
    this.orthographic = {
      ...basis,
      position: Cartesian3.add(
        perspectivePosition,
        Cartesian3.multiplyByScalar(basis.direction, -this.orthographicOffset, scratch),
        new Cartesian3()
      ),
      verticalHeight,
      aspect,
      near: sourceState?.near ?? frustum.near,
      far: sourceState?.far ?? frustum.far
    }
  }

  private update(): void {
    if (this.destroyed) return
    const aspect = this.aspect()
    if (!Number.isFinite(aspect) || aspect <= 0) return
    if (this.alpha === this.target) {
      const frustum = this.viewer.camera.frustum
      if (frustum instanceof OrthographicFrustum && frustum.width != null && aspect !== this.previousAspect) {
        // The source wrapper preserves zoom and vertical height on resize.
        // CesiumWidget has already changed aspectRatio, so derive that height
        // from the previous aspect, including any intervening native zoom.
        const verticalHeight = frustum.width / this.previousAspect
        frustum.width = verticalHeight * aspect
        frustum.aspectRatio = aspect
        if (this.orthographic != null) this.orthographic.verticalHeight = verticalHeight
        this.viewer.scene.requestRender()
      }
      if (this.globe && frustum instanceof OrthographicFrustum && frustum.width != null) {
        const basis = cloneBasis(this.viewer)
        const adjusted = sourceGlobeOrthographicAdjustment({ ...basis, aspect, verticalHeight: frustum.width / aspect })
        this.applyPose(adjusted.position, basis.direction, basis.up)
        frustum.near = adjusted.near
        frustum.far = adjusted.far
      }
      this.previousAspect = aspect
      return
    }
    this.previousAspect = aspect
    const now = performance.now()
    const deltaTime = Math.min((now - this.previousTime) / 1000, 64 / 1000)
    this.previousTime = now
    const direction = Math.sign(this.target - this.alpha)
    this.alpha = CesiumMath.clamp(
      this.alpha + direction * deltaTime * 1000 / this.duration,
      0,
      1
    )
    if (this.alpha === 0) this.applyPerspective()
    else if (this.alpha === 1) this.applyOrthographic()
    else this.applyTransition()
    if (!this.animating) {
      this.restoreInputs()
    }
    this.viewer.scene.requestRender()
  }

  private applyPerspective(): void {
    const state = this.perspective!
    const aspect = this.aspect()
    this.applyPose(state.position, state.direction, state.up)
    this.viewer.camera.frustum = new PerspectiveFrustum({
      fov: sourceVerticalFovToCesiumFov(state.fovY, aspect),
      aspectRatio: aspect,
      near: state.near,
      far: state.far
    })
  }

  private applyOrthographic(): void {
    const state = this.orthographic!
    const aspect = this.aspect()
    this.applyPose(state.position, state.direction, state.up)
    this.viewer.camera.frustum = createSourceOrthographicFrustum({
      width: state.verticalHeight * aspect,
      aspectRatio: aspect,
      near: state.near,
      far: state.far
    })
  }

  private applyTransition(): void {
    const perspective = this.perspective!
    const orthographic = this.orthographic!
    const alpha = this.alpha
    const orthoNear = orthographic.near
    const orthoFar = orthographic.far
    const orthoTransitionPosition = Cartesian3.add(
      orthographic.position,
      Cartesian3.multiplyByScalar(orthographic.direction, orthoNear, scratch),
      scratch2
    )
    // CameraTransitionManager 0.4.24 mutates the target camera here.
    orthographic.far -= orthographic.near
    orthographic.near = 0

    const distance = Math.abs(
      Cartesian3.dot(
        Cartesian3.subtract(perspective.position, this.fixedPoint, scratch),
        perspective.direction
      )
    )
    const projectionHeight = 2 * Math.tan(perspective.fovY * 0.5) * distance
    const targetFov = CesiumMath.lerp(perspective.fovY, CesiumMath.toRadians(1), alpha)
    const targetDistance = projectionHeight * 0.5 / Math.tan(targetFov * 0.5)
    const perspectiveOffset = localOffset(
      perspective.position,
      this.fixedPoint,
      perspective.right,
      perspective.up,
      perspective.direction,
      new Cartesian3()
    )
    const orthographicOffset = localOffset(
      orthoTransitionPosition,
      this.fixedPoint,
      orthographic.right,
      orthographic.up,
      orthographic.direction,
      new Cartesian3()
    )
    const targetOffset = Cartesian3.lerp(
      perspectiveOffset,
      orthographicOffset,
      alpha,
      new Cartesian3()
    )
    targetOffset.z -= Math.abs(targetOffset.z) - targetDistance
    const distanceToPerspective = -(perspectiveOffset.z - targetOffset.z)
    const distanceToOrthographic = -(orthographicOffset.z - targetOffset.z)
    const targetNear = CesiumMath.lerp(
      distanceToPerspective + perspective.near,
      distanceToOrthographic + orthoNear,
      alpha
    )
    const targetFar = CesiumMath.lerp(
      distanceToPerspective + perspective.far,
      distanceToOrthographic + orthoFar,
      alpha
    )
    const planeDelta = Math.max(targetFar, 0) - Math.max(targetNear, 0)
    worldOffset(
      targetOffset,
      this.fixedPoint,
      perspective.right,
      perspective.up,
      perspective.direction,
      transitionPosition
    )
    this.applyPose(transitionPosition, perspective.direction, perspective.up)
    const aspect = this.aspect()
    this.viewer.camera.frustum = new PerspectiveFrustum({
      fov: sourceVerticalFovToCesiumFov(targetFov, aspect),
      aspectRatio: aspect,
      near: Math.max(targetNear, planeDelta * 1e-5),
      far: targetFar
    })
  }

  private applyPose(position: Cartesian3, direction: Cartesian3, up: Cartesian3): void {
    const camera = this.viewer.camera
    Cartesian3.clone(position, camera.position)
    Cartesian3.clone(direction, camera.direction)
    Cartesian3.clone(up, camera.up)
    Cartesian3.normalize(camera.direction, camera.direction)
    Cartesian3.cross(camera.direction, camera.up, camera.right)
    Cartesian3.normalize(camera.right, camera.right)
    Cartesian3.cross(camera.right, camera.direction, camera.up)
    Cartesian3.normalize(camera.up, camera.up)
  }

  private aspect(): number {
    return this.viewer.scene.drawingBufferWidth / this.viewer.scene.drawingBufferHeight
  }
}
