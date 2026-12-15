import type { Cartesian3, JulianDate, Viewer } from 'cesium'

import type { Texture as CesiumTexture } from '../bridge/cesium-1.133/privateExports'
import type { ComposerSampling } from '../bridge/cesium-1.133/SourceComposerTarget'
import type { SourceCloudPersistentState } from '../source-port/SourceCloudState'

export const SOURCE_COMMIT = 'b012ad06d858fc035d88aacfd73f092f93c994e4' as const
export const SUPPORTED_CESIUM_VERSION = '1.133.1' as const
export const CESIUM_EFFECTS_RUNTIME_FATAL_EVENT = 'cesium-effects-runtime-fatal' as const

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra'
export type LutSource = 'generator' | 'binary' | 'exr'
export type ToneMappingMode = 'agx' | 'reinhard' | 'cineon' | 'aces-filmic' | 'linear'
export type GBufferOutput = 'render' | 'normal' | 'pbr'

export interface ColorGradingParameters {
  enabled: boolean
  /** Relative path from the pinned Story's storybook/assets/clut directory. */
  film?: string
}

export interface LensFlareParameters {
  intensity: number
  ghostAmount: number
  haloAmount: number
}

/** Pinned three-geospatial Story/package and postprocessing 6.39.1 defaults. */
export const SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT = {
  lensFlare: {
    resolutionScale: 0.5,
    intensity: 0.005,
    thresholdLevel: 10,
    thresholdRange: 1,
    mipmapLevels: 8,
    mipmapRadius: 0.85,
    kawaseKernels: [0, 1, 1],
    ghostAmount: 0.001,
    haloAmount: 0.001,
    chromaticAberration: 10
  },
  toneMappingControls: {
    defaultMode: 'agx',
    modes: ['agx', 'reinhard', 'cineon', 'aces-filmic', 'linear'],
    exposureMin: 1,
    exposureMax: 100,
    spring: {
      mass: 1,
      damping: 20
    }
  },
  smaa: {
    preset: 'medium',
    edgeDetectionMode: 'color',
    predicationMode: 'disabled',
    edgeThreshold: 0.1,
    localContrastAdaptationFactor: 2,
    orthogonalSearchSteps: 8,
    diagonalDetection: false,
    cornerDetection: false
  },
  dither: {
    channelShift: 0.25 / 255,
    minShift: -0.5 / 255,
    maxShift: 0.5 / 255,
    temporalSeed: false
  },
  runtimeCarrier: {
    lensFlare: true,
    toneMapping: true,
    colorGradingEnabled: false,
    smaa: true,
    dither: true
  }
} as const

export interface VolumetricShapeParameters {
  target: 'shape' | 'shapeDetail'
  threshold: number
  opacity: number
  range: number
  steps: number
  scale: number
}

export interface LutViewerParameters {
  gammaCorrect: boolean
  zoom: number
  valueScaleLog10: number
}

export type DebugView =
  | 'final'
  | 'scene-hdr'
  | 'normal'
  | 'distance'
  | 'albedo'
  | 'emissive'
  | 'source-directional-shadow'
  | 'lighting-mask'
  | 'transmittance'
  | 'scattering'
  | 'irradiance'
  | 'single-mie'
  | 'higher-order'
  | 'stars'
  | 'environment-map'
  | 'local-weather'
  | 'cloud-shape'
  | 'cloud-shape-detail'
  | 'cloud-turbulence'
  | 'cloud-shadow'
  | 'cloud-color'
  | 'cloud-depth'
  | 'cloud-velocity'
  | 'cloud-history'
  | 'cloud-shadow-length'
  | 'lens'
  | 'smaa-edges'
  | 'smaa-weights'
  | 'ray-direction'
  | 'sky-transmittance'
  | 'sky-radiance'

export interface AtmosphereParameters {
  enabled: boolean
  /** Source Story switch between Aerial post lighting and SunLight/SkyLight. */
  lightingMode: 'post-process' | 'light-source'
  /** Source LightingMask Story's scene.environment switch. */
  environmentMapEnabled: boolean
  correctAltitude: boolean
  correctGeometricError: boolean
  /** Source EffectComposer `enableNormalPass` / Aerial `HAS_NORMALS`. */
  normals: boolean
  transmittance: boolean
  inscatter: boolean
  sun: boolean
  moon: boolean
  stars: boolean
  starPointSize: number
  starIntensity: number
  starsBackground: boolean
  sunLight: boolean
  skyLight: boolean
  lightingMaskEnabled: boolean
  lightingMaskInverted: boolean
  lightingMaskDebug: boolean
  exposure: number
  albedoScale: number
  groundAlbedo: [number, number, number]
}

