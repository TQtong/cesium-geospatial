/**
 * The small math paths used by the pinned Story, ported from three.js r184
 * src/math/{Matrix4,Quaternion,Euler,Vector3}.js to Cesium data types.
 * No Three objects or runtime are used. XYZ is the Story's Euler order.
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
import { Cartesian3, Matrix4, Quaternion } from 'cesium'

export function normalizeSourceVector(value: Cartesian3, result: Cartesian3): Cartesian3 {
  // r184 Vector3.normalize uses a reciprocal and preserves a zero vector.
  const inverse = 1 / (Math.sqrt(value.x * value.x + value.y * value.y + value.z * value.z) || 1)
  return Cartesian3.multiplyByScalar(value, inverse, result)
}

/** r184 Quaternion.angleTo: q and -q describe the same target rotation. */
export function sourceQuaternionAngleTo(from: Quaternion, to: Quaternion): number {
  return 2 * Math.acos(Math.abs(Math.max(-1, Math.min(1, Quaternion.dot(from, to)))))
}

/** r184 setFromAxisAngle assumes an already normalized axis; do not normalize it again. */
export function quaternionFromSourceAxisAngle(axis: Cartesian3, angle: number, result: Quaternion): Quaternion {
  const halfAngle = angle / 2, s = Math.sin(halfAngle)
  result.x = axis.x * s
  result.y = axis.y * s
  result.z = axis.z * s
  result.w = Math.cos(halfAngle)
  return result
}

/** r184 rotateTowards/slerp, including its 0.9995 normalized-lerp branch. */
export function rotateSourceQuaternionTowards(from: Quaternion, to: Quaternion, step: number, result: Quaternion): Quaternion {
  const angle = sourceQuaternionAngleTo(from, to)
  if (angle === 0) return Quaternion.clone(from, result)
  let t = Math.min(1, step / angle)
  let { x, y, z, w } = to
  let dot = Quaternion.dot(from, to)
  if (dot < 0) {
    x = -x; y = -y; z = -z; w = -w
    dot = -dot
  }
  let s = 1 - t
  if (dot < 0.9995) {
    const theta = Math.acos(dot)
    const sin = Math.sin(theta)
    s = Math.sin(s * theta) / sin
    t = Math.sin(t * theta) / sin
  }
  result.x = from.x * s + x * t
  result.y = from.y * s + y * t
  result.z = from.z * s + z * t
  result.w = from.w * s + w * t
  if (dot >= 0.9995) {
    let length = Math.sqrt(result.x * result.x + result.y * result.y + result.z * result.z + result.w * result.w)
    if (length === 0) return Quaternion.clone(Quaternion.IDENTITY, result)
    length = 1 / length
    result.x *= length; result.y *= length; result.z *= length; result.w *= length
  }
  return result
}

export function quaternionFromSourceEulerXYZ(euler: Cartesian3, result: Quaternion): Quaternion {
  const c1 = Math.cos(euler.x / 2), c2 = Math.cos(euler.y / 2), c3 = Math.cos(euler.z / 2)
  const s1 = Math.sin(euler.x / 2), s2 = Math.sin(euler.y / 2), s3 = Math.sin(euler.z / 2)
  result.x = s1 * c2 * c3 + c1 * s2 * s3
  result.y = c1 * s2 * c3 - s1 * c2 * s3
  result.z = c1 * c2 * s3 + s1 * s2 * c3
  result.w = c1 * c2 * c3 - s1 * s2 * s3
  return result
}

export function composeSourceTransform(position: Cartesian3, q: Quaternion, scale: Cartesian3, result: Matrix4): Matrix4 {
  // Cesium's storage is mutable (as in Matrix4.fromArray); its TS index is readonly.
  const te = result as unknown as { [index: number]: number }
  const { x, y, z, w } = q
  const x2 = x + x, y2 = y + y, z2 = z + z
  const xx = x * x2, xy = x * y2, xz = x * z2
  const yy = y * y2, yz = y * z2, zz = z * z2
  const wx = w * x2, wy = w * y2, wz = w * z2
  const { x: sx, y: sy, z: sz } = scale
  te[0] = (1 - (yy + zz)) * sx
  te[1] = (xy + wz) * sx
  te[2] = (xz - wy) * sx
  te[3] = 0
  te[4] = (xy - wz) * sy
  te[5] = (1 - (xx + zz)) * sy
  te[6] = (yz + wx) * sy
  te[7] = 0
  te[8] = (xz + wy) * sz
  te[9] = (yz - wx) * sz
  te[10] = (1 - (xx + yy)) * sz
  te[11] = 0
  te[12] = position.x
  te[13] = position.y
  te[14] = position.z
  te[15] = 1
  return result
}

function sourceDeterminant(te: Matrix4): number {
  const n11 = te[0], n12 = te[4], n13 = te[8], n14 = te[12]
  const n21 = te[1], n22 = te[5], n23 = te[9], n24 = te[13]
  const n31 = te[2], n32 = te[6], n33 = te[10], n34 = te[14]
  const n41 = te[3], n42 = te[7], n43 = te[11], n44 = te[15]
  const t11 = n23 * n34 - n24 * n33
  const t12 = n22 * n34 - n24 * n32
  const t13 = n22 * n33 - n23 * n32
  const t21 = n21 * n34 - n24 * n31
  const t22 = n21 * n33 - n23 * n31
  const t23 = n21 * n32 - n22 * n31
  return n11 * (n42 * t11 - n43 * t12 + n44 * t13) -
    n12 * (n41 * t11 - n43 * t21 + n44 * t22) +
    n13 * (n41 * t12 - n42 * t21 + n44 * t23) -
    n14 * (n41 * t13 - n42 * t22 + n43 * t23)
}

