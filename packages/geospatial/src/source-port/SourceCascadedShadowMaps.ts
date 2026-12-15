import { Cartesian2, Cartesian3, Matrix4 } from 'cesium'
import { sourceLookAtRotation } from './SourceTransformMath'

export interface SourceShadowCamera {
  near: number
  far: number
  projectionMatrixInverse: Matrix4
  matrixWorld: Matrix4
  isOrthographicCamera: boolean
}

/**
 * Direct TypeScript port of
 * `packages/clouds/src/CascadedShadowMaps.ts` and its two helpers at
 * three-geospatial commit b012ad06d858fc035d88aacfd73f092f93c994e4.
 *
 * Only the storage/engine boundary is changed to Cesium. Preserve the source
 * split, radius, fade expansion, independent Y-up and texel snapping equations.
 * Source copyright (c) 2019 vtHawk; math operations copyright (c) three.js authors.
 * MIT License:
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

const vectorScratch1 = new Cartesian3()
const vectorScratch2 = new Cartesian3()
const matrixScratch1 = Matrix4.clone(Matrix4.IDENTITY)
const matrixScratch2 = Matrix4.clone(Matrix4.IDENTITY)
const minimum = new Cartesian3()
const maximum = new Cartesian3()

// Source Vector3.applyMatrix4 divides by homogeneous w, including perspective corners.
function transformPoint(point: Cartesian3, matrix: Matrix4): Cartesian3 {
  const { x, y, z } = point
  const w = 1 / (matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15])
  return Cartesian3.fromElements(
    (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) * w,
    (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) * w,
    (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) * w, point)
}
function lerpPoint(a: Cartesian3, b: Cartesian3, t: number, result: Cartesian3): void {
  Cartesian3.fromElements(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, result)
}

class SourceFrustumCorners {
  readonly near = [new Cartesian3(), new Cartesian3(), new Cartesian3(), new Cartesian3()]
  readonly far = [new Cartesian3(), new Cartesian3(), new Cartesian3(), new Cartesian3()]

  copy(other: SourceFrustumCorners): this {
    for (let i = 0; i < 4; ++i) {
      Cartesian3.clone(other.near[i], this.near[i])
      Cartesian3.clone(other.far[i], this.far[i])
    }
    return this
  }

  setFromCamera(camera: SourceShadowCamera, far: number): this {
    const inverseProjectionMatrix = camera.projectionMatrixInverse
    Cartesian3.fromElements(1, 1, -1, this.near[0])
    Cartesian3.fromElements(1, -1, -1, this.near[1])
    Cartesian3.fromElements(-1, -1, -1, this.near[2])
    Cartesian3.fromElements(-1, 1, -1, this.near[3])
    for (let i = 0; i < 4; ++i) transformPoint(this.near[i], inverseProjectionMatrix)

    Cartesian3.fromElements(1, 1, 1, this.far[0])
    Cartesian3.fromElements(1, -1, 1, this.far[1])
    Cartesian3.fromElements(-1, -1, 1, this.far[2])
    Cartesian3.fromElements(-1, 1, 1, this.far[3])
    const isOrthographic = camera.isOrthographicCamera
    for (let i = 0; i < 4; ++i) {
      const corner = this.far[i]
      transformPoint(corner, inverseProjectionMatrix)
      const absZ = Math.abs(corner.z)
      if (isOrthographic) corner.z *= Math.min(far / absZ, 1)
      else Cartesian3.multiplyByScalar(corner, Math.min(far / absZ, 1), corner)
    }
    return this
  }

  split(clipDepths: readonly number[], result: SourceFrustumCorners[] = []): SourceFrustumCorners[] {
    for (let index = 0; index < clipDepths.length; ++index) {
      const frustum = (result[index] ??= new SourceFrustumCorners())
      for (let i = 0; i < 4; ++i) {
        if (index === 0) Cartesian3.clone(this.near[i], frustum.near[i])
        else lerpPoint(this.near[i], this.far[i], clipDepths[index - 1], frustum.near[i])

        if (index === clipDepths.length - 1) Cartesian3.clone(this.far[i], frustum.far[i])
        else lerpPoint(this.near[i], this.far[i], clipDepths[index], frustum.far[i])
      }
    }
    result.length = clipDepths.length
    return result
  }

  applyMatrix4(matrix: Matrix4): this {
    for (let i = 0; i < 4; ++i) {
      transformPoint(this.near[i], matrix)
      transformPoint(this.far[i], matrix)
    }
    return this
  }
}

const frustumScratch = new SourceFrustumCorners()

function splitFrustum(
  mode: 'practical' | 'uniform' | 'logarithmic',
  count: number,
  near: number,
  far: number,
  lambda = 0.5,
  result: number[] = []
): number[] {
  for (let i = 0; i < count; ++i) {
    const uniform = (near + ((far - near) * (i + 1)) / count) / far
    const logarithmic = (near * (far / near) ** ((i + 1) / count)) / far
    result[i] =
      mode === 'uniform'
        ? uniform
        : mode === 'logarithmic'
          ? logarithmic
          : (1 - lambda) * uniform + lambda * logarithmic
  }
  result.length = count
  return result
}

export interface SourceCascade {
  readonly interval: Cartesian2
  readonly matrix: Matrix4
  readonly inverseMatrix: Matrix4
  readonly projectionMatrix: Matrix4
  readonly inverseProjectionMatrix: Matrix4
  readonly viewMatrix: Matrix4
  readonly inverseViewMatrix: Matrix4
}

export class SourceCascadedShadowMaps {
  readonly cascades: SourceCascade[] = []
  readonly mapSize = new Cartesian2()
  maxFar: number | null = null
  farScale = 1
  splitMode: 'practical' | 'uniform' | 'logarithmic' = 'practical'
  splitLambda = 0.5
  margin = 0
  fade = true

  private readonly cameraFrustum = new SourceFrustumCorners()
  private readonly frusta: SourceFrustumCorners[] = []
  private readonly splits: number[] = []
  private _far = 0

  constructor(cascadeCount: number, mapSize: readonly [number, number]) {
    this.cascadeCount = cascadeCount
    Cartesian2.fromElements(mapSize[0], mapSize[1], this.mapSize)
  }

  get cascadeCount(): number {
    return this.cascades.length
  }

  set cascadeCount(value: number) {
    if (value === this.cascadeCount) return
    for (let i = 0; i < value; ++i) {
      this.cascades[i] ??= {
        interval: new Cartesian2(),
        matrix: Matrix4.clone(Matrix4.IDENTITY),
        inverseMatrix: Matrix4.clone(Matrix4.IDENTITY),
        projectionMatrix: Matrix4.clone(Matrix4.IDENTITY),
        inverseProjectionMatrix: Matrix4.clone(Matrix4.IDENTITY),
        viewMatrix: Matrix4.clone(Matrix4.IDENTITY),
        inverseViewMatrix: Matrix4.clone(Matrix4.IDENTITY)
      }
    }
    this.cascades.length = value
  }

  get far(): number {
    return this._far
  }

  update(camera: SourceShadowCamera, sunDirection: Cartesian3, distance = 1): void {
    this._far =
      this.maxFar != null
        ? Math.min(this.maxFar, camera.far * this.farScale)
        : camera.far * this.farScale
    splitFrustum(
      this.splitMode,
      this.cascadeCount,
      camera.near,
      this._far,
      this.splitLambda,
      this.splits
    )
    this.cameraFrustum.setFromCamera(camera, this._far)
    this.cameraFrustum.split(this.splits, this.frusta)
    for (let i = 0; i < this.cascadeCount; ++i) {
      Cartesian2.fromElements(this.splits[i - 1] ?? 0, this.splits[i] ?? 0, this.cascades[i].interval)
    }

    const lightOrientationMatrix = sourceLookAtRotation(
      Cartesian3.ZERO, Cartesian3.negate(sunDirection, vectorScratch2), Cartesian3.UNIT_Y, matrixScratch1)
    Matrix4.inverse(lightOrientationMatrix, matrixScratch2)
    const cameraToLightMatrix = Matrix4.multiply(matrixScratch2, camera.matrixWorld, matrixScratch2)

    for (let i = 0; i < this.frusta.length; ++i) {
      const frustum = this.frusta[i]
      const cascade = this.cascades[i]
      const nearCorners = frustum.near
      const farCorners = frustum.far
      let diagonalLength = Math.max(
        Cartesian3.distance(farCorners[0], farCorners[2]),
        Cartesian3.distance(farCorners[0], nearCorners[2])
      )
      if (this.fade) {
        const normalizedDistance = farCorners[0].z / (this._far - camera.near)
        diagonalLength += 0.25 * normalizedDistance ** 2 * (this._far - camera.near)
      }
      const radius = diagonalLength * 0.5
      const left = -radius
      const right = radius
      const top = radius
      const bottom = -radius
      Matrix4.computeOrthographicOffCenter(
        left, right, bottom, top, -this.margin, radius * 2 + this.margin, cascade.projectionMatrix)

      const { near, far } = frustumScratch.copy(frustum).applyMatrix4(cameraToLightMatrix)
      Cartesian3.fromElements(Infinity, Infinity, Infinity, minimum)
      Cartesian3.fromElements(-Infinity, -Infinity, -Infinity, maximum)
      for (let j = 0; j < 4; ++j) {
        Cartesian3.minimumByComponent(minimum, near[j], minimum)
        Cartesian3.minimumByComponent(minimum, far[j], minimum)
        Cartesian3.maximumByComponent(maximum, near[j], maximum)
        Cartesian3.maximumByComponent(maximum, far[j], maximum)
      }
      const center = Cartesian3.add(minimum, maximum, vectorScratch1)
      Cartesian3.multiplyByScalar(center, 0.5, center)
      center.z = maximum.z + this.margin
      const texelWidth = (right - left) / this.mapSize.x
      const texelHeight = (top - bottom) / this.mapSize.y
      center.x = Math.round(center.x / texelWidth) * texelWidth
      center.y = Math.round(center.y / texelHeight) * texelHeight

      transformPoint(center, lightOrientationMatrix)
      const position = Cartesian3.multiplyByScalar(sunDirection, distance, vectorScratch2)
      Cartesian3.add(position, center, position)
      sourceLookAtRotation(center, position, Cartesian3.UNIT_Y, cascade.inverseViewMatrix)
      Matrix4.setTranslation(cascade.inverseViewMatrix, position, cascade.inverseViewMatrix)
    }

    for (let i = 0; i < this.cascadeCount; ++i) {
      const cascade = this.cascades[i]
      Matrix4.inverse(cascade.projectionMatrix, cascade.inverseProjectionMatrix)
      Matrix4.inverse(cascade.inverseViewMatrix, cascade.viewMatrix)
      Matrix4.multiply(cascade.projectionMatrix, cascade.viewMatrix, cascade.matrix)
      Matrix4.multiply(cascade.inverseViewMatrix, cascade.inverseProjectionMatrix, cascade.inverseMatrix)
    }
  }
}
