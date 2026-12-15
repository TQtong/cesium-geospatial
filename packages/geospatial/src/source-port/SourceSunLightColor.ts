import { Cartesian3 } from 'cesium'

const WGS84_RADII = new Cartesian3(6378137, 6378137, 6356752.3142451793)
const RECIPROCAL_RADII_SQUARED = new Cartesian3(
  1 / WGS84_RADII.x ** 2,
  1 / WGS84_RADII.y ** 2,
  1 / WGS84_RADII.z ** 2
)
const SOLAR_IRRADIANCE = new Cartesian3(1.474, 1.8504, 1.91198)
const SUN_RADIANCE_TO_LUMINANCE = new Cartesian3(98242.786222, 69954.398112, 66475.012354)
const LUMINANCE_COEFFICIENTS = new Cartesian3(0.2126, 0.7152, 0.0722)
const RELATIVE_DIVISOR = Cartesian3.dot(LUMINANCE_COEFFICIENTS, SUN_RADIANCE_TO_LUMINANCE)
const SUN_RADIANCE_TO_RELATIVE_LUMINANCE = Cartesian3.divideByScalar(
  SUN_RADIANCE_TO_LUMINANCE,
  RELATIVE_DIVISOR,
  new Cartesian3()
)
// Source CPU positions and AtmosphereParameters radii are both in meters.
// Only the GLSL atmosphere uniforms are converted to kilometer units.
const BOTTOM_RADIUS = 6360000
const TOP_RADIUS = 6420000
const SKY_RADIANCE_TO_RELATIVE_LUMINANCE = Cartesian3.divideByScalar(
  new Cartesian3(114974.916437, 71305.954816, 65310.548555),
  RELATIVE_DIVISOR,
  new Cartesian3()
)
const TEXTURE_WIDTH = 256
const TEXTURE_HEIGHT = 64

const intersectionScratch = new Cartesian3()
const gradientScratch = new Cartesian3()
const surfaceScratch = new Cartesian3()
const normalScratch = new Cartesian3()
const centerScratch = new Cartesian3()
const cameraScratch = new Cartesian3()

function halfToFloat(value: number): number {
  const sign = (value & 0x8000) === 0 ? 1 : -1
  const exponent = (value >>> 10) & 0x1f
  const fraction = value & 0x3ff
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024)
  if (exponent === 0x1f) return fraction === 0 ? sign * Infinity : Number.NaN
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024)
}

/** Direct `projectOnEllipsoidSurface` port using Cesium Cartesian storage. */
function projectOnEllipsoidSurface(position: Cartesian3, result: Cartesian3): Cartesian3 | undefined {
  const { x, y, z } = position
  const rx = RECIPROCAL_RADII_SQUARED.x
  const ry = RECIPROCAL_RADII_SQUARED.y
  const rz = RECIPROCAL_RADII_SQUARED.z
  const x2 = x * x * rx
  const y2 = y * y * ry
  const z2 = z * z * rz
  const normSquared = x2 + y2 + z2
  const ratio = Math.sqrt(1 / normSquared)
  if (!Number.isFinite(ratio)) return undefined
  const intersection = Cartesian3.multiplyByScalar(position, ratio, intersectionScratch)
  if (normSquared < 0.1) return Cartesian3.clone(intersection, result)
  const gradient = Cartesian3.multiplyComponents(
    intersection,
    RECIPROCAL_RADII_SQUARED,
    gradientScratch
  )
  Cartesian3.multiplyByScalar(gradient, 2, gradient)
  let lambda = ((1 - ratio) * Cartesian3.magnitude(position)) / (Cartesian3.magnitude(gradient) / 2)
  let correction = 0
  let sx = 0
  let sy = 0
  let sz = 0
  let error = 0
  do {
    lambda -= correction
    sx = 1 / (1 + lambda * rx)
    sy = 1 / (1 + lambda * ry)
    sz = 1 / (1 + lambda * rz)
    const sx2 = sx * sx
    const sy2 = sy * sy
    const sz2 = sz * sz
    error = x2 * sx2 + y2 * sy2 + z2 * sz2 - 1
    correction =
      error /
      ((x2 * sx2 * sx * rx + y2 * sy2 * sy * ry + z2 * sz2 * sz * rz) * -2)
  } while (Math.abs(error) > 1e-12)
  return Cartesian3.fromElements(x * sx, y * sy, z * sz, result)
}