export interface CloudLayerParameters {
  channel: 'r' | 'g' | 'b' | 'a'
  altitude: number
  height: number
  densityScale: number
  shapeAmount: number
  shapeDetailAmount: number
  weatherExponent: number
  shapeAlteringBias: number
  coverageFilterWidth: number
  shadow: boolean
  densityProfile: {
    /** Source DensityProfile.copy writes all four fields; this is not a partial object. */
    expTerm: number
    exponent: number
    linearTerm: number
    constantTerm: number
  }
}

export interface CloudParameters {
  enabled: boolean
  coverage: number
  resolutionScale: number
  temporalUpscale: boolean
  lightShafts: boolean
  shapeDetail: boolean
  turbulence: boolean
  haze: boolean
  localWeatherVelocity: [number, number]
  shapeVelocity: [number, number, number]
  shapeDetailVelocity: [number, number, number]
  scatteringCoefficient: number
  absorptionCoefficient: number
  scatterAnisotropy1: number
  scatterAnisotropy2: number
  scatterAnisotropyMix: number
  skyLightScale: number
  groundBounceScale: number
  powderScale: number
  powderExponent: number
  localWeatherRepeat: number
  localWeatherOffset: [number, number]
  shapeRepeat: number
  shapeOffset: [number, number, number]
  shapeDetailRepeat: number
  shapeDetailOffset: [number, number, number]
  turbulenceRepeat: number
  turbulenceDisplacement: number
  shadowCascadeCount: number
  shadowMapSize: number
  shadowSplitMode: 'practical' | 'uniform' | 'logarithmic'
  shadowSplitLambda: number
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
  maxIterationCountToSun: number
  maxIterationCountToGround: number
  maxShadowLengthIterationCount: number
  minShadowLengthStepSize: number
  maxShadowLengthRayDistance: number
  hazeDensityScale: number
  hazeExponent: number
  hazeScatteringCoefficient: number
  hazeAbsorptionCoefficient: number
  shadowTemporalPass: boolean
  shadowTemporalJitter: boolean
  shadowMaxIterationCount: number
  shadowMinStepSize: number
  shadowMaxStepSize: number
  shadowMinDensity: number
  shadowMinExtinction: number
  shadowMinTransmittance: number
  shadowOpticalDepthTailScale: number
  debugShowSampleCount: boolean
  debugMarchIntervals: boolean
  debugShowFrontDepth: boolean
  debugShowShadowMap: boolean
  debugShowCascades: boolean
  debugShowUv: boolean
  debugShowShadowLength: boolean
  debugShowVelocity: boolean
  layers: CloudLayerParameters[]
}

export interface CelestialTime {
  utc: Date | JulianDate
  animate?: boolean
  /** Celestial seconds per elapsed second; convert source Date millisecond factors before binding. */
  timeScale?: number
  /** Source Timer modulo period, in seconds. */
  loopSeconds?: number
}

export interface GeospatialAssetOptions {
  /** Directory containing atmosphere/, clouds/, demos/ and postprocess/. Defaults to the project site. */
  assetBaseUrl?: string
  /** Alternate URL of the SHA-256 pinned STBN file for volumetric clouds. */
  stbnUrl?: string
  /** User-supplied Hald collection directory containing index.json and licensed film PNGs. */
  clutBaseUrl?: string
}

export interface GeospatialEnvironmentOptions extends GeospatialAssetOptions {
  caseId: string
  /** Cesium owner lifetime, including initialization; not a source rendering parameter. */
  signal?: AbortSignal
  atmosphere?: Partial<AtmosphereParameters>
  clouds?: Partial<Omit<CloudParameters, 'layers'>> & {
    layers?: Partial<CloudLayerParameters>[]
    /** Source r3f `<Clouds disableDefaultLayers>` carrier flag. */
    disableDefaultLayers?: boolean
  }
  celestialTime?: CelestialTime
  /** Source preset baseline, applied before explicit clouds fields during construction. */
  qualityPreset?: QualityPreset
  debugView?: DebugView
  lutSource?: LutSource
  lensFlare?: boolean
  lensFlareParameters?: Partial<LensFlareParameters>
  toneMappingMode?: ToneMappingMode
  colorGrading?: Partial<ColorGradingParameters>
  environmentHdri?: 'wooden-lounge'
  /** Pinned Story's local/ECEF frame origin, used by source cubemap cameras. */
  environmentOrigin?: [number, number, number]
  gbufferOutput?: GBufferOutput
  gbufferDepth?: boolean
  toneMapping?: boolean
  smaa?: boolean
  dither?: boolean
  strict?: boolean
}

