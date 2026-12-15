/**
 * Direct port of Three r184 BufferGeometryUtils.toCreasedNormals and
 * three-geospatial b012ad06 storybook/worker/tasks/computeCreasedNormalAttribute.
 * The bridge supplies expanded, decoded float32 triangles. Only the geometry /
 * attribute carrier changes; hashing, crease comparison and fallback are source math.
 *
 * The MIT License
 * Copyright © 2010-2026 three.js authors
 * Copyright (c) 2024 Shota Matsuda
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
// Keep this worker dependency-free: Cesium's scene/renderer barrel is a main-
// thread entry. The returned attributes are uploaded by the Cesium bridge.
interface Vector { x: number; y: number; z: number }
const vector = (): Vector => ({ x: 0, y: 0, z: 0 })
const length = (v: Vector): number => Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
function normalize(v: Vector): Vector {
  const inverse = 1 / (length(v) || 1)
  v.x *= inverse; v.y *= inverse; v.z *= inverse
  return v
}

/** Source toCreasedNormals for the bridge's non-indexed Float32 position carrier. */
export function computeSourceCreasedNormals(
  positions: Float32Array, creaseAngle = Math.PI / 3
): Float32Array {
  if (positions.length % 9 !== 0) {
    throw new Error('[CesiumEffects] creased normals require expanded XYZ triangles')
  }
  const creaseDot = Math.cos(creaseAngle)
  const hashMultiplier = (1 + 1e-10) * 1e2
  const verts = [vector(), vector(), vector()]
  const tempVec1 = vector(), tempVec2 = vector()
  const tempNorm = vector(), tempNorm2 = vector()
  const vertexMap: Record<string, Vector[]> = {}

  function hashVertex(v: Vector): string {
    // Preserve the source's int32 truncation/wrap (not rounding or epsilon welding).
    return `${~~(v.x * hashMultiplier)},${~~(v.y * hashMultiplier)},${~~(v.z * hashMultiplier)}`
  }
  function readFace(offset: number, normal: Vector): Vector {
    for (let n = 0; n < 3; n++) readVector(positions, offset + n * 3, verts[n])
    const [a, b, c] = verts
    tempVec1.x = c.x - b.x; tempVec1.y = c.y - b.y; tempVec1.z = c.z - b.z
    tempVec2.x = a.x - b.x; tempVec2.y = a.y - b.y; tempVec2.z = a.z - b.z
    normal.x = tempVec1.y * tempVec2.z - tempVec1.z * tempVec2.y
    normal.y = tempVec1.z * tempVec2.x - tempVec1.x * tempVec2.z
    normal.z = tempVec1.x * tempVec2.y - tempVec1.y * tempVec2.x
    return normalize(normal)
  }
  function readVector(array: Float32Array, offset: number, result: Vector): void {
    result.x = array[offset]; result.y = array[offset + 1]; result.z = array[offset + 2]
  }
  for (let offset = 0; offset < positions.length; offset += 9) {
    const normal = readFace(offset, vector())
    for (const vert of verts) {
      const hash = hashVertex(vert)
      if (!(hash in vertexMap)) vertexMap[hash] = []
      vertexMap[hash].push(normal)
    }
  }

  const normals = new Float32Array(positions.length)
  for (let offset = 0; offset < positions.length; offset += 9) {
    readFace(offset, tempNorm)
    for (let n = 0; n < 3; n++) {
      const otherNormals = vertexMap[hashVertex(verts[n])]
      tempNorm2.x = 0; tempNorm2.y = 0; tempNorm2.z = 0
      for (const otherNorm of otherNormals) {
        if (tempNorm.x * otherNorm.x + tempNorm.y * otherNorm.y + tempNorm.z * otherNorm.z > creaseDot) {
          tempNorm2.x += otherNorm.x; tempNorm2.y += otherNorm.y; tempNorm2.z += otherNorm.z
        }
      }
      normalize(tempNorm2)
      normals[offset + n * 3] = tempNorm2.x
      normals[offset + n * 3 + 1] = tempNorm2.y
      normals[offset + n * 3 + 2] = tempNorm2.z
    }
  }

  // The reference worker checks the stored float32 values and replaces all
  // three normals if any is degenerate (three-geospatial issue #13).
  for (let offset = 0; offset < normals.length; offset += 9) {
    for (let n = 0; n < 3; n++) readVector(normals, offset + n * 3, verts[n])
    if (length(verts[0]) < 0.5 || length(verts[1]) < 0.5 || length(verts[2]) < 0.5) {
      for (let n = 0; n < 3; n++) {
        normals[offset + n * 3] = 0
        normals[offset + n * 3 + 1] = 0
        normals[offset + n * 3 + 2] = 1
      }
    }
  }
  return normals
}
