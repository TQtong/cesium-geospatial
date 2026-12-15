import { Cartesian3, JulianDate } from 'cesium'
import type { Scene, Viewer } from 'cesium'

import { AssetStore } from '../assets/AssetStore'
import { SourcePrecomputedTexturesGenerator } from '../atmosphere/SourcePrecomputedTexturesGenerator'
import {
  CesiumFrameGateway,
  assertCesiumPrivateBridge,
  getCesiumContext,
  inspectCapabilities
} from '../bridge/cesium-1.133'
import type { CesiumTexture } from '../bridge/cesium-1.133'
import { SourceProceduralCloudTextures } from '../clouds/SourceProceduralCloudTextures'
import { loadSourceHaldClut } from '../effects/SourceHaldClut'
import { EnvironmentFrameGraph } from '../framegraph/EnvironmentFrameGraph'
import type { FrameGraphSettings } from '../framegraph/EnvironmentFrameGraph'
import type { FrameGraphContract } from '../framegraph/FrameGraphContract'
import { SourceLutFrameGraph } from '../framegraph/SourceLutFrameGraph'
import { SourceProceduralCloudFrameGraph } from '../framegraph/SourceProceduralCloudFrameGraph'
import { SourceVolumetricShapeFrameGraph } from '../framegraph/SourceVolumetricShapeFrameGraph'
import { SourceLensFlareFrameGraph } from '../framegraph/SourceLensFlareFrameGraph'
import { SourceSkyFrameGraph } from '../framegraph/SourceSkyFrameGraph'
import { SourceStarsFrameGraph } from '../framegraph/SourceStarsFrameGraph'
import { sourceCloudQualityParameters } from '../source-port/SourceCloudQualityPresets'
import type { SourceProceduralCloudKind } from '../source-port/SourceProceduralCloudShaders'
import {
  saveSourceProcedural3DTexture,
  saveSourceProceduralTexture
} from '../source-port/SourceProceduralCloudExport'
import {
  createSourceLutExrPreview,
  saveSourceLut,
  type SourceLutTextureSpec
} from '../source-port/SourceLutExport'
import type {
  AtmosphereParameters,
  CelestialTime,
  CloudLayerParameters,
  CloudParameters,
  ColorGradingParameters,
  DebugView,
  GeospatialAssetOptions,
  GeospatialEnvironmentOptions,
  GeospatialEnvironmentRuntime,
  GeospatialRecoveryState,
  GBufferOutput,
  LutSource,
  LutViewerParameters,
  QualityPreset,
  RuntimeDiagnostics,
  ToneMappingMode,
  VolumetricShapeParameters
} from './types'
import {
  CESIUM_EFFECTS_RUNTIME_FATAL_EVENT,
  DEFAULT_ATMOSPHERE,
  SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT,
  applySourceCloudLayerParameters,
  resolveCloudParameters
} from './types'

class GeospatialRuntimeInitializationError extends Error {
  readonly cause: unknown
  readonly cleanupFailures: readonly string[]

  constructor(cause: unknown, cleanupFailures: readonly string[]) {
    super(`[CesiumEffects] initialization failed; cleanup failed for ${cleanupFailures.join(', ')}. ${cause instanceof Error ? cause.message : String(cause)}`)
    this.name = 'GeospatialRuntimeInitializationError'
    this.cause = cause
    this.cleanupFailures = [...cleanupFailures]
  }
}

function createLutViewerParameters(caseId: string): LutViewerParameters {
  if (caseId === '07-lut-transmittance') {
    return { gammaCorrect: true, zoom: 2, valueScaleLog10: 0 }
  }
  if (caseId === '09-lut-irradiance') {
    return { gammaCorrect: true, zoom: 8, valueScaleLog10: 2 }
  }
  return { gammaCorrect: true, zoom: 1, valueScaleLog10: Math.log10(0.5) }
}

function createLutTextureSpec(caseId: string, assets: AssetStore): SourceLutTextureSpec {
  switch (caseId) {
    case '07-lut-transmittance':
      return {
        texture: assets.get('transmittance'),
        width: 256,
        height: 64,
        fileName: 'transmittance'
      }
    case '08-lut-scattering':
      return {
        texture: assets.get('scattering'),
        width: 256,
        height: 128,
        depth: 32,
        fileName: 'scattering'
      }
    case '09-lut-irradiance':
      return {
        texture: assets.get('irradiance'),
        width: 64,
        height: 16,
        fileName: 'irradiance'
      }
    case '10-lut-single-mie':
      return {
        texture: assets.get('single-mie'),
        width: 256,
        height: 128,
        depth: 32,
        fileName: 'single_mie_scattering'
      }
    case '11-lut-higher-order':
      return {
        texture: assets.get('higher-order'),
        width: 256,
        height: 128,
        depth: 32,
        fileName: 'higher_order_scattering'
      }
    default:
      throw new Error(`[CesiumEffects] case has no source LUT viewer: ${caseId}`)
  }
}