export interface CapabilityReport {
  supported: boolean
  cesiumVersion: string
  webgl2: boolean
  depthTexture: boolean
  mrt: boolean
  maxDrawBuffers: number
  floatTexture: boolean
  halfFloatTexture: boolean
  floatLinear: boolean
  halfFloatLinear: boolean
  colorBufferFloat: boolean
  texture3D: boolean
  max3DTextureSize: number
  maxTextureImageUnits: number
  maxCombinedTextureImageUnits: number
  renderer: string
  failures: string[]
}

export interface RuntimeDiagnostics {
  caseId: string
  ready: boolean
  frameNumber: number
  historyValid: boolean
  debugView: DebugView
  /** Actual selectable diagnostic outputs of the last completed graph. */
  availableDebugViews?: DebugView[]
  /** Explicit exit from an unavailable raw diagnostic, not a render failure. */
  debugViewWarning?: string
  capabilityReport: CapabilityReport
  passNames: string[]
  /** Source request, driver-reported attachment samples, and successful resolves. */
  multisampling?: Record<string, ComposerSampling | undefined>
  unsupportedCommands: string[]
  /** Failed top-level cleanup owners, not exception text or a GPU leak counter. */
  cleanupFailures: string[]
  fatalError?: string
  lutValidation: Record<
    string,
    {
      normalizedRmse: number
      maxAbsoluteError: number
      actualMinimum: number
      actualMaximum: number
      actualMean: number
      maxErrorIndex: number
      expectedAtMaxError: number
      actualAtMaxError: number
    }
  >
  /** Actual published input; absent while Vanilla's generator is still initializing. */
  lutSource?: LutSource
  /** Requested selection and actual published LUT identity are distinct while loading. */
  colorGrading?: { enabled: boolean; requestedFilm?: string; publishedFilm?: string; lutSize?: number }
}

export interface GeospatialEnvironmentRuntime {
  readonly ready: Promise<void>
  readonly viewer: Viewer
  readonly diagnostics: RuntimeDiagnostics
  /** CPU-only source state. Never carries a Scene, GPU resource or history image. */
  captureRecoveryState(): GeospatialRecoveryState
  restoreRecoveryState(state: GeospatialRecoveryState): Promise<void>
  setAtmosphereParameters(parameters: Partial<AtmosphereParameters>): void
  setCloudParameters(parameters: Partial<Omit<CloudParameters, 'layers'>>): void
  setCloudLayers(layers: Partial<CloudLayerParameters>[]): void
  setCelestialTime(time: CelestialTime): void
  setQualityPreset(preset: QualityPreset): void
  setDebugView(view: DebugView): void
  setLutSource(source: LutSource): void
  setLutViewerParameters(parameters: Partial<LutViewerParameters>): void
  setLutPreviewExr(enabled: boolean): Promise<void>
  saveLut(format: 'binary' | 'exr'): Promise<void>
  setLensFlareEnabled(enabled: boolean): void
  setToneMappingMode(mode: ToneMappingMode): void
  setEnvironmentOrigin(origin: Cartesian3): void
  setColorGrading(parameters: Partial<ColorGradingParameters>): Promise<void>
  setGBufferView(output: GBufferOutput, depth: boolean): void
  setVolumetricShapeParameters(parameters: Partial<VolumetricShapeParameters>): void
  setProceduralCloudViewerGamma(enabled: boolean): void
  saveProceduralCloudTexture(): Promise<void>
  resetTemporalHistory(): void
  getPassTexture(name: string): CesiumTexture | undefined
  destroy(): void
}

export interface GeospatialRecoveryFrameState {
  celestialTimeOrigin: JulianDate
  cloudOffsets: Pick<CloudParameters, 'localWeatherOffset' | 'shapeOffset' | 'shapeDetailOffset'>
  cloudSource?: SourceCloudPersistentState
}

export interface GeospatialRecoveryState {
  options: Omit<GeospatialEnvironmentOptions, 'signal'>
  lutViewer: LutViewerParameters
  lutPreviewExr: boolean
  volumetricShape?: Partial<VolumetricShapeParameters>
  proceduralGamma?: boolean
  frame?: GeospatialRecoveryFrameState
}

