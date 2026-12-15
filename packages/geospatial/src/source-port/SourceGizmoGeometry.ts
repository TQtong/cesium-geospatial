/**
 * Active position/index generation from three.js r184 BoxGeometry.js,
 * specialized to drei 10.7.7 GizmoViewport's box(.8,.05,.05), one segment.
 * No normal/UV/material groups are consumed by the unlit Cesium axis shader.
 *
 * Copyright © 2010-2026 three.js authors. MIT License:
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
export function createSourceGizmoBoxPositions(): Float32Array {
  const vertices: number[] = []
  const indices: number[] = []
  function buildPlane(u: number, v: number, w: number, udir: number, vdir: number, width: number, height: number, depth: number): void {
    const base = vertices.length / 3
    const vector = [0, 0, 0]
    for (let iy = 0; iy < 2; iy++) {
      const y = iy * height - height / 2
      for (let ix = 0; ix < 2; ix++) {
        const x = ix * width - width / 2
        vector[u] = x * udir
        vector[v] = y * vdir
        vector[w] = depth / 2
        vertices.push(vector[0], vector[1], vector[2])
      }
    }
    indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1)
  }
  buildPlane(2, 1, 0, -1, -1, 0.05, 0.05, 0.8)
  buildPlane(2, 1, 0, 1, -1, 0.05, 0.05, -0.8)
  buildPlane(0, 2, 1, 1, 1, 0.8, 0.05, 0.05)
  buildPlane(0, 2, 1, 1, -1, 0.8, 0.05, -0.05)
  buildPlane(0, 1, 2, 1, -1, 0.8, 0.05, 0.05)
  buildPlane(0, 1, 2, -1, -1, 0.8, 0.05, -0.05)
  // Retain the source Float32BufferAttribute rounding BEFORE the .4 translation.
  const position = new Float32Array(vertices)
  const expanded = new Float32Array(indices.length * 3)
  indices.forEach((index, vertex) => expanded.set(position.subarray(index * 3, index * 3 + 3), vertex * 3))
  return expanded
}