function lutTextureName(caseId: string): 'transmittance' | 'scattering' | 'irradiance' | 'single-mie' | 'higher-order' {
  if (caseId === '07-lut-transmittance') return 'transmittance'
  if (caseId === '08-lut-scattering') return 'scattering'
  if (caseId === '09-lut-irradiance') return 'irradiance'
  if (caseId === '10-lut-single-mie') return 'single-mie'
  if (caseId === '11-lut-higher-order') return 'higher-order'
  throw new Error(`[CesiumEffects] case has no source LUT viewer: ${caseId}`)
}

function sourceCloudToneMappingEnabled(clouds: CloudParameters): boolean {
  return !(
    clouds.debugShowSampleCount ||
    clouds.debugShowFrontDepth ||
    clouds.debugShowUv ||
    clouds.debugShowShadowMap ||
    clouds.debugShowShadowLength
  )
}

// Reserve the scene before asset loading. Two overlapping mounts must never
// install competing execute/copy wrappers on the same post-process collection.
const owners = new WeakMap<Scene, RuntimeImpl>()

class RuntimeImpl implements GeospatialEnvironmentRuntime {
  readonly viewer: Viewer
  readonly ready: Promise<void>
  readonly diagnostics: RuntimeDiagnostics

  private readonly settings: FrameGraphSettings
  private readonly scene: Scene
  private readonly assetOptions: GeospatialAssetOptions
  private readonly cloudResources: boolean
  private assets?: AssetStore
  private graph?: FrameGraphContract
  private gateway?: CesiumFrameGateway
  private lutSource: LutSource
  private lutPreviewExr = false
  private lutPreviewRevision = 0
  private colorGradingRevision = 0
  private destroyed = false
  private fatalPending = false
  private readonly initializationAbort = new AbortController()
  private removeLifetimeAbort?: () => void
  private pendingGenerator?: SourcePrecomputedTexturesGenerator
  private recoveryVolume?: Partial<VolumetricShapeParameters>
  private recoveryGamma?: boolean

