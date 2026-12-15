import {
  BoundingSphere,
  Cartesian3,
  Color,
  ColorGeometryInstanceAttribute,
  ComponentDatatype,
  Geometry,
  GeometryAttribute,
  GeometryInstance,
  Matrix4,
  Quaternion,
  PerInstanceColorAppearance,
  Primitive,
  PrimitiveType,
  type Viewer
} from 'cesium'
import { createSourceSphereArrays } from './SourceSphereGeometry'
import { createSourceArrowConeArrays, intersectSourceCoreTriangles, type SourceCoreGeometryArrays } from './SourceCoreMeshMath'
import { composeSourceTransform, normalizeSourceVector, quaternionFromSourceAxisAngle } from '../source-port/SourceTransformMath'

// Legacy export names identify the source being ported; all storage, geometry,
// picking and draw owners below are now pure Cesium/TypedArray implementations.

export interface SourceThreeGeometryCarrier {
  readonly mesh?: SourceCoreGeometryArrays
  setModelMatrix(modelMatrix: Matrix4): void
  setWireframe(enabled: boolean): void
  destroy(): void
}

/** Direct arrays port of b012ad06 EllipsoidGeometry; preserve Float32 rounding. */
export function createSourceEllipsoidBufferGeometry(
  radii: Cartesian3,
  longitudeSegments = 32,
  latitudeSegments = 16
): SourceCoreGeometryArrays {
  longitudeSegments = Math.max(3, Math.floor(longitudeSegments))
  latitudeSegments = Math.max(2, Math.floor(latitudeSegments))

  const elementCount = (longitudeSegments + 1) * (latitudeSegments + 1)
  const vertex = new Cartesian3()
  const vertices = new Float32Array(elementCount * 3)
  const normals = new Float32Array(elementCount * 3)
  const uvs = new Float32Array(elementCount * 2)
  const grid: number[][] = []
  const indices: number[] = []

  for (
    let y = 0, vertexIndex = 0, uvIndex = 0, rowIndex = 0;
    y <= latitudeSegments;
    ++y
  ) {
    const rowIndices: number[] = []
    const v = y / latitudeSegments
    const phi = v * Math.PI
    let uOffset = 0
    if (y === 0) uOffset = 0.5 / longitudeSegments
    else if (y === latitudeSegments) uOffset = -0.5 / longitudeSegments

    for (
      let x = 0;
      x <= longitudeSegments;
      ++x, vertexIndex += 3, uvIndex += 2, ++rowIndex
    ) {
      const u = x / longitudeSegments
      const theta = (u - 0.5) * Math.PI * 2
      Cartesian3.fromElements(
        radii.x * Math.cos(theta) * Math.sin(phi),
        radii.y * Math.sin(theta) * Math.sin(phi),
        radii.z * Math.cos(phi), vertex
      )
      vertices[vertexIndex] = vertex.x
      vertices[vertexIndex + 1] = vertex.y
      vertices[vertexIndex + 2] = vertex.z
      normalizeSourceVector(vertex, vertex)
      normals[vertexIndex] = vertex.x
      normals[vertexIndex + 1] = vertex.y
      normals[vertexIndex + 2] = vertex.z
      uvs[uvIndex] = u + uOffset
      uvs[uvIndex + 1] = 1 - v
      rowIndices.push(rowIndex)
    }
    grid.push(rowIndices)
  }

  for (let y = 0; y < latitudeSegments; ++y) {
    for (let x = 0; x < longitudeSegments; ++x) {
      const a = grid[y][x + 1]
      const b = grid[y][x]
      const c = grid[y + 1][x]
      const d = grid[y + 1][x + 1]
      if (y !== 0) indices.push(a, b, d)
      if (y !== latitudeSegments - 1) indices.push(b, c, d)
    }
  }

  return { position: vertices, normal: normals, uv: uvs,
    indices: indices.some(value => value >= 65535) ? new Uint32Array(indices) : new Uint16Array(indices) }
}

export function createSourceSphereBufferGeometry(
  radius: number,
  widthSegments = 32,
  heightSegments = 16
): SourceCoreGeometryArrays {
  return createSourceSphereArrays(radius, widthSegments, heightSegments)
}

function sourceWireframeIndices(source: SourceCoreGeometryArrays): Uint16Array | Uint32Array {
  const indices: number[] = []
  const count = source.position.length / 3
  const sourceIndex = source.indices
  if (sourceIndex != null) {
    const array = sourceIndex
    for (let index = 0; index < array.length; index += 3) {
      const a = array[index]
      const b = array[index + 1]
      const c = array[index + 2]
      indices.push(a, b, b, c, c, a)
    }
  } else {
    for (let index = 0; index < count - 1; index += 3) {
      const a = index
      const b = index + 1
      const c = index + 2
      indices.push(a, b, b, c, c, a)
    }
  }
  return indices.some(value => value >= 65535) ? new Uint32Array(indices) : new Uint16Array(indices)
}

function toCesiumGeometry(source: SourceCoreGeometryArrays, wireframe: boolean): Geometry {
  const positions = new Float64Array(source.position)
  const sourceIndex = source.indices
  const indices = wireframe
    ? sourceWireframeIndices(source)
    : sourceIndex == null
      ? undefined
      : sourceIndex instanceof Uint32Array
        ? new Uint32Array(sourceIndex)
        : new Uint16Array(sourceIndex)
  return new Geometry({
    attributes: {
      position: new GeometryAttribute({
        componentDatatype: ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: positions
      })
    } as any,
    indices,
    primitiveType: wireframe ? PrimitiveType.LINES : source.primitiveType ?? PrimitiveType.TRIANGLES,
    boundingSphere: BoundingSphere.fromVertices(Array.from(positions))
  })
}

