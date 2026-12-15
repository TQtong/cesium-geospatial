import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { stabilizeAerialHorizon } from '../packages/geospatial/src/source-port/SourceAerialHorizon.ts'

async function shader(file) {
  const url = new URL('../packages/geospatial/src/vendor/three-geospatial/atmosphere/shaders/' + file, import.meta.url)
  return (await readFile(url, 'utf8')).replace(/\r\n/g, '\n')
}
const [common, runtime, aerial, precompute] = await Promise.all([
  shader('bruneton/common.glsl'), shader('bruneton/runtime.glsl'),
  shader('aerialPerspectiveEffect.frag'), shader('bruneton/precompute.glsl')
])
const original = [common, runtime, aerial].join('\n')

test('finite aerial rays use eye-space distances and retain orbital and orthographic corrections', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  assert.ok(result.includes('sourceEyeRay = rayDirection;'))
  assert.ok(result.includes('sourceEyeLength = length(viewPosition) * METER_TO_LENGTH_UNIT;'))
  assert.ok(result.includes('sourceEyeHeight = sourceCameraHeight * METER_TO_LENGTH_UNIT;'))
  assert.ok(result.includes('sourceEyeLength = max(0.0, -viewPosition.z - cameraNear) * METER_TO_LENGTH_UNIT;'))
  assert.match(result, /if \(geometricErrorCorrectionAmount > 0\.0\) \{\s*vec3 segment = positionECEF - vCameraPosition;/)
  assert.ok(result.includes('sourceEyeLength = length(segment);'))
  assert.ok(result.includes('if (sourceEyeLength > 0.0) sourceEyeRay = segment / sourceEyeLength;'))
})

test('a visible receiver below sea level cannot be clipped away or replaced by a distant sphere exit', () => {
  // Synthetic 6.21 m foreground ray, in Bruneton kilometres. At float32
  // precision the two negative heights straddle the old point_below test.
  const radius = 6360
  const height = -0.35e-3
  const d = 6.21e-3
  const mu = 0.02
  const camera = Math.fround(radius + height)
  const receiver = Math.hypot(radius + height + d * mu, d * Math.sqrt(1 - mu * mu))
  assert.ok(camera < radius && receiver < radius && Math.fround(receiver) === radius)
  const b = camera * mu
  const c = Math.fround(camera * camera) - radius * radius
  const exit = -b + Math.sqrt(b * b - c)
  assert.ok(exit > 5 * d)

  const result = stabilizeAerialHorizon(original, precompute)
  assert.doesNotMatch(result, /ClipAtBottomAtmosphere|RaySphereIntersections|camera_below|point_below/)
  assert.ok(result.includes('sourceEyeHeight * (2.0 * radius + sourceEyeHeight)'))
  assert.ok(result.includes('float lift = -delta / (radius + r);'))
  const ray = result.slice(result.indexOf('RadianceSpectrum GetSkyRadianceToPoint('),
    result.indexOf('Number horizon ='))
  assert.ok(ray.includes('Length d = sourceEyeLength;'))
  assert.ok(ray.includes('Length closest = clamp(-dot(camera, view_ray), 0.0, d);'))
  assert.ok(ray.includes('camera = sourceAtmosphereOrigin(camera, atmosphere.bottom_radius, closest);'))
  assert.ok(ray.includes('d -= max(distance_to_top_atmosphere_boundary, 0.0);'))
  assert.doesNotMatch(ray, /point - camera|camera - point/)
})

test('only the lower horizon sample is capped at the ground and the sky shader stays intact', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  assert.ok(result.includes('min(d, groundDistance)'))
  assert.match(result, /upper, mu_s, nu,\s*d, shadow_length, direct, skyT\)/)
  const start = runtime.indexOf('RadianceSpectrum GetSkyRadiance(')
  const sky = runtime.slice(start, runtime.indexOf('\n}', start) + 2)
  assert.ok(sky.length > 1000 && result.includes(sky))
})