  constructor(viewer: Viewer, options: GeospatialEnvironmentOptions) {
    this.viewer = viewer
    this.scene = viewer.scene
    const { assetBaseUrl, stbnUrl, clutBaseUrl } = options
    this.assetOptions = { assetBaseUrl, stbnUrl, clutBaseUrl }
    this.cloudResources = options.clouds?.enabled === true
    const postDefaults = SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT
    const date = options.celestialTime?.utc ?? new Date('2025-01-01T09:00:00Z')
    const isLutCase = /^(07|08|09|10|11)-lut-/u.test(options.caseId)
    this.lutSource = options.lutSource ?? (options.caseId === '30-clouds-vanilla' ? 'exr' : isLutCase || options.caseId === '27-clouds-basic' || options.caseId === '28-clouds-custom-layers' || options.caseId === '29-clouds-origin-rebasing' ? 'generator' : 'binary')
    this.settings = {
      caseId: options.caseId,
      strict: options.strict ?? true,
      atmosphere: { ...DEFAULT_ATMOSPHERE, ...options.atmosphere },
      clouds: resolveCloudParameters({
        ...sourceCloudQualityParameters(options.qualityPreset ?? 'high'),
        ...options.clouds
      }),
      qualityPreset: options.qualityPreset ?? 'high',
      debugView: options.debugView ?? 'final',
      lutViewer: createLutViewerParameters(options.caseId),
      lensFlare: options.lensFlare ?? postDefaults.runtimeCarrier.lensFlare,
      lensFlareParameters: {
        intensity: postDefaults.lensFlare.intensity,
        ghostAmount: postDefaults.lensFlare.ghostAmount,
        haloAmount: postDefaults.lensFlare.haloAmount,
        ...options.lensFlareParameters
      },
      toneMappingMode: options.toneMappingMode ?? postDefaults.toneMappingControls.defaultMode,
      colorGrading: {
        enabled:
          options.colorGrading?.enabled ?? postDefaults.runtimeCarrier.colorGradingEnabled,
        film: options.colorGrading?.film
      },
      environmentHdri: options.environmentHdri,
      environmentOrigin: options.environmentOrigin,
      gbufferOutput: options.gbufferOutput ?? 'render',
      gbufferDepth: options.gbufferDepth ?? false,
      toneMapping: options.toneMapping ?? postDefaults.runtimeCarrier.toneMapping,
      smaa: options.smaa ?? postDefaults.runtimeCarrier.smaa,
      dither: options.dither ?? postDefaults.runtimeCarrier.dither,
      julianDate: date instanceof JulianDate ? JulianDate.clone(date) : JulianDate.fromDate(date),
      celestialAnimate: options.celestialTime?.animate ?? false,
      celestialTimeScale: options.celestialTime?.timeScale ?? 1,
      celestialLoopSeconds: options.celestialTime?.loopSeconds
    }
    this.diagnostics = {
      caseId: options.caseId,
      ready: false,
      frameNumber: 0,
      historyValid: false,
      debugView: this.settings.debugView,
      capabilityReport: {
        supported: false,
        cesiumVersion: '',
        webgl2: false,
        depthTexture: false,
        mrt: false,
        maxDrawBuffers: 0,
        floatTexture: false,
        halfFloatTexture: false,
        floatLinear: false,
        halfFloatLinear: false,
        colorBufferFloat: false,
        texture3D: false,
        max3DTextureSize: 0,
        maxTextureImageUnits: 0,
        maxCombinedTextureImageUnits: 0,
        renderer: '',
        failures: ['initializing']
      },
      passNames: [],
      unsupportedCommands: [],
      cleanupFailures: [],
      lutValidation: {},
      lutSource: this.lutSource
    }
    if (options.signal != null) {
      const signal = options.signal
      const abort = () => this.destroy()
      this.removeLifetimeAbort = () => signal.removeEventListener('abort', abort)
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) this.destroy()
    }
    this.ready = this.initialize().catch(error => {
      this.destroy()
      if (this.diagnostics.cleanupFailures.length > 0) {
        throw new GeospatialRuntimeInitializationError(error, this.diagnostics.cleanupFailures)
      }
      throw error
    })
  }

  setAtmosphereParameters(parameters: Partial<AtmosphereParameters>): void {
    Object.assign(this.settings.atmosphere, parameters)
    this.viewer.scene.requestRender()
  }

  captureRecoveryState(): GeospatialRecoveryState {
    const s = this.settings
    return {
      options: {
        ...this.assetOptions,
        caseId: s.caseId, strict: s.strict,
        atmosphere: { ...s.atmosphere, groundAlbedo: [...s.atmosphere.groundAlbedo] },
        clouds: resolveCloudParameters(s.clouds), qualityPreset: s.qualityPreset,
        celestialTime: { utc: JulianDate.clone(s.julianDate), animate: s.celestialAnimate,
          timeScale: s.celestialTimeScale, loopSeconds: s.celestialLoopSeconds },
        debugView: s.debugView, lutSource: this.lutSource,
        lensFlare: s.lensFlare, lensFlareParameters: { ...s.lensFlareParameters },
        toneMappingMode: s.toneMappingMode, colorGrading: { ...s.colorGrading },
        environmentHdri: s.environmentHdri,
        environmentOrigin: s.environmentOrigin == null ? undefined : [...s.environmentOrigin],
        gbufferOutput: s.gbufferOutput, gbufferDepth: s.gbufferDepth,
        toneMapping: s.toneMapping, smaa: s.smaa, dither: s.dither
      },
      lutViewer: { ...s.lutViewer }, lutPreviewExr: this.lutPreviewExr,
      volumetricShape: this.recoveryVolume == null ? undefined : { ...this.recoveryVolume },
      proceduralGamma: this.recoveryGamma,
      frame: this.graph?.captureRecoveryFrameState?.()
    }
  }

  async restoreRecoveryState(state: GeospatialRecoveryState): Promise<void> {
    // Construction consumes state.options before allocating the new graph.
    this.setLutViewerParameters(state.lutViewer)
    if (state.volumetricShape != null) this.setVolumetricShapeParameters(state.volumetricShape)
    if (state.proceduralGamma != null) this.setProceduralCloudViewerGamma(state.proceduralGamma)
    if (state.frame != null) this.graph?.restoreRecoveryFrameState?.(state.frame)
    if (state.lutPreviewExr) await this.setLutPreviewExr(true)
    this.resetTemporalHistory()
  }

  setCloudParameters(parameters: Partial<Omit<CloudParameters, 'layers'>>): void {
    if (this.settings.caseId === 'environment' && parameters.enabled && !this.cloudResources) {
      throw new Error('[CesiumEffects] Reattach with clouds enabled to load cloud resources.')
    }
    const previousEnabled = this.settings.clouds.enabled
    const previousResolutionScale = this.settings.clouds.resolutionScale
    const previousToneMapping = sourceCloudToneMappingEnabled(this.settings.clouds)
    const ownedParameters = Object.fromEntries(
      Object.entries(parameters).map(([key, value]) => [key, Array.isArray(value) ? [...value] : value])
    ) as Partial<Omit<CloudParameters, 'layers'>>
    Object.assign(this.settings.clouds, ownedParameters)
    if (this.settings.clouds.resolutionScale !== previousResolutionScale) {
      this.graph?.notifyCloudResolutionChange?.()
    }
    this.graph?.setCloudOffsets?.(ownedParameters)
    if (
      !/^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId) && (
        this.settings.clouds.enabled !== previousEnabled ||
        sourceCloudToneMappingEnabled(this.settings.clouds) !== previousToneMapping
      )
    ) {
      this.graph?.resetCloudLifecycle?.()
    }
    this.viewer.scene.requestRender()
  }

  setCloudLayers(layers: Partial<CloudLayerParameters>[]): void {
    for (let index = 0; index < 4; ++index) {
      applySourceCloudLayerParameters(this.settings.clouds.layers[index], layers[index])
    }
    this.viewer.scene.requestRender()
  }

  setCelestialTime(time: CelestialTime): void {
    this.settings.julianDate =
      time.utc instanceof JulianDate ? JulianDate.clone(time.utc) : JulianDate.fromDate(time.utc)
    this.settings.celestialAnimate = time.animate ?? false
    this.settings.celestialTimeScale = time.timeScale ?? 1
    this.settings.celestialLoopSeconds = time.loopSeconds
    this.graph?.setCelestialTimeOrigin?.(this.settings.julianDate)
    this.viewer.scene.requestRender()
  }

  setQualityPreset(preset: QualityPreset): void {
    const previousResolutionScale = this.settings.clouds.resolutionScale
    this.settings.qualityPreset = preset
    Object.assign(this.settings.clouds, sourceCloudQualityParameters(preset))
    if (this.settings.clouds.resolutionScale !== previousResolutionScale) {
      this.graph?.notifyCloudResolutionChange?.()
    }
    this.viewer.scene.requestRender()
  }

  setDebugView(view: DebugView): void {
    this.settings.debugView = view
    this.diagnostics.debugView = view
    this.diagnostics.debugViewWarning = undefined
    if (this.graph != null) this.graph.debugViewWarning = undefined
    this.viewer.scene.requestRender()
  }

  setLutSource(source: LutSource): void {
    const assets = this.assets
    if (assets == null) return
    assets.setLutViewerTexture(lutTextureName(this.settings.caseId), undefined)
    this.assets?.selectAtmosphereSource(source)
    this.lutSource = source
    this.diagnostics.lutSource = source
    this.resetTemporalHistory()
    if (this.lutPreviewExr) void this.rebuildLutPreview()
  }

  setLutViewerParameters(parameters: Partial<LutViewerParameters>): void {
    Object.assign(this.settings.lutViewer, parameters)
    this.viewer.scene.requestRender()
  }

  async setLutPreviewExr(enabled: boolean): Promise<void> {
    this.lutPreviewExr = enabled
    this.lutPreviewRevision += 1
    const assets = this.assets
    if (assets == null) return
    const name = lutTextureName(this.settings.caseId)
    if (!enabled) {
      assets.setLutViewerTexture(name, undefined)
      this.viewer.scene.requestRender()
      return
    }
    await this.rebuildLutPreview()
  }

  async saveLut(format: 'binary' | 'exr'): Promise<void> {
    const assets = this.assets
    if (assets == null) throw new Error('[CesiumEffects] LUT assets are not ready')
    await saveSourceLut(
      getCesiumContext(this.viewer.scene),
      createLutTextureSpec(this.settings.caseId, assets),
      format
    )
  }

  setLensFlareEnabled(enabled: boolean): void {
    this.settings.lensFlare = enabled
    this.viewer.scene.requestRender()
  }

  setToneMappingMode(mode: ToneMappingMode): void {
    this.settings.toneMappingMode = mode
    this.graph?.setToneMappingMode?.(mode)
    this.viewer.scene.requestRender()
  }

  setEnvironmentOrigin(origin: Cartesian3): void {
    this.settings.environmentOrigin = [origin.x, origin.y, origin.z]
    this.graph?.setEnvironmentOrigin?.(origin)
    this.viewer.scene.requestRender()
  }

  async setColorGrading(parameters: Partial<ColorGradingParameters>): Promise<void> {
    if (this.destroyed) return
    Object.assign(this.settings.colorGrading, parameters)
    const revision = ++this.colorGradingRevision
    if (!this.settings.colorGrading.enabled) {
      this.viewer.scene.requestRender()
      return
    }
    const film = this.settings.colorGrading.film
    if (film == null || film.length === 0) {
      throw new Error('[CesiumEffects] source color grading requires a Hald film path')
    }
    const assets = this.assets
    if (assets == null) throw new Error('[CesiumEffects] assets are not ready')
    const isCurrent = (): boolean => revision === this.colorGradingRevision && !this.destroyed && this.assets === assets &&
      this.settings.colorGrading.film === film && this.settings.colorGrading.enabled
    let unpublished: Awaited<ReturnType<typeof loadSourceHaldClut>>['texture'] | undefined
    try {
      const result = await loadSourceHaldClut(
        getCesiumContext(this.scene), film, this.initializationAbort.signal, this.assetOptions.clutBaseUrl
      )
      unpublished = result.texture
      if (!isCurrent()) return
      assets.replace('hald-clut', result.texture)
      unpublished = undefined // AssetStore owns it only after replace succeeds.
      assets.haldClutSize = result.size
      assets.haldClutFilm = film
      this.viewer.scene.requestRender()
    } catch (error) {
      if (!isCurrent()) return // Old rejections must not disable a newer request.
      this.settings.colorGrading.enabled = false
      this.viewer.scene.requestRender()
      throw error
    } finally {
      const texture = unpublished
      if (texture != null) this.attemptCleanup('hald-clut-unpublished', () => {
        if (!texture.isDestroyed()) texture.destroy()
      })
    }
  }

  setGBufferView(output: GBufferOutput, depth: boolean): void {
    this.settings.gbufferOutput = output
    this.settings.gbufferDepth = depth
    this.viewer.scene.requestRender()
  }

  setVolumetricShapeParameters(parameters: Partial<VolumetricShapeParameters>): void {
    this.recoveryVolume = { ...this.recoveryVolume, ...parameters }
    this.graph?.setVolumetricShapeParameters?.(parameters)
    this.viewer.scene.requestRender()
  }

  setProceduralCloudViewerGamma(enabled: boolean): void {
    this.recoveryGamma = enabled
    this.graph?.setProceduralCloudViewerGamma?.(enabled)
    this.viewer.scene.requestRender()
  }

  async saveProceduralCloudTexture(): Promise<void> {
    const assets = this.assets
    if (assets == null) throw new Error('[CesiumEffects] cloud assets are not ready')
    const context = getCesiumContext(this.viewer.scene)
    switch (this.settings.caseId) {
      case '22-cloud-local-weather':
        await saveSourceProceduralTexture(
          context,
          assets.get('local-weather') as CesiumTexture,
          512,
          'local_weather.png',
          this.initializationAbort.signal
        )
        return
      case '23-cloud-shape':
        saveSourceProcedural3DTexture(
          context,
          assets.get('cloud-shape') as any,
          128,
          'shape.bin'
        )
        return
      case '24-cloud-shape-detail':
        saveSourceProcedural3DTexture(
          context,
          assets.get('cloud-shape-detail') as any,
          32,
          'shape_detail.bin'
        )
        return
      case '25-cloud-turbulence':
        await saveSourceProceduralTexture(
          context,
          assets.get('cloud-turbulence') as CesiumTexture,
          128,
          'turbulence.png',
          this.initializationAbort.signal
        )
        return
      default:
        throw new Error(`[CesiumEffects] case has no procedural cloud export: ${this.settings.caseId}`)
    }
  }

  resetTemporalHistory(): void {
    if (this.destroyed) return
    this.diagnostics.historyValid = false
    try {
      this.graph?.resetHistory?.()
    } catch (error) {
      // This public operation runs outside the frame gateway's try/catch.
      // A partially released history must enter the same terminal error path.
      this.handleFatal(error)
      throw error
    }
    this.viewer.scene.requestRender()
  }

  getPassTexture(name: string): CesiumTexture | undefined {
    if (this.destroyed || this.fatalPending) return undefined
    return this.graph?.getPassTexture(name)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.diagnostics.ready = false
    this.diagnostics.historyValid = false
    this.diagnostics.multisampling = undefined
    this.diagnostics.colorGrading = undefined
    this.lutPreviewRevision += 1
    this.colorGradingRevision += 1

    // Detach the whole ownership set before abort/child callbacks can reenter.
    const removeLifetimeAbort = this.removeLifetimeAbort
    const pendingGenerator = this.pendingGenerator
    const gateway = this.gateway
    const graph = this.graph
    const assets = this.assets
    this.removeLifetimeAbort = undefined
    this.pendingGenerator = undefined
    this.gateway = undefined
    this.graph = undefined
    this.assets = undefined

    this.attemptCleanup('lifetime-listener', () => removeLifetimeAbort?.())
    this.attemptCleanup('initialization-abort', () => this.initializationAbort.abort())
    this.attemptCleanup('pending-generator', () => pendingGenerator?.destroy())
    this.attemptCleanup('gateway', () => gateway?.destroy())
    this.attemptCleanup('graph', () => graph?.destroy())
    this.attemptCleanup('assets', () => assets?.destroy())
    if (owners.get(this.scene) === this) owners.delete(this.scene)
    if (gateway != null && !this.scene.isDestroyed()) {
      this.attemptCleanup('request-render', () => this.scene.requestRender())
    }
  }

  private attemptCleanup(owner: string, action: () => void): void {
    try {
      action()
    } catch {
      // Never export arbitrary exception strings into credential-bearing diagnostics.
      // A failed owner is not retried: its destructor may already be partially applied.
      this.diagnostics.cleanupFailures.push(owner)
    }
  }

  private async initialize(): Promise<void> {
    this.assertInitializing()
    const scene = this.scene
    if (owners.has(scene)) throw new Error('[CesiumEffects] Scene already has a geospatial runtime.')
    assertCesiumPrivateBridge(scene)
    owners.set(scene, this)
    const context = getCesiumContext(scene)
    const capabilityReport = inspectCapabilities(context, this.settings.clouds.enabled
      ? Math.max(256, this.settings.clouds.shadowMapSize, this.settings.clouds.shadowCascadeCount)
      : 256)
    Object.assign(this.diagnostics.capabilityReport, capabilityReport)
    if (!capabilityReport.supported) {
      throw new Error(
        `[CesiumEffects] capability gate failed: ${capabilityReport.failures.join(', ')}`
      )
    }
    const assets = new AssetStore(context, this.assetOptions)
    this.assets = assets
    try {
      // Building-block stories generate their procedural textures directly;
      // loading shape.bin/PNG/STBN first would introduce inputs absent from
      // the pinned Story. Full CloudsEffect stories still load source assets.
      const needsCloudAssets = this.settings.clouds.enabled
      const isLensStory = this.settings.caseId === '04-lens-flare'
      const isLutStory = /^(07|08|09|10|11)-lut-/u.test(this.settings.caseId)
      const isProceduralViewer = /^(22|23|24|25)-cloud-/u.test(this.settings.caseId)
      const isVolumetricShape = this.settings.caseId === '26-cloud-volumetric-shape'
      const isVanillaAtmosphere = this.settings.caseId === '15-atmosphere-vanilla'
      const isSkyEnvironment = this.settings.caseId === '17-sky-environment-map'
      const isSkyStory = this.settings.caseId === '16-sky-basic' || isSkyEnvironment
      const isStarsStory = this.settings.caseId === '18-stars-basic'
      const isAtmosphereTiles = /^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId)
      const isCloudsWithoutStars = this.settings.caseId === '27-clouds-basic' || this.settings.caseId === '28-clouds-custom-layers' ||
        /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId)
      const isCloudsOrigin = this.settings.caseId === '29-clouds-origin-rebasing'
      const isCloudsVanilla = this.settings.caseId === '30-clouds-vanilla'
      const combinedGenerator = isVanillaAtmosphere || isSkyStory || isAtmosphereTiles || isCloudsWithoutStars || isCloudsOrigin
      if (combinedGenerator && this.lutSource !== 'generator') {
        throw new Error(`[CesiumEffects] ${this.settings.caseId} requires the source GPU generator`)
      }
      if (combinedGenerator) this.diagnostics.lutSource = undefined
      if (isCloudsVanilla && this.lutSource !== 'exr') {
        throw new Error('[CesiumEffects] 30-clouds-vanilla requires the source EXR loader')
      }
      if (isStarsStory) this.diagnostics.lutSource = undefined
      if (isProceduralViewer || isVolumetricShape) {
        // These source Stories have no external inputs. Generate below; do not
        // make their ready state depend on atmosphere, Stars, SMAA or cloud files.
        this.diagnostics.lutSource = undefined
      } else if (isLensStory) {
        await assets.loadLensFlareHdri()
      } else if (isStarsStory) {
        await assets.loadStars()
      } else if (isLutStory) {
        await assets.loadAtmosphere({ includeStars: false })
      } else if (isVanillaAtmosphere) {
        // No default LUT loader exists in the pinned imperative Story.
        await Promise.all([assets.loadStars(), assets.loadThreeDfg(), assets.loadPostprocess()])
      } else if (isAtmosphereTiles) {
        // <Atmosphere> has no textures prop in the pinned Tiles Story: its
        // only atmosphere owner is the default combined-scattering generator.
        await Promise.all([assets.loadStars(), assets.loadPostprocess()])
      } else if (isSkyEnvironment) {
        await assets.loadThreeDfg()
      } else if (isCloudsWithoutStars) {
        // The pinned Story has <Atmosphere> with its default GPU generator,
        // Clouds and postprocessing, but no Stars or external atmosphere LUTs.
        await Promise.all([assets.loadClouds(), assets.loadPostprocess()])
      } else if (isCloudsOrigin) {
        // Source <Atmosphere> owns the generator; <Stars> is a scene input.
        // The white Standard sphere's r184 direct GGX multiscatter also samples
        // DFG, even without scene.environment or a directional shadow map.
        await Promise.all([assets.loadStars(), assets.loadThreeDfg(), assets.loadClouds(), assets.loadPostprocess()])
      } else if (isCloudsVanilla) {
        // The imperative Story owns the default four-output EXR loader,
        // Clouds and Lens/AgX/Dither, but no generator, Stars or SMAA.
        await Promise.all([assets.loadAtmosphereExr({ combinedScattering: true }), assets.loadClouds()])
        this.assertInitializing()
        assets.selectAtmosphereSource('exr')
      } else if (!isSkyStory) await Promise.all([
        assets.loadAtmosphere(),
        ...(needsCloudAssets ? [assets.loadClouds()] : []),
        assets.loadPostprocess(),
        ...(/^(13|14)-atmosphere-/u.test(this.settings.caseId)
          ? [assets.loadThreePhysicalLookups()]
          : []),
        ...(this.settings.environmentHdri === 'wooden-lounge'
          ? [assets.loadLensFlareHdri()]
          : [])
      ])
      this.assertInitializing()
      if (this.settings.colorGrading.enabled) {
        await this.setColorGrading(this.settings.colorGrading)
        this.assertInitializing()
      }
      const proceduralKinds: SourceProceduralCloudKind[] =
        this.settings.caseId === '22-cloud-local-weather'
          ? ['local-weather']
          : this.settings.caseId === '23-cloud-shape'
            ? ['shape']
            : this.settings.caseId === '24-cloud-shape-detail'
              ? ['shape-detail']
              : this.settings.caseId === '25-cloud-turbulence'
                ? ['turbulence']
                : this.settings.caseId === '26-cloud-volumetric-shape'
                  ? ['shape', 'shape-detail']
                  : []
      if (proceduralKinds.length > 0) {
        const generator = new SourceProceduralCloudTextures(context)
        try {
          const outputs = generator.generate(proceduralKinds)
          generator.transferOutputs()
          if (outputs['local-weather'] != null) {
            assets.replace('local-weather', outputs['local-weather'])
          }
          if (outputs.shape != null) assets.replace('cloud-shape', outputs.shape)
          if (outputs['shape-detail'] != null) {
            assets.replace('cloud-shape-detail', outputs['shape-detail'])
          }
          if (outputs.turbulence != null) {
            assets.replace('cloud-turbulence', outputs.turbulence)
          }
        } finally {
          generator.destroy()
        }
      }
      if (isLutStory || combinedGenerator) {
        await Promise.all([
          assets.loadAtmosphereGeneratorBaselines({ combinedScattering: combinedGenerator }),
          ...(isLutStory ? [assets.loadAtmosphereExr()] : [])
        ])
        this.assertInitializing()
        const generator = new SourcePrecomputedTexturesGenerator(context, {
          combinedScattering: combinedGenerator, retainDensity: isAtmosphereTiles
        })
        this.pendingGenerator = generator
        try {
          await generator.update(this.initializationAbort.signal)
          this.assertInitializing()
          const validation = {
            transmittance: generator.validate2D(
              'transmittance',
              assets.getGeneratorBaseline('transmittance')
            ),
            irradiance: generator.validate2D(
              'irradiance',
              assets.getGeneratorBaseline('irradiance')
            ),
            scattering: generator.validate3D(
              'scattering',
              assets.getGeneratorBaseline('scattering')
            ),
            ...(combinedGenerator ? {} : { 'single-mie': generator.validate3D(
              'single-mie',
              assets.getGeneratorBaseline('single-mie')
            ) }),
            'higher-order': generator.validate3D(
              'higher-order',
              assets.getGeneratorBaseline('higher-order')
            )
          }
          const validationFailures = Object.entries(validation)
            .filter(
              ([name, metrics]) =>
                !Number.isFinite(metrics.normalizedRmse) ||
                !Number.isFinite(metrics.maxAbsoluteError) ||
                metrics.normalizedRmse > 2e-3 ||
                metrics.maxAbsoluteError > 5e-3 ||
                (name === 'transmittance' &&
                  (metrics.actualMinimum < 0 || metrics.actualMaximum > 1))
            )
            .map(
              ([name, metrics]) =>
                `${name}: NRMSE=${metrics.normalizedRmse}, max=${metrics.maxAbsoluteError} at ${metrics.maxErrorIndex} (${metrics.actualAtMaxError} vs ${metrics.expectedAtMaxError}), range=[${metrics.actualMinimum}, ${metrics.actualMaximum}]`
            )
          if (validationFailures.length > 0) {
            throw new Error(
              `[CesiumEffects] GPU LUT mismatch: ${validationFailures.join('; ')}`
            )
          }
          this.diagnostics.lutValidation = validation
          const lightData = isVanillaAtmosphere || isCloudsOrigin ? generator.readLightData() : undefined
          const textures = generator.transferOutputs()
          if (textures.scatteringDensity != null) assets.replace('scattering-density', textures.scatteringDensity)
          assets.registerAtmosphereSource('generator', {
            transmittance: textures.transmittance,
            scattering: textures.scattering,
            irradiance: textures.irradiance,
            ...(textures.singleMie == null ? {} : { 'single-mie': textures.singleMie }),
            'higher-order': textures.higherOrder
          }, { combinedScattering: combinedGenerator, lightData })
          assets.selectAtmosphereSource(this.lutSource)
          this.diagnostics.lutSource = this.lutSource
        } finally {
          generator.destroy()
          if (this.pendingGenerator === generator) this.pendingGenerator = undefined
        }
      }
      this.assertInitializing()
      const graph: FrameGraphContract = isProceduralViewer
        ? new SourceProceduralCloudFrameGraph(context, assets, this.settings, scene.canvas)
        : isVolumetricShape
          ? new SourceVolumetricShapeFrameGraph(context, scene, assets)
        : isLensStory
        ? new SourceLensFlareFrameGraph(context, assets, this.settings)
        : isLutStory
          ? new SourceLutFrameGraph(context, assets, this.settings, scene.canvas)
          : isSkyStory
            ? new SourceSkyFrameGraph(context, assets, this.settings, scene.camera, isSkyEnvironment ? scene as any : undefined)
            : isStarsStory
              ? new SourceStarsFrameGraph(context, assets, this.settings, scene.camera, scene.canvas)
              : new EnvironmentFrameGraph(context, assets, this.settings, scene as any)
      this.graph = graph
      const gateway = new CesiumFrameGateway(scene, {
        execute: (_context, color, depth) => {
          this.diagnostics.multisampling = undefined
          graph.execute(color, depth)
          this.diagnostics.debugView = this.settings.debugView
          this.diagnostics.debugViewWarning = graph.debugViewWarning
          this.diagnostics.availableDebugViews = graph.availableDebugViews?.slice()
          this.diagnostics.frameNumber += 1
          this.diagnostics.historyValid = graph.historyValid
          this.diagnostics.passNames = graph.passNames.slice()
          this.diagnostics.multisampling = graph.multisampling
          this.diagnostics.unsupportedCommands = [...graph.unsupportedCommands]
          this.diagnostics.colorGrading = { enabled: this.settings.colorGrading.enabled,
            requestedFilm: this.settings.colorGrading.film, publishedFilm: assets.haldClutFilm, lutSize: assets.haldClutSize }
        },
        copy: (_context, framebuffer) => graph.copy(framebuffer),
        fatal: (error) => this.handleFatal(error)
      })
      this.gateway = gateway
      Object.assign(this.diagnostics.capabilityReport, gateway.capabilityReport)
      this.diagnostics.passNames = graph.passNames.slice()
      this.diagnostics.ready = true
      scene.requestRender()
    } catch (error) {
      this.destroy()
      throw error
    }
  }

  private handleFatal(error: unknown): void {
    if (this.destroyed || this.fatalPending) return
    this.fatalPending = true
    const message = error instanceof Error ? error.message : String(error)
    this.diagnostics.ready = false
    this.diagnostics.historyValid = false
    this.diagnostics.fatalError = message
    if (!this.diagnostics.unsupportedCommands.includes(message)) {
      this.diagnostics.unsupportedCommands.push(message)
    }
    // Page listeners abort the lifetime signal synchronously. Defer the event
    // as well as cleanup so they cannot remove/destroy the Gateway sentinel
    // while Scene.resolveFramebuffers is still between execute and copy.
    queueMicrotask(() => {
      if (this.destroyed) return
      try {
        this.viewer.scene.canvas.dispatchEvent(
          new CustomEvent(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, { detail: { message, error } })
        )
      } finally {
        this.destroy()
      }
    })
  }

  private assertInitializing(): void {
    if (this.destroyed || this.initializationAbort.signal.aborted) {
      throw new DOMException('[CesiumEffects] runtime initialization canceled', 'AbortError')
    }
  }

  private async rebuildLutPreview(): Promise<void> {
    const assets = this.assets
    if (assets == null || this.destroyed || !this.lutPreviewExr) return
    const revision = ++this.lutPreviewRevision
    const name = lutTextureName(this.settings.caseId)
    const texture = await createSourceLutExrPreview(
      getCesiumContext(this.viewer.scene),
      createLutTextureSpec(this.settings.caseId, assets)
    )
    if (
      revision !== this.lutPreviewRevision ||
      this.destroyed ||
      !this.lutPreviewExr ||
      this.assets !== assets
    ) {
      if (!texture.isDestroyed()) texture.destroy()
      return
    }
    assets.setLutViewerTexture(name, texture)
    this.viewer.scene.requestRender()
  }
}

export async function createGeospatialEnvironmentRuntime(
  viewer: Viewer,
  options: GeospatialEnvironmentOptions
): Promise<GeospatialEnvironmentRuntime> {
  if (viewer == null || typeof viewer.isDestroyed !== 'function' || viewer.isDestroyed() || !viewer.scene) {
    throw new TypeError('[CesiumEffects] A live Cesium Viewer is required.')
  }
  const runtime = new RuntimeImpl(viewer, options)
  await runtime.ready
  return runtime
}
