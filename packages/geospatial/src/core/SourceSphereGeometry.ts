/**
 * Source: three.js r184 src/geometries/SphereGeometry.js (MIT).
 * Copyright © 2010-2026 three.js authors.
 * License: ../source-port/THREE-LICENSE.txt.
 * Direct array-generation port, without BufferGeometry/Vector3 or a Three runtime.
 */
export function createSourceSphereArrays(
  radius = 1,
  widthSegments = 32,
  heightSegments = 16,
  phiStart = 0,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI
) {
  widthSegments = Math.max(3, Math.floor(widthSegments))
  heightSegments = Math.max(2, Math.floor(heightSegments))
  const thetaEnd = Math.min(thetaStart + thetaLength, Math.PI)
  let index = 0
  const grid: number[][] = []
  const indices: number[] = []
  const vertices: number[] = []
  const normals: number[] = []
  const uvs: number[] = []

  for (let iy = 0; iy <= heightSegments; iy++) {
    const row: number[] = []
    const v = iy / heightSegments
    let uOffset = 0
    if (iy === 0 && thetaStart === 0) uOffset = 0.5 / widthSegments
    else if (iy === heightSegments && thetaEnd === Math.PI) uOffset = -0.5 / widthSegments
    for (let ix = 0; ix <= widthSegments; ix++) {
      const u = ix / widthSegments
      const x = -radius * Math.cos(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength)
      const y = radius * Math.cos(thetaStart + v * thetaLength)
      const z = radius * Math.sin(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength)
      vertices.push(x, y, z)
      // Vector3.normalize divides via a reciprocal, including its zero-length guard.
      const inverseLength = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
      normals.push(x * inverseLength, y * inverseLength, z * inverseLength)
      uvs.push(u + uOffset, 1 - v)
      row.push(index++)
    }
    grid.push(row)
  }
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < widthSegments; ix++) {
      const a = grid[iy][ix + 1]
      const b = grid[iy][ix]
      const c = grid[iy + 1][ix]
      const d = grid[iy + 1][ix + 1]
      if (iy !== 0 || thetaStart > 0) indices.push(a, b, d)
      if (iy !== heightSegments - 1 || thetaEnd < Math.PI) indices.push(b, c, d)
    }
  }
  return {
    position: new Float32Array(vertices),
    normal: new Float32Array(normals),
    uv: new Float32Array(uvs),
    indices: indices.some(value => value >= 65535) ? new Uint32Array(indices) : new Uint16Array(indices)
  }
}
