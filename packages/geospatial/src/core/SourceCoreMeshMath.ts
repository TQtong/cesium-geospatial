/**
 * Active Core Story paths from three.js r184 CylinderGeometry, ArrowHelper,
 * BufferGeometry.computeBoundingSphere, Mesh.raycast and Ray.intersectTriangle.
 * Copyright © 2010-2026 three.js authors. MIT: ../source-port/THREE-LICENSE.txt.
 * Only TypedArrays and Cesium vectors remain; this is not a mesh/renderer runtime.
 */
import { Cartesian3, PrimitiveType } from 'cesium'
import { normalizeSourceVector } from '../source-port/SourceTransformMath'

export interface SourceCoreGeometryArrays {
  position: Float32Array
  normal?: Float32Array
  uv?: Float32Array
  indices?: Uint16Array | Uint32Array
  primitiveType?: PrimitiveType
}

/** ArrowHelper's ConeGeometry(.5,1,5,1), translated by (0,-.5,0).
 * Normals/UV/material groups are not consumed by this unlit arrow carrier. */
export function createSourceArrowConeArrays(): SourceCoreGeometryArrays {
  const vertices: number[] = [], indices: number[] = [], rows: number[][] = []
  let index = 0
  for (let y = 0; y <= 1; y++) {
    const row: number[] = [], v = y / 1, radius = v * (0.5 - 0) + 0
    for (let x = 0; x <= 5; x++) {
      const theta = x / 5 * (Math.PI * 2) + 0
      vertices.push(radius * Math.sin(theta), -v * 1 + 0.5, radius * Math.cos(theta))
      row.push(index++)
    }
    rows.push(row)
  }
  for (let x = 0; x < 5; x++) indices.push(rows[1][x], rows[1][x + 1], rows[0][x + 1])
  const centerStart = index
  for (let x = 1; x <= 5; x++) { vertices.push(0, -0.5, 0); index++ }
  const centerEnd = index
  for (let x = 0; x <= 5; x++) {
    const theta = x / 5 * (Math.PI * 2) + 0
    vertices.push(0.5 * Math.sin(theta), -0.5, 0.5 * Math.cos(theta))
    index++
  }
  for (let x = 0; x < 5; x++) indices.push(centerEnd + x + 1, centerEnd + x, centerStart + x)
  const position = new Float32Array(vertices)
  // The source translates AFTER the initial Float32BufferAttribute conversion.
  for (let i = 0; i < position.length; i += 3) {
    position[i] += 0; position[i + 1] -= 0.5; position[i + 2] += 0
  }
  return { position, indices: new Uint16Array(indices) }
}

const bounds = new WeakMap<SourceCoreGeometryArrays, { center: Cartesian3; radius: number }>()
function readPosition(positions: Float32Array, offset: number, result: Cartesian3): Cartesian3 {
  return Cartesian3.fromElements(positions[offset], positions[offset + 1], positions[offset + 2], result)
}
function sourceBoundingSphere(geometry: SourceCoreGeometryArrays) {
  let bound = bounds.get(geometry)
  if (bound != null) return bound
  const min = new Cartesian3(Infinity, Infinity, Infinity), max = new Cartesian3(-Infinity, -Infinity, -Infinity)
  const p = new Cartesian3(), positions = geometry.position
  for (let i = 0; i < positions.length; i += 3) {
    readPosition(positions, i, p)
    Cartesian3.minimumByComponent(min, p, min); Cartesian3.maximumByComponent(max, p, max)
  }
  const center = Cartesian3.add(min, max, new Cartesian3())
  Cartesian3.multiplyByScalar(center, 0.5, center)
  let radiusSquared = 0
  for (let i = 0; i < positions.length; i += 3) {
    readPosition(positions, i, p)
    radiusSquared = Math.max(radiusSquared, Cartesian3.distanceSquared(center, p))
  }
  bound = { center, radius: Math.sqrt(radiusSquared) }
  bounds.set(geometry, bound)
  return bound
}

const a = new Cartesian3(), b = new Cartesian3(), c = new Cartesian3()
const edge1 = new Cartesian3(), edge2 = new Cartesian3(), normal = new Cartesian3(), diff = new Cartesian3()
const hit = new Cartesian3(), rayDirection = new Cartesian3()

/** Exact r184 Ray.intersectTriangle FrontSide branch (backfaceCulling=true). */
function intersectTriangle(origin: Cartesian3, direction: Cartesian3, result: Cartesian3): boolean {
  Cartesian3.subtract(b, a, edge1); Cartesian3.subtract(c, a, edge2)
  Cartesian3.cross(edge1, edge2, normal)
  let DdN = Cartesian3.dot(direction, normal)
  if (DdN >= 0) return false
  if (!(DdN < 0)) return false
  const sign = -1
  DdN = -DdN
  Cartesian3.subtract(origin, a, diff)
  const DdQxE2 = sign * Cartesian3.dot(direction, Cartesian3.cross(diff, edge2, edge2))
  if (DdQxE2 < 0) return false
  const DdE1xQ = sign * Cartesian3.dot(direction, Cartesian3.cross(edge1, diff, edge1))
  if (DdE1xQ < 0 || DdQxE2 + DdE1xQ > DdN) return false
  const QdN = -sign * Cartesian3.dot(diff, normal)
  if (QdN < 0) return false
  Cartesian3.multiplyByScalar(direction, QdN / DdN, result)
  Cartesian3.add(result, origin, result)
  return true
}

/** Core's identity-local indexed Mesh, FrontSide, no morphs, near=0/far=Infinity.
 * Cesium supplies the local ray; keep source sphere rejection, triangle order,
 * front-face tests and nearest Euclidean distance. Never use an analytic ellipsoid hit. */
export function intersectSourceCoreTriangles(
  geometry: SourceCoreGeometryArrays, origin: Cartesian3, direction: Cartesian3, result: Cartesian3
): Cartesian3 | undefined {
  const indices = geometry.indices
  if (indices == null) throw new Error('[CesiumEffects] Core picking requires indexed source geometry')
  normalizeSourceVector(direction, rayDirection)
  const sphere = sourceBoundingSphere(geometry)
  const radius2 = sphere.radius * sphere.radius
  if (Cartesian3.distanceSquared(sphere.center, origin) > radius2) {
    Cartesian3.subtract(sphere.center, origin, diff)
    const tca = Cartesian3.dot(diff, rayDirection)
    const d2 = Cartesian3.dot(diff, diff) - tca * tca
    if (d2 > radius2 || tca + Math.sqrt(radius2 - d2) < 0) return
  }
  // Mesh.raycast applies its inverse identity transform, whose direction path
  // normalizes again. Retain that source rounding before testing triangles.
  normalizeSourceVector(rayDirection, rayDirection)
  let closest = Infinity, found = false
  for (let i = 0; i < indices.length; i += 3) {
    readPosition(geometry.position, indices[i] * 3, a)
    readPosition(geometry.position, indices[i + 1] * 3, b)
    readPosition(geometry.position, indices[i + 2] * 3, c)
    if (!intersectTriangle(origin, rayDirection, hit)) continue
    const distance = Cartesian3.distance(origin, hit)
    if (distance < closest) {
      closest = distance; found = true
      Cartesian3.clone(hit, result)
    }
  }
  return found ? result : undefined
}
