import {
  Cartesian3,
  Matrix3,
  Matrix4,
  Model,
  Quaternion,
  Transforms,
  type ModelNode
} from 'cesium'
import { getSourceSunDirectionEcef } from '../source-port/SourceCelestialDirections'
import {
  composeSourceTransform,
  decomposeSourceTransform,
  eulerXYZFromSourceQuaternion,
  normalizeSourceVector,
  quaternionFromSourceEulerXYZ
} from '../source-port/SourceTransformMath'

// Source JSX: outer Rx(-π/2), then ISS Euler XYZ(π/2, π/2, 0).
const sourceIssParentRotation = Matrix4.multiply(
  Matrix4.fromRotationTranslation(Matrix3.fromRotationX(-Math.PI / 2)),
  composeSourceTransform(
    Cartesian3.ZERO,
    quaternionFromSourceEulerXYZ(new Cartesian3(Math.PI / 2, Math.PI / 2, 0), new Quaternion()),
    Cartesian3.ONE,
    new Matrix4()
  ),
  new Matrix4()
)
// P maps source North-Up-East to Cesium East-North-Up. It is also the
// complete native glTF Y-up/Z-forward correction, which Cesium applies later.
const sourceNueToEnu = Matrix4.fromRotationTranslation(
  Matrix3.fromRowMajorArray([0, 0, 1, 1, 0, 0, 0, 1, 0])
)
const sourceIssPageRotation = Matrix4.multiply(
  Matrix4.multiply(sourceNueToEnu, sourceIssParentRotation, new Matrix4()),
  Matrix4.inverseTransformation(sourceNueToEnu, new Matrix4()),
  new Matrix4()
)

/** M_page × P = ENU × P × R_source; no duplicated native glTF axis correction. */
export function getSourceIssModelMatrix(origin: Cartesian3, result = new Matrix4()): Matrix4 {
  return Matrix4.multiply(Transforms.eastNorthUpToFixedFrame(origin, undefined, result), sourceIssPageRotation, result)
}

const TRUSS_NODE_NAMES = ['23 S4 Truss', '20 P4 Truss'] as const
const SOLAR_PANEL_NODE_NAMES = [
  '23 S4 Truss_01',
  '23 S4 Truss_02',
  '32 S6 Truss_01',
  '32 S6 Truss_02',
  '20 P4 Truss_01',
  '20 P4 Truss_02',
  '08 P6 Truss_01',
  '08 P6 Truss_02'
] as const
const RADIATOR_NODE_NAMES = ['16 S1 Truss_02', '17 P1 Truss_02'] as const

export interface SourceIssSunTrackingAngles {
  trussAngle: number
  solarPanelAngle: number
  radiatorAngle: number
}

interface SourceIssNodeState {
  node: ModelNode
  position: Cartesian3
  rotation: Cartesian3
  quaternion: Quaternion
  scale: Cartesian3
  output: Matrix4
}

/** Exact three-geospatial Story equations after the sun vector reaches ISS local space. */
export function getSourceIssSunTrackingAngles(
  sunDirection: { x: number; y: number; z: number }
): SourceIssSunTrackingAngles {
  const { x, y, z } = sunDirection
  const trussAngle = Math.atan2(z, y)
  const solarPanelAngle = Math.atan2(
    x,
    y * Math.cos(trussAngle) + z * Math.sin(trussAngle)
  )
  const sunDirectionXY = new Cartesian3(x, y, 0)
  normalizeSourceVector(sunDirectionXY, sunDirectionXY)
  const radiatorAngle = Math.atan2(sunDirectionXY.x, sunDirectionXY.y)
  return { trussAngle, solarPanelAngle, radiatorAngle }
}

function createSourceNodeState(node: ModelNode): SourceIssNodeState {
  const scratch = new Matrix4()
  const position = new Cartesian3()
  const quaternion = new Quaternion()
  const scale = new Cartesian3()
  decomposeSourceTransform(node.originalMatrix, position, quaternion, scale, scratch)
  return {
    node,
    position,
    rotation: eulerXYZFromSourceQuaternion(quaternion, new Cartesian3(), scratch),
    quaternion,
    scale,
    output: new Matrix4()
  }
}