function samplePixel(data: Uint16Array | Float32Array, width: number, x: number, y: number, channel: number): number {
  const value = data[(y * width + x) * 4 + channel]
  return data instanceof Uint16Array ? halfToFloat(value) : value
}

/** Direct `sampleTexture` bilinear CPU sampler for the source RGBA16F LUT. */
function sampleLightTexture(data: Uint16Array | Float32Array, width: number, height: number, u: number, v: number, result: Cartesian3): Cartesian3 {
  const x = Math.min(1, Math.max(0, u)) * (width - 1)
  const y = Math.min(1, Math.max(0, v)) * (height - 1)
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const tx = x - xi
  const ty = y - yi
  const x0 = xi % width
  const x1 = (x0 + 1) % width
  const y0 = yi % height
  const y1 = (y0 + 1) % height
  for (let channel = 0; channel < 3; ++channel) {
    const a = samplePixel(data, width, x0, y0, channel)
    const b = samplePixel(data, width, x1, y0, channel)
    const c = samplePixel(data, width, x0, y1, channel)
    const d = samplePixel(data, width, x1, y1, channel)
    const low = a + (b - a) * tx
    const high = c + (d - c) * tx
    const value = low + (high - low) * ty
    if (channel === 0) result.x = value
    else if (channel === 1) result.y = value
    else result.z = value
  }
  return result
}

function textureCoordFromUnitRange(value: number, size: number): number {
  return 0.5 / size + value * (1 - 1 / size)
}

/**
 * Direct `getSunLightColor` port, including its hard ground-visibility test
 * and CPU bilinear sampler. Result is linear relative-radiance RGB.
 */
export function getSourceSunLightColor(
  transmittanceBuffer: ArrayBuffer | Float32Array,
  worldPosition: Cartesian3,
  sunDirection: Cartesian3,
  result = new Cartesian3(),
  correctAltitude = true
): Cartesian3 {
  const data = transmittanceBuffer instanceof Float32Array ? transmittanceBuffer : new Uint16Array(transmittanceBuffer)
  if (data.length !== TEXTURE_WIDTH * TEXTURE_HEIGHT * 4) {
    throw new Error('[CesiumEffects] source transmittance buffer signature mismatch')
  }
  const camera = Cartesian3.clone(worldPosition, cameraScratch)
  if (correctAltitude) {
    const surface = projectOnEllipsoidSurface(worldPosition, surfaceScratch)
    if (surface != null) {
      const a2 = WGS84_RADII.x ** 2
      const b2 = WGS84_RADII.z ** 2
      Cartesian3.fromElements(surface.x / a2, surface.y / a2, surface.z / b2, normalScratch)
      Cartesian3.normalize(normalScratch, normalScratch)
      Cartesian3.multiplyByScalar(normalScratch, -BOTTOM_RADIUS, centerScratch)
      Cartesian3.add(centerScratch, surface, centerScratch)
      Cartesian3.subtract(camera, centerScratch, camera)
    }
  }

  const transmittance = normalScratch
  let r = Cartesian3.magnitude(camera)
  let rmu = Cartesian3.dot(camera, sunDirection)
  const distanceToTop = -rmu - Math.sqrt(rmu ** 2 - r ** 2 + TOP_RADIUS ** 2)
  if (distanceToTop > 0) {
    r = TOP_RADIUS
    rmu += distanceToTop
  }
  if (r > TOP_RADIUS) {
    Cartesian3.fromElements(1, 1, 1, transmittance)
  } else {
    const mu = rmu / r
    const intersectsGround = mu < 0 && r ** 2 * (mu ** 2 - 1) + BOTTOM_RADIUS ** 2 >= 0
    if (intersectsGround) {
      Cartesian3.clone(Cartesian3.ZERO, transmittance)
    } else {
      const h = Math.sqrt(TOP_RADIUS ** 2 - BOTTOM_RADIUS ** 2)
      const rho = Math.sqrt(Math.max(r ** 2 - BOTTOM_RADIUS ** 2, 0))
      const d = Math.max(
        -r * mu + Math.sqrt(Math.max(r ** 2 * (mu ** 2 - 1) + TOP_RADIUS ** 2, 0)),
        0
      )
      const dMin = TOP_RADIUS - r
      const dMax = rho + h
      const u = textureCoordFromUnitRange((d - dMin) / (dMax - dMin), TEXTURE_WIDTH)
      const v = textureCoordFromUnitRange(rho / h, TEXTURE_HEIGHT)
      sampleLightTexture(data, TEXTURE_WIDTH, TEXTURE_HEIGHT, u, v, transmittance)
    }
  }
  Cartesian3.multiplyComponents(transmittance, SOLAR_IRRADIANCE, transmittance)
  Cartesian3.multiplyComponents(
    transmittance,
    SUN_RADIANCE_TO_RELATIVE_LUMINANCE,
    transmittance
  )
  return Cartesian3.clone(transmittance, result)
}