export function quaternionFromSourceRotationMatrix(te: Matrix4, q: Quaternion): void {
  const m11 = te[0], m12 = te[4], m13 = te[8]
  const m21 = te[1], m22 = te[5], m23 = te[9]
  const m31 = te[2], m32 = te[6], m33 = te[10]
  const trace = m11 + m22 + m33
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0)
    q.w = 0.25 / s
    q.x = (m32 - m23) * s
    q.y = (m13 - m31) * s
    q.z = (m21 - m12) * s
  } else if (m11 > m22 && m11 > m33) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m22 - m33)
    q.w = (m32 - m23) / s
    q.x = 0.25 * s
    q.y = (m12 + m21) / s
    q.z = (m13 + m31) / s
  } else if (m22 > m33) {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m11 - m33)
    q.w = (m13 - m31) / s
    q.x = (m12 + m21) / s
    q.y = 0.25 * s
    q.z = (m23 + m32) / s
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m33 - m11 - m22)
    q.w = (m21 - m12) / s
    q.x = (m13 + m31) / s
    q.y = (m23 + m32) / s
    q.z = 0.25 * s
  }
}

/** r184 Matrix4.lookAt, in the source world (including its exact parallel-axis branch). */
export function sourceLookAtRotation(eye: Cartesian3, target: Cartesian3, up: Cartesian3, result: Matrix4): Matrix4 {
  const z = Cartesian3.subtract(eye, target, new Cartesian3())
  if (Cartesian3.magnitudeSquared(z) === 0) z.z = 1
  normalizeSourceVector(z, z)
  const x = Cartesian3.cross(up, z, new Cartesian3())
  if (Cartesian3.magnitudeSquared(x) === 0) {
    if (Math.abs(up.z) === 1) z.x += 0.0001
    else z.z += 0.0001
    normalizeSourceVector(z, z)
    Cartesian3.cross(up, z, x)
  }
  normalizeSourceVector(x, x)
  const y = Cartesian3.cross(z, x, new Cartesian3())
  return Matrix4.fromRowMajorArray([
    x.x, y.x, z.x, 0,
    x.y, y.y, z.y, 0,
    x.z, y.z, z.z, 0,
    0, 0, 0, 1
  ], result)
}

export function decomposeSourceTransform(
  te: Matrix4, position: Cartesian3, quaternion: Quaternion, scale: Cartesian3, scratch: Matrix4
): void {
  Cartesian3.fromElements(te[12], te[13], te[14], position)
  const det = sourceDeterminant(te)
  if (det === 0) {
    Cartesian3.fromElements(1, 1, 1, scale)
    Quaternion.clone(Quaternion.IDENTITY, quaternion)
    return
  }
  let sx = Math.sqrt(te[0] * te[0] + te[1] * te[1] + te[2] * te[2])
  const sy = Math.sqrt(te[4] * te[4] + te[5] * te[5] + te[6] * te[6])
  const sz = Math.sqrt(te[8] * te[8] + te[9] * te[9] + te[10] * te[10])
  if (det < 0) sx = -sx
  Matrix4.clone(te, scratch)
  const basis = scratch as unknown as { [index: number]: number }
  const invSX = 1 / sx, invSY = 1 / sy, invSZ = 1 / sz
  basis[0] *= invSX; basis[1] *= invSX; basis[2] *= invSX
  basis[4] *= invSY; basis[5] *= invSY; basis[6] *= invSY
  basis[8] *= invSZ; basis[9] *= invSZ; basis[10] *= invSZ
  quaternionFromSourceRotationMatrix(scratch, quaternion)
  Cartesian3.fromElements(sx, sy, sz, scale)
}

export function eulerXYZFromSourceQuaternion(q: Quaternion, result: Cartesian3, scratch: Matrix4): Cartesian3 {
  composeSourceTransform(Cartesian3.ZERO, q, Cartesian3.ONE, scratch)
  result.y = Math.asin(Math.max(-1, Math.min(1, scratch[8])))
  if (Math.abs(scratch[8]) < 0.9999999) {
    result.x = Math.atan2(-scratch[9], scratch[10])
    result.z = Math.atan2(-scratch[4], scratch[0])
  } else {
    result.x = Math.atan2(scratch[6], scratch[5])
    result.z = 0
  }
  return result
}

export function quaternionFromSourceUnitVectors(from: Cartesian3, to: Cartesian3, result: Quaternion): Quaternion {
  let r = Cartesian3.dot(from, to) + 1
  if (r < 1e-8) {
    r = 0
    if (Math.abs(from.x) > Math.abs(from.z)) {
      result.x = -from.y; result.y = from.x; result.z = 0; result.w = r
    } else {
      result.x = 0; result.y = -from.z; result.z = from.y; result.w = r
    }
  } else {
    result.x = from.y * to.z - from.z * to.y
    result.y = from.z * to.x - from.x * to.z
    result.z = from.x * to.y - from.y * to.x
    result.w = r
  }
  const { x, y, z, w } = result
  let length = Math.sqrt(x * x + y * y + z * z + w * w)
  if (length === 0) return Quaternion.clone(Quaternion.IDENTITY, result)
  length = 1 / length
  result.x *= length; result.y *= length; result.z *= length; result.w *= length
  return result
}

export function applySourceQuaternion(v: Cartesian3, q: Quaternion, result: Cartesian3): Cartesian3 {
  const { x, y, z } = v
  const tx = 2 * (q.y * z - q.z * y)
  const ty = 2 * (q.z * x - q.x * z)
  const tz = 2 * (q.x * y - q.y * x)
  return Cartesian3.fromElements(
    x + q.w * tx + q.y * tz - q.z * ty,
    y + q.w * ty + q.z * tx - q.x * tz,
    z + q.w * tz + q.x * ty - q.y * tx,
    result
  )
}
