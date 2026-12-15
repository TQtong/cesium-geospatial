import { Cartesian3 } from 'cesium'

/*
 * The MIT License (MIT). Copyright (c) 2024 Shota Matsuda.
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
 * FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

// Source b012ad06: projectOnEllipsoidSurface.ts, Geodetic.setFromECEF,
// getAltitudeCorrectionOffset.ts and Ellipsoid.getOsculatingSphereCenter.
// Only WGS84 and the source bottomRadius=6360000 are used by these Stories.
const reciprocal = new Cartesian3(1 / 6378137 ** 2, 1 / 6378137 ** 2, 1 / 6356752.3142451793 ** 2)
const surfaceScratch = new Cartesian3()
const gradientScratch = new Cartesian3()
const heightScratch = new Cartesian3()

function project(position: Cartesian3): Cartesian3 | undefined {
  const { x, y, z } = position
  const { x: rx, y: ry, z: rz } = reciprocal
  const x2 = x * x * rx, y2 = y * y * ry, z2 = z * z * rz
  const normSquared = x2 + y2 + z2
  const ratio = Math.sqrt(1 / normSquared)
  if (!Number.isFinite(ratio)) return undefined
  const intersection = Cartesian3.multiplyByScalar(position, ratio, surfaceScratch)
  if (normSquared < 0.1) return intersection
  const gradient = Cartesian3.multiplyComponents(intersection, reciprocal, gradientScratch)
  Cartesian3.multiplyByScalar(gradient, 2, gradient)
  let lambda = ((1 - ratio) * Cartesian3.magnitude(position)) / (Cartesian3.magnitude(gradient) / 2)
  let correction = 0, sx = 0, sy = 0, sz = 0, error = 0
  do {
    lambda -= correction
    sx = 1 / (1 + lambda * rx)
    sy = 1 / (1 + lambda * ry)
    sz = 1 / (1 + lambda * rz)
    const sx2 = sx * sx, sy2 = sy * sy, sz2 = sz * sz
    const sx3 = sx2 * sx, sy3 = sy2 * sy, sz3 = sz2 * sz
    error = x2 * sx2 + y2 * sy2 + z2 * sz2 - 1
    correction = error / ((x2 * sx3 * rx + y2 * sy3 * ry + z2 * sz3 * rz) * -2)
  } while (Math.abs(error) > 1e-12)
  return Cartesian3.fromElements(x * sx, y * sy, z * sz, surfaceScratch)
}

/** Source shared offset and independent material height; a failed projection retains height. */
export function updateSourceCloudAltitude(positionECEF: Cartesian3, correctAltitude: boolean,
  previousHeight: number, altitudeCorrection: Cartesian3): number {
  const surface = project(positionECEF)
  if (correctAltitude && surface != null) {
    Cartesian3.fromElements(surface.x / 6378137 ** 2, surface.y / 6378137 ** 2,
      surface.z / 6356752.3142451793 ** 2, altitudeCorrection)
    Cartesian3.normalize(altitudeCorrection, altitudeCorrection)
    Cartesian3.multiplyByScalar(altitudeCorrection, -6360000, altitudeCorrection)
    Cartesian3.add(altitudeCorrection, surface, altitudeCorrection)
    Cartesian3.negate(altitudeCorrection, altitudeCorrection)
  } else Cartesian3.clone(Cartesian3.ZERO, altitudeCorrection)
  if (surface == null) return previousHeight // CloudsMaterial's catch preserves the last successful height.
  const height = Cartesian3.subtract(positionECEF, surface, heightScratch)
  return Math.sign(Cartesian3.dot(height, positionECEF)) * Cartesian3.magnitude(height)
}