export const DEFAULT_ATMOSPHERE: AtmosphereParameters = {
  enabled: true,
  lightingMode: 'post-process',
  environmentMapEnabled: false,
  correctAltitude: true,
  correctGeometricError: true,
  normals: true,
  transmittance: true,
  inscatter: true,
  sun: true,
  moon: true,
  stars: true,
  starPointSize: 1,
  starIntensity: 1,
  starsBackground: true,
  sunLight: true,
  skyLight: true,
  lightingMaskEnabled: true,
  lightingMaskInverted: false,
  lightingMaskDebug: false,
  exposure: 10,
  albedoScale: 1,
  groundAlbedo: [0, 0, 0]
}

const DEFAULT_DENSITY_PROFILE = {
  expTerm: 0,
  exponent: 0,
  linearTerm: 0.75,
  constantTerm: 0.25
}

export const DEFAULT_CLOUD_LAYERS: CloudLayerParameters[] = [
  {
    channel: 'r',
    altitude: 750,
    height: 650,
    densityScale: 0.2,
    shapeAmount: 1,
    shapeDetailAmount: 1,
    weatherExponent: 1,
    shapeAlteringBias: 0.35,
    coverageFilterWidth: 0.6,
    shadow: true,
    densityProfile: { ...DEFAULT_DENSITY_PROFILE }
  },
  {
    channel: 'g',
    altitude: 1000,
    height: 1200,
    densityScale: 0.2,
    shapeAmount: 1,
    shapeDetailAmount: 1,
    weatherExponent: 1,
    shapeAlteringBias: 0.35,
    coverageFilterWidth: 0.6,
    shadow: true,
    densityProfile: { ...DEFAULT_DENSITY_PROFILE }
  },
  {
    channel: 'b',
    altitude: 7500,
    height: 500,
    densityScale: 0.003,
    shapeAmount: 0.4,
    shapeDetailAmount: 0,
    weatherExponent: 1,
    shapeAlteringBias: 0.35,
    coverageFilterWidth: 0.5,
    shadow: false,
    densityProfile: { ...DEFAULT_DENSITY_PROFILE }
  },
  {
    channel: 'a',
    altitude: 0,
    height: 0,
    densityScale: 0.2,
    shapeAmount: 1,
    shapeDetailAmount: 1,
    weatherExponent: 1,
    shapeAlteringBias: 0.35,
    coverageFilterWidth: 0.6,
    shadow: false,
    densityProfile: { ...DEFAULT_DENSITY_PROFILE }
  }
]

export const DEFAULT_CLOUDS: CloudParameters = {
  enabled: false,
  coverage: 0.3,
  resolutionScale: 1,
  temporalUpscale: true,
  lightShafts: true,
  shapeDetail: true,
  turbulence: true,
  haze: true,
  localWeatherVelocity: [0, 0],
  shapeVelocity: [0, 0, 0],
  shapeDetailVelocity: [0, 0, 0],
  scatteringCoefficient: 1,
  absorptionCoefficient: 0,
  scatterAnisotropy1: 0.7,
  scatterAnisotropy2: -0.2,
  scatterAnisotropyMix: 0.5,
  skyLightScale: 1,
  groundBounceScale: 1,
  powderScale: 0.8,
  powderExponent: 150,
  localWeatherRepeat: 100,
  localWeatherOffset: [0, 0],
  shapeRepeat: 0.0003,
  shapeOffset: [0, 0, 0],
  shapeDetailRepeat: 0.006,
  shapeDetailOffset: [0, 0, 0],
  turbulenceRepeat: 20,
  turbulenceDisplacement: 350,
  shadowCascadeCount: 3,
  shadowMapSize: 512,
  shadowSplitMode: 'practical',
  // CloudsEffect overrides CascadedShadowMaps' class fallback (0.5) with 0.6.
  shadowSplitLambda: 0.6,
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
  maxIterationCountToSun: 2,
  maxIterationCountToGround: 3,
  maxShadowLengthIterationCount: 500,
  minShadowLengthStepSize: 50,
  maxShadowLengthRayDistance: 2e5,
  hazeDensityScale: 3e-5,
  hazeExponent: 1e-3,
  hazeScatteringCoefficient: 0.9,
  hazeAbsorptionCoefficient: 0.5,
  shadowTemporalPass: true,
  shadowTemporalJitter: true,
  shadowMaxIterationCount: 50,
  shadowMinStepSize: 100,
  shadowMaxStepSize: 1000,
  shadowMinDensity: 1e-5,
  shadowMinExtinction: 1e-5,
  shadowMinTransmittance: 1e-4,
  shadowOpticalDepthTailScale: 2,
  debugShowSampleCount: false,
  debugMarchIntervals: false,
  debugShowFrontDepth: false,
  debugShowShadowMap: false,
  debugShowCascades: false,
  debugShowUv: false,
  debugShowShadowLength: false,
  debugShowVelocity: false,
  layers: DEFAULT_CLOUD_LAYERS.map((layer) => ({
    ...layer,
    densityProfile: { ...layer.densityProfile }
  }))
}

