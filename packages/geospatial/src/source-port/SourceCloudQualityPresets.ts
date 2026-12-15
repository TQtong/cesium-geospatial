import type { CloudParameters, QualityPreset } from '../runtime/types'

/**
 * `packages/clouds/src/qualityPresets.ts` 的数值直移。
 *
 * 这里没有 Cesium 自定义质量算法；对象形状只去掉了 three 的 Vector2，
 * `mapSize` 改用等价的只读二元组，供 Cesium 资源分配器消费。
 */
export interface SourceCloudMarchSettings {
  multiScatteringOctaves: number
  accurateSunSkyLight: boolean
  accuratePhaseFunction: boolean
  maxIterationCount: number
  minStepSize: number
  maxStepSize: number
  maxRayDistance: number
  perspectiveStepScale: number
  minDensity: number
  minExtinction: number
  minTransmittance: number
  maxIterationCountToGround: number
  maxIterationCountToSun: number
  minSecondaryStepSize: number
  secondaryStepScale: number
  maxShadowLengthIterationCount: number
  minShadowLengthStepSize: number
  maxShadowLengthRayDistance: number
}

export interface SourceCloudShadowSettings {
  cascadeCount: number
  mapSize: readonly [number, number]
  maxIterationCount: number
  minStepSize: number
  maxStepSize: number
  minDensity: number
  minExtinction: number
  minTransmittance: number
}

export interface SourceCloudQualitySettings {
  resolutionScale: number
  lightShafts: boolean
  shapeDetail: boolean
  turbulence: boolean
  haze: boolean
  clouds: SourceCloudMarchSettings
  shadow: SourceCloudShadowSettings
}

const defaults: SourceCloudQualitySettings = {
  resolutionScale: 1,
  lightShafts: true,
  shapeDetail: true,
  turbulence: true,
  haze: true,
  clouds: {
    multiScatteringOctaves: 8,
    accurateSunSkyLight: true,
    accuratePhaseFunction: false,
    maxIterationCount: 500,
    minStepSize: 50,
    maxStepSize: 1000,
    maxRayDistance: 2e5,
    perspectiveStepScale: 1.01,
    minDensity: 1e-5,
    minExtinction: 1e-5,
    minTransmittance: 1e-2,
    maxIterationCountToGround: 3,
    maxIterationCountToSun: 2,
    minSecondaryStepSize: 100,
    secondaryStepScale: 2,
    maxShadowLengthIterationCount: 500,
    minShadowLengthStepSize: 50,
    maxShadowLengthRayDistance: 2e5
  },
  shadow: {
    cascadeCount: 3,
    mapSize: [512, 512],
    maxIterationCount: 50,
    minStepSize: 100,
    maxStepSize: 1000,
    minDensity: 1e-5,
    minExtinction: 1e-5,
    minTransmittance: 1e-4
  }
}

function cloneDefaults(): SourceCloudQualitySettings {
  return {
    ...defaults,
    clouds: { ...defaults.clouds },
    shadow: { ...defaults.shadow, mapSize: [...defaults.shadow.mapSize] }
  }
}

const low = cloneDefaults()
low.lightShafts = false
low.shapeDetail = false
low.turbulence = false
Object.assign(low.clouds, {
  accurateSunSkyLight: false,
  maxIterationCount: 200,
  minStepSize: 100,
  maxRayDistance: 1e5,
  minDensity: 1e-4,
  minExtinction: 1e-4,
  minTransmittance: 1e-1,
  maxIterationCountToGround: 0,
  maxIterationCountToSun: 1
})
Object.assign(low.shadow, {
  maxIterationCount: 25,
  minDensity: 1e-4,
  minExtinction: 1e-4,
  minTransmittance: 1e-2,
  cascadeCount: 2,
  mapSize: [256, 256] as const
})

const medium = cloneDefaults()
medium.lightShafts = false
medium.turbulence = false
Object.assign(medium.clouds, {
  minDensity: 1e-4,
  minExtinction: 1e-4,
  accurateSunSkyLight: false,
  maxIterationCountToSun: 2,
  maxIterationCountToGround: 1
})
Object.assign(medium.shadow, {
  minDensity: 1e-4,
  minExtinction: 1e-4,
  mapSize: [256, 256] as const
})

const ultra = cloneDefaults()
ultra.clouds.minStepSize = 10
ultra.shadow.mapSize = [1024, 1024]

export const SOURCE_CLOUD_QUALITY_PRESETS: Readonly<
  Record<QualityPreset, SourceCloudQualitySettings>
> = {
  low,
  medium,
  high: cloneDefaults(),
  ultra
}

/** Flatten the pinned CloudsEffect.qualityPreset assignments for the Cesium carrier. */
export function sourceCloudQualityParameters(preset: QualityPreset): Partial<Omit<CloudParameters, 'layers'>> {
  const source = SOURCE_CLOUD_QUALITY_PRESETS[preset]
  return {
    resolutionScale: source.resolutionScale,
    lightShafts: source.lightShafts,
    shapeDetail: source.shapeDetail,
    turbulence: source.turbulence,
    haze: source.haze,
    shadowCascadeCount: source.shadow.cascadeCount,
    shadowMapSize: source.shadow.mapSize[0],
    multiScatteringOctaves: source.clouds.multiScatteringOctaves,
    accurateSunSkyLight: source.clouds.accurateSunSkyLight,
    accuratePhaseFunction: source.clouds.accuratePhaseFunction,
    maxIterationCount: source.clouds.maxIterationCount,
    minStepSize: source.clouds.minStepSize,
    maxStepSize: source.clouds.maxStepSize,
    maxRayDistance: source.clouds.maxRayDistance,
    perspectiveStepScale: source.clouds.perspectiveStepScale,
    minDensity: source.clouds.minDensity,
    minExtinction: source.clouds.minExtinction,
    minTransmittance: source.clouds.minTransmittance,
    maxIterationCountToSun: source.clouds.maxIterationCountToSun,
    maxIterationCountToGround: source.clouds.maxIterationCountToGround,
    maxShadowLengthIterationCount: source.clouds.maxShadowLengthIterationCount,
    minShadowLengthStepSize: source.clouds.minShadowLengthStepSize,
    maxShadowLengthRayDistance: source.clouds.maxShadowLengthRayDistance,
    shadowMaxIterationCount: source.shadow.maxIterationCount,
    shadowMinStepSize: source.shadow.minStepSize,
    shadowMaxStepSize: source.shadow.maxStepSize,
    shadowMinDensity: source.shadow.minDensity,
    shadowMinExtinction: source.shadow.minExtinction,
    shadowMinTransmittance: source.shadow.minTransmittance
  }
}
