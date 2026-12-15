import {
  Cartesian2,
  Cartesian3,
  Cartesian4,
  Color,
  Ellipsoid,
  JulianDate,
  Math as CesiumMath,
  Matrix3,
  Matrix4,
  PixelDatatype,
  PixelFormat,
  Transforms
} from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import { getCesiumUniformState, getCesiumUniformCameraPosition } from '../bridge/cesium-1.133'
import { SourceNormalScreenPass } from '../bridge/cesium-1.133/SourceNormalScreenPass'
import { SourceTilesNormalPass } from '../bridge/cesium-1.133/SourceTilesNormalPass'
import turbo from '../vendor/three-geospatial/core/shaders/turbo.glsl?raw'
import { DEBUG_TEXTURE_VIEWS, debugViewTextureName, unavailableDebugViewMessage } from './debugViewTextures'
import type {
  CesiumFramebuffer,
  CesiumPrivateContext,
  CesiumPrivateDrawCommand,
  CesiumTexture
} from '../bridge/cesium-1.133'
import type {
  AtmosphereParameters,
  CloudParameters,
  ColorGradingParameters,
  DebugView,
  GBufferOutput,
  LensFlareParameters,
  LutViewerParameters,
  QualityPreset,
  ToneMappingMode
} from '../runtime/types'
import type { VolumetricShapeParameters, GeospatialRecoveryFrameState } from '../runtime/types'
import { CloudPipeline } from '../clouds/CloudPipeline'
import { getSourceCloudWorldToECEF } from '../source-port/SourceCloudWorldFrame'
import { SourceCloudAtmosphereComposition } from '../source-port/SourceCloudAtmosphereComposition'
import { SourceEmptyTexture2D } from '../bridge/cesium-1.133/SourceEmptyTexture2D'
import sourceCloudVanillaOutput from '../source-port/source-cloud-vanilla-output.json'
import { SourceVolumetricShapePass } from '../clouds/SourceVolumetricShapePass'
import { SourceLensFlarePipeline } from '../effects/SourceLensFlarePipeline'
import { SourceDirectionalShadowPass } from '../effects/SourceDirectionalShadowPass'
import { SourceLittlestTokyoLightPass } from '../effects/SourceLittlestTokyoLightPass'
import { PvsGBufferPass } from '../gbuffer/PvsGBufferPass'
import { PvsLightingMaskPass } from '../gbuffer/PvsLightingMaskPass'
import { StarCatalogPass } from '../sky/StarCatalogPass'
import { SourceEnvironmentTorusPass } from '../sky/SourceEnvironmentTorusPass'
import { SourceEnvironmentModelPass } from '../sky/SourceEnvironmentModelPass'
import { SourceSkyEnvironmentMap } from '../sky/SourceSkyEnvironmentMap'
import copyShader from '../shaders/copy.frag?raw'
import {
  createSourceAerialPerspectiveShader,
  createSourceAerialPerspectiveVertexShader,
  createSourceSkyShader
} from '../source-port/SourceAtmosphereShaders'
import { createSourceAtmosphereUniforms, SOURCE_ATMOSPHERE_PARAMETER_SNAPSHOT } from '../source-port/SourceAtmosphereUniforms'
import {
  createSourceCloudOffsets,
  setSourceCloudOffsets,
  updateSourceCloudOffsets,
  type SourceCloudOffsets
} from '../source-port/SourceCloudMotion'
import { SOURCE_STARS_COMPOSITE_SHADER } from '../source-port/SourceStarsShaders'
import { SOURCE_LENS_FLARE_HDRI_SHADER } from '../source-port/SourceLensFlareStoryShaders'
import { SourceLensFlareEnvironment } from '../effects/SourceLensFlareEnvironment'
import {
  createSourceGeometryEffectShader,
  SOURCE_DEPTH_EFFECT_SHADER
} from '../source-port/SourceGBufferShaders'
import {
  createSourceAcesFilmicToneMappingShader,
  createSourceAgXToneMappingShader,
  createSourceCineonToneMappingShader,
  createSourceDitheringShader,
  createSourceLinearToneMappingShader,
  createSourceReinhardToneMappingShader,
  createSourceSmaaEdgeShader,
  createSourceSmaaNeighborhoodShader,
  createSourceSmaaNeighborhoodVertexShader,
  createSourceSmaaWeightsShader
} from '../source-port/SourcePostProcessShaders'
import { SOURCE_SKY_TORUS_COMPOSITE_SHADER } from '../source-port/SourceThreePhysicalShaders'
import { SOURCE_HALD_CLUT_SHADER } from '../source-port/SourceHaldClutShaders'
import { getSourceSkyLightCoefficients, getSourceSunLightColor, getSourceSunLightLuminance } from '../source-port/SourceSunLightColor'
import { SOURCE_LAMBERT_LIGHT_SHADER } from '../source-port/SourceLambertLightShader'
import { SOURCE_STANDARD_LIGHT_SHADER, SOURCE_STANDARD_UNSHADOWED_LIGHT_SHADER } from '../source-port/SourceStandardLightShaders'
import { SOURCE_VANILLA_LIGHT_SHADER } from '../source-port/SourceVanillaLightShader'
import {
  getSourceMoonDirectionEcef,
  getSourceSunDirectionEcef
} from '../source-port/SourceCelestialDirections'
import {
  SOURCE_DATA_3D_TEXTURE_VIEWER_SHADER,
  SOURCE_DATA_TEXTURE_VIEWER_SHADER
} from '../source-port/SourceLutViewerShaders'
import {
  SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER,
  SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER
} from '../source-port/SourceProceduralCloudViewerShaders'
import { FullscreenPass } from './FullscreenPass'
import { SourceTilesDebugPass, SOURCE_TILES_NORMAL_INPUT, SOURCE_TILES_NORMAL_CLEAR, SOURCE_TILES_PROJECTED_DEPTH } from './SourceTilesDebugPass'
import { SourceSceneDepthPass } from '../bridge/cesium-1.133/SourceSceneDepthPass'

export function createSourceToneMappingShader(mode: ToneMappingMode): string {
  switch (mode) {
    case 'linear':
      return createSourceLinearToneMappingShader()
    case 'reinhard':
      return createSourceReinhardToneMappingShader()
    case 'cineon':
      return createSourceCineonToneMappingShader()
    case 'aces-filmic':
      return createSourceAcesFilmicToneMappingShader()
    case 'agx':
      return createSourceAgXToneMappingShader()
  }
}

export interface FrameGraphSettings {
  atmosphere: AtmosphereParameters
  clouds: CloudParameters
  qualityPreset: QualityPreset
  debugView: DebugView
  lutViewer: LutViewerParameters
  lensFlare: boolean
  lensFlareParameters: LensFlareParameters
  toneMappingMode: ToneMappingMode
  colorGrading: ColorGradingParameters
  environmentHdri?: 'wooden-lounge'
  environmentOrigin?: [number, number, number]
  gbufferOutput: GBufferOutput
  gbufferDepth: boolean
  toneMapping: boolean
  smaa: boolean
  dither: boolean
  julianDate: JulianDate
  celestialAnimate: boolean
  celestialTimeScale: number
  celestialLoopSeconds?: number
  caseId: string
  strict: boolean
}

class FrameGraphCleanupError extends Error {
  readonly cleanupFailures: readonly string[]

  constructor(cleanupFailures: readonly string[]) {
    super(`[CesiumEffects] frame graph destroy failed for ${cleanupFailures.join(', ')}`)
    this.name = 'FrameGraphCleanupError'
    this.cleanupFailures = [...cleanupFailures]
  }
}

export class EnvironmentFrameGraph {
  readonly cleanupFailures: string[] = []
  readonly passNames = [
    'stars',
    'source-background-sky',
    'source-background-stars',
    'cloud-shadow-0',
    'cloud-shadow-1',
    'cloud-shadow-2',
    'cloud-shadow-3',
    'cloud-raymarch-color',
    'cloud-raymarch-aux',
    'cloud-raymarch-shadow-length',
    'cloud-history-color',
    'cloud-history-shadow-length',
    'local-weather',
    'cloud-shape',
    'cloud-shape-detail',
    'cloud-turbulence',
    'source-volumetric-shape',
    'transmittance',
    'scattering',
    'irradiance',
    'single-mie',
    'higher-order',
    'lighting-mask',
    'source-albedo-carrier',
    'source-directional-shadow',
    'source-sun-sky-light',
    'source-littlest-tokyo-local-lights',
    'source-surface-composite',
    'environment-hdr',
    'source-model-environment',
    'environment-torus-hdr',
    'environment-sky-torus-hdr',
    'environment-stars-hdr',
    'lens-threshold',
    'lens-down-0',
    'lens-down-1',
    'lens-down-2',
    'lens-down-3',
    'lens-down-4',
    'lens-down-5',
    'lens-down-6',
    'lens-down-7',
    'lens-up-0',
    'lens-up-1',
    'lens-up-2',
    'lens-up-3',
    'lens-up-4',
    'lens-up-5',
    'lens-up-6',
    'lens-kawase-0',
    'lens-kawase-1',
    'lens-kawase-2',
    'lens-preblur-copy',
    'lens-features',
    'lens',
    'tone-mapping',
    'hald-clut',
    'smaa-edges',
    'smaa-weights',
    'smaa-neighborhood',
    'dither'
  ]

