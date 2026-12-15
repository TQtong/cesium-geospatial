import { Cartesian2, Cartesian3, Cartesian4, Ellipsoid, Matrix3, Matrix4, PixelFormat } from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import {
  Texture2DArray,
  getCesiumUniformState,
  getCesiumUniformCameraPosition,
  type CesiumPrivateContext,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import { MrtFullscreenPass } from '../framegraph/MrtFullscreenPass'
import type { CloudParameters, QualityPreset } from '../runtime/types'
import { createSourceAtmosphereUniforms } from '../source-port/SourceAtmosphereUniforms'
import { SOURCE_CLOUD_QUALITY_PRESETS } from '../source-port/SourceCloudQualityPresets'
import type { SourceCloudOffsets } from '../source-port/SourceCloudMotion'
import { packSourceCloudIntervalHeights } from '../source-port/SourceCloudIntervals'
import { updateSourceCloudAltitude } from '../source-port/SourceCloudAltitude'
import {
  createSourceCloudLayerBounds,
  updateSourceCloudLayerBounds,
  updateSourceCloudMaterialDefines,
  type SourceCloudMaterialDefines,
  type SourceCloudPersistentState
} from '../source-port/SourceCloudState'
import { SourceCascadedShadowMaps, type SourceShadowCamera } from '../source-port/SourceCascadedShadowMaps'
import {
  createSourceCloudMainShader,
  createSourceCloudMainVertexShader,
  createSourceCloudResolveShader,
  createSourceCloudResolveVertexShader,
  createSourceCloudShadowResolveShader,
  createSourceCloudShadowShader,
  createSourceCloudShadowVertexShader,
  createSourceCloudShadowResolveVertexShader
} from '../source-port/SourceCloudShaders'

const BAYER_INDICES = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const
const BAYER_OFFSETS = BAYER_INDICES.map((_value, frame) => {
  const index = BAYER_INDICES.indexOf(frame as (typeof BAYER_INDICES)[number])
  return new Cartesian2(((index % 4) + 0.5) / 4, (Math.floor(index / 4) + 0.5) / 4)
})

export interface CloudPipelineFrame {
  width: number
  height: number
  sceneDepth: CesiumTexture
  sunDirection: Cartesian3
  offsets: SourceCloudOffsets
  frameNumber: number
  qualityPreset: QualityPreset
  correctAltitude: boolean
  /** Source CSM world frame; omitted for the ECEF-world Stories. */
  worldToECEF?: Matrix4
}

export interface CloudPipelineOutput {
  currentColor: CesiumTexture
  currentAuxiliary: CesiumTexture
  currentShadowLength?: CesiumTexture
  color: CesiumTexture
  shadowLength?: CesiumTexture
  shadows: readonly CesiumTexture[]
  historyValid: boolean
}

export class CloudPipeline {
  readonly passNames = [
    'cloud-shadow-0',
    'cloud-shadow-1',
    'cloud-shadow-2',
    'cloud-shadow-3',
    'cloud-raymarch-color',
    'cloud-raymarch-aux',
    'cloud-raymarch-shadow-length',
    'cloud-history-color',
    'cloud-history-shadow-length'
  ]

  private readonly context: CesiumPrivateContext
  private readonly assets: AssetStore
  private readonly clouds: CloudParameters
  private readonly shadowCurrentPasses: MrtFullscreenPass[]
  private readonly shadowResolvePasses: [FullscreenPass[], FullscreenPass[]]
  private readonly raymarch: MrtFullscreenPass
  private readonly temporal: [MrtFullscreenPass, MrtFullscreenPass]
  private readonly previousViewProjection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly previousProjection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly previousView = Matrix4.clone(Matrix4.IDENTITY)
  private readonly inverseProjection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly reprojection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly viewReprojection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly identity = Matrix4.clone(Matrix4.IDENTITY)
  private readonly cameraPosition = new Cartesian3()
  private readonly altitudeCorrection = new Cartesian3()
  private correctAltitude = true
  private readonly surfaceNormal = new Cartesian3()
  private readonly resolution = new Cartesian2(1, 1)
  private readonly targetUvScale = new Cartesian2(1, 1)
  private readonly temporalJitter = new Cartesian2()
  private readonly resolveJitterOffset = new Cartesian2()
  private readonly shadowTexelSize = new Cartesian2(1 / 512, 1 / 512)
  private readonly localWeatherRepeat = new Cartesian2(100, 100)
  private readonly shapeRepeat = new Cartesian3(0.0003, 0.0003, 0.0003)
  private readonly shapeOffset = new Cartesian3()
  private readonly shapeDetailRepeat = new Cartesian3(0.006, 0.006, 0.006)
  private readonly shapeDetailOffset = new Cartesian3()
  private readonly turbulenceRepeat = new Cartesian2(20, 20)
  private readonly currentTexelSize = new Cartesian2(1, 1)
  private readonly layerAltitude = new Cartesian4()
  private readonly layerHeight = new Cartesian4()
  private readonly layerMaxHeight = new Cartesian4()
  private readonly layerDensity = new Cartesian4()
  private readonly layerShape = new Cartesian4()
  private readonly layerDetail = new Cartesian4()
  private readonly layerWeatherExponent = new Cartesian4()
  private readonly layerBias = new Cartesian4()
  private readonly layerFilterWidth = new Cartesian4()
  private readonly layerShadow = new Cartesian4()
  private readonly densityExpTerms = new Cartesian4()
  private readonly densityExponents = new Cartesian4()
  private readonly densityLinearTerms = new Cartesian4()
  private readonly densityConstantTerms = new Cartesian4()
  private readonly minIntervalHeights = new Cartesian3()
  private readonly maxIntervalHeights = new Cartesian3()
  private readonly shadowIntervals = [
    new Cartesian2(),
    new Cartesian2(),
    new Cartesian2(),
    new Cartesian2()
  ]
  private readonly shadowMatrices = [
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY)
  ]
  private readonly inverseShadowMatrices = [
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY)
  ]
  private readonly previousShadowMatrices = [
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY),
    Matrix4.clone(Matrix4.IDENTITY)
  ]
  private readonly previousSourceShadowMatrices = Array.from({ length: 4 }, () => Matrix4.clone(Matrix4.IDENTITY))
  private readonly worldToECEF = Matrix4.clone(Matrix4.IDENTITY)
  private readonly ecefToWorld = Matrix4.clone(Matrix4.IDENTITY)
  private readonly ecefToWorldRotation = new Matrix3()
  private readonly sourceCamera: SourceShadowCamera = {
    near: 0.1, far: 1000, isOrthographicCamera: false,
    projectionMatrixInverse: Matrix4.clone(Matrix4.IDENTITY),
    matrixWorld: Matrix4.clone(Matrix4.IDENTITY)
  }
  private readonly sourceShadowMaps = new SourceCascadedShadowMaps(4, [512, 512])
  private readonly sourceSunDirection = new Cartesian3()
  private sceneDepth?: CesiumTexture
  private shadowArray?: Texture2DArray
  private shadowArraySize = 0
  private shadowArrayLayers = 0
  private shadowHistoryRead?: readonly CesiumTexture[]
  private shadowHistoryIndex: 0 | 1 = 0
  private shadowFar = 1
  private sunDirection = new Cartesian3(1, 0, 0)
  private weatherOffset = new Cartesian2()
  private cameraNear = 1
  private cameraFar = 1e8
  private cameraHeight = 0
  private readonly layerBounds = createSourceCloudLayerBounds()
  private readonly sourceMaterialDefines: SourceCloudMaterialDefines = {}
  private frameNumber = 0
  private qualityPreset: QualityPreset = 'high'
  private raymarchWidth = 1
  private raymarchHeight = 1
  private historyRead?: readonly CesiumTexture[]
  private historyIndex: 0 | 1 = 0
  private historyValid = false
  private reprojectionValid = false
  private outputWidth = 0
  private outputHeight = 0
  private baseWidth = 0
  private baseHeight = 0
  private resolutionScale?: number
  private compiledVariant = ''
  private compiledTemporalUpscale?: boolean
  private compiledCloudHistoryLayout = ''
  private compiledShadowHistoryLayout = ''
  private destroyed = false

  constructor(
    context: CesiumPrivateContext,
    assets: AssetStore,
    clouds: CloudParameters,
    private readonly options: { shadowMaxFar?: number | null; shadowFarScale?: number; projectedSceneDepth?: boolean } = {}
  ) {
    this.context = context
    this.assets = assets
    this.clouds = clouds
    this.sourceShadowMaps.maxFar = options.shadowMaxFar ?? null
    this.sourceShadowMaps.farScale = options.shadowFarScale ?? 1
    const sourceHigh = SOURCE_CLOUD_QUALITY_PRESETS.high
    this.shadowCurrentPasses = [0, 1, 2, 3].map((cascade) =>
      new MrtFullscreenPass({
        name: `cloud-shadow-current-${cascade}`,
        vertexShader: createSourceCloudShadowVertexShader(),
        fragmentShader: createSourceCloudShadowShader({
          localWeatherChannels: this.localWeatherChannels(),
          shapeDetail: sourceHigh.shapeDetail,
          turbulence: sourceHigh.turbulence,
          temporalPass: clouds.shadowTemporalPass,
          temporalJitter: clouds.shadowTemporalJitter,
          debugMarchIntervals: clouds.debugMarchIntervals
        }),
        attachments: 2,
        uniforms: {
          sourceCascadeIndex: () => cascade,
          inverseShadowMatrices: () => [this.inverseShadowMatrices[cascade]],
          reprojectionMatrices: () => [this.previousShadowMatrices[cascade]],
          resolution: () => this.resolution,
          frame: () => this.frameNumber,
          stbnTexture: () => assets.get('stbn'),
          maxIterationCount: () => this.clouds.shadowMaxIterationCount,
          minStepSize: () => this.clouds.shadowMinStepSize,
          maxStepSize: () => this.clouds.shadowMaxStepSize,
          minDensity: () => this.clouds.shadowMinDensity,
          minExtinction: () => this.clouds.shadowMinExtinction,
          minTransmittance: () => this.clouds.shadowMinTransmittance,
          opticalDepthTailScale: () => this.clouds.shadowOpticalDepthTailScale,
          ...this.createSourceCloudMediumUniforms()
        }
      })
    )

    const sourceShadowResolve = createSourceCloudShadowResolveShader()
    const createShadowResolveSet = (bufferIndex: 0 | 1): FullscreenPass[] =>
      [0, 1, 2, 3].map((cascade) =>
        new FullscreenPass({
          name: `cloud-shadow-resolve-${bufferIndex}-${cascade}`,
          vertexShader: createSourceCloudShadowResolveVertexShader(),
          fragmentShader: sourceShadowResolve,
          uniforms: {
            inputBuffer: () => this.shadowCurrentPasses[cascade].outputTextures[0],
            inputDepthVelocityBuffer: () => this.shadowCurrentPasses[cascade].outputTextures[1],
            historyBuffer: () => this.shadowHistoryRead?.[cascade],
            texelSize: () => this.shadowTexelSize,
            varianceGamma: 1,
            temporalAlpha: 0.01
          }
        })
      )
    this.shadowResolvePasses = [createShadowResolveSet(0), createShadowResolveSet(1)]

    this.raymarch = new MrtFullscreenPass({
      name: 'cloud-raymarch',
      vertexShader: createSourceCloudMainVertexShader(),
      fragmentShader: createSourceCloudMainShader({
        combinedScattering: assets.combinedScattering,
        projectedSceneDepth: options.projectedSceneDepth,
        cascadeCount: sourceHigh.shadow.cascadeCount,
        localWeatherChannels: this.localWeatherChannels(),
        shapeDetail: sourceHigh.shapeDetail,
        turbulence: sourceHigh.turbulence,
        shadowLength: clouds.lightShafts,
        haze: sourceHigh.haze,
        accurateSunSkyLight: sourceHigh.clouds.accurateSunSkyLight,
        accuratePhaseFunction: sourceHigh.clouds.accuratePhaseFunction,
        multiScatteringOctaves: sourceHigh.clouds.multiScatteringOctaves,
        scatterAnisotropy1: clouds.scatterAnisotropy1,
        scatterAnisotropy2: clouds.scatterAnisotropy2,
        scatterAnisotropyMix: clouds.scatterAnisotropyMix,
        powder: false,
        groundBounce: false
      }),
      attachments: clouds.lightShafts ? 3 : 2,
      attachmentFormats: [PixelFormat.RGBA, PixelFormat.RGBA, PixelFormat.RED],
      uniforms: {
        ...createSourceAtmosphereUniforms(assets),
        depthBuffer: () => this.sceneDepth,
        viewMatrix: () => (this.context as any).uniformState.view,
        inverseProjectionMatrix: () => this.inverseProjection,
        inverseViewMatrix: () => (this.context as any).uniformState.inverseView,
        cameraPosition: () => this.cameraPosition,
        reprojectionMatrix: () => this.reprojection,
        viewReprojectionMatrix: () => this.viewReprojection,
        cameraNear: () => this.cameraNear,
        cameraFar: () => this.cameraFar,
        cameraHeight: () => this.cameraHeight,
        temporalJitter: () => this.temporalJitter,
        targetUvScale: () => this.targetUvScale,
        mipLevelScale: () => (this.temporalUpscaleEnabled() ? 0.25 : 1),
        skyLightScale: () => this.clouds.skyLightScale,
        groundBounceScale: () => this.clouds.groundBounceScale,
        powderScale: () => this.clouds.powderScale,
        powderExponent: () => this.clouds.powderExponent,
        maxIterationCount: () => this.clouds.maxIterationCount,
        minStepSize: () => this.clouds.minStepSize,
        maxStepSize: () => this.clouds.maxStepSize,
        maxRayDistance: () => this.clouds.maxRayDistance,
        perspectiveStepScale: () => this.clouds.perspectiveStepScale,
        maxIterationCountToSun: () => this.clouds.maxIterationCountToSun,
        maxIterationCountToGround: () => this.clouds.maxIterationCountToGround,
        minSecondaryStepSize: () => this.sourceQuality().clouds.minSecondaryStepSize,
        secondaryStepScale: () => this.sourceQuality().clouds.secondaryStepScale,
        maxShadowLengthIterationCount: () =>
          this.clouds.maxShadowLengthIterationCount,
        minShadowLengthStepSize: () => this.clouds.minShadowLengthStepSize,
        maxShadowLengthRayDistance: () => this.clouds.maxShadowLengthRayDistance,
        shadowBuffer: () => this.shadowArray,
        shadowTexelSize: () => this.shadowTexelSize,
        shadowIntervals: () => this.shadowIntervals,
        shadowMatrices: () => this.shadowMatrices,
        shadowFar: () => this.shadowFar,
        maxShadowFilterRadius: 6,
        resolution: () => this.resolution,
        frame: () => this.frameNumber,
        stbnTexture: () => assets.get('stbn'),
        bottomRadius: 6360000,
        worldToECEFMatrix: () => this.identity,
        ecefToWorldMatrix: () => this.identity,
        altitudeCorrection: () => this.altitudeCorrection,
        sunDirection: () => this.sunDirection,
        scatteringCoefficient: () => this.clouds.scatteringCoefficient,
        absorptionCoefficient: () => this.clouds.absorptionCoefficient,
        minDensity: () => this.clouds.minDensity,
        minExtinction: () => this.clouds.minExtinction,
        minTransmittance: () => this.clouds.minTransmittance,
        localWeatherTexture: () => assets.get('local-weather'),
        localWeatherRepeat: () => this.localWeatherRepeat,
        localWeatherOffset: () => this.weatherOffset,
        coverage: () => this.clouds.coverage,
        shapeTexture: () => assets.get('cloud-shape'),
        shapeRepeat: () => this.shapeRepeat,
        shapeOffset: () => this.shapeOffset,
        shapeDetailTexture: () => assets.get('cloud-shape-detail'),
        shapeDetailRepeat: () => this.shapeDetailRepeat,
        shapeDetailOffset: () => this.shapeDetailOffset,
        turbulenceTexture: () => assets.get('cloud-turbulence'),
        turbulenceRepeat: () => this.turbulenceRepeat,
        turbulenceDisplacement: () => this.clouds.turbulenceDisplacement,
        hazeDensityScale: () => this.clouds.hazeDensityScale,
        hazeExponent: () => this.clouds.hazeExponent,
        hazeScatteringCoefficient: () => this.clouds.hazeScatteringCoefficient,
        hazeAbsorptionCoefficient: () => this.clouds.hazeAbsorptionCoefficient,
        minLayerHeights: () => this.layerAltitude,
        maxLayerHeights: () => this.layerMaxHeight,
        minIntervalHeights: () => this.minIntervalHeights,
        maxIntervalHeights: () => this.maxIntervalHeights,
        densityScales: () => this.layerDensity,
        shapeAmounts: () => this.layerShape,
        shapeDetailAmounts: () => this.layerDetail,
        weatherExponents: () => this.layerWeatherExponent,
        shapeAlteringBiases: () => this.layerBias,
        coverageFilterWidths: () => this.layerFilterWidth,
        minHeight: () => this.layerBounds.minHeight,
        maxHeight: () => this.layerBounds.maxHeight,
        shadowTopHeight: () => this.layerBounds.shadowTopHeight,
        shadowBottomHeight: () => this.layerBounds.shadowBottomHeight,
        shadowLayerMask: () => this.layerShadow,
        'densityProfile.expTerms': () => this.densityExpTerms,
        'densityProfile.exponents': () => this.densityExponents,
        'densityProfile.linearTerms': () => this.densityLinearTerms,
        'densityProfile.constantTerms': () => this.densityConstantTerms
      }
    })

    const createTemporal = (index: number): MrtFullscreenPass =>
      new MrtFullscreenPass({
        name: `cloud-temporal-${index}`,
        vertexShader: createSourceCloudResolveVertexShader(),
        fragmentShader: createSourceCloudResolveShader({
          temporalUpscale: clouds.temporalUpscale && !clouds.debugShowShadowMap,
          shadowLength: clouds.lightShafts,
          debugShowShadowLength: clouds.debugShowShadowLength,
          debugShowVelocity: clouds.debugShowVelocity
        }),
        attachments: clouds.lightShafts ? 2 : 1,
        attachmentFormats: [PixelFormat.RGBA, PixelFormat.RED],
        uniforms: {
          colorBuffer: () => this.raymarch.outputTextures[0],
          depthVelocityBuffer: () => this.raymarch.outputTextures[1],
          shadowLengthBuffer: () => this.raymarch.outputTextures[2],
          colorHistoryBuffer: () => this.historyRead?.[0],
          shadowLengthHistoryBuffer: () => this.historyRead?.[1],
          texelSize: () => this.currentTexelSize,
          frame: () => this.frameNumber,
          varianceGamma: 2,
          temporalAlpha: 0.1,
          jitterOffset: () => this.resolveJitterOffset
        }
      })
    this.temporal = [createTemporal(0), createTemporal(1)]
  }

  execute(frame: CloudPipelineFrame): CloudPipelineOutput {
    if (this.destroyed) throw new Error('[CesiumEffects] cloud pipeline destroyed')
    this.sceneDepth = frame.sceneDepth
    this.correctAltitude = frame.correctAltitude
    Matrix4.clone(frame.worldToECEF ?? Matrix4.IDENTITY, this.worldToECEF)
    Matrix4.inverse(this.worldToECEF, this.ecefToWorld)
    Cartesian3.clone(frame.sunDirection, this.sunDirection)
    const { localWeatherOffset, shapeOffset, shapeDetailOffset } = frame.offsets
    Cartesian2.fromElements(localWeatherOffset.x, localWeatherOffset.y, this.weatherOffset)
    this.frameNumber = frame.frameNumber
    this.qualityPreset = frame.qualityPreset
    Cartesian2.fromElements(
      this.clouds.localWeatherRepeat,
      this.clouds.localWeatherRepeat,
      this.localWeatherRepeat
    )
    Cartesian3.fromElements(
      this.clouds.shapeRepeat,
      this.clouds.shapeRepeat,
      this.clouds.shapeRepeat,
      this.shapeRepeat
    )
    Cartesian3.fromElements(shapeOffset.x, shapeOffset.y, shapeOffset.z, this.shapeOffset)
    Cartesian3.fromElements(
      this.clouds.shapeDetailRepeat,
      this.clouds.shapeDetailRepeat,
      this.clouds.shapeDetailRepeat,
      this.shapeDetailRepeat
    )
    Cartesian3.fromElements(shapeDetailOffset.x, shapeDetailOffset.y, shapeDetailOffset.z, this.shapeDetailOffset)
    Cartesian2.fromElements(
      this.clouds.turbulenceRepeat,
      this.clouds.turbulenceRepeat,
      this.turbulenceRepeat
    )
    this.ensureSourceVariant()
    this.updateLayerVectors()
    // Source Resolution emits on base size/scale changes, before rounding.
    // CloudsMaterial.setSize invalidates matrices even when storage is unchanged.
    if (frame.width !== this.baseWidth || frame.height !== this.baseHeight ||
        this.clouds.resolutionScale !== this.resolutionScale) {
      this.baseWidth = frame.width
      this.baseHeight = frame.height
      this.resolutionScale = this.clouds.resolutionScale
      this.notifyResolutionChange()
    }
    const outputWidth = Math.max(1, Math.round(frame.width * this.clouds.resolutionScale))
    const outputHeight = Math.max(1, Math.round(frame.height * this.clouds.resolutionScale))
    if (outputWidth !== this.outputWidth || outputHeight !== this.outputHeight) {
      this.outputWidth = outputWidth
      this.outputHeight = outputHeight
      this.historyValid = false
      this.reprojectionValid = false
      this.historyRead = undefined
    }

    const baseWidth = outputWidth
    const baseHeight = outputHeight
    this.raymarchWidth = Math.max(
      1,
      this.temporalUpscaleEnabled() ? Math.ceil(baseWidth / 4) : Math.floor(baseWidth)
    )
    this.raymarchHeight = Math.max(
      1,
      this.temporalUpscaleEnabled() ? Math.ceil(baseHeight / 4) : Math.floor(baseHeight)
    )
    this.currentTexelSize.x = 1 / outputWidth
    this.currentTexelSize.y = 1 / outputHeight
    this.updateCameraUniforms(outputWidth, outputHeight)

    const shadowWidth = this.clouds.shadowMapSize
    const shadowHeight = this.clouds.shadowMapSize
    this.shadowTexelSize.x = 1 / shadowWidth
    this.shadowTexelSize.y = 1 / shadowHeight
    this.resolution.x = shadowWidth
    this.resolution.y = shadowHeight
    this.shadowCurrentPasses.slice(0, this.clouds.shadowCascadeCount).forEach((pass) =>
      pass.execute(this.context, shadowWidth, shadowHeight)
    )
    if (this.clouds.shadowTemporalPass && this.shadowHistoryRead == null) {
      const historyIndex = this.shadowHistoryIndex === 0 ? 1 : 0
      const historyPasses = this.shadowResolvePasses[historyIndex].slice(
        0,
        this.clouds.shadowCascadeCount
      )
      historyPasses.forEach((pass) => pass.prepare(this.context, shadowWidth, shadowHeight))
      this.shadowHistoryRead = historyPasses.map((pass) => pass.outputTexture!)
    }
    const shadows = this.clouds.shadowTemporalPass
      ? this.shadowResolvePasses[this.shadowHistoryIndex]
          .slice(0, this.clouds.shadowCascadeCount)
          .map((pass) =>
          pass.execute(this.context, shadowWidth, shadowHeight)
        )
      : this.shadowCurrentPasses
          .slice(0, this.clouds.shadowCascadeCount)
          .map((pass) => pass.outputTextures[0])
    if (this.clouds.shadowTemporalPass) {
      // Source ShadowPass commits after its resolve and before CloudsPass.
      this.previousSourceShadowMatrices.forEach((matrix, index) => {
        Matrix4.clone(this.sourceShadowMaps.cascades[index]?.matrix ?? Matrix4.IDENTITY, matrix)
      })
      this.shadowHistoryRead = shadows
      this.shadowHistoryIndex = this.shadowHistoryIndex === 0 ? 1 : 0
    }
    this.ensureShadowArray(shadowWidth, this.clouds.shadowCascadeCount, shadows)

    this.resolution.x = this.temporalUpscaleEnabled() ? this.raymarchWidth * 4 : this.raymarchWidth
    this.resolution.y = this.temporalUpscaleEnabled() ? this.raymarchHeight * 4 : this.raymarchHeight
    const current = this.raymarch.execute(this.context, this.raymarchWidth, this.raymarchHeight)

    if (this.historyRead == null) {
      const historyIndex = this.historyIndex === 0 ? 1 : 0
      this.temporal[historyIndex].prepare(this.context, outputWidth, outputHeight)
      this.historyRead = this.temporal[historyIndex].outputTextures
    }
    const output = this.temporal[this.historyIndex].execute(
      this.context,
      outputWidth,
      outputHeight
    )
    this.historyRead = output
    this.historyIndex = this.historyIndex === 0 ? 1 : 0
    this.historyValid = true
    const uniformState = getCesiumUniformState(this.context)
    const currentViewProjection = uniformState.viewProjection
    if (currentViewProjection != null) Matrix4.clone(currentViewProjection, this.previousViewProjection)
    Matrix4.clone(uniformState.projection, this.previousProjection)
    Matrix4.clone(uniformState.view, this.previousView)
    return {
      currentColor: current[0],
      currentAuxiliary: current[1],
      currentShadowLength: this.clouds.lightShafts ? current[2] : undefined,
      color: output[0],
      shadowLength: this.clouds.lightShafts ? output[1] : undefined,
      shadows,
      historyValid: this.historyValid
    }
  }

  /** Source CloudsMaterial.setSize: invalidate matrices, not history storage/parity. */
  notifyResolutionChange(): void {
    this.reprojectionValid = false
  }

  /** Source `AtmosphereShadow` bindings exposed to AerialPerspectiveEffect. */
  get aerialShadowTexture(): Texture2DArray | undefined {
    return this.shadowArray
  }

  get aerialShadowIntervals(): readonly Cartesian2[] {
    return this.shadowIntervals
  }

  get aerialShadowMapSize(): Cartesian2 {
    return this.sourceShadowMaps.mapSize
  }

  get aerialShadowMatrices(): readonly Matrix4[] {
    return this.shadowMatrices
  }

  get aerialInverseShadowMatrices(): readonly Matrix4[] {
    return this.inverseShadowMatrices
  }

  get aerialShadowFar(): number {
    return this.shadowFar
  }

  get aerialShadowTopHeight(): number {
    return this.layerBounds.shadowTopHeight
  }

  captureSourceState(): SourceCloudPersistentState {
    return {
      materialDefines: { ...this.sourceMaterialDefines },
      layerBounds: { ...this.layerBounds }
    }
  }

  restoreSourceState(state: SourceCloudPersistentState): void {
    // Source onBeforeRender and empty-layer updates depend on previous CPU
    // state. Recreating it from current controls changes the source result.
    delete this.sourceMaterialDefines.POWDER
    delete this.sourceMaterialDefines.GROUND_BOUNCE
    Object.assign(this.sourceMaterialDefines, state.materialDefines)
    Object.assign(this.layerBounds, state.layerBounds)
    this.compiledVariant = ''
  }

  resetHistory(): void {
    this.previousShadowMatrices.forEach((matrix) => Matrix4.clone(Matrix4.IDENTITY, matrix))
    this.previousSourceShadowMatrices.forEach((matrix) => Matrix4.clone(Matrix4.IDENTITY, matrix))
    const failures: unknown[] = []
    try { this.invalidateCloudHistory() } catch (error) { failures.push(error) }
    try { this.invalidateShadowHistory() } catch (error) { failures.push(error) }
    if (failures.length > 0) {
      throw Object.assign(new Error('[CesiumEffects] cloud history reset failed'), { cleanupFailures: failures })
    }
  }

  /** Source React effect remount; a history-only reset does not reset material state. */
  resetSourceLifecycle(): void {
    delete this.sourceMaterialDefines.POWDER
    delete this.sourceMaterialDefines.GROUND_BOUNCE
    Object.assign(this.layerBounds, createSourceCloudLayerBounds())
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const owners = [...this.shadowCurrentPasses, ...this.shadowResolvePasses.flat(), this.raymarch, ...this.temporal, this.shadowArray]
    this.shadowArray = undefined
    this.historyRead = undefined
    this.shadowHistoryRead = undefined
    const failures: unknown[] = []
    for (const owner of owners) {
      try { owner?.destroy() } catch (error) { failures.push(error) }
    }
    if (failures.length > 0) throw Object.assign(new Error('[CesiumEffects] cloud pipeline cleanup failed'), { cleanupFailures: failures })
  }

  /** Source `createCloudParameterUniforms`, `createCloudLayerUniforms` and
   * `createAtmosphereUniforms` flattened only for Cesium's uniform map. */
  private createSourceCloudMediumUniforms(): Record<string, unknown | (() => unknown)> {
    return {
      bottomRadius: 6360000,
      topRadius: 6460000,
      worldToECEFMatrix: () => this.identity,
      ecefToWorldMatrix: () => this.identity,
      altitudeCorrection: () => this.altitudeCorrection,
      sunDirection: () => this.sunDirection,
      scatteringCoefficient: () => this.clouds.scatteringCoefficient,
      absorptionCoefficient: () => this.clouds.absorptionCoefficient,
      localWeatherTexture: () => this.assets.get('local-weather'),
      localWeatherRepeat: () => this.localWeatherRepeat,
      localWeatherOffset: () => this.weatherOffset,
      coverage: () => this.clouds.coverage,
      shapeTexture: () => this.assets.get('cloud-shape'),
      shapeRepeat: () => this.shapeRepeat,
      shapeOffset: () => this.shapeOffset,
      shapeDetailTexture: () => this.assets.get('cloud-shape-detail'),
      shapeDetailRepeat: () => this.shapeDetailRepeat,
      shapeDetailOffset: () => this.shapeDetailOffset,
      turbulenceTexture: () => this.assets.get('cloud-turbulence'),
      turbulenceRepeat: () => this.turbulenceRepeat,
      turbulenceDisplacement: () => this.clouds.turbulenceDisplacement,
      minLayerHeights: () => this.layerAltitude,
      maxLayerHeights: () => this.layerMaxHeight,
      minIntervalHeights: () => this.minIntervalHeights,
      maxIntervalHeights: () => this.maxIntervalHeights,
      densityScales: () => this.layerDensity,
      shapeAmounts: () => this.layerShape,
      shapeDetailAmounts: () => this.layerDetail,
      weatherExponents: () => this.layerWeatherExponent,
      shapeAlteringBiases: () => this.layerBias,
      coverageFilterWidths: () => this.layerFilterWidth,
      minHeight: () => this.layerBounds.minHeight,
      maxHeight: () => this.layerBounds.maxHeight,
      shadowTopHeight: () => this.layerBounds.shadowTopHeight,
      shadowBottomHeight: () => this.layerBounds.shadowBottomHeight,
      shadowLayerMask: () => this.layerShadow,
      'densityProfile.expTerms': () => this.densityExpTerms,
      'densityProfile.exponents': () => this.densityExponents,
      'densityProfile.linearTerms': () => this.densityLinearTerms,
      'densityProfile.constantTerms': () => this.densityConstantTerms
    }
  }

  private updateLayerVectors(): void {
    const layers = this.clouds.layers
    const set = (target: Cartesian4, key: keyof (typeof layers)[number]): void => {
      Cartesian4.fromElements(
        Number(layers[0]?.[key] ?? 0),
        Number(layers[1]?.[key] ?? 0),
        Number(layers[2]?.[key] ?? 0),
        Number(layers[3]?.[key] ?? 0),
        target
      )
    }
    set(this.layerAltitude, 'altitude')
    set(this.layerHeight, 'height')
    set(this.layerDensity, 'densityScale')
    set(this.layerShape, 'shapeAmount')
    set(this.layerDetail, 'shapeDetailAmount')
    set(this.layerWeatherExponent, 'weatherExponent')
    set(this.layerBias, 'shapeAlteringBias')
    set(this.layerFilterWidth, 'coverageFilterWidth')
    Cartesian4.fromElements(
      this.layerAltitude.x + this.layerHeight.x,
      this.layerAltitude.y + this.layerHeight.y,
      this.layerAltitude.z + this.layerHeight.z,
      this.layerAltitude.w + this.layerHeight.w,
      this.layerMaxHeight
    )
    Cartesian4.fromElements(
      Number(layers[0]?.shadow),
      Number(layers[1]?.shadow),
      Number(layers[2]?.shadow),
      Number(layers[3]?.shadow),
      this.layerShadow
    )
    const setDensity = (
      target: Cartesian4,
      key: keyof (typeof layers)[number]['densityProfile']
    ): void => {
      Cartesian4.fromElements(
        Number(layers[0]?.densityProfile[key] ?? 0),
        Number(layers[1]?.densityProfile[key] ?? 0),
        Number(layers[2]?.densityProfile[key] ?? 0),
        Number(layers[3]?.densityProfile[key] ?? 0),
        target
      )
    }
    setDensity(this.densityExpTerms, 'expTerm')
    setDensity(this.densityExponents, 'exponent')
    setDensity(this.densityLinearTerms, 'linearTerm')
    setDensity(this.densityConstantTerms, 'constantTerm')
    this.updateLayerIntervals()
  }

  private sourceQuality() {
    return SOURCE_CLOUD_QUALITY_PRESETS[this.qualityPreset]
  }

  private temporalUpscaleEnabled(): boolean {
    return this.clouds.temporalUpscale && !this.clouds.debugShowShadowMap
  }

  private ensureSourceVariant(): void {
    updateSourceCloudMaterialDefines(this.sourceMaterialDefines, this.clouds)
    const powder = this.sourceMaterialDefines.POWDER != null
    const groundBounce = this.sourceMaterialDefines.GROUND_BOUNCE != null
    const shapeDetail = this.clouds.shapeDetail
    const turbulence = this.clouds.turbulence
    const lightShafts = this.clouds.lightShafts
    const haze = this.clouds.haze
    const localWeatherChannels = this.localWeatherChannels()
    const temporalUpscale = this.temporalUpscaleEnabled()
    if (
      this.compiledTemporalUpscale != null &&
      temporalUpscale !== this.compiledTemporalUpscale
    ) {
      this.reprojectionValid = false
    }
    this.compiledTemporalUpscale = temporalUpscale
    const cloudHistoryLayout = String(Number(lightShafts))
    const shadowHistoryLayout = [
      Number(this.clouds.shadowTemporalPass),
      this.clouds.shadowCascadeCount,
      this.clouds.shadowMapSize
    ].join(':')
    if (
      this.compiledCloudHistoryLayout !== '' &&
      cloudHistoryLayout !== this.compiledCloudHistoryLayout
    ) {
      this.invalidateCloudHistory()
    }
    if (
      this.compiledShadowHistoryLayout !== '' &&
      shadowHistoryLayout !== this.compiledShadowHistoryLayout
    ) {
      this.invalidateShadowHistory()
    }
    this.compiledCloudHistoryLayout = cloudHistoryLayout
    this.compiledShadowHistoryLayout = shadowHistoryLayout
    // CloudsPass.initRenderTargets removes the shadow-length attachment when
    // disabled. Keeping it active makes WebGL reject the missing shader output.
    this.raymarch.setAttachmentCount(lightShafts ? 3 : 2)
    this.temporal.forEach(pass => pass.setAttachmentCount(lightShafts ? 2 : 1))
    const key = [
      this.qualityPreset,
      Number(this.assets.combinedScattering),
      localWeatherChannels,
      this.clouds.shadowCascadeCount,
      this.clouds.shadowMapSize,
      this.clouds.shadowSplitMode,
      this.clouds.shadowSplitLambda,
      Number(shapeDetail),
      Number(turbulence),
      Number(lightShafts),
      Number(haze),
      Number(temporalUpscale),
      this.clouds.multiScatteringOctaves,
      Number(this.clouds.accurateSunSkyLight),
      Number(this.clouds.accuratePhaseFunction),
      this.clouds.scatterAnisotropy1,
      this.clouds.scatterAnisotropy2,
      this.clouds.scatterAnisotropyMix,
      Number(powder),
      Number(groundBounce),
      Number(this.clouds.shadowTemporalPass),
      Number(this.clouds.shadowTemporalJitter),
      Number(this.clouds.debugShowSampleCount),
      Number(this.clouds.debugMarchIntervals),
      Number(this.clouds.debugShowFrontDepth),
      Number(this.clouds.debugShowShadowMap),
      Number(this.clouds.debugShowCascades),
      Number(this.clouds.debugShowUv),
      Number(this.clouds.debugShowShadowLength),
      Number(this.clouds.debugShowVelocity)
    ].join(':')
    if (key === this.compiledVariant) return

    const shadowShader = createSourceCloudShadowShader({
      localWeatherChannels,
      shapeDetail,
      turbulence,
      temporalPass: this.clouds.shadowTemporalPass,
      temporalJitter: this.clouds.shadowTemporalJitter,
      debugMarchIntervals: this.clouds.debugMarchIntervals
    })
    this.shadowCurrentPasses.forEach((pass) => pass.setFragmentShader(shadowShader))
    this.raymarch.setFragmentShader(
      createSourceCloudMainShader({
        combinedScattering: this.assets.combinedScattering,
        projectedSceneDepth: this.options?.projectedSceneDepth,
        cascadeCount: this.clouds.shadowCascadeCount,
        localWeatherChannels,
        shapeDetail,
        turbulence,
        shadowLength: lightShafts,
        haze,
        accurateSunSkyLight: this.clouds.accurateSunSkyLight,
        accuratePhaseFunction: this.clouds.accuratePhaseFunction,
        multiScatteringOctaves: this.clouds.multiScatteringOctaves,
        scatterAnisotropy1: this.clouds.scatterAnisotropy1,
        scatterAnisotropy2: this.clouds.scatterAnisotropy2,
        scatterAnisotropyMix: this.clouds.scatterAnisotropyMix,
        powder,
        groundBounce,
        debugShowSampleCount: this.clouds.debugShowSampleCount,
        debugMarchIntervals: this.clouds.debugMarchIntervals,
        debugShowFrontDepth: this.clouds.debugShowFrontDepth,
        debugShowShadowMap: this.clouds.debugShowShadowMap,
        debugShowCascades: this.clouds.debugShowCascades,
        debugShowUv: this.clouds.debugShowUv
      })
    )
    const resolveShader = createSourceCloudResolveShader({
      temporalUpscale,
      shadowLength: lightShafts,
      debugShowShadowLength: this.clouds.debugShowShadowLength,
      debugShowVelocity: this.clouds.debugShowVelocity
    })
    this.temporal.forEach((pass) => pass.setFragmentShader(resolveShader))
    this.compiledVariant = key
  }

  private localWeatherChannels(): string {
    return this.clouds.layers.map((layer) => layer.channel).join('')
  }

  private invalidateCloudHistory(): void {
    this.historyValid = false
    this.reprojectionValid = false
    this.historyRead = undefined
    this.historyIndex = 0
    const failures: unknown[] = []
    this.temporal.forEach((pass) => {
      try { pass.invalidate() } catch (error) { failures.push(error) }
    })
    if (failures.length > 0) throw failures[0]
  }

  private invalidateShadowHistory(): void {
    this.shadowHistoryRead = undefined
    this.shadowHistoryIndex = 0
    const failures: unknown[] = []
    this.shadowResolvePasses.flat().forEach((pass) => {
      try { pass.invalidate() } catch (error) { failures.push(error) }
    })
    if (failures.length > 0) throw failures[0]
  }

  private updateLayerIntervals(): void {
    const layers = this.clouds.layers
    packSourceCloudIntervalHeights(layers, this.minIntervalHeights, this.maxIntervalHeights)
    updateSourceCloudLayerBounds(this.layerBounds, layers)
  }

  private updateCameraUniforms(targetWidth: number, targetHeight: number): void {
    const uniformState = getCesiumUniformState(this.context)
    const frustum = uniformState.entireFrustum as Cartesian2
    this.cameraNear = frustum.x
    this.cameraFar = frustum.y
    Cartesian3.clone(getCesiumUniformCameraPosition(this.context), this.cameraPosition)
    this.cameraHeight = updateSourceCloudAltitude(this.cameraPosition, this.correctAltitude,
      this.cameraHeight, this.altitudeCorrection)

    const projection = uniformState.projection as Matrix4
    const view = uniformState.view as Matrix4
    const inverseView = uniformState.inverseView as Matrix4
    this.sourceCamera.near = this.cameraNear
    this.sourceCamera.far = this.cameraFar
    Matrix4.inverse(projection, this.sourceCamera.projectionMatrixInverse)
    // Snap the original CSM in source world space, not in the ECEF carrier.
    Matrix4.multiply(this.ecefToWorld, inverseView, this.sourceCamera.matrixWorld)
    this.sourceCamera.isOrthographicCamera = projection[15] === 1
    this.sourceShadowMaps.cascadeCount = this.clouds.shadowCascadeCount
    Cartesian2.fromElements(this.clouds.shadowMapSize, this.clouds.shadowMapSize, this.sourceShadowMaps.mapSize)
    this.sourceShadowMaps.splitMode = this.clouds.shadowSplitMode
    this.sourceShadowMaps.splitLambda = this.clouds.shadowSplitLambda
    Matrix4.getMatrix3(this.worldToECEF, this.ecefToWorldRotation)
    Matrix3.transpose(this.ecefToWorldRotation, this.ecefToWorldRotation)
    Matrix3.multiplyByVector(this.ecefToWorldRotation, this.sunDirection, this.sourceSunDirection)
    // CloudsEffect uses Ellipsoid.getSurfaceNormal(cameraPositionECEF), not the
    // projected surface point used above by getAltitudeCorrectionOffset.
    const shadowSurfaceNormal = Ellipsoid.WGS84.geodeticSurfaceNormal(
      this.cameraPosition,
      this.surfaceNormal
    )
    if (shadowSurfaceNormal == null) Cartesian3.clone(Cartesian3.ZERO, this.surfaceNormal)
    const zenithAngle = Cartesian3.dot(this.sunDirection, this.surfaceNormal)
    const sunDistance = 1e6 + (1e3 - 1e6) * zenithAngle
    this.sourceShadowMaps.update(this.sourceCamera, this.sourceSunDirection, sunDistance)
    this.shadowFar = this.sourceShadowMaps.far
    for (let index = 0; index < this.shadowMatrices.length; ++index) {
      const cascade = this.sourceShadowMaps.cascades[index]
      if (cascade == null) {
        Matrix4.clone(Matrix4.IDENTITY, this.shadowMatrices[index])
        Matrix4.clone(Matrix4.IDENTITY, this.inverseShadowMatrices[index])
        this.shadowIntervals[index].x = 1
        this.shadowIntervals[index].y = 1
        continue
      }
      // Cloud/Aerial shader positions remain ECEF. Compose the source W at the
      // binding boundary, after its local Y-up grid and texel snapping are fixed.
      Matrix4.multiply(cascade.matrix, this.ecefToWorld, this.shadowMatrices[index])
      Matrix4.multiply(this.worldToECEF, cascade.inverseMatrix, this.inverseShadowMatrices[index])
      // Source ShadowPass reprojects through the CURRENT inverse(W), then the
      // last committed world-space M. Do not retain last frame's inverse(W).
      Matrix4.multiply(this.previousSourceShadowMatrices[index], this.ecefToWorld, this.previousShadowMatrices[index])
      this.shadowIntervals[index].x = cascade.interval.x
      this.shadowIntervals[index].y = cascade.interval.y
    }

    this.resolution.x = this.temporalUpscaleEnabled() ? this.raymarchWidth * 4 : this.raymarchWidth
    this.resolution.y = this.temporalUpscaleEnabled() ? this.raymarchHeight * 4 : this.raymarchHeight
    this.targetUvScale.x = this.resolution.x / targetWidth
    this.targetUvScale.y = this.resolution.y / targetHeight

    const offset = BAYER_OFFSETS[this.frameNumber % 16]
    const dx = this.temporalUpscaleEnabled() ? ((offset.x - 0.5) / this.resolution.x) * 4 : 0
    const dy = this.temporalUpscaleEnabled() ? ((offset.y - 0.5) / this.resolution.y) * 4 : 0
    this.temporalJitter.x = dx
    this.temporalJitter.y = dy
    // CloudsResolveMaterial.onBeforeRender uses the same Bayer entry in output
    // pixel units. Keeping this separate from the projection-space jitter is
    // required by the source TAAU resolve shader.
    this.resolveJitterOffset.x = (offset.x - 0.5) * 4
    this.resolveJitterOffset.y = (offset.y - 0.5) * 4

    if (!this.reprojectionValid) {
      Matrix4.clone(projection, this.previousProjection)
      Matrix4.clone(view, this.previousView)
    }
    Matrix4.clone(projection, this.inverseProjection)
    ;(this.inverseProjection as any)[8] += dx * 2
    ;(this.inverseProjection as any)[9] += dy * 2
    Matrix4.inverse(this.inverseProjection, this.inverseProjection)

    Matrix4.clone(this.previousProjection, this.reprojection)
    ;(this.reprojection as any)[8] += dx * 2
    ;(this.reprojection as any)[9] += dy * 2
    Matrix4.multiply(this.reprojection, this.previousView, this.reprojection)
    Matrix4.multiply(this.reprojection, uniformState.inverseView, this.viewReprojection)
    this.reprojectionValid = true

  }

  private ensureShadowArray(
    size: number,
    layers: number,
    shadows: readonly CesiumTexture[]
  ): void {
    if (
      this.shadowArray == null ||
      this.shadowArraySize !== size ||
      this.shadowArrayLayers !== layers
    ) {
      this.shadowArray = this.shadowArray?.destroy()
      this.shadowArray = new Texture2DArray(this.context, size, size, layers)
      this.shadowArraySize = size
      this.shadowArrayLayers = layers
    }
    shadows.slice(0, layers).forEach((texture, layer) =>
      this.shadowArray!.copyLayerFrom(texture, layer)
    )
    this.shadowTexelSize.x = 1 / size
    this.shadowTexelSize.y = 1 / size
  }
}