const luminanceScratch = new Cartesian3()

/** Source LittlestTokyo's color-to-luminance consumer; do not change its threshold. */
export function getSourceSunLightLuminance(
  transmittanceBuffer: ArrayBuffer,
  worldPosition: Cartesian3,
  sunDirection: Cartesian3,
  correctAltitude = true
): number {
  getSourceSunLightColor(transmittanceBuffer, worldPosition, sunDirection, luminanceScratch, correctAltitude)
  return Cartesian3.dot(luminanceScratch, LUMINANCE_COEFFICIENTS)
}

/**
 * SkyLightProbe.update port for the Cesium ECEF world frame (identity
 * worldToECEFMatrix). Preserve the source's second surface projection inside
 * getAltitudeCorrectionOffset and its four nonzero SH coefficients.
 */
export function getSourceSkyLightCoefficients(
  irradianceBuffer: ArrayBuffer | Float32Array,
  worldPosition: Cartesian3,
  sunDirection: Cartesian3,
  coefficients: Cartesian3[],
  correctAltitude = true
): void {
  const data = irradianceBuffer instanceof Float32Array ? irradianceBuffer : new Uint16Array(irradianceBuffer)
  if (data.length !== 64 * 16 * 4 || coefficients.length !== 9) {
    throw new Error('[CesiumEffects] source SkyLightProbe input signature mismatch')
  }
  const camera = Cartesian3.clone(worldPosition, cameraScratch)
  if (correctAltitude) {
    const surface = projectOnEllipsoidSurface(camera, surfaceScratch)
    if (surface != null) {
      const reprojected = projectOnEllipsoidSurface(surface, surfaceScratch)
      if (reprojected != null) {
        Cartesian3.multiplyComponents(reprojected, RECIPROCAL_RADII_SQUARED, normalScratch)
        Cartesian3.normalize(normalScratch, normalScratch)
        Cartesian3.multiplyByScalar(normalScratch, -BOTTOM_RADIUS, centerScratch)
        Cartesian3.add(centerScratch, reprojected, centerScratch)
        Cartesian3.negate(centerScratch, centerScratch)
        Cartesian3.add(camera, centerScratch, camera)
      }
    }
  }
  const r = Cartesian3.magnitude(camera)
  const muS = Cartesian3.dot(camera, sunDirection) / r
  const u = textureCoordFromUnitRange(muS * 0.5 + 0.5, 64)
  const v = textureCoordFromUnitRange((r - BOTTOM_RADIUS) / (TOP_RADIUS - BOTTOM_RADIUS), 16)
  const irradiance = sampleLightTexture(data, 64, 16, u, v, surfaceScratch)
  Cartesian3.multiplyComponents(irradiance, SKY_RADIANCE_TO_RELATIVE_LUMINANCE, irradiance)
  Cartesian3.multiplyComponents(camera, RECIPROCAL_RADII_SQUARED, normalScratch)
  Cartesian3.normalize(normalScratch, normalScratch)
  const l0 = 1 / Math.sqrt(Math.PI)
  const l1 = Math.sqrt(3) / (2 * Math.sqrt(Math.PI))
  Cartesian3.multiplyByScalar(irradiance, l0, coefficients[0])
  Cartesian3.multiplyByScalar(irradiance, l1 * normalScratch.y, coefficients[1])
  Cartesian3.multiplyByScalar(irradiance, l1 * normalScratch.z, coefficients[2])
  Cartesian3.multiplyByScalar(irradiance, l1 * normalScratch.x, coefficients[3])
  for (let i = 4; i < 9; i++) Cartesian3.clone(Cartesian3.ZERO, coefficients[i])
}
