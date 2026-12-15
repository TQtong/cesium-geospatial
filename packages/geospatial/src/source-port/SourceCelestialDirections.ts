import {
  AstroTime,
  Body,
  GeoVector,
  Pivot,
  Rotation_EQJ_EQD,
  SiderealTime,
  type RotationMatrix
} from 'astronomy-engine'
import { Cartesian3, JulianDate, Matrix3 } from 'cesium'

type SourceDate = Date | JulianDate

const eciDirectionScratch = new Cartesian3()
const eciToEcefScratch = new Matrix3()
const dateRoundTripScratch = new JulianDate()

/** Preserve source Date milliseconds across the Cesium time carrier.
 * toDate can truncate 839.999999996 to 839 after fromDate stored 840.
 * Accept the next millisecond only if it maps to this exact JulianDate;
 * genuinely fractional times and Cesium's leap-second policy are unchanged.
 */
export function toSourceCelestialDate(value: SourceDate): Date {
  if (value instanceof Date) return value
  const date = JulianDate.toDate(value)
  const truncated = date.getTime()
  date.setTime(truncated + 1)
  if (!Number.isFinite(date.getTime()) || !JulianDate.equals(value, JulianDate.fromDate(date, dateRoundTripScratch))) {
    date.setTime(truncated)
  }
  return date
}

function toAstroTime(value: SourceDate): AstroTime {
  return new AstroTime(toSourceCelestialDate(value))
}

/**
 * Type-adapted port of
 * `packages/atmosphere/src/celestialDirections.ts#getECIToECEFRotationMatrix`.
 *
 * Astronomy Engine owns the rotation algorithm. Cesium's Matrix3 is only the
 * carrier consumed by DrawCommand uniforms and star model matrices.
 */
export function getSourceEciToEcefRotationMatrix(
  value: SourceDate,
  result = new Matrix3()
): Matrix3 {
  const time = toAstroTime(value)
  const rotation = Pivot(Rotation_EQJ_EQD(time), 2, -15 * SiderealTime(time))
  return copySourceRotation(rotation, result)
}

function copySourceRotation(rotation: RotationMatrix, result: Matrix3): Matrix3 {
  const [row0, row1, row2] = rotation.rot
  // This is the same transpose used by the source Three Matrix4 adapter.
  return Matrix3.fromRowMajorArray(
    [
      row0[0], row1[0], row2[0],
      row0[1], row1[1], row2[1],
      row0[2], row1[2], row2[2]
    ],
    result
  )
}

function getSourceDirectionEcef(
  body: Body,
  value: SourceDate,
  result: Cartesian3
): Cartesian3 {
  const time = toAstroTime(value)
  const vector = GeoVector(body, time, false)
  Cartesian3.fromElements(vector.x, vector.y, vector.z, eciDirectionScratch)
  getSourceEciToEcefRotationMatrix(value, eciToEcefScratch)
  Matrix3.multiplyByVector(eciToEcefScratch, eciDirectionScratch, result)
  return Cartesian3.normalize(result, result)
}

/** Exact source astronomy-engine Sun direction, returned in ECEF. */
export function getSourceSunDirectionEcef(
  value: SourceDate,
  result = new Cartesian3()
): Cartesian3 {
  return getSourceDirectionEcef(Body.Sun, value, result)
}

/** Exact source astronomy-engine Moon direction, returned in ECEF. */
export function getSourceMoonDirectionEcef(
  value: SourceDate,
  result = new Cartesian3()
): Cartesian3 {
  return getSourceDirectionEcef(Body.Moon, value, result)
}
