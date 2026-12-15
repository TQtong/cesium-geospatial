import { Cartesian3, Cartesian4 } from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import type { UniformValue } from '../framegraph/FullscreenPass'

/** Exact `AtmosphereParameters.DEFAULT` and `constants.ts` inputs at the pinned source commit. */
export const SOURCE_ATMOSPHERE_PARAMETER_SNAPSHOT = {
  meterToLengthUnit: 1 / 1000,
  luminanceCoefficients: [0.2126, 0.7152, 0.0722],
  solarIrradiance: [1.474, 1.8504, 1.91198],
  sunAngularRadius: 0.004675,
  bottomRadius: 6360000,
  topRadius: 6420000,
  rayleighDensity: [
    { width: 0, expTerm: 0, expScale: 0, linearTerm: 0, constantTerm: 0 },
    { width: 0, expTerm: 1, expScale: -0.125, linearTerm: 0, constantTerm: 0 }
  ],
  rayleighScattering: [0.005802, 0.013558, 0.0331],
  mieDensity: [
    { width: 0, expTerm: 0, expScale: 0, linearTerm: 0, constantTerm: 0 },
    { width: 0, expTerm: 1, expScale: -0.833333, linearTerm: 0, constantTerm: 0 }
  ],
  mieScattering: [0.003996, 0.003996, 0.003996],
  mieExtinction: [0.00444, 0.00444, 0.00444],
  miePhaseFunctionG: 0.8,
  absorptionDensity: [
    { width: 25, expTerm: 0, expScale: 0, linearTerm: 1 / 15, constantTerm: -2 / 3 },
    { width: 0, expTerm: 0, expScale: 0, linearTerm: -1 / 15, constantTerm: 8 / 3 }
  ],
  absorptionExtinction: [0.00065, 0.001881, 0.000085],
  groundAlbedo: [0.1, 0.1, 0.1],
  muSMinZenithAngleDegrees: 120,
  sunRadianceToLuminance: [98242.786222, 69954.398112, 66475.012354],
  skyRadianceToLuminance: [114974.916437, 71305.954816, 65310.548555]
} as const

type SourceVector3 = readonly [number, number, number]
interface SourceDensityLayer {
  readonly width: number
  readonly expTerm: number
  readonly expScale: number
  readonly linearTerm: number
}

function toCartesian3(value: SourceVector3): Cartesian3 {
  return new Cartesian3(value[0], value[1], value[2])
}

function toDensityLayerVector(value: SourceDensityLayer): Cartesian4 {
  return new Cartesian4(value.width, value.expTerm, value.expScale, value.linearTerm)
}

const source = SOURCE_ATMOSPHERE_PARAMETER_SNAPSHOT
const solarIrradiance = toCartesian3(source.solarIrradiance)
const rayleighScattering = toCartesian3(source.rayleighScattering)
const mieScattering = toCartesian3(source.mieScattering)
const mieExtinction = toCartesian3(source.mieExtinction)
const absorptionExtinction = toCartesian3(source.absorptionExtinction)
const sunLuminance = toCartesian3(source.sunRadianceToLuminance)
const skyLuminance = toCartesian3(source.skyRadianceToLuminance)
const relativeDivisor =
  source.luminanceCoefficients[0] * sunLuminance.x +
  source.luminanceCoefficients[1] * sunLuminance.y +
  source.luminanceCoefficients[2] * sunLuminance.z
const sunRelativeLuminance = Cartesian3.divideByScalar(
  sunLuminance,
  relativeDivisor,
  new Cartesian3()
)
const skyRelativeLuminance = Cartesian3.divideByScalar(
  skyLuminance,
  relativeDivisor,
  new Cartesian3()
)
const atmosphereGroundAlbedo = toCartesian3(source.groundAlbedo)

/** `AtmosphereParameters.DEFAULT.toUniform()` 的 Cesium 扁平 uniformMap 直移。 */
export function createSourceAtmosphereUniforms(
  assets: AssetStore
): Record<string, UniformValue> {
  return {
    ...createSourceAtmosphereParameterUniforms(),
    SUN_SPECTRAL_RADIANCE_TO_LUMINANCE: sunRelativeLuminance,
    SKY_SPECTRAL_RADIANCE_TO_LUMINANCE: skyRelativeLuminance,
    transmittance_texture: () => assets.get('transmittance'),
    scattering_texture: () => assets.get('scattering'),
    irradiance_texture: () => assets.get('irradiance'),
    // ANGLE can retain the sampler parameter even though the source COMBINED
    // branch never samples it. Bind an existing 3D texture, not a fifth LUT.
    single_mie_scattering_texture: () => assets.get(assets.combinedScattering ? 'scattering' : 'single-mie'),
    higher_order_scattering_texture: () => assets.get('higher-order')
  }
}

/** Exact `AtmosphereParameters.DEFAULT.toUniform()` fields used by GPU precompute. */
export function createSourceAtmosphereParameterUniforms(): Record<string, UniformValue> {
  const uniforms: Record<string, UniformValue> = {
    cesiumAtmosphereSolarIrradiance: solarIrradiance,
    cesiumAtmosphereSunAngularRadius: source.sunAngularRadius,
    cesiumAtmosphereBottomRadius: source.bottomRadius * source.meterToLengthUnit,
    cesiumAtmosphereTopRadius: source.topRadius * source.meterToLengthUnit,
    cesiumAtmosphereRayleighScattering: rayleighScattering,
    cesiumAtmosphereMieScattering: mieScattering,
    cesiumAtmosphereMieExtinction: mieExtinction,
    cesiumAtmosphereMiePhaseFunctionG: source.miePhaseFunctionG,
    cesiumAtmosphereAbsorptionExtinction: absorptionExtinction,
    // AtmosphereParameters.DEFAULT.groundAlbedo. This is the Bruneton
    // precomputation parameter, not SkyMaterial's independently configurable
    // visible-ground albedo.
    cesiumAtmosphereGroundAlbedo: atmosphereGroundAlbedo,
    cesiumAtmosphereMuSMin: Math.cos(
      (source.muSMinZenithAngleDegrees * Math.PI) / 180
    ),
    cesiumAtmosphereRayleighLayer0: toDensityLayerVector(source.rayleighDensity[0]),
    cesiumAtmosphereRayleighLayer0Constant: source.rayleighDensity[0].constantTerm,
    cesiumAtmosphereRayleighLayer1: toDensityLayerVector(source.rayleighDensity[1]),
    cesiumAtmosphereRayleighLayer1Constant: source.rayleighDensity[1].constantTerm,
    cesiumAtmosphereMieLayer0: toDensityLayerVector(source.mieDensity[0]),
    cesiumAtmosphereMieLayer0Constant: source.mieDensity[0].constantTerm,
    cesiumAtmosphereMieLayer1: toDensityLayerVector(source.mieDensity[1]),
    cesiumAtmosphereMieLayer1Constant: source.mieDensity[1].constantTerm,
    cesiumAtmosphereAbsorptionLayer0: toDensityLayerVector(source.absorptionDensity[0]),
    cesiumAtmosphereAbsorptionLayer0Constant: source.absorptionDensity[0].constantTerm,
    cesiumAtmosphereAbsorptionLayer1: toDensityLayerVector(source.absorptionDensity[1]),
    cesiumAtmosphereAbsorptionLayer1Constant: source.absorptionDensity[1].constantTerm
  }
  return uniforms
}