  private readonly context: CesiumPrivateContext
  private readonly scene: import('../bridge/cesium-1.133').CesiumScenePrivate
  private readonly assets: AssetStore
  private readonly settings: FrameGraphSettings
  private readonly passes: Array<FullscreenPass | SourceSceneDepthPass>
  private readonly passTextures = new Map<string, CesiumTexture>()
  private readonly gbuffer: PvsGBufferPass
  private readonly lightingMask: PvsLightingMaskPass
  private readonly stars?: StarCatalogPass
  private clouds?: CloudPipeline
  private cloudTilesOwnerKey?: string
  private cloudStoryOwnerKey?: string
  private readonly cloudComposition?: SourceCloudAtmosphereComposition
  private sourceEmptyTexture?: SourceEmptyTexture2D
  private readonly volumetricShape?: SourceVolumetricShapePass
  private readonly lensFlare: SourceLensFlarePipeline
  private readonly directionalShadow?: SourceDirectionalShadowPass
  private readonly littlestTokyoLights?: SourceLittlestTokyoLightPass
  private readonly skyEnvironmentMap?: SourceSkyEnvironmentMap
  private readonly lensEnvironment?: SourceLensFlareEnvironment
  private readonly environmentTorus?: SourceEnvironmentTorusPass
  private readonly environmentModel?: SourceEnvironmentModelPass
  private readonly texelSize = new Cartesian2(1, 1)
  private readonly cloudOffsets: SourceCloudOffsets
  private readonly sunDirection = new Cartesian3(1, 0, 0)
  private readonly cloudWorldToECEF = Matrix4.clone(Matrix4.IDENTITY)
  private readonly moonDirection = new Cartesian3(-1, 0, 0)
  private readonly environmentWorldToLocal = new Matrix3()
  private readonly identity = Matrix4.clone(Matrix4.IDENTITY)
  private readonly fullCameraInverseProjection = new Matrix4()
  private readonly cameraPosition = new Cartesian3()
  private readonly altitudeCorrection = new Cartesian3()
  private readonly sourceLightPositionECEF = new Cartesian3()
  private readonly sourceSunLightColor = new Cartesian3()
  private readonly sourceShadowEyeMatrix = new Matrix4()
  private readonly sourceSkyLightCoefficients = Array.from({ length: 9 }, () => new Cartesian3())
  private readonly sourceSkyProbeNormalECEF = new Cartesian3()
  private readonly sourceLightCorrectedPosition = new Cartesian3()
  private readonly sourceLightAltitudeCorrection = new Cartesian3()
  private readonly surfacePosition = new Cartesian3()
  private readonly surfaceNormal = new Cartesian3()
  private readonly ellipsoidRadii = Cartesian3.clone(Ellipsoid.WGS84.radii)
  private readonly groundAlbedo = new Cartesian3()
  private readonly viewportResolution = new Cartesian2(1, 1)
  private readonly projectedScale = new Cartesian4()
  private readonly colorGradingScale = new Cartesian3(1, 1, 1)
  private readonly colorGradingOffset = new Cartesian3(0, 0, 0)
  private geometricErrorCorrectionAmount = 0
  private readonly layerAltitude = new Cartesian4()
  private readonly layerHeight = new Cartesian4()
  private readonly layerDensity = new Cartesian4()
  private readonly layerShape = new Cartesian4()
  private readonly layerDetail = new Cartesian4()
  private readonly layerWeatherExponent = new Cartesian4()
  private readonly layerBias = new Cartesian4()
  private readonly layerFilterWidth = new Cartesian4()
  private readonly layerShadow = new Cartesian4()
  private environment: FullscreenPass
  private sourceAlbedo: FullscreenPass
  private readonly sourceBackgroundSky?: FullscreenPass
  private readonly sourceBackgroundStars?: FullscreenPass
  private lightSource: FullscreenPass
  private emissiveComposite: FullscreenPass
  private surfaceComposite: FullscreenPass
  private readonly torusComposite?: FullscreenPass
  private starsComposite?: FullscreenPass
  private tilesDebug?: SourceTilesDebugPass
  private readonly tilesNormalInput?: FullscreenPass
  private readonly cloudTilesNormal?: SourceTilesNormalPass
  private readonly sourceCloudSceneDepth?: FullscreenPass | SourceSceneDepthPass
  private localWeatherDebug: FullscreenPass
  private cloudShapeDebug: FullscreenPass
  private cloudShapeDetailDebug: FullscreenPass
  private cloudTurbulenceDebug: FullscreenPass
  private lutTransmittanceDebug: FullscreenPass
  private lutScatteringDebug: FullscreenPass
  private lutIrradianceDebug: FullscreenPass
  private lutSingleMieDebug: FullscreenPass
  private lutHigherOrderDebug: FullscreenPass
  private gbufferNormalView: FullscreenPass
  private gbufferPbrView: FullscreenPass
  private gbufferDepthView: FullscreenPass
  private tone?: FullscreenPass
  private colorGrade?: FullscreenPass
  private readonly cloudVanillaOutput?: FullscreenPass
  private smaaEdges?: FullscreenPass
  private smaaWeights?: FullscreenPass
  private smaaNeighborhood?: FullscreenPass
  private dither?: FullscreenPass
  private sceneColor?: CesiumTexture
  private sceneDepth?: CesiumTexture
  private starTexture?: CesiumTexture
  private cloudColor?: CesiumTexture
  private cloudAux?: CesiumTexture
  // clouds.frag writes front depth in r and UV velocity in gb. Use the
  // source debug scales without touching the attachment used by cloud resolve.
  private readonly cloudAuxView = new FullscreenPass({
    name: 'cloud-aux-view',
    pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
    fragmentShader: `
uniform sampler2D auxiliary;
uniform float maxRayDistance;
uniform bool showDepth;
in vec2 v_textureCoordinates;
${turbo}
void main() {
  vec3 data = texture(auxiliary, v_textureCoordinates).rgb;
  vec3 color = showDepth
    ? turbo(clamp(data.r / maxRayDistance, 0.0, 1.0))
    : vec3(abs(data.gb) * 10.0, 0.0);
  out_FragColor = vec4(color, 1.0);
}`,
    uniforms: {
      auxiliary: () => this.cloudAux,
      maxRayDistance: () => this.settings.clouds.maxRayDistance,
      showDepth: () => this.settings.debugView === 'cloud-depth'
    }
  })
  private cloudShadowLength?: CesiumTexture
  private cloudShadow0?: CesiumTexture
  private lensColor?: CesiumTexture
  private colorGradedColor?: CesiumTexture
  private environmentWithGeometry?: CesiumTexture
  private environmentInputColor?: CesiumTexture
  private sourceAlbedoColor?: CesiumTexture
  private sourceBackgroundColor?: CesiumTexture
  private lightSourceColor?: CesiumTexture
  private lightSourceWithEmissive?: CesiumTexture
  private surfaceCompositeColor?: CesiumTexture
  private finalTexture?: CesiumTexture
  private normalScreen?: SourceNormalScreenPass
  private normalScreenFrame = false
  private cloudTilesScreenFrame = false
  private copyCommand?: CesiumPrivateDrawCommand
  private compiledEnvironmentVariant = ''
  private frameNumber = 0
  private previousFrameTime = performance.now() / 1000
  private readonly celestialTimeOrigin = new JulianDate()
  private destroyed = false