const SOURCE_CLOUD_LAYER_PARAMETER_KEYS = [
  'channel', 'altitude', 'height', 'densityScale', 'shapeAmount',
  'shapeDetailAmount', 'weatherExponent', 'shapeAlteringBias',
  'coverageFilterWidth', 'shadow', 'densityProfile'
] as const

/**
 * b012ad06 CloudLayer.ts::applyOptions + DensityProfile.ts::copy.
 * The class-instance test is replaced by its sole profile field's key because
 * Cesium settings carry plain owned records. Keep null skips and full copy.
 */
export function applySourceCloudLayerParameters(
  target: CloudLayerParameters,
  parameters?: Partial<CloudLayerParameters>
): void {
  if (parameters == null) return
  for (const key of SOURCE_CLOUD_LAYER_PARAMETER_KEYS) {
    const value = parameters[key]
    if (value == null) continue
    if (key === 'densityProfile') {
      const profile = value as CloudLayerParameters['densityProfile']
      target.densityProfile.expTerm = profile.expTerm
      target.densityProfile.exponent = profile.exponent
      target.densityProfile.linearTerm = profile.linearTerm
      target.densityProfile.constantTerm = profile.constantTerm
    } else {
      ;(target as any)[key] = value
    }
  }
}

/**
 * Resolve a scenario's partial cloud settings exactly as the runtime does,
 * while keeping every mutable source vector/layer owned by the caller.
 */
export function resolveCloudParameters(
  source: GeospatialEnvironmentOptions['clouds'] = {}
): CloudParameters {
  const { disableDefaultLayers = false, ...parameters } = source
  const localWeatherVelocity = parameters.localWeatherVelocity ?? DEFAULT_CLOUDS.localWeatherVelocity
  const shapeVelocity = parameters.shapeVelocity ?? DEFAULT_CLOUDS.shapeVelocity
  const shapeDetailVelocity = parameters.shapeDetailVelocity ?? DEFAULT_CLOUDS.shapeDetailVelocity
  const localWeatherOffset = parameters.localWeatherOffset ?? DEFAULT_CLOUDS.localWeatherOffset
  const shapeOffset = parameters.shapeOffset ?? DEFAULT_CLOUDS.shapeOffset
  const shapeDetailOffset = parameters.shapeDetailOffset ?? DEFAULT_CLOUDS.shapeDetailOffset
  const sourceLayerDefault: CloudLayerParameters = {
    channel: 'r',
    altitude: 0,
    height: 0,
    densityScale: 0.2,
    shapeAmount: 1,
    shapeDetailAmount: 1,
    weatherExponent: 1,
    shapeAlteringBias: 0.35,
    coverageFilterWidth: 0.6,
    shadow: false,
    densityProfile: { ...DEFAULT_DENSITY_PROFILE }
  }
  const layerDefaults = disableDefaultLayers
    ? Array.from({ length: 4 }, () => sourceLayerDefault)
    : DEFAULT_CLOUDS.layers
  const layers = layerDefaults.map((layer, index) => {
    const target = { ...layer, densityProfile: { ...layer.densityProfile } }
    applySourceCloudLayerParameters(target, parameters.layers?.[index])
    return target
  })
  return {
    ...DEFAULT_CLOUDS,
    ...parameters,
    localWeatherVelocity: [localWeatherVelocity[0], localWeatherVelocity[1]],
    shapeVelocity: [shapeVelocity[0], shapeVelocity[1], shapeVelocity[2]],
    shapeDetailVelocity: [shapeDetailVelocity[0], shapeDetailVelocity[1], shapeDetailVelocity[2]],
    localWeatherOffset: [localWeatherOffset[0], localWeatherOffset[1]],
    shapeOffset: [shapeOffset[0], shapeOffset[1], shapeOffset[2]],
    shapeDetailOffset: [
      shapeDetailOffset[0],
      shapeDetailOffset[1],
      shapeDetailOffset[2]
    ],
    layers
  }
}