function createPrimitive(
  viewer: Viewer,
  source: SourceCoreGeometryArrays,
  color: Color,
  wireframe: boolean,
  modelMatrix: Matrix4
): Primitive {
  const primitive = new Primitive({
    geometryInstances: new GeometryInstance({
      geometry: toCesiumGeometry(source, wireframe),
      attributes: { color: ColorGeometryInstanceAttribute.fromColor(color) }
    }),
    appearance: new PerInstanceColorAppearance({ flat: true, translucent: false, closed: true }),
    asynchronous: false,
    releaseGeometryInstances: true
  })
  primitive.modelMatrix = Matrix4.clone(modelMatrix)
  try { viewer.scene.primitives.add(primitive) } catch (error) { primitive.destroy(); throw error }
  return primitive
}

export function installSourceThreeGeometry(
  viewer: Viewer,
  source: SourceCoreGeometryArrays,
  color: Color,
  modelMatrix: Matrix4,
  options: { wireframe: boolean; raycast?: boolean }
): SourceThreeGeometryCarrier {
  const solid = createPrimitive(viewer, source, color, false, modelMatrix)
  let wire: Primitive
  try { wire = createPrimitive(viewer, source, color, true, modelMatrix) }
  catch (error) { viewer.scene.primitives.remove(solid); throw error }
  solid.show = !options.wireframe
  wire.show = options.wireframe
  const mesh = options.raycast ? source : undefined
  let destroyed = false
  return {
    mesh,
    setModelMatrix(nextModelMatrix: Matrix4): void {
      solid.modelMatrix = Matrix4.clone(nextModelMatrix, solid.modelMatrix)
      wire.modelMatrix = Matrix4.clone(nextModelMatrix, wire.modelMatrix)
    },
    setWireframe(enabled: boolean): void {
      solid.show = !enabled
      wire.show = enabled
      viewer.scene.requestRender()
    },
    destroy(): void {
      if (destroyed) return
      destroyed = true
      if (viewer.isDestroyed()) return
      viewer.scene.primitives.remove(solid)
      viewer.scene.primitives.remove(wire)
    }
  }
}

/** Pinned indexed/FrontSide mesh intersection, with no Three mesh or Raycaster. */
export function intersectSourceThreeMesh(
  mesh: SourceCoreGeometryArrays,
  origin: Cartesian3,
  direction: Cartesian3,
  result = new Cartesian3()
): Cartesian3 | undefined {
  return intersectSourceCoreTriangles(mesh, origin, direction, result)
}

/** r184 ArrowHelper direction/length/matrix paths; Cesium owns both line and cone. */
export class SourceThreeArrowCarrier {
  private readonly quaternion = new Quaternion()
  private readonly line: Primitive
  private readonly cone: Primitive
  private readonly localConeMatrix = new Matrix4()
  private readonly localLineMatrix = new Matrix4()
  private readonly parentMatrix = new Matrix4()
  private readonly worldConeMatrix = new Matrix4()
  private destroyed = false

  constructor(
    private readonly viewer: Viewer,
    private readonly anchor: Matrix4,
    color: Color
  ) {
    try {
      this.line = createPrimitive(viewer, { position: new Float32Array([0,0,0,0,1,0]), primitiveType: PrimitiveType.LINES }, color, false, Matrix4.IDENTITY)
      this.cone = createPrimitive(viewer, createSourceArrowConeArrays(), color, false, Matrix4.IDENTITY)
      this.set(Cartesian3.ZERO, Cartesian3.UNIT_Z)
    } catch (error) { this.destroy(); throw error }
  }

  set(start: Cartesian3, direction: Cartesian3): void {
    if (this.destroyed) return
    const dir = normalizeSourceVector(direction, new Cartesian3())
    if (dir.y > 0.99999) Quaternion.clone(Quaternion.IDENTITY, this.quaternion)
    else if (dir.y < -0.99999) { this.quaternion.x=1; this.quaternion.y=0; this.quaternion.z=0; this.quaternion.w=0 }
    else {
      const axis = new Cartesian3(dir.z, 0, -dir.x)
      normalizeSourceVector(axis, axis)
      quaternionFromSourceAxisAngle(axis, Math.acos(dir.y), this.quaternion)
    }
    composeSourceTransform(start, this.quaternion, Cartesian3.ONE, this.parentMatrix)
    composeSourceTransform(Cartesian3.ZERO, Quaternion.IDENTITY, new Cartesian3(1, Math.max(0.0001, 1 - 0.2), 1), this.localLineMatrix)
    Matrix4.multiply(this.parentMatrix, this.localLineMatrix, this.localLineMatrix)
    Matrix4.multiply(this.anchor, this.localLineMatrix, this.line.modelMatrix)
    composeSourceTransform(new Cartesian3(0,1,0), Quaternion.IDENTITY, new Cartesian3(0.2,0.2,0.2), this.localConeMatrix)
    Matrix4.multiply(this.parentMatrix, this.localConeMatrix, this.localConeMatrix)
    Matrix4.multiply(
      this.anchor,
      this.localConeMatrix,
      this.worldConeMatrix
    )
    this.cone.modelMatrix = Matrix4.clone(this.worldConeMatrix, this.cone.modelMatrix)
    this.viewer.scene.requestRender()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.viewer.isDestroyed()) return
    if (this.line != null) this.viewer.scene.primitives.remove(this.line)
    if (this.cone != null) this.viewer.scene.primitives.remove(this.cone)
  }
}
