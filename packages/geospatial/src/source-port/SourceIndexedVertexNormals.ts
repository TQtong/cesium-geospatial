/**
 * Indexed BufferGeometry.computeVertexNormals/normalizeNormals, three r184.
 * TypedArray reads/writes replace BufferAttribute; vector operations use Cesium.
 *
 * The MIT License
 * Copyright © 2010-2026 three.js authors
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
import { Cartesian3 } from 'cesium'

export function computeSourceIndexedVertexNormals(positions: Float32Array, indices: Uint16Array | Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length)
  const pA = new Cartesian3(), pB = new Cartesian3(), pC = new Cartesian3()
  const nA = new Cartesian3(), nB = new Cartesian3(), nC = new Cartesian3()
  const cb = new Cartesian3(), ab = new Cartesian3()
  const read = (buffer: Float32Array, offset: number, result: Cartesian3): void => {
    Cartesian3.fromElements(buffer[offset], buffer[offset + 1], buffer[offset + 2], result)
  }
  const write = (buffer: Float32Array, offset: number, value: Cartesian3): void => {
    buffer[offset] = value.x; buffer[offset + 1] = value.y; buffer[offset + 2] = value.z
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3
    read(positions, a, pA)
    read(positions, b, pB)
    read(positions, c, pC)
    Cartesian3.subtract(pC, pB, cb)
    Cartesian3.subtract(pA, pB, ab)
    Cartesian3.cross(cb, ab, cb)
    read(normals, a, nA)
    read(normals, b, nB)
    read(normals, c, nC)
    Cartesian3.add(nA, cb, nA)
    Cartesian3.add(nB, cb, nB)
    Cartesian3.add(nC, cb, nC)
    write(normals, a, nA)
    write(normals, b, nB)
    write(normals, c, nC)
  }
  for (let i = 0; i < normals.length; i += 3) {
    read(normals, i, nA)
    // Vector3.normalize multiplies by 1/(length || 1), preserving zero normals.
    Cartesian3.multiplyByScalar(nA, 1 / (Cartesian3.magnitude(nA) || 1), nA)
    write(normals, i, nA)
  }
  return normals
}