function findSourceNodes(model: Model, names: readonly string[]): SourceIssNodeState[] {
  const nodes: SourceIssNodeState[] = []
  for (const name of names) {
    try {
      const node = model.getNode(name)
      if (node != null) nodes.push(createSourceNodeState(node))
    } catch {
      // Three's getObjectByName(...).filter(value != null) has the same
      // missing-node behavior. The public Cesium API throws instead.
    }
  }
  return nodes
}

function assignSourceNodeMatrix(state: SourceIssNodeState): void {
  quaternionFromSourceEulerXYZ(state.rotation, state.quaternion)
  state.node.matrix = composeSourceTransform(state.position, state.quaternion, state.scale, state.output)
}

/**
 * Direct carrier for the ISS callback inside Atmosphere-LightingMask.tsx.
 * Astronomy, frame rotations, angle equations and node Euler writes remain
 * the source path; Cesium ModelNode.matrix is only the glTF scene carrier.
 */
export class SourceIssSunTracking {
  readonly trussCount: number
  readonly solarPanelCount: number
  readonly radiatorCount: number
  readonly sunDirectionLocal = new Cartesian3()
  trussAngle = 0
  solarPanelAngle = 0
  radiatorAngle = 0

  private readonly trusses: SourceIssNodeState[]
  private readonly solarPanels: SourceIssNodeState[]
  private readonly radiators: SourceIssNodeState[]
  private readonly sunDirectionEcef = new Cartesian3()
  private readonly ecefToWorld = new Matrix3()
  private readonly worldToLocal = Matrix3.transpose(
    Matrix4.getMatrix3(sourceIssParentRotation, new Matrix3()), new Matrix3()
  )
  private readonly worldToEcef = new Matrix3()
  private worldPosition: Cartesian3
  private destroyed = false

  constructor(
    private readonly model: Model,
    worldPosition: Cartesian3
  ) {
    this.worldPosition = Cartesian3.clone(worldPosition)
    this.trusses = findSourceNodes(model, TRUSS_NODE_NAMES)
    this.solarPanels = findSourceNodes(model, SOLAR_PANEL_NODE_NAMES)
    this.radiators = findSourceNodes(model, RADIATOR_NODE_NAMES)
    this.trussCount = this.trusses.length
    this.solarPanelCount = this.solarPanels.length
    this.radiatorCount = this.radiators.length
    this.updateWorldFrame()
  }

  setWorldPosition(position: Cartesian3): void {
    Cartesian3.clone(position, this.worldPosition)
    this.updateWorldFrame()
  }

  update(date: Date): void {
    if (this.destroyed) return
    getSourceSunDirectionEcef(date, this.sunDirectionEcef)
    Matrix3.multiplyByVector(this.ecefToWorld, this.sunDirectionEcef, this.sunDirectionLocal)
    normalizeSourceVector(this.sunDirectionLocal, this.sunDirectionLocal)
    Matrix3.multiplyByVector(this.worldToLocal, this.sunDirectionLocal, this.sunDirectionLocal)
    normalizeSourceVector(this.sunDirectionLocal, this.sunDirectionLocal)

    const angles = getSourceIssSunTrackingAngles(this.sunDirectionLocal)
    this.trussAngle = angles.trussAngle
    this.solarPanelAngle = angles.solarPanelAngle
    this.radiatorAngle = angles.radiatorAngle
    for (const truss of this.trusses) {
      truss.rotation.x = angles.trussAngle
      assignSourceNodeMatrix(truss)
    }
    for (const solarPanel of this.solarPanels) {
      solarPanel.rotation.z = -angles.solarPanelAngle
      assignSourceNodeMatrix(solarPanel)
    }
    for (const radiator of this.radiators) {
      radiator.rotation.z = -angles.radiatorAngle
      assignSourceNodeMatrix(radiator)
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    for (const state of [...this.trusses, ...this.solarPanels, ...this.radiators]) {
      ;(state.node as unknown as { matrix: Matrix4 | undefined }).matrix = undefined
    }
  }

  private updateWorldFrame(): void {
    const enu = Transforms.eastNorthUpToFixedFrame(this.worldPosition)
    // Columns are the source Ellipsoid.getNorthUpEastFrame basis: north, up, east.
    Matrix3.fromRowMajorArray([
      enu[4], enu[8], enu[0],
      enu[5], enu[9], enu[1],
      enu[6], enu[10], enu[2]
    ], this.worldToEcef)
    Matrix3.transpose(this.worldToEcef, this.ecefToWorld)
  }
}