test('a zero-length ground sample cannot halve the scattering of a long tangent ray', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  // At the tangent t starts at 0.5. With no ground coverage the long-path
  // sky weight must reach 1, while full short-path integration keeps t.
  const coverage = result.indexOf('Number groundCoverage = clamp(groundDistance / d, 0.0, 1.0);')
  const correction = result.indexOf('t += (1.0 - t) * (1.0 - groundCoverage) * (1.0 - direct.weight);')
  const transmission = result.indexOf('transmittance = mix(groundT, skyT, t);')
  const scattering = result.indexOf('return mix(ground, sky, t);')
  assert.ok(coverage >= 0 && coverage < correction && correction < transmission && transmission < scattering)
})

test('short path reuses pinned integration once and preserves the higher orders', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  assert.equal(result.match(/\bsourceFiniteScattering\(/g).length, 2) // declaration and one call
  assert.ok(result.includes('const int SAMPLE_COUNT = 50;'))
  assert.match(result, /Length dx =\s+segmentLength \/ Number\(SAMPLE_COUNT\)/)
  assert.ok(result.includes('direct.rayleigh + multiple'))
  const clamp = result.indexOf('single_mie_scattering = max(single_mie_scattering, vec3(0.0))')
  const extrapolate = result.lastIndexOf('single_mie_scattering = GetExtrapolatedSingleMieScattering(')
  assert.ok(clamp > 0 && clamp < extrapolate)
})

test('a facade cannot switch single-scattering estimators at a fixed elevation', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  const first = result.indexOf('SourceSingleScattering direct =')
  const end = result.indexOf('if (offset >= eps)', first)
  assert.ok(first > 0 && end > first)
  const sample = result.slice(first, end)
  assert.match(sample, /direct.weight = 1.0 - smoothstep\(1000.0, 2000.0, d \/ METER_TO_LENGTH_UNIT\);/)
  assert.doesNotMatch(sample, /smoothstep\([^;]*(?:offset|horizon|\bmu\b)/)
  const direct = result.indexOf('single_mie_scattering = mix(single_mie_scattering, direct.mie')
  assert.ok(direct > 0 && direct < result.lastIndexOf('single_mie_scattering = GetExtrapolatedSingleMieScattering('))
})

test('both endpoints retain the squared horizon distance even below one radial float ULP', () => {
  const result = stabilizeAerialHorizon(original, precompute)
  const radius = 6360, d = 0.010
  const sample = mu => {
    const c = Math.fround(d * (2 * radius * mu + d))
    const r = Math.fround(Math.sqrt(Math.fround(c + radius * radius)))
    return { quantized: Math.sqrt(Math.fround(r * r) - radius * radius), rho: Math.sqrt(c) }
  }
  const a = sample(0.1100), b = sample(0.1101)
  assert.ok(b.quantized - a.quantized > 0.5 && b.rho - a.rho < 0.002)
  assert.match(result, /rho2 \+ d \* \(2\.0 \* r \* mu \+ d\)/)
  for (const lookup of ['GetCombinedScattering', 'GetScattering']) {
    for (const endpoint of ['sourceOriginRho2', 'endRho2']) {
      assert.ok(result.includes(lookup + '(' + endpoint + ','))
    }
  }
  assert.equal(result.match(/GetTransmittanceToTopAtmosphereBoundary\(\s*endRho2,/g).length, 2)
  assert.ok(result.includes('Number mu_horizon = -SafeSqrt(sourceOriginRho2) / r;'))
})

test('source signature drift fails before shader compilation', () => {
  assert.throws(() => stabilizeAerialHorizon(original, ''), /missing Bruneton integrand/)
  assert.throws(() => stabilizeAerialHorizon(original + runtime, precompute), /aerial segment declaration/)
  assert.throws(() => stabilizeAerialHorizon(common + runtime, precompute), /aerial camera ray/)
})