  constructor(
    context: CesiumPrivateContext,
    assets: AssetStore,
    settings: FrameGraphSettings,
    scene: import('../bridge/cesium-1.133').CesiumScenePrivate
  ) {
    this.context = context
    this.scene = scene
    this.assets = assets
    this.settings = settings
    if (settings.caseId === '27-clouds-basic' || settings.caseId === '29-clouds-origin-rebasing') {
      this.cloudStoryOwnerKey = this.sourceCloudStoryKey()
    }
    if (settings.caseId === '29-clouds-origin-rebasing') {
      getSourceCloudWorldToECEF(Cartesian3.fromArray(settings.environmentOrigin ?? [6378137, 0, 0]), this.cloudWorldToECEF)
      this.passNames = this.passNames.filter(name => name !== 'environment-stars-hdr')
    }
    if (settings.caseId === '27-clouds-basic' || settings.caseId === '28-clouds-custom-layers' || settings.caseId === '30-clouds-vanilla' ||
      /^(31|32|33)-clouds-tiles-/u.test(settings.caseId)) {
      this.passNames = this.passNames.filter(name => !name.includes('stars'))
    }
    if (/^(31|32|33)-clouds-tiles-/u.test(settings.caseId)) {
      this.passNames.push('source-cloud-scene-depth', 'source-tiles-normal-input')
      this.cloudComposition = new SourceCloudAtmosphereComposition('frame')
      this.cloudTilesOwnerKey = this.sourceCloudTilesKey()
    }
    if (settings.caseId === '30-clouds-vanilla') {
      this.cloudComposition = new SourceCloudAtmosphereComposition()
      this.passNames = this.passNames.filter(name => !name.startsWith('smaa-') && !['lens', 'tone-mapping', 'hald-clut', 'dither'].includes(name))
      this.passNames.push('source-cloud-scene-depth', 'source-lens-agx-dither')
    }
    const atmosphereTiles = /^(19|20)-atmosphere-tiles-/u.test(settings.caseId)
    // A host Viewer can use logarithmic depth and multiple clipped frustums.
    // Reconstruct against its full camera using the G-buffer's eye distances.
    const sdkClouds = settings.caseId === 'environment' && settings.clouds.enabled
    const useFullCamera = settings.caseId === 'environment' || atmosphereTiles ||
      settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(settings.caseId)
    const projection = (): Matrix4 => useFullCamera
      ? scene.camera.frustum.projectionMatrix
      : getCesiumUniformState(context).projection
    const inverseProjection = (): Matrix4 => useFullCamera
      ? Matrix4.inverse(scene.camera.frustum.projectionMatrix, this.fullCameraInverseProjection)
      : getCesiumUniformState(context).inverseProjection
    this.cloudOffsets = createSourceCloudOffsets(settings.clouds)
    JulianDate.clone(settings.julianDate, this.celestialTimeOrigin)
    this.gbuffer = new PvsGBufferPass(scene,
      settings.caseId === '13-atmosphere-lighting-mask' || settings.caseId === '14-atmosphere-origin-rebasing' ||
      settings.caseId === '15-atmosphere-vanilla' || settings.caseId === '29-clouds-origin-rebasing',
      () => this.directionalShadow?.normalBias ?? 0,
      settings.caseId === '30-clouds-vanilla'
        ? new Color(SOURCE_TILES_NORMAL_CLEAR.x, SOURCE_TILES_NORMAL_CLEAR.y, SOURCE_TILES_NORMAL_CLEAR.z, SOURCE_TILES_NORMAL_CLEAR.w)
        : undefined,
      /^(19|20)-atmosphere-tiles-|^(31|32|33)-clouds-tiles-/u.test(settings.caseId),
      settings.caseId === 'environment')
    this.sourceCloudSceneDepth = /^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ? new SourceSceneDepthPass(scene,
      texture => this.gbuffer.getSourceTileColorTexture(texture)) : sdkClouds || settings.caseId === '30-clouds-vanilla' ? new FullscreenPass({
      name: 'source-cloud-scene-depth', fragmentShader: SOURCE_TILES_PROJECTED_DEPTH,
      pixelFormat: PixelFormat.RED, pixelDatatype: PixelDatatype.FLOAT, nearestSampling: true,
      uniforms: { distanceBuffer: () => this.gbuffer.distanceTexture,
        projectionMatrix: projection, inverseProjectionMatrix: inverseProjection }
    }) : undefined
    this.lightingMask = new PvsLightingMaskPass(scene)
    // 19/20 still use the representation adapter. Cloud Tiles use the source
    // geometry override directly, with an independent NormalPass target.
    this.cloudTilesNormal = /^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ? new SourceTilesNormalPass(scene) : undefined
    this.tilesNormalInput = atmosphereTiles ? new FullscreenPass({
      name: 'source-tiles-normal-input', fragmentShader: SOURCE_TILES_NORMAL_INPUT, nearestSampling: true,
      uniforms: { geometryBuffer: () => this.gbuffer.normalTexture, distanceBuffer: () => this.gbuffer.distanceTexture,
        sourceClearNormal: SOURCE_TILES_NORMAL_CLEAR, hasNormalPass: () => this.settings.atmosphere.normals }
    }) : undefined
    this.stars = settings.caseId === '27-clouds-basic' || settings.caseId === '28-clouds-custom-layers' || settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ? undefined : new StarCatalogPass(
      context,
      assets,
      assets.stars!,
      atmosphereTiles ? { camera: scene.camera, canvas: scene.canvas } : undefined
    )
    // The source stories without <Clouds> do not construct or execute the
    // cloud effect at all. Keeping this optional is both semantically exact
    // and avoids allocating its shadow/history graph for Sky/Core stories.
    this.clouds = settings.clouds.enabled && (!/^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ||
      settings.gbufferOutput !== 'normal' && !settings.gbufferDepth)
        ? new CloudPipeline(context, assets, settings.clouds, {
          shadowMaxFar: /^(27|28|29)-clouds-/u.test(settings.caseId) ? 1e5 : null,
          shadowFarScale: /^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ? 0.25 : 1,
          projectedSceneDepth: this.sourceCloudSceneDepth != null
        })
      : undefined
    this.volumetricShape =
      settings.caseId === '26-cloud-volumetric-shape'
        ? new SourceVolumetricShapePass(context, scene, assets)
        : undefined
    this.lensFlare = new SourceLensFlarePipeline(context, 0, settings.caseId !== '30-clouds-vanilla')
    const sourceShadowOptions =
      settings.caseId === '13-atmosphere-lighting-mask'
        ? { distance: 80, extent: 60, normalBias: 0.1, far: 160 }
        : settings.caseId === '14-atmosphere-origin-rebasing'
        ? { distance: 5, extent: 4, normalBias: 0.1 }
        : settings.caseId === '15-atmosphere-vanilla'
          ? { distance: 300, extent: 300, normalBias: 1, worldFrame: 'ecef' as const }
          : undefined
    this.directionalShadow =
      sourceShadowOptions == null
        ? undefined
        : new SourceDirectionalShadowPass(
            scene,
            Cartesian3.fromArray(settings.environmentOrigin ?? [0, 0, 0]),
            sourceShadowOptions
          )
    this.littlestTokyoLights =
      settings.caseId === '14-atmosphere-origin-rebasing'
        ? new SourceLittlestTokyoLightPass(
            context,
            Cartesian3.fromArray(settings.environmentOrigin ?? [0, 0, 0]),
            this.gbuffer,
            assets
          )
        : undefined
    this.skyEnvironmentMap =
      settings.caseId === '13-atmosphere-lighting-mask' ||
      settings.caseId === '17-sky-environment-map'
          ? new SourceSkyEnvironmentMap(
            context,
            assets,
            Cartesian3.fromArray(settings.environmentOrigin ?? [0, 0, 0]),
            () => this.sunDirection,
            () => this.moonDirection,
            settings.caseId === '13-atmosphere-lighting-mask'
              ? { sun: false, moon: true, sunAngularRadius: 0.004675, correctAltitude: settings.atmosphere.correctAltitude }
              : { sun: true, moon: true, sunAngularRadius: 0.1, correctAltitude: settings.atmosphere.correctAltitude }
          )
        : undefined
    this.environmentTorus =
      settings.caseId === '17-sky-environment-map'
        ? new SourceEnvironmentTorusPass(
            context,
            scene,
            Cartesian3.fromArray(settings.environmentOrigin ?? [0, 0, 0]),
            assets
          )
        : undefined
    this.environmentModel =
      settings.caseId === '13-atmosphere-lighting-mask'
        ? new SourceEnvironmentModelPass(context, this.gbuffer, assets)
        : undefined
    this.updateLayerVectors()
    if (settings.environmentHdri != null) {
      this.updateEnvironmentWorldFrame(Cartesian3.fromArray(settings.environmentOrigin ?? [6378137, 0, 0]))
    }

    this.lensEnvironment = settings.environmentHdri === 'wooden-lounge'
      ? new SourceLensFlareEnvironment(context, assets.get('wooden-lounge-hdr') as CesiumTexture)
      : undefined
    this.environment = new FullscreenPass({
      name: 'environment-hdr',
      fragmentShader: this.createEnvironmentShader(),
      vertexShader: settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(settings.caseId)
        ? createSourceAerialPerspectiveVertexShader(settings.atmosphere.correctGeometricError) : undefined,
      uniforms: {
        ...createSourceAtmosphereUniforms(assets),
        environmentCubeMap: () => this.lensEnvironment!.texture,
        environmentWorldToLocal: () => this.environmentWorldToLocal,
        inputBuffer: () => this.environmentInputColor ?? this.sceneColor,
        depthBuffer: () => this.sourceCloudSceneDepth?.outputTexture ?? this.sceneDepth,
        distanceBuffer: () => this.gbuffer.distanceTexture,
        normalBuffer: () => this.cloudTilesNormal != null ? this.cloudTilesNormal.outputTexture
          : this.tilesNormalInput == null ? this.gbuffer.normalTexture : this.tilesNormalInput.outputTexture,
        lightingMaskBuffer: () => this.lightingMask.texture,
        projectionMatrix: projection,
        viewMatrix: () => (this.context as any).uniformState.view,
        inverseProjectionMatrix: inverseProjection,
        inverseViewMatrix: () => (this.context as any).uniformState.inverseView,
        cameraPosition: () => this.cameraPosition,
        sourceCameraHeight: () => this.settings.atmosphere.correctAltitude
          ? this.scene.camera.positionCartographic.height
          : Cartesian3.magnitude(this.cameraPosition) - SOURCE_ATMOSPHERE_PARAMETER_SNAPSHOT.bottomRadius,
        sourceScatteringDensity: () => assets.get('scattering-density'),
        cameraNear: () => (this.context as any).uniformState.entireFrustum.x,
        cameraFar: () => (this.context as any).uniformState.entireFrustum.y,
        bottomRadius: 6360000,
        ellipsoidRadii: () => this.ellipsoidRadii,
        worldToECEFMatrix: () => this.identity,
        altitudeCorrection: () => this.altitudeCorrection,
        geometricErrorCorrectionAmount: () => this.geometricErrorCorrectionAmount,
        sunDirection: () => this.sunDirection,
        cosSunAngularRadius: Math.cos(0.004675),
        moonDirection: () => this.moonDirection,
        moonAngularRadius: 0.0045,
        lunarRadianceScale: 1,
        groundAlbedo: () => {
          const value = this.settings.atmosphere.groundAlbedo
          return Cartesian3.fromElements(value[0], value[1], value[2], this.groundAlbedo)
        },
        albedoScale: () => this.settings.atmosphere.albedoScale,
        overlayBuffer: () => this.cloudComposition == null ? this.cloudColor : this.cloudComposition.aerial.uniforms.get('overlayBuffer')!.value,
        shadowBuffer: () => this.cloudComposition == null ? this.clouds?.aerialShadowTexture : this.cloudComposition.aerial.uniforms.get('shadowBuffer')!.value,
        shadowMapSize: () => this.cloudComposition == null ? this.clouds?.aerialShadowMapSize : this.cloudComposition.aerial.uniforms.get('shadowMapSize')!.value,
        shadowIntervals: () => this.cloudComposition == null ? this.clouds?.aerialShadowIntervals : this.cloudComposition.aerial.uniforms.get('shadowIntervals')!.value,
        shadowMatrices: () => this.cloudComposition == null ? this.clouds?.aerialShadowMatrices : this.cloudComposition.aerial.uniforms.get('shadowMatrices')!.value,
        inverseShadowMatrices: () => this.cloudComposition == null ? this.clouds?.aerialInverseShadowMatrices : this.cloudComposition.aerial.uniforms.get('inverseShadowMatrices')!.value,
        shadowFar: () => this.cloudComposition == null ? this.clouds?.aerialShadowFar ?? 1 : this.cloudComposition.aerial.uniforms.get('shadowFar')!.value,
        shadowTopHeight: () => this.cloudComposition == null ? this.clouds?.aerialShadowTopHeight ?? 0 : this.cloudComposition.aerial.uniforms.get('shadowTopHeight')!.value,
        shadowRadius: 3,
        stbnTexture: () => assets.get('stbn'),
        frame: () => this.frameNumber,
        shadowLengthBuffer: () => {
          const texture = this.cloudComposition == null ? this.cloudShadowLength : this.cloudComposition.aerial.uniforms.get('shadowLengthBuffer')!.value
          // r3f retains this wrapper until its next useFrame after lightShafts
          // is disabled. Match the source's disposed-target sampler binding;
          // do not change that handoff, the Aerial define or the old wrapper.
          if (texture?.isDestroyed?.() !== true) return texture
          this.sourceEmptyTexture ??= new SourceEmptyTexture2D(this.context)
          return this.sourceEmptyTexture.texture
        },
        resolution: () => this.viewportResolution
      }
    })
    this.sourceBackgroundSky =
      settings.caseId === '12-atmosphere-lighting' || settings.caseId === '14-atmosphere-origin-rebasing' ||
      settings.caseId === '15-atmosphere-vanilla' || settings.caseId === '29-clouds-origin-rebasing' || atmosphereTiles
        ? new FullscreenPass({
            name: 'source-background-sky',
            fragmentShader: this.createSourceBackgroundSkyShader(),
            uniforms: {
              ...createSourceAtmosphereUniforms(assets),
              inverseProjectionMatrix: inverseProjection,
              inverseViewMatrix: () => (this.context as any).uniformState.inverseView,
              cameraPosition: () => this.cameraPosition,
              worldToECEFMatrix: () => this.identity,
              altitudeCorrection: () => this.altitudeCorrection,
              sunDirection: () => this.sunDirection,
              // Vanilla calls new SkyMaterial() without the radius setter.
              // Preserve that pinned constructor value, despite the uniform name.
              cosSunAngularRadius: settings.caseId === '15-atmosphere-vanilla' || settings.caseId === '29-clouds-origin-rebasing' || atmosphereTiles ? 0.004675 : Math.cos(0.004675),
              moonDirection: () => this.moonDirection,
              moonAngularRadius: 0.0045,
              lunarRadianceScale: 1,
              groundAlbedo: () => {
                const value = this.settings.atmosphere.groundAlbedo
                return Cartesian3.fromElements(value[0], value[1], value[2], this.groundAlbedo)
              }
            }
          })
        : undefined
    this.sourceBackgroundStars =
      this.sourceBackgroundSky == null
        ? undefined
        : new FullscreenPass({
            name: 'source-background-stars',
            fragmentShader: SOURCE_STARS_COMPOSITE_SHADER,
            uniforms: {
              environmentBuffer: () => this.sourceBackgroundSky?.outputTexture,
              starsBuffer: () => this.starTexture,
              distanceBuffer: () => this.gbuffer.distanceTexture,
              geometryMaskEnabled: 0
            }
          })
    this.sourceAlbedo = new FullscreenPass({
      name: 'source-albedo-carrier',
      // Cloud Tiles color and D24 are attachments of the same complete-camera
      // draw. Do not remask it using the independently rasterized log GBuffer.
      fragmentShader: /^(31|32|33)-clouds-tiles-/u.test(settings.caseId) ? `
uniform sampler2D albedoBuffer;
in vec2 v_textureCoordinates;
void main() { out_FragColor = texture(albedoBuffer, v_textureCoordinates); }
` : `
precision highp float;
uniform sampler2D sceneBuffer;
uniform sampler2D albedoBuffer;
uniform sampler2D distanceBuffer;
in vec2 v_textureCoordinates;
void main() {
  vec4 sceneColor = texture(sceneBuffer, v_textureCoordinates);
  vec4 albedo = texture(albedoBuffer, v_textureCoordinates);
  float hasOpaqueGeometry = step(1e-6, texture(distanceBuffer, v_textureCoordinates).r);
  out_FragColor = mix(sceneColor, albedo, hasOpaqueGeometry);
}`,
      uniforms: {
        sceneBuffer: () => this.sourceBackgroundColor ?? this.sceneColor,
        albedoBuffer: () => /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId)
          ? (this.sourceCloudSceneDepth as SourceSceneDepthPass).colorTexture : this.gbuffer.albedoTexture,
        distanceBuffer: () => this.gbuffer.distanceTexture
      }
    })
    this.lightSource = new FullscreenPass({
      name: 'source-sun-sky-light',
      fragmentShader: this.createLightSourceShader(),
      uniforms: {
        ...createSourceAtmosphereUniforms(assets),
        inputBuffer: () => this.sourceAlbedoColor,
        distanceBuffer: () => this.gbuffer.distanceTexture,
        sourceSunLightColor: () => this.sourceSunLightColor,
        sourceSkyLightCoefficients: () => this.sourceSkyLightCoefficients,
        sourceSunLightEnabled: () => Number(this.settings.atmosphere.sunLight),
        sourceSkyLightEnabled: () => Number(this.settings.atmosphere.skyLight && !(this.settings.caseId === '13-atmosphere-lighting-mask' && this.settings.atmosphere.environmentMapEnabled)),
        sourceMaterialBuffer: () => this.gbuffer.specularTexture,
        sourcePerspectiveCamera: () => this.isPerspectiveCamera(),
        depthBuffer: () => this.sceneDepth,
        normalBuffer: () => this.gbuffer.normalTexture,
        projectionMatrix: () => (this.context as any).uniformState.projection,
        viewMatrix: () => (this.context as any).uniformState.view,
        inverseProjectionMatrix: () => (this.context as any).uniformState.inverseProjection,
        inverseViewMatrix: () => (this.context as any).uniformState.inverseView,
        cameraPosition: () => this.cameraPosition,
        cameraNear: () => (this.context as any).uniformState.entireFrustum.x,
        cameraFar: () => (this.context as any).uniformState.entireFrustum.y,
        bottomRadius: 6360000,
        ellipsoidRadii: () => this.ellipsoidRadii,
        worldToECEFMatrix: () => this.identity,
        altitudeCorrection: () => this.altitudeCorrection,
        geometricErrorCorrectionAmount: () => this.geometricErrorCorrectionAmount,
        sunDirection: () => this.sunDirection,
        cosSunAngularRadius: Math.cos(0.004675),
        moonDirection: () => this.moonDirection,
        moonAngularRadius: 0.0045,
        lunarRadianceScale: 1,
        albedoScale: () => this.settings.atmosphere.albedoScale,
        dfgLUT: () => assets.get('three-dfg'),
        sourceLightPositionECEF: () => this.sourceLightPositionECEF,
        sourceSkyProbeNormalECEF: () => this.sourceSkyProbeNormalECEF,
        sourceDirectionalShadowMap: () => this.directionalShadow?.texture,
        sourceDirectionalShadowMatrix: () => this.getSourceShadowMatrix(),
        sourceDirectionalShadowMapSize: () => this.directionalShadow?.mapSize,
        sourceDirectionalShadowIntensity: 1,
        sourceDirectionalShadowBias: 0,
        sourceDirectionalShadowNormalBias: () => this.directionalShadow?.normalBias ?? 0,
        sourceDirectionalShadowRadius: 1,
        resolution: () => this.viewportResolution
      }
    })
    this.emissiveComposite = new FullscreenPass({
      name: 'source-emissive-composite',
      fragmentShader: `
precision highp float;
uniform sampler2D lightBuffer;
uniform sampler2D emissiveBuffer;
uniform sampler2D distanceBuffer;
in vec2 v_textureCoordinates;
void main() {
  vec4 light = texture(lightBuffer, v_textureCoordinates);
  vec3 emissive = texture(emissiveBuffer, v_textureCoordinates).rgb;
  float hasOpaqueGeometry = step(1e-6, texture(distanceBuffer, v_textureCoordinates).r);
  out_FragColor = vec4(light.rgb + emissive * hasOpaqueGeometry, light.a);
}`,
      uniforms: {
        lightBuffer: () => this.lightSourceColor,
        emissiveBuffer: () => this.gbuffer.emissiveTexture,
        distanceBuffer: () => this.gbuffer.distanceTexture
      }
    })
    this.surfaceComposite = new FullscreenPass({
      name: 'source-surface-composite',
      fragmentShader: `
precision highp float;
uniform sampler2D sceneBuffer;
uniform sampler2D surfaceBuffer;
uniform sampler2D albedoBuffer;
uniform sampler2D distanceBuffer;
in vec2 v_textureCoordinates;
void main() {
  vec4 sceneColor = texture(sceneBuffer, v_textureCoordinates);
  vec4 surface = texture(surfaceBuffer, v_textureCoordinates);
  vec4 albedo = texture(albedoBuffer, v_textureCoordinates);
  float hasGeometry = step(1e-6, texture(distanceBuffer, v_textureCoordinates).r);
  float coverage = albedo.a * hasGeometry;
  out_FragColor = mix(sceneColor, surface, coverage);
}`,
      uniforms: {
        sceneBuffer: () => this.sourceBackgroundColor ?? this.sceneColor,
        surfaceBuffer: () => this.lightSourceWithEmissive,
        albedoBuffer: () => this.gbuffer.albedoTexture,
        distanceBuffer: () => this.gbuffer.distanceTexture
      }
    })
    this.torusComposite =
      this.environmentTorus == null
        ? undefined
        : new FullscreenPass({
            name: 'environment-sky-torus-hdr',
            fragmentShader: SOURCE_SKY_TORUS_COMPOSITE_SHADER,
            uniforms: {
              skyBuffer: () => this.environment.outputTexture,
              torusBuffer: () => this.environmentTorus?.outputTexture
            }
          })
    this.starsComposite = this.stars == null || settings.caseId === '29-clouds-origin-rebasing' ? undefined : new FullscreenPass({
      name: 'environment-stars-hdr',
      fragmentShader: SOURCE_STARS_COMPOSITE_SHADER,
      uniforms: {
        environmentBuffer: () => this.environmentWithGeometry,
        starsBuffer: () => this.starTexture,
        distanceBuffer: () => this.gbuffer.distanceTexture,
        geometryMaskEnabled: 1
      }
    })
    this.localWeatherDebug = new FullscreenPass({
      name: 'local-weather',
      fragmentShader: SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER,
      clearColor: Color.BLACK,
      uniforms: {
        resolution: () => this.viewportResolution,
        size: new Cartesian2(1024, 1024),
        inputTexture: () => assets.get('local-weather'),
        gammaCorrect: false
      }
    })
    this.cloudShapeDebug = new FullscreenPass({
      name: 'cloud-shape',
      fragmentShader: SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER,
      clearColor: Color.BLACK,
      uniforms: {
        resolution: () => this.viewportResolution,
        size: 128,
        columns: () => Math.floor(this.viewportResolution.x / 128),
        inputTexture: () => assets.get('cloud-shape'),
        gammaCorrect: false
      }
    })
    this.cloudShapeDetailDebug = new FullscreenPass({
      name: 'cloud-shape-detail',
      fragmentShader: SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER,
      clearColor: Color.BLACK,
      uniforms: {
        resolution: () => this.viewportResolution,
        size: 32,
        columns: () => Math.floor(this.viewportResolution.x / 32),
        inputTexture: () => assets.get('cloud-shape-detail'),
        gammaCorrect: false
      }
    })
    this.cloudTurbulenceDebug = new FullscreenPass({
      name: 'cloud-turbulence',
      fragmentShader: SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER,
      clearColor: Color.BLACK,
      uniforms: {
        resolution: () => this.viewportResolution,
        size: new Cartesian2(256, 256),
        inputTexture: () => assets.get('cloud-turbulence'),
        gammaCorrect: false
      }
    })
    this.lutTransmittanceDebug = new FullscreenPass({
      name: 'transmittance',
      fragmentShader: SOURCE_DATA_TEXTURE_VIEWER_SHADER,
      clearColor: Color.TRANSPARENT,
      uniforms: {
        inputTexture: () => assets.getLutViewerTexture('transmittance'),
        resolution: () => this.viewportResolution,
        size: new Cartesian2(256, 64),
        zoom: () => this.settings.lutViewer.zoom,
        gammaCorrect: () => this.settings.lutViewer.gammaCorrect,
        valueScale: () => 10 ** this.settings.lutViewer.valueScaleLog10
      }
    })
    this.lutScatteringDebug = this.createLut3DViewer('scattering')
    this.lutIrradianceDebug = new FullscreenPass({
      name: 'irradiance',
      fragmentShader: SOURCE_DATA_TEXTURE_VIEWER_SHADER,
      clearColor: Color.TRANSPARENT,
      uniforms: {
        inputTexture: () => assets.getLutViewerTexture('irradiance'),
        resolution: () => this.viewportResolution,
        size: new Cartesian2(64, 16),
        zoom: () => this.settings.lutViewer.zoom,
        gammaCorrect: () => this.settings.lutViewer.gammaCorrect,
        valueScale: () => 10 ** this.settings.lutViewer.valueScaleLog10
      }
    })
    this.lutSingleMieDebug = this.createLut3DViewer('single-mie')
    this.lutHigherOrderDebug = this.createLut3DViewer('higher-order')
    this.gbufferNormalView = new FullscreenPass({
      name: 'source-gbuffer-normal',
      fragmentShader: createSourceGeometryEffectShader('normal'),
      uniforms: {
        inputBuffer: () => this.settings.caseId === '12-atmosphere-lighting' || atmosphereTiles
          ? this.environmentWithGeometry : this.starsComposite?.outputTexture ?? this.environmentWithGeometry,
        geometryBuffer: () => this.gbuffer.normalTexture
      }
    })
    this.gbufferPbrView = new FullscreenPass({
      name: 'source-gbuffer-pbr',
      fragmentShader: createSourceGeometryEffectShader('pbr'),
      uniforms: {
        inputBuffer: () => this.settings.caseId === '12-atmosphere-lighting' || atmosphereTiles
          ? this.environmentWithGeometry : this.starsComposite?.outputTexture ?? this.environmentWithGeometry,
        geometryBuffer: () => this.gbuffer.normalTexture
      }
    })
    this.gbufferDepthView = new FullscreenPass({
      name: 'source-gbuffer-depth',
      fragmentShader: SOURCE_DEPTH_EFFECT_SHADER,
      uniforms: {
        inputBuffer: () => this.settings.caseId === '12-atmosphere-lighting' || atmosphereTiles
          ? this.environmentWithGeometry : this.starsComposite?.outputTexture ?? this.environmentWithGeometry,
        depthBuffer: () => this.gbuffer.distanceTexture,
        projectionMatrix: () => scene.camera.frustum.projectionMatrix,
        inverseProjectionMatrix: () => Matrix4.inverse(scene.camera.frustum.projectionMatrix, this.fullCameraInverseProjection),
        cameraNear: () => scene.camera.frustum.near,
        cameraFar: () => scene.camera.frustum.far,
        // DepthEffect's display range is independent of the camera's clip planes.
        near: 1,
        far: 1000
      }
    })
    if (settings.caseId === '30-clouds-vanilla') {
      const program = sourceCloudVanillaOutput.programs.agx
      this.cloudVanillaOutput = new FullscreenPass({
        name: 'source-lens-agx-dither', vertexShader: program.vertex, fragmentShader: program.fragment,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        uniforms: {
          inputBuffer: () => this.lensColor,
          e0BloomBuffer: () => this.lensFlare.bloomTexture,
          e0FeaturesBuffer: () => this.lensFlare.featuresTexture,
          e0Intensity: () => this.settings.lensFlareParameters.intensity,
          e0BlendOpacity: program.uniforms.e0BlendOpacity,
          e1BlendOpacity: program.uniforms.e1BlendOpacity,
          e2BlendOpacity: program.uniforms.e2BlendOpacity,
          toneMappingExposure: () => this.settings.atmosphere.exposure
        }
      })
    } else {
    this.tone = new FullscreenPass({
      name: 'tone-mapping',
      fragmentShader: createSourceToneMappingShader(settings.toneMappingMode),
      uniforms: {
        inputBuffer: () => this.lensColor,
        toneMappingExposure: () => this.settings.atmosphere.exposure,
        enabled: () => Number(this.settings.toneMapping && this.sourceCloudPostEnabled())
      }
    })
    this.colorGrade = new FullscreenPass({
      name: 'hald-clut',
      fragmentShader: SOURCE_HALD_CLUT_SHADER,
      uniforms: {
        inputBuffer: () => this.tone!.outputTexture,
        lut: () => assets.get('hald-clut'),
        scale: () => this.colorGradingScale,
        offset: () => this.colorGradingOffset
      }
    })
    // Vanilla ends at DitheringEffect; disabled SMAA is not an absent owner.
    if (settings.caseId !== '30-clouds-vanilla') {
      this.smaaEdges = new FullscreenPass({
        name: 'smaa-edges',
        fragmentShader: createSourceSmaaEdgeShader(),
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        uniforms: {
          inputBuffer: () => this.colorGradedColor,
          texelSize: () => this.texelSize
        }
      })
      this.smaaWeights = new FullscreenPass({
        name: 'smaa-weights',
        fragmentShader: createSourceSmaaWeightsShader(),
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        uniforms: {
          inputBuffer: () => this.smaaEdges?.outputTexture,
          areaTexture: () => assets.get('smaa-area'),
          searchTexture: () => assets.get('smaa-search'),
          texelSize: () => this.texelSize,
          resolution: () => this.viewportResolution
        }
      })
      this.smaaNeighborhood = new FullscreenPass({
        name: 'smaa-neighborhood',
        vertexShader: createSourceSmaaNeighborhoodVertexShader(),
        fragmentShader: createSourceSmaaNeighborhoodShader(),
        uniforms: {
          inputBuffer: () => this.colorGradedColor,
          e0WeightMap: () => this.smaaWeights?.outputTexture,
          e0BlendOpacity: () => 1,
          texelSize: () => this.texelSize,
          enabled: () => Number(this.settings.smaa && this.sourceCloudPostEnabled())
        }
      })
    }
    this.dither = new FullscreenPass({
      name: 'dither',
      fragmentShader: createSourceDitheringShader(),
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      uniforms: {
        inputBuffer: () => this.smaaNeighborhood?.outputTexture ?? this.colorGradedColor,
        enabled: () => Number(this.settings.dither && this.sourceCloudPostEnabled())
      }
    })
    }
    this.passes = [
      this.cloudAuxView,
      this.localWeatherDebug,
      this.cloudShapeDebug,
      this.cloudShapeDetailDebug,
      this.cloudTurbulenceDebug,
      this.lutTransmittanceDebug,
      this.lutScatteringDebug,
      this.lutIrradianceDebug,
      this.lutSingleMieDebug,
      this.lutHigherOrderDebug,
      this.gbufferNormalView,
      this.gbufferPbrView,
      this.gbufferDepthView,
      this.sourceAlbedo,
      ...(this.tilesNormalInput == null ? [] : [this.tilesNormalInput]),
      ...(this.sourceCloudSceneDepth == null ? [] : [this.sourceCloudSceneDepth]),
      ...(this.sourceBackgroundSky == null ? [] : [this.sourceBackgroundSky]),
      ...(this.sourceBackgroundStars == null ? [] : [this.sourceBackgroundStars]),
      this.lightSource,
      this.emissiveComposite,
      this.surfaceComposite,
      this.environment,
      ...(this.torusComposite == null ? [] : [this.torusComposite]),
      ...(this.starsComposite == null ? [] : [this.starsComposite]),
      ...(this.cloudVanillaOutput == null ? [] : [this.cloudVanillaOutput]),
      ...(this.tone == null ? [] : [this.tone]),
      ...(this.colorGrade == null ? [] : [this.colorGrade]),
      ...(this.smaaEdges == null ? [] : [this.smaaEdges]),
      ...(this.smaaWeights == null ? [] : [this.smaaWeights]),
      ...(this.smaaNeighborhood == null ? [] : [this.smaaNeighborhood]),
      ...(this.dither == null ? [] : [this.dither])
    ]
  }

  execute(colorTexture: CesiumTexture, depthTexture: CesiumTexture): void {
    if (this.destroyed) return
    this.normalScreenFrame = false
    this.cloudTilesScreenFrame = false
    const atmosphereTiles = /^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId)
    const cloudTiles = /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId)
    const keyedCloudStory = this.settings.caseId === '27-clouds-basic' || this.settings.caseId === '29-clouds-origin-rebasing'
    if (atmosphereTiles || this.cloudComposition != null || keyedCloudStory) {
      // Switching branches can destroy a published target before the next draw.
      // Revoke both final and debug handles even if that cleanup throws.
      this.finalTexture = undefined
      this.passTextures.clear()
    }
    if (cloudTiles) this.updateCloudTilesOwners()
    if (keyedCloudStory) this.updateCloudStoryOwners()
    const tilesEnvironmentAbsent = (atmosphereTiles || cloudTiles) &&
      (this.settings.gbufferDepth || this.settings.gbufferOutput === 'normal')
    // In Cloud Tiles, Depth/Normal themselves are children of toneMapping.
    // The empty-Effect NormalPass-to-screen path is a distinct owner contract.
    const tilesDebugEnabled = tilesEnvironmentAbsent && (atmosphereTiles || this.sourceCloudPostEnabled())
    const normalScreenEnabled = cloudTiles && tilesEnvironmentAbsent && !this.sourceCloudPostEnabled()
    const cloudTilesScreenEnabled = cloudTiles && !tilesEnvironmentAbsent && !this.sourceCloudPostEnabled()
    if ((tilesDebugEnabled || normalScreenEnabled || cloudTilesScreenEnabled) && this.settings.debugView !== 'final') {
      this.debugViewWarning = unavailableDebugViewMessage(this.settings.debugView)
      this.settings.debugView = 'final'
    }
    if (tilesDebugEnabled && this.tilesDebug == null) {
      for (const pass of [this.environment, this.tone, this.colorGrade, this.smaaEdges, this.smaaWeights, this.smaaNeighborhood, this.dither]) pass?.invalidate()
    } else if (!tilesDebugEnabled && this.tilesDebug != null) {
      this.tilesDebug.destroy()
      this.tilesDebug = undefined
    }
    // CloudsEffect and AerialPerspectiveEffect increment their local frame
    // before dispatching temporal passes. Keep that exact source phase.
    this.frameNumber += 1
    this.passTextures.clear()
    this.sceneColor = colorTexture
    this.sceneDepth = depthTexture
    const width = this.context.drawingBufferWidth
    const height = this.context.drawingBufferHeight
    this.texelSize.x = 1 / width
    this.texelSize.y = 1 / height
    this.viewportResolution.x = width
    this.viewportResolution.y = height
    const now = performance.now() / 1000
    const deltaTime = Math.max(0, now - this.previousFrameTime)
    this.previousFrameTime = now
    if (this.settings.celestialAnimate) {
      JulianDate.addSeconds(
        this.settings.julianDate,
        deltaTime * this.settings.celestialTimeScale,
        this.settings.julianDate
      )
      const loopSeconds = this.settings.celestialLoopSeconds
      if (loopSeconds != null) {
        const elapsed = JulianDate.secondsDifference(
          this.settings.julianDate,
          this.celestialTimeOrigin
        )
        JulianDate.addSeconds(
          this.celestialTimeOrigin,
          elapsed % loopSeconds,
          this.settings.julianDate
        )
      }
    }
    this.updateCelestialDirections()
    this.updateAerialCameraUniforms()
    this.updateSourceLightUniforms()
    this.updateLayerVectors()
    this.cloudComposition?.beginFrame(JSON.stringify([
      this.settings.atmosphere.correctGeometricError,
      this.settings.lensFlare,
      this.settings.gbufferOutput === 'normal',
      this.settings.gbufferDepth,
      this.settings.colorGrading?.enabled ? this.settings.colorGrading.film : null,
      this.settings.clouds.enabled,
      this.settings.toneMappingMode
    ]))
    if (this.skyEnvironmentMap != null) {
      this.skyEnvironmentMap.correctAltitude = this.settings.atmosphere.correctAltitude
      this.passTextures.set('environment-pmrem', this.skyEnvironmentMap.execute())
    }
    if (this.cloudComposition == null) this.ensureEnvironmentVariant()
    updateSourceCloudOffsets(this.cloudOffsets, this.settings.clouds, deltaTime)
    this.cloudTilesNormal?.prepareFrame()

    if (normalScreenEnabled) {
      // Empty Effect children leave NormalPass as the screen presenter. Do not
      // update its internal normal target or execute any absent Effect owners.
      this.lensFlare.deactivate()
      for (const pass of [this.environment, this.sourceCloudSceneDepth, this.tone, this.colorGrade,
        this.smaaEdges, this.smaaWeights, this.smaaNeighborhood, this.dither,
        this.gbufferNormalView, this.gbufferPbrView, this.gbufferDepthView]) pass?.invalidate()
      this.normalScreen ??= new SourceNormalScreenPass(this.scene)
      this.normalScreenFrame = true
      return
    }
    if (this.normalScreen != null) {
      const previous = this.normalScreen
      this.normalScreen = undefined
      previous.destroy()
    }

    this.gbuffer.execute()
    this.assertSupportedCommands('GBuffer', this.gbuffer.unsupportedCommands)
    if (this.sourceCloudSceneDepth != null && !tilesEnvironmentAbsent) {
      this.passTextures.set(this.sourceCloudSceneDepth.name, this.sourceCloudSceneDepth.execute(this.context, width, height))
    } else if (tilesEnvironmentAbsent) {
      this.sourceCloudSceneDepth?.invalidate()
    }
    if (this.cloudTilesNormal != null) {
      this.passTextures.set(this.cloudTilesNormal.name, this.cloudTilesNormal.execute())
    } else if (this.tilesNormalInput != null) {
      // An absent normal target is sampled as black by the source Normal
      // debug effect. Only that debug branch needs the zero-filled adapter.
      if (this.settings.atmosphere.normals || this.settings.gbufferOutput === 'normal') {
        this.passTextures.set(this.tilesNormalInput.name, this.tilesNormalInput.execute(this.context, width, height))
      } else this.tilesNormalInput.invalidate()
    }
    if (this.gbuffer.normalTexture != null) {
      this.passTextures.set('normal', this.gbuffer.normalTexture)
      this.passTextures.set('distance', this.gbuffer.distanceTexture!)
      this.passTextures.set('albedo', this.gbuffer.albedoTexture!)
      this.passTextures.set('emissive', this.gbuffer.emissiveTexture!)
    }
    if (this.directionalShadow != null) {
      this.passTextures.set(
        'source-directional-shadow',
        this.directionalShadow.execute(this.sunDirection)
      )
    }
    if (
      this.settings.caseId === '13-atmosphere-lighting-mask' &&
      (this.settings.atmosphere.lightingMaskEnabled || this.settings.debugView === 'lighting-mask')
    ) {
      this.passTextures.set(
        'lighting-mask',
        this.lightingMask.execute(this.settings.atmosphere.lightingMaskInverted)
      )
      this.assertSupportedCommands('LightingMask', this.lightingMask.unsupportedCommands)
    }
    this.stars?.setParameters({
      date: this.settings.julianDate,
      enabled: this.settings.atmosphere.stars,
      background: this.settings.atmosphere.starsBackground,
      perspectiveCamera: this.isPerspectiveCamera(),
      pointSize: this.settings.atmosphere.starPointSize,
      intensity: this.settings.atmosphere.starIntensity,
      scale: this.settings.caseId === '18-stars-basic' ? 2 : 1,
      correctAltitude: this.settings.atmosphere.correctAltitude,
      sunDirection: this.sunDirection
    })
    this.starTexture = this.stars?.execute(width, height)
    if (this.starTexture != null) this.passTextures.set('stars', this.starTexture)
    if (this.sourceBackgroundSky != null && this.sourceBackgroundStars != null) {
      const backgroundSky = this.sourceBackgroundSky.execute(this.context, width, height)
      this.passTextures.set(this.sourceBackgroundSky.name, backgroundSky)
      this.sourceBackgroundColor = this.sourceBackgroundStars.execute(this.context, width, height)
      this.passTextures.set(this.sourceBackgroundStars.name, this.sourceBackgroundColor)
    } else {
      this.sourceBackgroundColor = undefined
    }
    if (this.clouds != null && this.settings.clouds.enabled) {
      const cloud = this.clouds.execute({
        width,
        height,
        sceneDepth: this.sourceCloudSceneDepth?.outputTexture ?? depthTexture,
        sunDirection: this.sunDirection,
        offsets: this.cloudOffsets,
        frameNumber: this.frameNumber,
        qualityPreset: this.settings.qualityPreset,
        correctAltitude: this.settings.atmosphere.correctAltitude,
        worldToECEF: this.cloudWorldToECEF
      })
      this.cloudColor = cloud.color
      this.cloudAux = cloud.currentAuxiliary
      this.cloudShadowLength = cloud.shadowLength
      this.cloudShadow0 = cloud.shadows[0]
      if (this.cloudComposition != null) {
        const shadow = this.clouds.aerialShadowTexture
        if (shadow == null) throw new Error('[CesiumEffects] source cloud shadow output not published')
        this.cloudComposition.publish({
          color: cloud.color, shadowLength: cloud.shadowLength,
          shadow: {
            map: shadow,
            mapSize: this.clouds.aerialShadowMapSize,
            cascadeCount: this.settings.clouds.shadowCascadeCount,
            intervals: this.clouds.aerialShadowIntervals,
            matrices: this.clouds.aerialShadowMatrices,
            inverseMatrices: this.clouds.aerialInverseShadowMatrices,
            far: this.clouds.aerialShadowFar,
            topHeight: this.clouds.aerialShadowTopHeight
          }
        })
      }
      cloud.shadows.forEach((texture, index) => {
        this.passTextures.set(`cloud-shadow-${index}`, texture)
      })
      this.passTextures.set('cloud-raymarch-color', cloud.currentColor)
      this.passTextures.set('cloud-raymarch-aux', cloud.currentAuxiliary)
      this.passTextures.set('cloud-history-color', cloud.color)
      if (cloud.currentShadowLength != null) {
        this.passTextures.set('cloud-raymarch-shadow-length', cloud.currentShadowLength)
      }
      if (cloud.shadowLength != null) {
        this.passTextures.set('cloud-history-shadow-length', cloud.shadowLength)
      }
    } else {
      this.cloudColor = undefined
      this.cloudAux = undefined
      this.cloudShadowLength = undefined
      this.cloudShadow0 = undefined
    }
    if (this.cloudComposition != null) {
      // Vanilla's listener assigns consumers immediately. The r3f stories have
      // already copied wrapper references in beginFrame; stable wrappers still
      // see this publish, while a new/null wrapper waits for the next useFrame.
      // Preserve ||= short-circuiting and stale later sampler values in both.
      this.cloudComposition.aerial.update()
      this.ensureEnvironmentVariant()
    }
    if (this.volumetricShape != null) {
      this.passTextures.set(
        'source-volumetric-shape',
        this.volumetricShape.execute(width, height)
      )
    }
    const sourceViewerPass = this.getSourceViewerPass()
    const beforeEnvironment = sourceViewerPass == null ? [] : [sourceViewerPass]
    for (const pass of beforeEnvironment) {
      const texture = pass.execute(this.context, width, height)
      this.passTextures.set(pass.name, texture)
    }
    if (
      (this.settings.atmosphere.enabled || this.settings.caseId === '12-atmosphere-lighting') &&
      this.settings.atmosphere.lightingMode === 'light-source'
    ) {
      this.sourceAlbedoColor = this.sourceAlbedo.execute(this.context, width, height)
      this.passTextures.set(this.sourceAlbedo.name, this.sourceAlbedoColor)
      this.lightSourceColor = this.lightSource.execute(this.context, width, height)
      this.passTextures.set(this.lightSource.name, this.lightSourceColor)
      if (this.littlestTokyoLights != null) {
        const origin = Cartesian3.fromArray(this.settings.environmentOrigin ?? [0, 0, 0])
        const luminance = getSourceSunLightLuminance(
          this.assets.getBinary('transmittance'),
          origin,
          this.sunDirection,
          this.settings.atmosphere.correctAltitude
        )
        this.lightSourceColor = this.littlestTokyoLights.execute(
          this.lightSourceColor,
          luminance < 0.25 ? 1 : 0,
          width,
          height
        )
        this.passTextures.set(this.littlestTokyoLights.name, this.lightSourceColor)
      }
      this.lightSourceWithEmissive = this.emissiveComposite.execute(this.context, width, height)
      this.passTextures.set(this.emissiveComposite.name, this.lightSourceWithEmissive)
      this.surfaceCompositeColor = this.surfaceComposite.execute(this.context, width, height)
      this.passTextures.set(this.surfaceComposite.name, this.surfaceCompositeColor)
    } else if (this.settings.caseId === '12-atmosphere-lighting' || atmosphereTiles || cloudTiles && !tilesEnvironmentAbsent) {
      // Source Basic material plus independently mounted Sky/Stars, including
      // when Aerial is absent. Google Tiles use unlit base color decoded by the
      // source sRGB sampler, not Cesium's pow(2.2) native scene-color input.
      this.sourceAlbedoColor = this.sourceAlbedo.execute(this.context, width, height)
      this.passTextures.set(this.sourceAlbedo.name, this.sourceAlbedoColor)
      this.lightSourceColor = this.sourceAlbedoColor
      this.lightSourceWithEmissive = this.sourceAlbedoColor
      this.surfaceCompositeColor = this.sourceAlbedoColor
    } else {
      this.sourceAlbedoColor = this.sceneColor
      this.lightSourceColor = this.sceneColor
      this.lightSourceWithEmissive = this.sceneColor
      this.surfaceCompositeColor = this.sceneColor
    }
    this.environmentInputColor = this.surfaceCompositeColor
    if (this.environmentModel != null && this.skyEnvironmentMap != null) {
      this.environmentInputColor = this.environmentModel.execute({
        pmrem: this.skyEnvironmentMap.prefilteredTexture,
        sceneColor: this.sceneColor!,
        directLight: this.lightSourceWithEmissive!,
        enabled: this.settings.atmosphere.environmentMapEnabled,
        context: this.context,
        width,
        height
      })
      this.passTextures.set(this.environmentModel.name, this.environmentInputColor)
    }
    this.lensEnvironment?.execute()
    if (cloudTilesScreenEnabled) {
      // The only remaining Effect group is [Clouds + Aerial] (or [Aerial]).
      // Its original screen boundary includes NORMAL blends, alpha clamp and
      // output encoding; no HDR store/reload or absent post Effect is inserted.
      this.lensColor = this.colorGradedColor = this.environmentWithGeometry = undefined
      this.lensFlare.deactivate()
      for (const pass of [this.tone, this.colorGrade, this.smaaEdges, this.smaaWeights, this.smaaNeighborhood, this.dither]) pass?.invalidate()
      this.environment.prepareScreen(this.context, width, height)
      this.cloudTilesScreenFrame = true
      return
    }
    const environmentTexture =
      tilesEnvironmentAbsent || (this.settings.caseId === '12-atmosphere-lighting' || atmosphereTiles) && !this.settings.atmosphere.enabled
        ? this.environmentInputColor!
        : this.environment.execute(this.context, width, height)
    if (!tilesEnvironmentAbsent) this.passTextures.set(this.environment.name, environmentTexture)
    this.environmentWithGeometry = environmentTexture
    if (this.environmentTorus != null && this.skyEnvironmentMap != null) {
      const torusTexture = this.environmentTorus.execute(
        this.skyEnvironmentMap.prefilteredTexture,
        width,
        height
      )
      this.passTextures.set('environment-torus-hdr', torusTexture)
      this.environmentWithGeometry = this.torusComposite!.execute(this.context, width, height)
      this.passTextures.set(this.torusComposite!.name, this.environmentWithGeometry)
    }
    // Cases 12/14/15 and atmosphere Tiles composed source Sky/Stars before lighting
    // and Aerial. Blending them a second time would brighten partial star pixels.
    const starsCompositeTexture = this.settings.caseId === '12-atmosphere-lighting' ||
      this.settings.caseId === '14-atmosphere-origin-rebasing' ||
      this.settings.caseId === '15-atmosphere-vanilla' || atmosphereTiles || this.starsComposite == null
      ? this.environmentWithGeometry
      : this.starsComposite.execute(this.context, width, height)
    if (this.starsComposite != null) this.passTextures.set(this.starsComposite.name, starsCompositeTexture)
    if (
      !tilesDebugEnabled && (this.settings.caseId === '05-gbuffer' ||
      this.settings.gbufferOutput !== 'render' ||
      this.settings.gbufferDepth)
    ) {
      for (const pass of [this.gbufferNormalView, this.gbufferPbrView, this.gbufferDepthView]) {
        const texture = pass.execute(this.context, width, height)
        this.passTextures.set(pass.name, texture)
      }
    }
    this.lensColor = this.lensFlare.execute(
      starsCompositeTexture,
      width,
      height,
      this.settings.lensFlare && this.sourceCloudPostEnabled(),
      this.settings.lensFlareParameters
    )
    for (const [name, texture] of this.lensFlare.getPassTextures()) {
      this.passTextures.set(name, texture)
    }
    if (this.cloudVanillaOutput != null) {
      // Original input plus Lens update's bloom/features; no intermediate Lens
      // composite, tone-map or dither target, and no extra color encoding.
      this.finalTexture = undefined
      this.finalTexture = this.cloudVanillaOutput.execute(this.context, width, height)
      this.passTextures.set(this.cloudVanillaOutput.name, this.finalTexture)
      return
    }
    if (tilesDebugEnabled) {
      this.tilesDebug ??= new SourceTilesDebugPass(this.context, this.scene.camera, this.gbuffer,
        () => this.cloudTilesNormal != null ? this.cloudTilesNormal.outputTexture : this.tilesNormalInput?.outputTexture)
      this.finalTexture = this.tilesDebug.execute(this.lensColor, this.settings.gbufferOutput === 'normal',
        this.settings.gbufferDepth, width, height)
      for (const [name, texture] of this.tilesDebug.getPassTextures()) this.passTextures.set(name, texture)
      return
    }
    const toneTexture = this.tone!.execute(this.context, width, height)
    this.passTextures.set(this.tone!.name, toneTexture)
    const clutSize = this.assets.haldClutSize
    if (
      this.settings.colorGrading.enabled &&
      this.sourceCloudPostEnabled() &&
      clutSize != null &&
      this.assets.haldClutFilm === this.settings.colorGrading.film &&
      this.assets.has('hald-clut')
    ) {
      const scale = (clutSize - 1) / clutSize
      const offset = 1 / (2 * clutSize)
      Cartesian3.fromElements(scale, scale, scale, this.colorGradingScale)
      Cartesian3.fromElements(offset, offset, offset, this.colorGradingOffset)
      this.colorGradedColor = this.colorGrade!.execute(this.context, width, height)
    } else {
      this.colorGradedColor = toneTexture
    }
    this.passTextures.set(this.colorGrade!.name, this.colorGradedColor)
    for (const pass of [this.smaaEdges, this.smaaWeights, this.smaaNeighborhood, this.dither]) {
      if (pass == null) continue
      const texture = pass.execute(this.context, width, height)
      this.passTextures.set(pass.name, texture)
    }
    this.finalTexture = this.selectOutput()
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.cloudTilesScreenFrame) {
      this.environment.executeScreen(this.context, this.context.drawingBufferWidth, this.context.drawingBufferHeight, framebuffer)
      return
    }
    if (this.normalScreenFrame) {
      this.normalScreen!.execute(framebuffer)
      return
    }
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no final texture')
    if (this.copyCommand == null) {
      this.copyCommand = this.context.createViewportQuadCommand(copyShader, {
        uniformMap: { u_color: () => this.finalTexture },
        owner: this
      })
    }
    this.copyCommand.framebuffer = framebuffer
    this.copyCommand.execute(this.context)
  }

  getPassTexture(name: string): CesiumTexture | undefined {
    if (name === 'final') return this.finalTexture
    return this.passTextures.get(name)
  }

  resetHistory(): void {
    // Public pass textures are borrowed from the last completed graph. Revoke
    // the publication before invalidation, including a raw-history final view.
    this.passTextures.clear()
    this.finalTexture = undefined
    this.frameNumber = 0
    this.previousFrameTime = performance.now() / 1000
    this.clouds?.resetHistory()
  }

  resetCloudLifecycle(): void {
    // These source Fragment keys are committed at the next frame boundary.
    // In particular, enabling after a disabled-state recovery needs a new
    // Clouds owner, not a history reset on an owner that does not exist.
    if (this.settings.caseId === '27-clouds-basic' || this.settings.caseId === '29-clouds-origin-rebasing') return
    this.resetHistory()
    this.clouds?.resetSourceLifecycle()
    setSourceCloudOffsets(this.cloudOffsets, this.settings.clouds)
  }

  setCloudOffsets(parameters: Partial<CloudParameters>): void {
    setSourceCloudOffsets(this.cloudOffsets, parameters)
  }

  captureRecoveryFrameState(): GeospatialRecoveryFrameState {
    return {
      celestialTimeOrigin: JulianDate.clone(this.celestialTimeOrigin),
      cloudSource: this.clouds?.captureSourceState(),
      cloudOffsets: {
        localWeatherOffset: [this.cloudOffsets.localWeatherOffset.x, this.cloudOffsets.localWeatherOffset.y],
        shapeOffset: [this.cloudOffsets.shapeOffset.x, this.cloudOffsets.shapeOffset.y, this.cloudOffsets.shapeOffset.z],
        shapeDetailOffset: [this.cloudOffsets.shapeDetailOffset.x, this.cloudOffsets.shapeDetailOffset.y, this.cloudOffsets.shapeDetailOffset.z]
      }
    }
  }

  restoreRecoveryFrameState(state: GeospatialRecoveryFrameState): void {
    JulianDate.clone(state.celestialTimeOrigin, this.celestialTimeOrigin)
    this.setCloudOffsets(state.cloudOffsets)
    if (state.cloudSource != null) this.clouds?.restoreSourceState(state.cloudSource)
    // The restored graph starts a fresh wall-clock interval and fresh history.
    this.previousFrameTime = performance.now()
  }

  notifyCloudResolutionChange(): void {
    this.clouds?.notifyResolutionChange()
  }

  setVolumetricShapeParameters(parameters: Partial<VolumetricShapeParameters>): void {
    if (this.volumetricShape == null) return
    Object.assign(this.volumetricShape.parameters, parameters)
  }

  setProceduralCloudViewerGamma(enabled: boolean): void {
    this.localWeatherDebug.setUniform('gammaCorrect', enabled)
    this.cloudShapeDebug.setUniform('gammaCorrect', enabled)
    this.cloudShapeDetailDebug.setUniform('gammaCorrect', enabled)
    this.cloudTurbulenceDebug.setUniform('gammaCorrect', enabled)
  }

  setToneMappingMode(mode: ToneMappingMode): void {
    this.tone?.setFragmentShader(createSourceToneMappingShader(mode))
  }

  setEnvironmentOrigin(origin: Cartesian3): void {
    this.settings.environmentOrigin = [origin.x, origin.y, origin.z]
    if (this.settings.caseId === '29-clouds-origin-rebasing') {
      getSourceCloudWorldToECEF(origin, this.cloudWorldToECEF)
    }
    if (this.settings.environmentHdri != null) this.updateEnvironmentWorldFrame(origin)
    this.directionalShadow?.setOrigin(origin)
    this.littlestTokyoLights?.setOrigin(origin)
    this.skyEnvironmentMap?.setPosition(origin)
    this.environmentTorus?.setOrigin(origin)
    this.resetHistory()
  }

  private updateEnvironmentWorldFrame(origin: Cartesian3): void {
    // The source HDR background is world-fixed: Three XYZ maps to E, U, -N.
    // Never capture camera orientation here, including after async HDR loading
    // or context restoration. Only an explicit anchor change changes this basis.
    const enu = Matrix4.getMatrix3(Transforms.eastNorthUpToFixedFrame(origin), new Matrix3())
    const east = Matrix3.getColumn(enu, 0, new Cartesian3())
    const up = Matrix3.getColumn(enu, 2, new Cartesian3())
    const back = Cartesian3.negate(Matrix3.getColumn(enu, 1, new Cartesian3()), new Cartesian3())
    Matrix3.fromRowMajorArray(
      [east.x, east.y, east.z, up.x, up.y, up.z, back.x, back.y, back.z],
      this.environmentWorldToLocal
    )
  }

  setCelestialTimeOrigin(value: JulianDate): void {
    JulianDate.clone(value, this.celestialTimeOrigin)
  }

  get historyValid(): boolean {
    return this.frameNumber > 1
  }

  get unsupportedCommands(): readonly string[] {
    return [...this.gbuffer.unsupportedCommands, ...this.lightingMask.unsupportedCommands]
  }

  private assertSupportedCommands(passName: string, commands: readonly string[]): void {
    if (!this.settings.strict || commands.length === 0) return
    throw new Error(
      `[CesiumEffects] strict ${passName} source adapter rejected Cesium command(s): ${commands.join(', ')}`
    )
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const owners: Array<readonly [string, { destroy(): void } | undefined]> = [
      ['cloudComposition', this.cloudComposition],
      ['sourceEmptyTexture', this.sourceEmptyTexture],
      ['stars', this.stars],
      ['gbuffer', this.gbuffer],
      ['lightingMask', this.lightingMask],
      ['clouds', this.clouds],
      ['volumetricShape', this.volumetricShape],
      ['lensFlare', this.lensFlare],
      ['tilesDebug', this.tilesDebug],
      ['normalScreen', this.normalScreen],
      ['cloudTilesNormal', this.cloudTilesNormal],
      ['directionalShadow', this.directionalShadow],
      ['littlestTokyoLights', this.littlestTokyoLights],
      ['environmentTorus', this.environmentTorus],
      ['environmentModel', this.environmentModel],
      ['skyEnvironmentMap', this.skyEnvironmentMap],
      ['lensEnvironment', this.lensEnvironment],
      ...this.passes.map((pass, index) => [`fullscreen.${index}`, pass] as const)
    ]
    const copyCommand = this.copyCommand
    this.passes.length = 0
    this.copyCommand = undefined
    this.normalScreenFrame = false
    this.normalScreen = undefined
    this.cloudTilesScreenFrame = false
    this.passTextures.clear()
    // These are borrowed Scene inputs or aliases of child-owned outputs.
    // Only the child owners below release them; never destroy an alias twice.
    this.sceneColor = undefined
    this.sceneDepth = undefined
    this.starTexture = undefined
    this.cloudColor = undefined
    this.cloudAux = undefined
    this.cloudShadowLength = undefined
    this.cloudShadow0 = undefined
    this.lensColor = undefined
    this.colorGradedColor = undefined
    this.environmentWithGeometry = undefined
    this.environmentInputColor = undefined
    this.sourceAlbedoColor = undefined
    this.sourceBackgroundColor = undefined
    this.lightSourceColor = undefined
    this.lightSourceWithEmissive = undefined
    this.surfaceCompositeColor = undefined
    this.finalTexture = undefined

    const visited = new Set<object>()
    for (const [label, owner] of owners) {
      if (owner == null || visited.has(owner)) continue
      visited.add(owner)
      this.attemptCleanup(label, () => owner.destroy())
    }
    // This command owns one ShaderCache lease. Do not deduplicate the program
    // object against leases released by distinct FullscreenPass owners.
    this.attemptCleanup('copy-program', () => {
      const program = copyCommand?.shaderProgram
      program?.destroy?.()
    })
    if (this.cleanupFailures.length > 0) throw new FrameGraphCleanupError(this.cleanupFailures)
  }

  private attemptCleanup(label: string, cleanup: () => void): void {
    try {
      cleanup()
    } catch {
      this.cleanupFailures.push(label)
    }
  }

  debugViewWarning?: string

  get availableDebugViews(): DebugView[] {
    // These source branches draw directly or select their own merged output.
    // They do not execute the raw diagnostic selector below.
    if (this.normalScreenFrame || this.cloudTilesScreenFrame || this.tilesDebug != null || this.cloudVanillaOutput != null) return ['final']
    return DEBUG_TEXTURE_VIEWS.filter(view => view === 'final' ||
      (view === 'scene-hdr' ? this.sceneColor != null : this.passTextures.get(debugViewTextureName(view)) != null) ||
      (view === 'lighting-mask' && this.settings.caseId === '13-atmosphere-lighting-mask'))
  }

  private selectOutput(): CesiumTexture {
    if (/^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId) &&
        (this.settings.gbufferDepth || this.settings.gbufferOutput === 'normal')) {
      return this.passTextures.get('source-tiles-debug-output')!
    }
    if (this.settings.caseId === '26-cloud-volumetric-shape') {
      return this.passTextures.get('source-volumetric-shape')!
    }
    if (this.settings.caseId === '05-gbuffer') {
      if (this.settings.gbufferDepth) return this.passTextures.get('source-gbuffer-depth')!
      if (this.settings.gbufferOutput === 'normal') {
        return this.passTextures.get('source-gbuffer-normal')!
      }
      if (this.settings.gbufferOutput === 'pbr') {
        return this.passTextures.get('source-gbuffer-pbr')!
      }
      return this.passTextures.get('dither')!
    }
    // Atmosphere-Basic applies Normal after Depth. Case 05 above applies Depth last.
    if (this.settings.caseId === '12-atmosphere-lighting' && this.settings.gbufferOutput === 'normal') {
      return this.passTextures.get('source-gbuffer-normal')!
    }
    if (this.settings.gbufferDepth) {
      return this.passTextures.get('source-gbuffer-depth')!
    }
    if (this.settings.gbufferOutput === 'normal') {
      return this.passTextures.get('source-gbuffer-normal')!
    }
    if (this.settings.gbufferOutput === 'pbr') {
      return this.passTextures.get('source-gbuffer-pbr')!
    }
    const view = this.settings.debugView
    const texture = view === 'scene-hdr' ? this.sceneColor : this.passTextures.get(debugViewTextureName(view))
    if (texture != null && (view === 'cloud-depth' || view === 'cloud-velocity')) {
      return this.cloudAuxView.execute(this.context, texture.width, texture.height)
    }
    if (texture != null) return texture
    const final = this.passTextures.get('dither')
    // A missing required final output remains fatal. Only a raw diagnostic
    // selection can be withdrawn, with an explicit status and selected mode.
    if (view === 'final' || final == null) throw new Error('[CesiumEffects] no final texture')
    this.debugViewWarning = unavailableDebugViewMessage(view)
    this.settings.debugView = 'final'
    return final
  }

  private sourceCloudPostEnabled(): boolean {
    const clouds = this.settings.clouds
    return !(
      clouds.debugShowSampleCount ||
      clouds.debugShowFrontDepth ||
      clouds.debugShowUv ||
      clouds.debugShowShadowMap ||
      clouds.debugShowShadowLength
    )
  }

  private sourceCloudTilesKey(): string {
    // Direct mapping of 3DTilesRenderer-Story's Fragment key. Cloud Debug's
    // derived toneMapping is deliberately absent; toneMappingMode is present.
    return JSON.stringify([
      this.settings.atmosphere.correctGeometricError,
      this.settings.lensFlare,
      this.settings.gbufferOutput === 'normal',
      this.settings.gbufferDepth,
      this.settings.colorGrading?.enabled ? this.settings.colorGrading.film : null,
      this.settings.clouds.enabled,
      this.settings.toneMappingMode
    ])
  }

  private sourceCloudStoryKey(): string {
    // Clouds-Basic / Clouds-WorldOriginRebasing: Fragment [enabled, toneMapping].
    return JSON.stringify([this.settings.clouds.enabled, this.sourceCloudPostEnabled()])
  }

  private updateCloudStoryOwners(): void {
    const key = this.sourceCloudStoryKey()
    if (key === this.cloudStoryOwnerKey) return
    const previous = this.clouds
    this.clouds = undefined
    this.cloudStoryOwnerKey = undefined
    this.cloudColor = this.cloudAux = this.cloudShadowLength = this.cloudShadow0 = undefined
    previous?.destroy()
    this.frameNumber = 0
    // The source effect remount restarts its own offsets/frame, not the
    // enclosing Composer's clock, camera, loaded assets or scene contents.
    setSourceCloudOffsets(this.cloudOffsets, this.settings.clouds)
    if (this.settings.clouds.enabled) {
      this.clouds = new CloudPipeline(this.context, this.assets, this.settings.clouds, {
        shadowMaxFar: 1e5, shadowFarScale: 1, projectedSceneDepth: false
      })
    }
    this.cloudStoryOwnerKey = key
  }

  private updateCloudTilesOwners(): void {
    const key = this.sourceCloudTilesKey()
    if (key === this.cloudTilesOwnerKey) return
    // Withdraw borrowed outputs before releasing the old keyed Cloud owner.
    const previous = this.clouds
    this.clouds = undefined
    this.cloudTilesOwnerKey = undefined
    this.cloudColor = this.cloudAux = this.cloudShadowLength = this.cloudShadow0 = undefined
    this.cloudComposition?.beginFrame(key)
    previous?.destroy()
    this.frameNumber = 0
    // A keyed effect remount does not restart the source Composer's frame clock.
    setSourceCloudOffsets(this.cloudOffsets, this.settings.clouds)
    if (this.settings.clouds.enabled && this.settings.gbufferOutput !== 'normal' && !this.settings.gbufferDepth) {
      this.clouds = new CloudPipeline(this.context, this.assets, this.settings.clouds, {
        shadowMaxFar: null, shadowFarScale: 0.25, projectedSceneDepth: true
      })
    }
    this.cloudTilesOwnerKey = key
  }

  private environmentVariantKey(): string {
    const atmosphere = this.settings.atmosphere
    const clouds = this.settings.clouds
    return [
      Number(atmosphere.enabled),
      atmosphere.lightingMode,
      Number(atmosphere.environmentMapEnabled),
      Number(atmosphere.sunLight),
      Number(atmosphere.skyLight),
      Number(atmosphere.transmittance),
      Number(atmosphere.inscatter),
      Number(atmosphere.sun),
      Number(atmosphere.moon),
      Number(atmosphere.correctAltitude),
      Number(atmosphere.correctGeometricError),
      Number(atmosphere.normals),
      Number(
        this.settings.caseId === '13-atmosphere-lighting-mask' &&
          atmosphere.lightingMaskEnabled
      ),
      Number(atmosphere.lightingMaskDebug),
      Number(clouds.enabled),
      clouds.shadowCascadeCount,
      Number(clouds.lightShafts),
      Number(this.isPerspectiveCamera()),
      this.cloudComposition == null ? '' : JSON.stringify([...this.cloudComposition.aerial.defines]),
      /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId) ? Number(this.sourceCloudPostEnabled()) : '',
      this.settings.environmentHdri ?? 'none'
    ].join(':')
  }

  private createEnvironmentShader(): string {
    const atmosphere = this.settings.atmosphere
    const clouds = this.settings.clouds
    if (this.settings.environmentHdri === 'wooden-lounge') {
      return SOURCE_LENS_FLARE_HDRI_SHADER
    }
    if (this.settings.caseId === '05-gbuffer') {
      return `
precision highp float;
uniform sampler2D inputBuffer;
in vec2 v_textureCoordinates;
void main() { out_FragColor = texture(inputBuffer, v_textureCoordinates); }`
    }
    if (
      this.settings.caseId === '16-sky-basic' ||
      this.settings.caseId === '17-sky-environment-map'
    ) {
      return createSourceSkyShader({
        perspectiveCamera: this.isPerspectiveCamera(),
        sun: atmosphere.sun,
        moon: atmosphere.moon,
        ground: true,
        // SkyMaterial's source default is black, so its GROUND_ALBEDO branch
        // is not compiled for either pinned Sky story.
        groundAlbedo: false,
        shadowLength: false
      })
    }
    return createSourceAerialPerspectiveShader({
      stabilizeHorizon: /^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId),
      screenOutput: /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId) && !this.sourceCloudPostEnabled()
        ? clouds.enabled ? 'clouds-aerial' : 'aerial' : undefined,
      sourceVertexStage: this.settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId),
      projectedSceneDepth: this.settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId),
      sceneDistance: this.settings.caseId === 'environment' ||
        this.settings.caseId === '12-atmosphere-lighting' ||
        this.settings.caseId === '13-atmosphere-lighting-mask' ||
        this.settings.caseId === '14-atmosphere-origin-rebasing' ||
        this.settings.caseId === '15-atmosphere-vanilla' || this.settings.caseId === '29-clouds-origin-rebasing' ||
        /^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId),
      combinedScattering: this.assets.combinedScattering,
      perspectiveCamera: this.isPerspectiveCamera(),
      hasNormals: this.settings.caseId !== '15-atmosphere-vanilla' && atmosphere.normals,
      octEncodedNormal: this.settings.caseId !== '30-clouds-vanilla' && !/^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId) &&
        !/^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId),
      lightingMask:
        this.settings.caseId === '13-atmosphere-lighting-mask' &&
        atmosphere.lightingMaskEnabled,
      debugShowLightingMask:
        this.settings.caseId === '13-atmosphere-lighting-mask' &&
        atmosphere.lightingMaskEnabled &&
        atmosphere.lightingMaskDebug,
      overlay: this.cloudComposition == null ? clouds.enabled : this.cloudComposition.aerial.defines.has('HAS_OVERLAY'),
      shadow: this.cloudComposition == null ? clouds.enabled : this.cloudComposition.aerial.defines.has('HAS_SHADOW'),
      shadowCascadeCount: this.cloudComposition == null ? clouds.shadowCascadeCount : Number(this.cloudComposition.aerial.defines.get('SHADOW_CASCADE_COUNT') ?? 3),
      shadowSampleCount: 8,
      shadowLength: this.cloudComposition == null ? clouds.enabled && clouds.lightShafts : this.cloudComposition.aerial.defines.has('HAS_SHADOW_LENGTH'),
      sunLight:
        atmosphere.enabled &&
        (atmosphere.lightingMode === 'post-process' ||
          this.settings.caseId === '13-atmosphere-lighting-mask') &&
        atmosphere.sunLight,
      skyLight:
        atmosphere.enabled &&
        (atmosphere.lightingMode === 'post-process' ||
          this.settings.caseId === '13-atmosphere-lighting-mask') &&
        atmosphere.skyLight,
      transmittance: atmosphere.enabled && atmosphere.transmittance,
      inscatter: atmosphere.enabled && atmosphere.inscatter,
      // Basic, WorldOriginRebasing, Vanilla and atmosphere Tiles mount Sky independently and leave
      // AerialPerspectiveEffect.sky at its source default false.
      sky: this.settings.caseId !== '12-atmosphere-lighting' &&
        this.settings.caseId !== '14-atmosphere-origin-rebasing' &&
        this.settings.caseId !== '15-atmosphere-vanilla' &&
        this.settings.caseId !== '29-clouds-origin-rebasing' &&
        !/^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId) && atmosphere.enabled,
      sun: atmosphere.enabled && atmosphere.sun,
      moon: atmosphere.enabled && atmosphere.moon,
      ground: true,
      correctGeometricError: atmosphere.correctGeometricError
    })
  }

  private ensureEnvironmentVariant(): void {
    const key = this.environmentVariantKey()
    if (key === this.compiledEnvironmentVariant) return
    if (this.settings.caseId === '30-clouds-vanilla' || /^(31|32|33)-clouds-tiles-/u.test(this.settings.caseId)) {
      this.environment.setVertexShader(createSourceAerialPerspectiveVertexShader(this.settings.atmosphere.correctGeometricError))
    }
    this.environment.setFragmentShader(this.createEnvironmentShader())
    this.lightSource.setFragmentShader(this.createLightSourceShader())
    this.sourceBackgroundSky?.setFragmentShader(this.createSourceBackgroundSkyShader())
    this.compiledEnvironmentVariant = key
  }

  /**
   * Case 12 uses source fixed Sun/Sky + MeshLambertMaterial consumers.
   * Cases 13/14 consume fixed lights and the original r184 Standard BRDF;
   * case 14's explicit ground material keeps its source Lambert path.
   * Case 15 uses the same fixed source lights with the original Physical/IOR/clearcoat chunks.
   * See doc/06 section 6 and source-lighting-consumers.test.mjs.
   */
  private createLightSourceShader(): string {
    if (this.settings.caseId === '29-clouds-origin-rebasing') return SOURCE_STANDARD_UNSHADOWED_LIGHT_SHADER
    if (this.settings.caseId === '12-atmosphere-lighting') return SOURCE_LAMBERT_LIGHT_SHADER
    if (this.settings.caseId === '13-atmosphere-lighting-mask' ||
      this.settings.caseId === '14-atmosphere-origin-rebasing') return SOURCE_STANDARD_LIGHT_SHADER
    if (this.settings.caseId === '15-atmosphere-vanilla') return SOURCE_VANILLA_LIGHT_SHADER
    const atmosphere = this.settings.atmosphere
    return createSourceAerialPerspectiveShader({
      sceneDistance: this.settings.caseId === 'environment',
      perspectiveCamera: this.isPerspectiveCamera(),
      hasNormals: atmosphere.normals,
      lightingMask: false,
      debugShowLightingMask: false,
      overlay: false,
      shadow: false,
      shadowCascadeCount: 1,
      shadowSampleCount: 1,
      shadowLength: false,
      surfaceShadow: this.directionalShadow != null,
      sunLight: atmosphere.enabled && atmosphere.sunLight,
      skyLight: atmosphere.enabled && atmosphere.skyLight,
      transmittance: false,
      inscatter: false,
      sky: false,
      sun: false,
      moon: false,
      ground: false,
      correctGeometricError: atmosphere.correctGeometricError
    })
  }

  private createSourceBackgroundSkyShader(): string {
    return createSourceSkyShader({
      combinedScattering: this.assets.combinedScattering,
      perspectiveCamera: this.isPerspectiveCamera(),
      sun: this.settings.atmosphere.sun,
      moon: this.settings.atmosphere.moon,
      ground: true,
      groundAlbedo: this.settings.caseId === '14-atmosphere-origin-rebasing',
      shadowLength: false
    })
  }

  private isPerspectiveCamera(): boolean {
    return 'fov' in this.scene.camera.frustum
  }

  private createLut3DViewer(name: 'scattering' | 'single-mie' | 'higher-order'): FullscreenPass {
    return new FullscreenPass({
      name,
      fragmentShader: SOURCE_DATA_3D_TEXTURE_VIEWER_SHADER,
      // Source Canvas auto-clears every frame; discarded pixels are not history.
      clearColor: Color.TRANSPARENT,
      uniforms: {
        inputTexture: () => this.assets.getLutViewerTexture(name),
        resolution: () => this.viewportResolution,
        size: new Cartesian3(256, 128, 32),
        zoom: () => this.settings.lutViewer.zoom,
        columns: () => Math.floor(this.viewportResolution.x / 256),
        gammaCorrect: () => this.settings.lutViewer.gammaCorrect,
        valueScale: () => 10 ** this.settings.lutViewer.valueScaleLog10
      }
    })
  }

  private getSourceViewerPass(): FullscreenPass | undefined {
    switch (this.settings.caseId) {
      case '07-lut-transmittance':
        return this.lutTransmittanceDebug
      case '08-lut-scattering':
        return this.lutScatteringDebug
      case '09-lut-irradiance':
        return this.lutIrradianceDebug
      case '10-lut-single-mie':
        return this.lutSingleMieDebug
      case '11-lut-higher-order':
        return this.lutHigherOrderDebug
      case '22-cloud-local-weather':
        return this.localWeatherDebug
      case '23-cloud-shape':
        return this.cloudShapeDebug
      case '24-cloud-shape-detail':
        return this.cloudShapeDetailDebug
      case '25-cloud-turbulence':
        return this.cloudTurbulenceDebug
      default:
        return undefined
    }
  }

  private updateCelestialDirections(): void {
    const date = this.settings.julianDate
    getSourceSunDirectionEcef(date, this.sunDirection)
    getSourceMoonDirectionEcef(date, this.moonDirection)
  }

  private updateAerialCameraUniforms(): void {
    const uniformState = getCesiumUniformState(this.context)
    const atmosphereTiles = /^(19|20)-atmosphere-tiles-/u.test(this.settings.caseId)
    Cartesian3.clone(atmosphereTiles ? this.scene.camera.positionWC : getCesiumUniformCameraPosition(this.context), this.cameraPosition)
    const surface = Ellipsoid.WGS84.scaleToGeodeticSurface(
      this.cameraPosition,
      this.surfacePosition
    )
    if (surface == null || !this.settings.atmosphere.correctAltitude) {
      Cartesian3.clone(Cartesian3.ZERO, this.altitudeCorrection)
    } else {
      Ellipsoid.WGS84.geodeticSurfaceNormal(surface, this.surfaceNormal)
      Cartesian3.multiplyByScalar(this.surfaceNormal, 6360000, this.altitudeCorrection)
      Cartesian3.subtract(this.altitudeCorrection, surface, this.altitudeCorrection)
    }

    Matrix4.multiplyByVector(
      atmosphereTiles ? this.scene.camera.frustum.projectionMatrix : uniformState.projection,
      Cartesian4.fromElements(
        0,
        Ellipsoid.WGS84.maximumRadius,
        -Math.max(0, atmosphereTiles ? this.scene.camera.positionCartographic.height : uniformState.eyeHeight),
        1,
        this.projectedScale
      ),
      this.projectedScale
    )
    const projectedY = this.projectedScale.y / this.projectedScale.w
    this.geometricErrorCorrectionAmount = CesiumMath.clamp(
      (projectedY - 41.5) / (13.8 - 41.5),
      0,
      1
    )
  }

  private getSourceShadowMatrix(): Matrix4 | undefined {
    const shadowMatrix = this.directionalShadow?.shadowMatrix
    if (shadowMatrix == null || (this.settings.caseId !== '13-atmosphere-lighting-mask' &&
      this.settings.caseId !== '14-atmosphere-origin-rebasing' &&
      this.settings.caseId !== '15-atmosphere-vanilla')) return shadowMatrix
    // Compose in CPU double precision. The 8 m / 120 m / 600 m shadow cameras cannot consume
    // float ECEF positions (~6.8 million m) without losing sub-texel precision.
    // All three receivers supply interpolated vertex-biased eye-space positions.
    return Matrix4.multiply(
      shadowMatrix, getCesiumUniformState(this.context).inverseView, this.sourceShadowEyeMatrix
    )
  }

  /** Fixed source Sun target / Sky probe, independent of observer position. */
  private updateSourceLightUniforms(): void {
    const origin = Cartesian3.fromArray(this.settings.environmentOrigin ?? [0, 0, 0])
    if (this.settings.caseId === '12-atmosphere-lighting' || this.settings.caseId === '13-atmosphere-lighting-mask' ||
      this.settings.caseId === '14-atmosphere-origin-rebasing' || this.settings.caseId === '15-atmosphere-vanilla' ||
      this.settings.caseId === '29-clouds-origin-rebasing') {
      getSourceSunLightColor(
        this.assets.getLightData('transmittance'), origin, this.sunDirection,
        this.sourceSunLightColor, this.settings.atmosphere.correctAltitude
      )
      getSourceSkyLightCoefficients(
        this.assets.getLightData('irradiance'), origin, this.sunDirection,
        this.sourceSkyLightCoefficients, this.settings.atmosphere.correctAltitude
      )
    }
    Cartesian3.clone(origin, this.sourceLightCorrectedPosition)
    const surface = Ellipsoid.WGS84.scaleToGeodeticSurface(origin, this.surfacePosition)
    if (surface != null && this.settings.atmosphere.correctAltitude) {
      Ellipsoid.WGS84.geodeticSurfaceNormal(surface, this.surfaceNormal)
      Cartesian3.multiplyByScalar(
        this.surfaceNormal,
        6360000,
        this.sourceLightAltitudeCorrection
      )
      Cartesian3.subtract(
        this.sourceLightAltitudeCorrection,
        surface,
        this.sourceLightAltitudeCorrection
      )
      Cartesian3.add(
        this.sourceLightCorrectedPosition,
        this.sourceLightAltitudeCorrection,
        this.sourceLightCorrectedPosition
      )
    }
    Ellipsoid.WGS84.geodeticSurfaceNormal(
      this.sourceLightCorrectedPosition,
      this.sourceSkyProbeNormalECEF
    )
    Cartesian3.multiplyByScalar(
      this.sourceLightCorrectedPosition,
      0.001,
      this.sourceLightPositionECEF
    )
  }

  private updateLayerVectors(): void {
    const layers = this.settings.clouds.layers
    const value = (key: keyof (typeof layers)[number], index: number): number =>
      Number(layers[index]?.[key] ?? 0)
    Cartesian4.fromElements(
      value('altitude', 0),
      value('altitude', 1),
      value('altitude', 2),
      value('altitude', 3),
      this.layerAltitude
    )
    Cartesian4.fromElements(
      value('height', 0),
      value('height', 1),
      value('height', 2),
      value('height', 3),
      this.layerHeight
    )
    Cartesian4.fromElements(
      value('densityScale', 0),
      value('densityScale', 1),
      value('densityScale', 2),
      value('densityScale', 3),
      this.layerDensity
    )
    Cartesian4.fromElements(
      value('shapeAmount', 0),
      value('shapeAmount', 1),
      value('shapeAmount', 2),
      value('shapeAmount', 3),
      this.layerShape
    )
    Cartesian4.fromElements(
      value('shapeDetailAmount', 0),
      value('shapeDetailAmount', 1),
      value('shapeDetailAmount', 2),
      value('shapeDetailAmount', 3),
      this.layerDetail
    )
    Cartesian4.fromElements(
      value('weatherExponent', 0),
      value('weatherExponent', 1),
      value('weatherExponent', 2),
      value('weatherExponent', 3),
      this.layerWeatherExponent
    )
    Cartesian4.fromElements(
      value('shapeAlteringBias', 0),
      value('shapeAlteringBias', 1),
      value('shapeAlteringBias', 2),
      value('shapeAlteringBias', 3),
      this.layerBias
    )
    Cartesian4.fromElements(
      value('coverageFilterWidth', 0),
      value('coverageFilterWidth', 1),
      value('coverageFilterWidth', 2),
      value('coverageFilterWidth', 3),
      this.layerFilterWidth
    )
    Cartesian4.fromElements(
      Number(layers[0]?.shadow),
      Number(layers[1]?.shadow),
      Number(layers[2]?.shadow),
      Number(layers[3]?.shadow),
      this.layerShadow
    )
  }

  private cloudSteps(): number {
    switch (this.settings.qualityPreset) {
      case 'low':
        return 32
      case 'medium':
        return 48
      case 'ultra':
        return 96
      default:
        return 72
    }
  }

}
