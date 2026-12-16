import {
  Cartesian3,
  Cesium3DTileset,
  Color,
  Ellipsoid,
  HeadingPitchRange,
  Ion,
  JulianDate,
  Math as CesiumMath,
  Matrix4,
  Model,
  ModelAnimationLoop,
  Quaternion,
  ShadowMode,
  Transforms,
  Viewer,
  CesiumTerrainProvider
} from 'cesium'
import { springValue } from 'motion-dom'

import { CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, createGeospatialEnvironmentRuntime } from '../index'
import { SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT, resolveCloudParameters } from '../runtime/types'
import { loadSourceHaldCatalog } from '../effects/SourceHaldClut'
import { resolveAssetRoot } from '../assets/urls'
import { sourceCloudQualityParameters } from '../source-port/SourceCloudQualityPresets'
import {
  CesiumEnvironmentIsolation,
  registerSourceDirectionalShadowCaster,
  resetCesiumCameraInput,
  installCesiumZeroAxisRotationGuard
} from '../bridge/cesium-1.133'
import { addLightingMaskSelection } from '../gbuffer/LightingMaskSelection'
import {
  applySourcePointOfView,
  CesiumPointOfViewInteraction,
  getSourcePointOfViewClipboardText,
  installSourceEllipsoidCase,
  installSourcePointOfViewEllipsoid,
  type SourceCoreInstallation
} from '../core/SourceCoreCases'
import {
  SourceCameraTransition,
  installSourceVerticalFieldOfView,
  sourceVerticalFovToCesiumFov
} from '../core/SourceCameraTransition'
import { installSourceGlobePerspectiveClipping } from '../core/SourceGlobeCameraClipping'
import { installCloudTilesInitialHeight } from '../bridge/cesium-1.133/cloudTilesInitialHeight'
import { installContextLossRenderGuard } from '../bridge/cesium-1.133/contextLossRenderGuard'
import { SourceVolumetricCamera } from '../core/SourceVolumetricCamera'
import {
  captureSourceCamera,
  restoreSourceCamera,
  waitForSourceRecoveryFrames
} from '../core/SourceSceneRecovery'
import type { GeospatialRecoveryState } from '../runtime/types'
import { SourceLittlestTokyo } from '../core/SourceLittlestTokyo'
import { getSourceIssModelMatrix, SourceIssSunTracking } from '../core/SourceIssSunTracking'
import {
  applySourceQuaternion,
  quaternionFromSourceUnitVectors
} from '../source-port/SourceTransformMath'
import {
  installSourceGizmoViewport,
  type SourceGizmoViewportInstallation
} from '../core/SourceGizmoViewport'
import {
  installSourceGBufferStory,
  type SourceGBufferInstallation,
  type SourceGBufferMaterial
} from '../core/SourceGBufferStory'
import {
  installSourceCloudBasicDebugBox,
  installSourceCloudOriginSphere,
  installSourceCloudVanillaTorus,
  installSourceAtmosphereBasicTorus,
  installSourceAtmosphereOriginPlane,
  type SourceCloudStoryGeometryInstallation
} from '../core/SourceCloudStoryGeometry'
import { SourceTilesRendererPlugins } from '../tiles/SourceTilesRendererPlugins'
import { createSourceTilesetOptions } from '../tiles/SourceTilesetOptions'
import type {
  DebugView,
  GBufferOutput,
  GeospatialEnvironmentRuntime,
  LutSource,
  QualityPreset,
  RuntimeDiagnostics,
  ToneMappingMode
} from '../index'
import { runtimeOptions, type SourceCaseScenario } from '../scenario'

export interface CasePageProps {
  scenario: SourceCaseScenario
  /** Language of the React panel. Omit to keep the original scenario text and controls. */
  locale?: 'zh-CN' | 'en'
  /** Allow a host dev server to enable the Manhattan camera logger in a prebuilt library. */
  development?: boolean
  /** Opt-in harness diagnostics; absent from every formal case page. */
  gpuDiagnostics?: (runtime: GeospatialEnvironmentRuntime) => unknown
  gpuDiagnosticsLabel?: string
  onSceneCreated?: (viewer: Viewer) => void
  onReady?: (viewer: Viewer) => void
}

function defaultControls(scenario: SourceCaseScenario) {
  return {
    povLongitude: 90,
    povLatitude: 40,
    povDistance: 1000,
    povHeading: -90,
    povPitch: -45,
    povRoll: 0,
    povEnableControls: false,
    coreWireframe: true,
    lensFlareEnabled: scenario.runtime.lensFlare ?? true,
    locationLongitude: scenario.camera.kind === 'geodetic' ? scenario.camera.longitude : 0,
    locationLatitude: scenario.camera.kind === 'geodetic' ? scenario.camera.latitude : 35,
    locationHeight: scenario.camera.kind === 'geodetic' ? scenario.camera.height : 2000,
    toneMappingMode: (scenario.runtime.toneMappingMode ?? 'agx') as ToneMappingMode,
    colorGradingEnabled: scenario.runtime.colorGrading?.enabled ?? false,
    colorGradingFilm: scenario.runtime.colorGrading?.film ?? '',
    orthographic: false,
    aerialEnabled: scenario.runtime.atmosphere?.enabled ?? true,
    lightingMode: (scenario.runtime.atmosphere?.lightingMode ?? 'post-process') as
      | 'post-process'
      | 'light-source',
    atmosphereSunLight: scenario.runtime.atmosphere?.sunLight ?? true,
    atmosphereSkyLight: scenario.runtime.atmosphere?.skyLight ?? true,
    environmentMapEnabled: scenario.runtime.atmosphere?.environmentMapEnabled ?? false,
    correctAltitude: scenario.runtime.atmosphere?.correctAltitude ?? true,
    correctGeometricError: scenario.runtime.atmosphere?.correctGeometricError ?? true,
    atmosphereTransmittance: scenario.runtime.atmosphere?.transmittance ?? true,
    atmosphereInscatter: scenario.runtime.atmosphere?.inscatter ?? true,
    atmosphereNormals: scenario.runtime.atmosphere?.normals ?? true,
    albedoScale: scenario.runtime.atmosphere?.albedoScale ?? 1,
    normalOutput: false,
    depthOutput: false,
    gbufferOutput: (scenario.runtime.gbufferOutput ?? 'render') as GBufferOutput,
    gbufferMaterial: 'physical' as SourceGBufferMaterial,
    gbufferDepth: scenario.runtime.gbufferDepth ?? false,
    volumeTarget: 'shape' as 'shape' | 'shapeDetail',
    volumeThreshold: 0.5,
    volumeOpacity: 0.25,
    volumeRange: 0.25,
    volumeSteps: 100,
    volumeScale: 1,
    lutSource: (scenario.runtime.lutSource ?? 'generator') as LutSource,
    lutPreviewExr: false,
    proceduralGammaCorrect: false,
    lutGammaCorrect: true,
    lutZoom:
      scenario.caseId === '07-lut-transmittance' ? 2 : scenario.caseId === '09-lut-irradiance' ? 8 : 1,
    lutValueScaleLog10:
      scenario.caseId === '09-lut-irradiance'
        ? 2
        : scenario.caseId === '07-lut-transmittance'
          ? 0
          : Math.log10(0.5),
    debugView: scenario.initialDebugView as DebugView,
    quality: (scenario.runtime.qualityPreset ?? 'high') as QualityPreset,
    exposure: scenario.exposure,
    showLightingMask: scenario.runtime.atmosphere?.lightingMaskDebug ?? false,
    invertLightingMask: scenario.runtime.atmosphere?.lightingMaskInverted ?? false,
    disableLightingMask: !(scenario.runtime.atmosphere?.lightingMaskEnabled ?? true)
  }
}

export type CaseControls = ReturnType<typeof defaultControls>

function safeErrorMessage(error: unknown): string {
  let message = error instanceof Error ? error.message : String(error)
  const token = Ion.defaultAccessToken
  if (token) message = message.split(token).join('[REDACTED]')
  return message
    .replace(/([?&](?:access_token|token|key|api_key)=)[^&\s]+/giu, '$1[REDACTED]')
    .replace(/(Bearer\s+)[-A-Za-z0-9._~+/]+/giu, '$1[REDACTED]')
}

export type CaseController = ReturnType<typeof createCaseController>

/** Each mounted case owns a single Cesium viewer generation. React observes
 * immutable UI snapshots and never receives mutable renderer resources as state. */
export function createCaseController(container: HTMLDivElement, props: CasePageProps) {
  const { scenario } = props
  const defaults = defaultControls(scenario)
  let ui = {
    ...defaults,
    state: 'loading' as 'loading' | 'ready' | 'error',
    controlsMounted: false,
    statusMessage: '正在验证 WebGL2 能力并加载场景资源…',
    errorMessage: '',
    lutExporting: false,
    proceduralExporting: false,
    proceduralExportError: '',
    colorGradingMessage: '',
    colorGradingFilms: [] as Array<{ label: string; path: string }>,
    sourceControlRevision: 0,
    diagnostics: undefined as RuntimeDiagnostics | undefined,
    cameraDiagnostics: { height: 0, near: 0, far: 0 },
    gpuReadbackPending: false,
    gpuReadbackResult: 'No readback requested',
    actionError: '',
    copyMessage: ''
  }
  const listeners = new Set<() => void>()
  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  function update(changes: Partial<typeof ui>) {
    if (destroyed) return
    ui = { ...ui, ...changes }
    listeners.forEach((listener) => listener())
  }

  const sourceToneMappingControls = SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT.toneMappingControls
  const hasLutControls = /^(07|08|09|10|11)-lut-/u.test(scenario.caseId)
  const hasProceduralCloudControls = /^(22|23|24|25)-cloud-/u.test(scenario.caseId)
  const hasSourceCloudControls = /^(27|29|31|32|33)-cloud/u.test(scenario.caseId)
  const SOURCE_APPLY_LOCATION_CASES = new Set([
    '16-sky-basic',
    '17-sky-environment-map',
    '27-clouds-basic',
    '28-clouds-custom-layers'
  ])
  const SOURCE_WORLD_ORIGIN_LOCATION_CASES = new Set([
    '13-atmosphere-lighting-mask',
    '14-atmosphere-origin-rebasing',
    '29-clouds-origin-rebasing'
  ])
  const hasSourceLocationControl =
    SOURCE_APPLY_LOCATION_CASES.has(scenario.caseId) ||
    SOURCE_WORLD_ORIGIN_LOCATION_CASES.has(scenario.caseId)
  const sourceLocationMaxHeight = scenario.caseId === '13-atmosphere-lighting-mask' ? 408000 : 30000
  const normalizedControls = scenario.controls.map((control) => control.toLowerCase())
  const hasDateControls = normalizedControls.some(
    (control) => control.includes('date') || control.includes('time') || control === 'dayofyear'
  )
  const dateUsesLongitude =
    scenario.caseId !== '12-atmosphere-lighting' && scenario.caseId !== '18-stars-basic'
  const hasToneMappingModeControl = normalizedControls.includes('tonemappingmode')
  const hasColorGradingControl = normalizedControls.some((control) => control.includes('color grading'))
  const hasOrthographicControl = normalizedControls.includes('orthographic')
  const hasPovCopyControl = normalizedControls.includes('pov copy')
  const hasLightingModeControl = normalizedControls.some((control) => control.includes('lightingmode'))
  const hasSunLightControl = normalizedControls.includes('sun')
  const hasSkyLightControl = normalizedControls.includes('sky')
  const hasEnvironmentMapControl = normalizedControls.includes('useenvmap')
  const hasLensFlareControl = normalizedControls.includes('lensflare')
  const hasAerialEnabledControl =
    normalizedControls.some((control) => control === 'aerial' || control.startsWith('aerial ')) ||
    scenario.caseId === '12-atmosphere-lighting'
  const showDebugControl = normalizedControls.some(
    (control) => control.includes('debug view') || control.includes('all debug')
  )
  const showQualityControl = normalizedControls.some(
    (control) => control === 'quality' || control.includes('quality preset')
  )
  const showExposureControl = normalizedControls.some((control) => control.includes('exposure'))

  let colorGradingApplyRevision = 0
  let colorGradingCatalogRevision = 0
  function queueGpuReadback(): void {
    update({ gpuReadbackPending: true })
    viewer?.scene.requestRender()
  }
  function debugViews(): DebugView[] {
    const views = [
      'final',
      scenario.initialDebugView,
      'scene-hdr',
      'environment-map',
      'normal',
      'distance',
      'albedo',
      'emissive'
    ]
    if (scenario.runtime.atmosphere?.enabled !== false) {
      views.push(
        'transmittance',
        'scattering',
        'irradiance',
        'single-mie',
        'higher-order',
        'stars',
        'ray-direction',
        'sky-transmittance',
        'sky-radiance'
      )
    }
    if (scenario.controls.includes('showMask')) views.push('lighting-mask')
    if (scenario.caseId === '14-atmosphere-origin-rebasing') {
      views.push('source-directional-shadow')
    }
    if (scenario.runtime.clouds?.enabled) {
      views.push(
        'local-weather',
        'cloud-shape',
        'cloud-shape-detail',
        'cloud-turbulence',
        'cloud-shadow',
        'cloud-color',
        'cloud-depth',
        'cloud-velocity',
        'cloud-history',
        'cloud-shadow-length'
      )
    }
    views.push('lens', 'smaa-edges', 'smaa-weights')
    const available = ui.diagnostics?.availableDebugViews
    return ([...new Set(views)] as DebugView[]).filter(
      (view) => available == null || available.includes(view)
    )
  }

  let viewer: Viewer | undefined
  let nativeCameraFar = 0
  let runtime: GeospatialEnvironmentRuntime | undefined
  const springExposure = springValue(scenario.exposure, sourceToneMappingControls.spring)
  const removeExposureSpringChange = springExposure.on('change', (value) => {
    runtime?.setAtmosphereParameters({ exposure: value })
    viewer?.scene.requestRender()
  })
  let destroyed = false
  let contextLost: ((event: Event) => void) | undefined
  let contextRestored: (() => void) | undefined
  let runtimeFatal: ((event: Event) => void) | undefined
  let removePostRender: (() => void) | undefined
  let removeSourceFov: (() => void) | undefined
  let removeSourceDpr: (() => void) | undefined
  let volumetricCamera: SourceVolumetricCamera | undefined
  let removeZeroAxisRotationGuard: (() => void) | undefined
  let removeGlobeCameraClipping: (() => void) | undefined
  let removeCloudTilesInitialHeight: (() => void) | undefined
  let coreInstallation: SourceCoreInstallation | undefined
  let pointOfViewInteraction: CesiumPointOfViewInteraction | undefined
  let gbufferInstallation: SourceGBufferInstallation | undefined
  let cloudStoryGeometry: SourceCloudStoryGeometryInstallation | undefined
  let environmentIsolation: CesiumEnvironmentIsolation | undefined
  let cameraTransition: SourceCameraTransition | undefined
  let sourceModel: Model | undefined
  let sourceModelLocalMatrix: Matrix4 | undefined
  let littlestTokyo: SourceLittlestTokyo | undefined
  let sourceIssSunTracking: SourceIssSunTracking | undefined
  let sourceTilesPlugins: SourceTilesRendererPlugins | undefined
  let sourceGizmo: SourceGizmoViewportInstallation | undefined
  let celestialDate = new Date(scenario.utc)
  let runtimeStartRevision = 0
  let runtimeAbortController: AbortController | undefined
  let sourceLocationTarget: Cartesian3 | undefined
  const sourceLocationUp = new Cartesian3()
  const sourceLocationOffset = new Cartesian3()
  const sourceLocationRotation = new Quaternion()
  let pageAbortController = new AbortController()
  let sceneGeneration = 0
  let sceneReleasing = false
  let removeContextLossRenderGuard: (() => void) | undefined
  let cloudDebugBoxVisible = false
  let modelAnimationStart: JulianDate | undefined
  let recoverySnapshot:
    | {
        camera: ReturnType<typeof captureSourceCamera>
        runtime?: GeospatialRecoveryState
        transition?: ReturnType<SourceCameraTransition['captureRecoveryState']>
      }
    | undefined

  function reportPageError(error: unknown, message: string): void {
    update({ state: 'error', statusMessage: message, errorMessage: safeErrorMessage(error) })
  }

  async function initialize(): Promise<void> {
    if (destroyed) return
    if (hasColorGradingControl && ui.colorGradingFilms.length === 0)
      await initializeColorGradingCatalog()
    if (destroyed) return

    viewer = new Viewer(container, {
      animation: false,
      baseLayer: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      navigationHelpButton: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      // Owned source cases never render native sky/celestials, including the
      // asynchronous Model/Tiles/LUT loading window before Gateway installation.
      // CesiumWidget's public skyBox=false option also omits native Sun and Moon.
      skyBox: false,
      skyAtmosphere: false,
      scene3DOnly: true,
      requestRenderMode: false,
      contextOptions: {
        webgl: {
          alpha: /^(22|23|24|25|26)-cloud-/u.test(scenario.caseId),
          depth: true,
          stencil: true,
          antialias: false,
          preserveDrawingBuffer: false,
          powerPreference: 'high-performance'
        }
      }
    })
    environmentIsolation = new CesiumEnvironmentIsolation(viewer.scene as any)
    const targetViewer = viewer
    const generation = ++sceneGeneration
    const generationSignal = pageAbortController.signal
    if (
      (props.development ?? import.meta.env.DEV) &&
      scenario.caseId === '19-atmosphere-tiles-manhattan'
    ) {
      // A horizontal view may not intersect the ellipsoid. Record the actual eye and axes.
      const host = window as Window & { effect19Camera?: () => string }
      const snapshot = () => {
        const { camera, scene } = targetViewer
        const { longitude, latitude, height } = camera.positionCartographic
        const frustum = camera.frustum as { fovy?: number; width?: number }
        return JSON.stringify({
          longitude: CesiumMath.toDegrees(longitude),
          latitude: CesiumMath.toDegrees(latitude),
          height,
          positionWC: Cartesian3.pack(camera.positionWC, []),
          directionWC: Cartesian3.pack(camera.directionWC, []),
          upWC: Cartesian3.pack(camera.upWC, []),
          fovy: frustum.fovy,
          orthoWidth: frustum.width,
          viewport: [scene.drawingBufferWidth, scene.drawingBufferHeight],
          utc: celestialDate.toISOString(),
          exposure: springExposure.get(),
          correctAltitude: ui.correctAltitude,
          correctGeometricError: ui.correctGeometricError,
          inscatter: ui.atmosphereInscatter,
          transmittance: ui.atmosphereTransmittance,
          lensFlare: ui.lensFlareEnabled
        })
      }
      host.effect19Camera = snapshot
      const remove = targetViewer.camera.moveEnd.addEventListener(() =>
        console.info('[Effect19]', snapshot())
      )
      generationSignal.addEventListener(
        'abort',
        () => {
          remove()
          if (host.effect19Camera === snapshot) delete host.effect19Camera
        },
        { once: true }
      )
    }
    const isCurrent = () => !destroyed && viewer === targetViewer && !generationSignal.aborted
    container.setAttribute('data-scene-generation', String(generation))
    // Register before installing any source content or awaiting Model/Tiles/LUTs.
    let lost = false
    contextLost = (event: Event) => {
      if (destroyed || viewer !== targetViewer || lost) return
      event.preventDefault()
      lost = true
      if (ui.state === 'ready' || recoverySnapshot == null) {
        recoverySnapshot = {
          camera: captureSourceCamera(targetViewer),
          runtime: runtime?.captureRecoveryState(),
          transition: cameraTransition?.captureRecoveryState()
        }
      }
      targetViewer.useDefaultRenderLoop = false
      springExposure.stop()
      runtimeStartRevision += 1
      pageAbortController.abort()
      runtimeAbortController?.abort()
      runtime?.destroy()
      runtime = undefined
      update({ state: 'loading', statusMessage: 'WebGL 上下文丢失，等待恢复后重建场景。' })
      container.setAttribute('data-context-recovery', 'waiting')
    }
    contextRestored = () => {
      if (!lost || destroyed || viewer !== targetViewer) return
      lost = false
      void rebuildAfterContextRestore()
    }
    viewer.scene.canvas.addEventListener('webglcontextlost', contextLost)
    viewer.scene.canvas.addEventListener('webglcontextrestored', contextRestored)
    removeContextLossRenderGuard = installContextLossRenderGuard(targetViewer)
    props.onSceneCreated?.(viewer)
    nativeCameraFar = viewer.camera.frustum.far
    if (/^(19|20)-atmosphere-tiles-/u.test(scenario.caseId)) {
      removeZeroAxisRotationGuard = installCesiumZeroAxisRotationGuard(viewer.camera)
    }
    if (
      scenario.caseId === '18-stars-basic' ||
      /^(22|23|24|25|26)-cloud-/u.test(scenario.caseId) ||
      /^(27|28|29|30|31|32|33)-clouds-/u.test(scenario.caseId)
    ) {
      // Fiber Canvas uses live dpr=[1,2]. The imperative Clouds Vanilla instead
      // captures the uncapped device DPR once in init; resize only calls setSize.
      // Both use the existing Cesium canvas/context, never a scaled overlay.
      viewer.useBrowserRecommendedResolution = false
      const sourceDprViewer = viewer
      const vanillaDpr = scenario.caseId === '30-clouds-vanilla' ? window.devicePixelRatio : undefined
      const syncDpr = () => {
        const dpr = window.devicePixelRatio || 1
        const scale = (vanillaDpr ?? Math.min(2, Math.max(1, dpr))) / dpr
        if (sourceDprViewer.resolutionScale !== scale) sourceDprViewer.resolutionScale = scale
      }
      syncDpr()
      removeSourceDpr = viewer.scene.preUpdate.addEventListener(syncDpr)
    }
    viewer.scene.globe.baseColor = Color.fromCssColorString('#17202b')
    if (scenario.caseId === '12-atmosphere-lighting') {
      // Source MeshBasic/LambertMaterial color='gray' is sRGB #808080 decoded
      // to linear. Globe's imagery-free u_initialColor is already linear HDR.
      const gray = Math.pow((128 / 255 + 0.055) / 1.055, 2.4)
      viewer.scene.globe.baseColor = new Color(gray, gray, gray, 1)
    }
    viewer.scene.globe.show = scenario.showGlobe !== false
    viewer.scene.globe.depthTestAgainstTerrain = true
    viewer.scene.msaaSamples = 1
    viewer.clock.currentTime = JulianDate.fromDate(celestialDate)
    viewer.clock.shouldAnimate = true
    const canvas = viewer.scene.canvas
    runtimeFatal = (event: Event) => {
      if (viewer !== targetViewer || destroyed) return
      // Keep the error state visible; restoring Gateway ownership must not start
      // presenting native effects as a replacement for the failed source graph.
      targetViewer.useDefaultRenderLoop = false
      const detail = (event as CustomEvent<{ message?: string; error?: unknown }>).detail
      reportPageError(
        detail?.error ?? new Error(detail?.message ?? '[CesiumEffects] unknown runtime render failure'),
        '来源渲染命令无法由 Cesium 载体严格执行；未启用近似或降级效果。'
      )
      runtimeStartRevision += 1
      runtimeAbortController?.abort()
      pageAbortController.abort()
    }
    // Tile workers and model-buffer adapters can fail while scene assets are
    // still loading, so the strict fatal channel must exist before installation.
    canvas.addEventListener(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, runtimeFatal)
    // Sample diagnostic values at 4 Hz. Keep explicit readback requests tied
    // to the next postRender, independently of the UI refresh interval.
    let lastStats = -Infinity
    removePostRender = viewer.scene.postRender.addEventListener(() => {
      if (!isCurrent() || ui.state !== 'ready') return
      if (ui.gpuReadbackPending && runtime && props.gpuDiagnostics) {
        try {
          update({
            gpuReadbackPending: false,
            gpuReadbackResult: JSON.stringify(props.gpuDiagnostics(runtime), null, 2)
          })
        } catch (error) {
          update({ gpuReadbackPending: false, gpuReadbackResult: safeErrorMessage(error) })
        }
      }
      const now = performance.now()
      if (now - lastStats < 250) return
      lastStats = now
      const { camera } = targetViewer
      const height = camera.positionCartographic.height
      const { near, far } = camera.frustum
      const cameraDiagnostics = { height, near, far }
      const previous = ui.cameraDiagnostics
      if (!runtime) {
        if (height !== previous.height || near !== previous.near || far !== previous.far) {
          update({ cameraDiagnostics })
        }
        return
      }
      const { diagnostics } = runtime
      update({
        cameraDiagnostics,
        debugView: diagnostics.debugView,
        diagnostics: {
          ...diagnostics,
          capabilityReport: { ...diagnostics.capabilityReport },
          passNames: [...diagnostics.passNames],
          unsupportedCommands: [...diagnostics.unsupportedCommands],
          lutValidation: { ...diagnostics.lutValidation }
        }
      })
    })
    configureCamera()
    if (/^(31|32|33)-clouds-tiles-/u.test(scenario.caseId)) {
      removeCloudTilesInitialHeight = installCloudTilesInitialHeight(viewer)
    }
    initializeSourceLocationFrame()
    if (hasOrthographicControl) {
      cameraTransition = new SourceCameraTransition(
        viewer,
        sourceCameraTarget(),
        /^(19|20)-atmosphere-tiles-/u.test(scenario.caseId)
      )
    }
    // Both source Tiles Stories let GlobeControls adjust near/far every frame.
    // Cloud Tiles have no CameraTransition; that absence must not disable the
    // shared clipping calculation or leave cloud CSM/depth at Cesium's 1e10 far.
    if (/^(?:(19|20)-atmosphere|(31|32|33)-clouds)-tiles-/u.test(scenario.caseId)) {
      removeGlobeCameraClipping = installSourceGlobePerspectiveClipping(
        viewer,
        () =>
          cameraTransition == null ||
          (cameraTransition.mode === 'perspective' && !cameraTransition.animating)
      )
    }
    try {
      await installSceneContent()
    } catch (error) {
      if (isCurrent()) reportPageError(error, '参考场景资产未能完成 Cesium GPU 载入。')
      return
    }
    if (!isCurrent()) return
    if (recoverySnapshot != null) {
      if (sourceLocationTarget != null) updateSourceLocationResources(sourceLocationTarget)
      if (scenario.caseId === '27-clouds-basic') cloudStoryGeometry?.setShow?.(cloudDebugBoxVisible)
      if (scenario.caseId === '12-atmosphere-lighting') {
        cloudStoryGeometry?.setMaterialMode?.(ui.lightingMode === 'light-source' ? 'lambert' : 'basic')
      }
      restoreSourceCamera(targetViewer, recoverySnapshot.camera)
      if (recoverySnapshot.transition != null)
        cameraTransition?.restoreRecoveryState(recoverySnapshot.transition)
      updateLittlestTokyo()
      updateSourceIssSunTracking()
    }
    await startRuntime()
  }

  async function rebuildAfterContextRestore(): Promise<void> {
    update({ state: 'loading', statusMessage: '正在恢复 Cesium 场景、相机和渲染参数…' })
    container.setAttribute('data-context-recovery', 'rebuilding')
    const failures = releaseSceneOwners()
    if (destroyed) return
    if (failures.length > 0) {
      reportPageError(
        new Error(`Scene cleanup failed: ${failures.join(', ')}`),
        '旧场景清理失败，未继续使用失效 GPU 资源。'
      )
      return
    }
    pageAbortController = new AbortController()
    const recoverySignal = pageAbortController.signal
    update({ errorMessage: '' })
    try {
      await initialize()
    } catch (error) {
      if (!destroyed && !recoverySignal.aborted) reportPageError(error, '完整 Cesium 场景恢复失败。')
    }
  }

  async function startRuntime(): Promise<void> {
    if (viewer == null || destroyed) return
    const targetViewer = viewer
    const revision = ++runtimeStartRevision
    runtimeAbortController?.abort()
    const controller = new AbortController()
    runtimeAbortController = controller
    if (scenario.useEnvironmentRuntime === false) {
      if (recoverySnapshot != null) {
        try {
          await waitForSourceRecoveryFrames(targetViewer, pageAbortController.signal, () => true)
        } catch (error) {
          if (!destroyed && viewer === targetViewer && revision === runtimeStartRevision) {
            reportPageError(error, 'Core 场景恢复后未能完成有效渲染。')
          }
          return
        }
        if (destroyed || viewer !== targetViewer || revision !== runtimeStartRevision) return
        recoverySnapshot = undefined
        container.setAttribute('data-context-recovery', 'ready')
      }
      update({ controlsMounted: true, state: 'ready' })
      props.onReady?.(targetViewer)
      return
    }
    update({ state: 'loading', statusMessage: '正在准备 Cesium HDR 渲染管线…' })
    try {
      const createdRuntime = await createGeospatialEnvironmentRuntime(targetViewer, {
        ...runtimeOptions(scenario),
        ...recoverySnapshot?.runtime?.options,
        signal: controller.signal
      })
      if (destroyed || viewer !== targetViewer || revision !== runtimeStartRevision) {
        createdRuntime.destroy()
        return
      }
      runtime?.destroy()
      runtime = createdRuntime
      if (recoverySnapshot != null) {
        if (recoverySnapshot.runtime != null)
          await createdRuntime.restoreRecoveryState(recoverySnapshot.runtime)
        await waitForSourceRecoveryFrames(
          targetViewer,
          controller.signal,
          () =>
            createdRuntime.diagnostics.frameNumber > 0 && createdRuntime.getPassTexture('final') != null
        )
        if (destroyed || viewer !== targetViewer || revision !== runtimeStartRevision) return
        recoverySnapshot = undefined
        container.setAttribute('data-context-recovery', 'ready')
        springExposure.set(ui.exposure)
      }
      update({ controlsMounted: true, state: 'ready', diagnostics: { ...createdRuntime.diagnostics } })
      props.onReady?.(targetViewer)
    } catch (error) {
      if (revision !== runtimeStartRevision) return
      reportPageError(error, '严格能力门禁或 shader 初始化失败；未启用降级效果。')
    }
  }

  function configureCamera(): void {
    if (viewer == null) return
    const camera = scenario.camera
    if (scenario.coreVisualization === 'point-of-view') {
      const frustum = viewer.camera.frustum as unknown as {
        fov?: number
        near: number
        far: number
      }
      if (camera.fov != null && frustum.fov != null) {
        const aspect = viewer.scene.drawingBufferWidth / viewer.scene.drawingBufferHeight
        frustum.fov = sourceVerticalFovToCesiumFov(CesiumMath.toRadians(camera.fov), aspect)
      }
      if (camera.near != null) frustum.near = camera.near
      if (camera.far != null) frustum.far = camera.far
      applyPointOfView()
      return
    }
    if (camera.kind === 'ecef') {
      const frustum = viewer.camera.frustum as unknown as {
        fov?: number
        near: number
        far: number
      }
      if (camera.fov != null && frustum.fov != null) {
        const aspect = viewer.scene.drawingBufferWidth / viewer.scene.drawingBufferHeight
        frustum.fov = sourceVerticalFovToCesiumFov(CesiumMath.toRadians(camera.fov), aspect)
      }
      if (camera.near != null) frustum.near = camera.near
      if (camera.far != null) frustum.far = camera.far
      if (scenario.caseId === '26-cloud-volumetric-shape') {
        volumetricCamera ??= new SourceVolumetricCamera(viewer)
        volumetricCamera.reset(camera.position, camera.direction!, camera.up!)
        return
      }
      viewer.camera.setView({
        destination: Cartesian3.fromArray(camera.position),
        orientation:
          camera.direction != null && camera.up != null
            ? {
                direction: Cartesian3.fromArray(camera.direction),
                up: Cartesian3.fromArray(camera.up)
              }
            : {
                heading: CesiumMath.toRadians(camera.heading),
                pitch: CesiumMath.toRadians(camera.pitch),
                roll: CesiumMath.toRadians(camera.roll ?? 0)
              }
      })
      return
    }
    const target = sourceCameraTarget()
    const frustum = viewer.camera.frustum as unknown as {
      fov?: number
      near: number
      far: number
    }
    if (camera.fov != null && frustum.fov != null) {
      const aspect = viewer.scene.drawingBufferWidth / viewer.scene.drawingBufferHeight
      frustum.fov = sourceVerticalFovToCesiumFov(CesiumMath.toRadians(camera.fov), aspect)
    }
    if (camera.near != null) frustum.near = camera.near
    if (camera.far != null) frustum.far = camera.far
    // The source's 1000 km far plane describes its local terrain Story. A native
    // globe must not disappear behind a fullscreen sky as the user zooms out.
    // Keep Cesium's own full-globe range; near/FOV/pose remain source values.
    if (scenario.caseId === '12-atmosphere-lighting') {
      frustum.far = Math.max(frustum.far, nativeCameraFar)
    }
    if (/^(19|20|31|32|33)-/u.test(scenario.caseId)) {
      // These five Stories call PointOfView.decompose, not HeadingPitchRange.
      // Source distances are metres; the shared Core adapter accepts kilometres.
      // Their GlobeControls startup also aligns the pose to up at the camera,
      // not up at the target. Port that initial pose math, not another controller.
      applySourcePointOfView(
        viewer,
        {
          longitude: camera.longitude,
          latitude: camera.latitude,
          distance: camera.distance / 1000,
          heading: camera.heading,
          pitch: camera.pitch,
          roll: 0
        },
        true
      )
      return
    }
    const localCore =
      scenario.coreVisualization === 'enu' ||
      scenario.coreVisualization === 'osculating-sphere' ||
      scenario.coreVisualization === 'gbuffer-story' ||
      scenario.caseId === '04-lens-flare'
    if (localCore) {
      sourceGizmo?.cancelAnimation()
      resetCesiumCameraInput(viewer.scene.screenSpaceCameraController)
    }
    viewer.camera.lookAt(
      target,
      camera.localOffset != null
        ? Cartesian3.fromArray(camera.localOffset)
        : new HeadingPitchRange(
            CesiumMath.toRadians(camera.heading),
            CesiumMath.toRadians(camera.pitch),
            camera.distance
          )
    )
    // Small Core models live in this ENU frame. Keep it for Cesium's native
    // controller instead of rotating/zooming them relative to the whole Earth.
    if (!localCore) viewer.camera.lookAtTransform(Matrix4.IDENTITY)
  }

  function sourceCameraTarget(): Cartesian3 {
    const camera = scenario.camera
    if (camera.kind === 'ecef') return Cartesian3.fromArray(camera.position)
    const sourceOrigin = Cartesian3.fromDegrees(camera.longitude, camera.latitude, camera.height)
    return camera.targetLocalOffset == null
      ? sourceOrigin
      : Matrix4.multiplyByPoint(
          Transforms.eastNorthUpToFixedFrame(sourceOrigin),
          Cartesian3.fromArray(camera.targetLocalOffset),
          new Cartesian3()
        )
  }

  function initializeSourceLocationFrame(): void {
    if (!hasSourceLocationControl) return
    sourceLocationTarget = Cartesian3.fromDegrees(
      ui.locationLongitude,
      ui.locationLatitude,
      ui.locationHeight
    )
    Ellipsoid.WGS84.geodeticSurfaceNormal(sourceLocationTarget, sourceLocationUp)
  }

  /** Dispatches the two distinct location semantics owned by the pinned Stories. */
  function applySourceLocation(): void {
    if (viewer == null || sourceLocationTarget == null) return
    const nextTarget = Cartesian3.fromDegrees(
      ui.locationLongitude,
      ui.locationLatitude,
      ui.locationHeight
    )
    const nextUp = Ellipsoid.WGS84.geodeticSurfaceNormal(nextTarget, new Cartesian3())
    if (SOURCE_APPLY_LOCATION_CASES.has(scenario.caseId)) {
      applyUseApplyLocation(nextTarget, nextUp)
    } else {
      applyWorldOriginLocation(nextTarget)
    }
    sourceLocationTarget = Cartesian3.clone(nextTarget, sourceLocationTarget)
    Cartesian3.clone(nextUp, sourceLocationUp)
    updateSourceLocationResources(nextTarget)
    container.setAttribute(
      'data-source-location',
      JSON.stringify({
        longitude: ui.locationLongitude,
        latitude: ui.locationLatitude,
        height: ui.locationHeight,
        distance: Cartesian3.distance(viewer.camera.positionWC, nextTarget),
        mode: SOURCE_APPLY_LOCATION_CASES.has(scenario.caseId) ? 'useApplyLocation' : 'worldToECEF'
      })
    )
    viewer.scene.requestRender()
  }

  function applyUseApplyLocation(nextTarget: Cartesian3, nextUp: Cartesian3): void {
    if (viewer == null || sourceLocationTarget == null) return
    quaternionFromSourceUnitVectors(sourceLocationUp, nextUp, sourceLocationRotation)
    const offset = Cartesian3.subtract(viewer.camera.positionWC, sourceLocationTarget, new Cartesian3())
    applySourceQuaternion(offset, sourceLocationRotation, sourceLocationOffset)
    const destination = Cartesian3.add(
      nextTarget,
      new Cartesian3(sourceLocationOffset.x, sourceLocationOffset.y, sourceLocationOffset.z),
      new Cartesian3()
    )
    viewer.camera.setView({
      destination,
      orientation: {
        direction: Cartesian3.normalize(
          Cartesian3.subtract(nextTarget, destination, new Cartesian3()),
          new Cartesian3()
        ),
        up: nextUp
      }
    })
  }

  function applyWorldOriginLocation(nextOrigin: Cartesian3): void {
    if (viewer == null || sourceLocationTarget == null) return
    const oldFrame = Transforms.eastNorthUpToFixedFrame(sourceLocationTarget)
    const nextFrame = Transforms.eastNorthUpToFixedFrame(nextOrigin)
    const worldDelta = Matrix4.multiply(
      nextFrame,
      Matrix4.inverseTransformation(oldFrame, new Matrix4()),
      new Matrix4()
    )
    viewer.camera.setView({
      destination: Matrix4.multiplyByPoint(worldDelta, viewer.camera.positionWC, new Cartesian3()),
      orientation: {
        direction: Cartesian3.normalize(
          Matrix4.multiplyByPointAsVector(worldDelta, viewer.camera.directionWC, new Cartesian3()),
          new Cartesian3()
        ),
        up: Cartesian3.normalize(
          Matrix4.multiplyByPointAsVector(worldDelta, viewer.camera.upWC, new Cartesian3()),
          new Cartesian3()
        )
      }
    })
  }

  function updateSourceLocationResources(origin: Cartesian3): void {
    cloudStoryGeometry?.setAnchor?.(origin)
    sourceGizmo?.setAnchor(origin)
    if (sourceGizmo != null) sourceGizmo.setFocusTarget(sourceGizmoFocus(origin))
    if (sourceModel != null && sourceModelLocalMatrix != null) {
      sourceModel.modelMatrix = Matrix4.multiply(
        Transforms.eastNorthUpToFixedFrame(origin),
        sourceModelLocalMatrix,
        new Matrix4()
      )
    }
    littlestTokyo?.setWorldPosition(origin)
    sourceIssSunTracking?.setWorldPosition(origin)
    updateSourceIssSunTracking()
    runtime?.setEnvironmentOrigin(origin)
    runtime?.resetTemporalHistory()
  }

  async function installSceneContent(): Promise<void> {
    if (viewer == null) return
    const targetViewer = viewer
    const installSignal = pageAbortController.signal
    const isCurrent = () => !destroyed && viewer === targetViewer && !installSignal.aborted
    const camera = scenario.camera
    const origin =
      camera.kind === 'geodetic'
        ? Cartesian3.fromDegrees(camera.longitude, camera.latitude, camera.height)
        : Cartesian3.fromArray(camera.position)

    if (scenario.caseId === '01-point-of-view') {
      sourceGizmo = installSourceGizmoViewport(viewer, {
        frame: 'ecef',
        focusTarget: Cartesian3.fromDegrees(ui.povLongitude, ui.povLatitude, 0),
        defaultUp: Cartesian3.UNIT_Y,
        getNavigationDistance: () => targetViewer.camera.getMagnitude()
      })
    } else if (scenario.caseId === '02-east-north-up' || scenario.caseId === '03-osculating-sphere') {
      sourceGizmo = installSourceGizmoViewport(viewer, {
        frame: 'east-north-up',
        anchorPosition: origin,
        focusTarget: origin,
        defaultUp: Cartesian3.UNIT_Z
      })
    } else if (
      scenario.caseId === '14-atmosphere-origin-rebasing' ||
      scenario.caseId === '29-clouds-origin-rebasing'
    ) {
      sourceGizmo = installSourceGizmoViewport(viewer, {
        frame: 'north-up-east',
        anchorPosition: origin,
        focusTarget: sourceGizmoFocus(origin),
        defaultUp: Cartesian3.UNIT_Y,
        // Both source WorldOriginRebasing canvases explicitly set depth:false.
        // Only the overlay follows this setting; Cesium scene depth stays enabled.
        depth: false
      })
    }
    if (sourceGizmo != null) container.setAttribute('data-source-gizmo-installed', 'true')

    if (camera.fov != null) {
      removeSourceFov = installSourceVerticalFieldOfView(
        viewer,
        CesiumMath.toRadians(camera.fov),
        () => !cameraTransition?.animating,
        /^(31|32|33)-clouds-tiles-/u.test(scenario.caseId) ? 'css-layout' : 'drawing-buffer'
      )
    }
    if (scenario.caseId === '04-lens-flare' || scenario.coreVisualization === 'gbuffer-story') {
      pointOfViewInteraction = new CesiumPointOfViewInteraction(viewer)
      pointOfViewInteraction.setEnabled(true, origin)
    }
    if (scenario.coreVisualization === 'point-of-view') {
      coreInstallation = installSourcePointOfViewEllipsoid(viewer)
      applyPointOfViewControls()
    } else if (scenario.coreVisualization === 'enu') {
      coreInstallation = installSourceEllipsoidCase(viewer, 'enu', origin)
    } else if (scenario.coreVisualization === 'osculating-sphere') {
      coreInstallation = installSourceEllipsoidCase(viewer, 'osculating-sphere', origin)
      coreInstallation.setWireframe?.(ui.coreWireframe)
    } else if (scenario.coreVisualization === 'gbuffer-story') {
      gbufferInstallation = installSourceGBufferStory(viewer, origin)
      gbufferInstallation.setMaterial(ui.gbufferMaterial)
    }
    if (scenario.caseId === '29-clouds-origin-rebasing') {
      cloudStoryGeometry = installSourceCloudOriginSphere(viewer, origin)
    } else if (scenario.caseId === '30-clouds-vanilla') {
      cloudStoryGeometry = installSourceCloudVanillaTorus(viewer, origin, 'basic')
    } else if (scenario.caseId === '27-clouds-basic') {
      cloudStoryGeometry = installSourceCloudBasicDebugBox(viewer, origin)
    } else if (scenario.caseId === '12-atmosphere-lighting') {
      cloudStoryGeometry = installSourceAtmosphereBasicTorus(viewer, origin)
    } else if (scenario.caseId === '15-atmosphere-vanilla') {
      cloudStoryGeometry = installSourceCloudVanillaTorus(viewer, origin)
    } else if (scenario.caseId === '14-atmosphere-origin-rebasing') {
      cloudStoryGeometry = installSourceAtmosphereOriginPlane(viewer, origin)
    }

    if (scenario.model != null) {
      const assetRoot = resolveAssetRoot(scenario.runtime.assetBaseUrl)
      const path =
        scenario.model === 'iss'
          ? `${assetRoot}/demos/iss.glb`
          : `${assetRoot}/demos/littlest_tokyo_cesium.glb`
      let modelMatrix = Transforms.eastNorthUpToFixedFrame(origin)
      if (scenario.model === 'iss') {
        modelMatrix = getSourceIssModelMatrix(origin, modelMatrix)
      } else if (scenario.model === 'littlest-tokyo') {
        // Direct `LittlestTokyo.tsx` Box3 offset. The source world frame is
        // North-Up-East. Cesium's standalone glTF axis correction
        // (Y-up→Z-up followed by Z-forward→X-forward) is exactly the
        // N-U-E→E-N-U permutation, so adding another rotation would rotate the
        // source twice. Only the source group offset, scaled exactly as it is by
        // `<LittlestTokyo scale={0.01}>`, belongs in the carrier model matrix.
        const sourceOffset = new Cartesian3(
          Number('25.581557807146055') * 0.01,
          Number('86.57888793945312') * 0.01,
          Number('199.50207883908405') * 0.01
        )
        const sourceLocal = Matrix4.fromTranslation(sourceOffset, new Matrix4())
        modelMatrix = Matrix4.multiply(modelMatrix, sourceLocal, new Matrix4())
      }
      sourceModelLocalMatrix = Matrix4.multiply(
        Matrix4.inverseTransformation(Transforms.eastNorthUpToFixedFrame(origin), new Matrix4()),
        modelMatrix,
        new Matrix4()
      )
      const model = await Model.fromGltfAsync({
        url: path,
        modelMatrix,
        scale: scenario.model === 'iss' ? 1 : 0.01,
        // Source shadows are replayed by SourceDirectionalShadowPass. Keeping
        // Cesium's shadow flags disabled prevents a second shadow algorithm from
        // contaminating the pinned Three r184 result.
        shadows: ShadowMode.DISABLED,
        // The source helper installs its external emissive atlas before the
        // first render. Waiting for every glTF texture preserves that ordering
        // and keeps Cesium's HAS_EMISSIVE_* shader variant stable when the
        // source luminance threshold later switches the factor to zero.
        incrementallyLoadTextures: false
      })
      if (!isCurrent()) {
        if (!model.isDestroyed()) model.destroy()
        return
      }
      sourceModel = model
      if (scenario.caseId === '13-atmosphere-lighting-mask') {
        addLightingMaskSelection(model)
        registerSourceDirectionalShadowCaster(model)
      }
      targetViewer.scene.primitives.add(model)
      await waitForModelReady(model, installSignal)
      if (!isCurrent()) return
      if (!destroyed && scenario.model === 'littlest-tokyo') {
        modelAnimationStart ??= JulianDate.clone(targetViewer.clock.currentTime)
        model.activeAnimations.addAll({
          loop: ModelAnimationLoop.REPEAT,
          startTime: modelAnimationStart
        })
        const lighting = await SourceLittlestTokyo.create(model, origin, installSignal, scenario.runtime.assetBaseUrl)
        if (!isCurrent()) return
        littlestTokyo = lighting
        updateLittlestTokyo()
      } else if (!destroyed && scenario.caseId === '13-atmosphere-lighting-mask') {
        sourceIssSunTracking = new SourceIssSunTracking(model, origin)
        updateSourceIssSunTracking()
      }
    }
    if (!isCurrent()) return
    if (scenario.terrainIonAssetId != null) {
      const terrainProvider = await CesiumTerrainProvider.fromIonAssetId(scenario.terrainIonAssetId, {
        // The custom GBuffer/lighting path needs terrain surface normals, not
        // the ellipsoid-up vector. World Terrain supplies octvertexnormals.
        requestVertexNormals: true,
        requestWaterMask: false
      })
      if (isCurrent()) targetViewer.terrainProvider = terrainProvider
    }
    if (!isCurrent()) return
    if (scenario.tiles != null) {
      const tileset =
        scenario.tiles === 'google-photorealistic'
          ? await Cesium3DTileset.fromIonAssetId(2275207, {
              // Preserve Cesium 1.133.1's photorealistic defaults while resolving
              // the asset with the current ion token on every scene load.
              ...createSourceTilesetOptions('google'),
              cacheBytes: 1536 * 1024 * 1024,
              maximumCacheOverflowBytes: 1024 * 1024 * 1024,
              enableCollision: true
            })
          : await Cesium3DTileset.fromUrl(
              `${(scenario.runtime.assetBaseUrl ?? import.meta.env.BASE_URL).replace(/\/+$/u, '')}/tilesets/max-guanwang/tileset.json`,
              createSourceTilesetOptions()
            )
      if (!isCurrent()) {
        if (!tileset.isDestroyed()) tileset.destroy()
        return
      }
      targetViewer.scene.primitives.add(tileset)
      sourceTilesPlugins = new SourceTilesRendererPlugins(targetViewer, tileset)
      targetViewer.scene.primitives.add(sourceTilesPlugins as any)
    }
  }

  function waitForModelReady(model: Model, signal: AbortSignal): Promise<void> {
    if (model.ready || signal.aborted) return Promise.resolve()
    return new Promise((resolve, reject) => {
      let removeReady: (() => void) | undefined
      let removeError: (() => void) | undefined
      const cleanup = () => {
        removeReady?.()
        removeError?.()
        signal.removeEventListener('abort', abort)
      }
      const abort = () => {
        cleanup()
        resolve()
      }
      signal.addEventListener('abort', abort, { once: true })
      removeReady = model.readyEvent.addEventListener(() => {
        cleanup()
        resolve()
      })
      removeError = model.errorEvent.addEventListener((error) => {
        cleanup()
        reject(error)
      })
    })
  }

  function applyDebugView(): void {
    runtime?.setDebugView(ui.debugView)
  }
  function applyQuality(): void {
    runtime?.setQualityPreset(ui.quality)
  }
  function applyCloudParameters(
    parameters: Parameters<GeospatialEnvironmentRuntime['setCloudParameters']>[0]
  ): void {
    runtime?.setCloudParameters(parameters)
  }
  function applyCloudLayers(
    layers: Parameters<GeospatialEnvironmentRuntime['setCloudLayers']>[0]
  ): void {
    runtime?.setCloudLayers(layers)
  }
  function applySourceCloudQuality(preset: QualityPreset): void {
    update({ quality: preset })
    runtime?.setQualityPreset(preset)
  }
  function applyCloudDebugBox(show: boolean): void {
    cloudDebugBoxVisible = show
    // This handle also owns the source Torus/sphere/ground in other stories.
    // Only Clouds Basic installs the debug box; resetting its control must not
    // hide the actual scene geometry of Atmosphere Vanilla (or those stories).
    if (scenario.caseId === '27-clouds-basic') cloudStoryGeometry?.setShow?.(show)
    runtime?.resetTemporalHistory()
  }
  function applyExposure(): void {
    springExposure.set(ui.exposure)
  }
  function applyCelestialDate(date: Date): void {
    celestialDate = date
    if (viewer != null) viewer.clock.currentTime = JulianDate.fromDate(date)
    runtime?.setCelestialTime({ utc: date })
    updateLittlestTokyo()
    updateSourceIssSunTracking()
    container.setAttribute('data-source-celestial-utc', date.toISOString())
  }
  function applyToneMappingMode(): void {
    runtime?.setToneMappingMode(ui.toneMappingMode)
  }
  async function initializeColorGradingCatalog(): Promise<void> {
    const revision = ++colorGradingCatalogRevision
    try {
      const catalog = await loadSourceHaldCatalog(pageAbortController.signal, scenario.runtime.clutBaseUrl)
      if (destroyed || revision !== colorGradingCatalogRevision) return
      const films = catalog
        .map((entry) => ({
          label: entry.file.slice(0, -4),
          path: `${entry.manufacturer}/${entry.file}`
        }))
        .sort((left, right) => left.label.localeCompare(right.label))
      update({
        colorGradingFilms: films,
        colorGradingFilm: ui.colorGradingFilm || films[0]?.path || '',
        colorGradingMessage: ''
      })
    } catch {
      if (destroyed || revision !== colorGradingCatalogRevision) return
      update({
        colorGradingFilms: [],
        colorGradingEnabled: false,
        colorGradingMessage: (scenario.runtime.clutBaseUrl ?? import.meta.env.VITE_THREE_GEOSPATIAL_CLUT_ROOT)
          ? '无法加载 Hald 调色目录，请检查资源路径。'
          : '未配置胶片调色表，配置方法见 README。'
      })
    }
  }
  async function applyColorGrading(): Promise<void> {
    const owner = runtime
    const revision = ++colorGradingApplyRevision
    if (owner == null || destroyed) return
    const isCurrent = (): boolean =>
      !destroyed && runtime === owner && revision === colorGradingApplyRevision
    update({ colorGradingMessage: ui.colorGradingEnabled ? '正在加载参考 Hald 3D LUT…' : '' })
    try {
      await owner.setColorGrading({
        enabled: ui.colorGradingEnabled,
        film: ui.colorGradingFilm || undefined
      })
      if (isCurrent()) update({ colorGradingMessage: '' })
    } catch (error) {
      if (!isCurrent()) return
      update({ colorGradingEnabled: false })
      await owner.setColorGrading({ enabled: false })
      if (isCurrent()) update({ colorGradingMessage: safeErrorMessage(error) })
    }
  }
  function applyCameraMode(): void {
    cameraTransition?.setMode(ui.orthographic ? 'orthographic' : 'perspective')
    runtime?.resetTemporalHistory()
  }
  async function copySourcePointOfView(): Promise<void> {
    if (!viewer) return
    const text = getSourcePointOfViewClipboardText(viewer)
    if (!text) {
      update({ copyMessage: '视线未与地球相交，无法复制目标点。' })
      return
    }
    container.setAttribute('data-source-pov-copy', text)
    try {
      await navigator.clipboard.writeText(text)
      update({ copyMessage: '已复制视角。' })
    } catch {
      update({ copyMessage: text })
    }
  }
  function applyAtmosphereControls(): void {
    runtime?.setAtmosphereParameters({
      enabled: ui.aerialEnabled,
      lightingMode: ui.lightingMode,
      environmentMapEnabled: ui.environmentMapEnabled,
      correctAltitude: ui.correctAltitude,
      correctGeometricError: ui.correctGeometricError,
      normals: ui.atmosphereNormals,
      transmittance: ui.atmosphereTransmittance,
      inscatter: ui.atmosphereInscatter,
      albedoScale: ui.albedoScale,
      sunLight: ui.atmosphereSunLight,
      skyLight: ui.atmosphereSkyLight
    })
    if (scenario.caseId === '12-atmosphere-lighting') {
      cloudStoryGeometry?.setMaterialMode?.(ui.lightingMode === 'light-source' ? 'lambert' : 'basic')
    }
    updateLittlestTokyo()
    runtime?.resetTemporalHistory()
  }
  function updateLittlestTokyo(): void {
    if (littlestTokyo == null) return
    littlestTokyo.update(celestialDate, ui.correctAltitude)
    container.setAttribute(
      'data-littlest-tokyo',
      JSON.stringify({
        animations: sourceModel?.activeAnimations.length ?? 0,
        emissiveMaterials: littlestTokyo.materialCount,
        luminance: littlestTokyo.luminance,
        lightIntensity: littlestTokyo.lightIntensity
      })
    )
  }
  function updateSourceIssSunTracking(): void {
    if (sourceIssSunTracking == null) return
    sourceIssSunTracking.update(celestialDate)
    container.setAttribute(
      'data-source-iss-tracking',
      JSON.stringify({
        trusses: sourceIssSunTracking.trussCount,
        solarPanels: sourceIssSunTracking.solarPanelCount,
        radiators: sourceIssSunTracking.radiatorCount,
        trussAngle: sourceIssSunTracking.trussAngle,
        solarPanelAngle: sourceIssSunTracking.solarPanelAngle,
        radiatorAngle: sourceIssSunTracking.radiatorAngle,
        sunDirectionLocal: Cartesian3.pack(sourceIssSunTracking.sunDirectionLocal, [])
      })
    )
  }
  function applySourceEffectOutput(): void {
    runtime?.setGBufferView(ui.normalOutput ? 'normal' : 'render', ui.depthOutput)
  }
  function applyPointOfView(): void {
    if (viewer == null) return
    sourceGizmo?.cancelAnimation()
    applySourcePointOfView(viewer, {
      longitude: ui.povLongitude,
      latitude: ui.povLatitude,
      distance: ui.povDistance,
      heading: ui.povHeading,
      pitch: ui.povPitch,
      roll: ui.povRoll
    })
    applyPointOfViewControls()
  }
  function applyPointOfViewControls(): void {
    if (viewer == null || scenario.coreVisualization !== 'point-of-view') return
    sourceGizmo?.cancelAnimation()
    pointOfViewInteraction ??= new CesiumPointOfViewInteraction(viewer)
    pointOfViewInteraction.setEnabled(
      ui.povEnableControls,
      Cartesian3.fromDegrees(ui.povLongitude, ui.povLatitude, 0)
    )
    updatePointOfViewGizmoFocus()
  }

  function updatePointOfViewGizmoFocus(): void {
    if (sourceGizmo == null || scenario.caseId !== '01-point-of-view') return
    sourceGizmo.setFocusTarget(Cartesian3.fromDegrees(ui.povLongitude, ui.povLatitude, 0))
  }

  function sourceGizmoFocus(origin: Cartesian3): Cartesian3 {
    if (scenario.caseId === '14-atmosphere-origin-rebasing') {
      return Matrix4.multiplyByPoint(
        Transforms.eastNorthUpToFixedFrame(origin),
        new Cartesian3(0, 0, 1.8),
        new Cartesian3()
      )
    }
    if (scenario.caseId === '29-clouds-origin-rebasing') {
      return Matrix4.multiplyByPoint(
        Transforms.eastNorthUpToFixedFrame(origin),
        new Cartesian3(0, 0, 0.5),
        new Cartesian3()
      )
    }
    return Cartesian3.clone(origin)
  }
  function applyCoreWireframe(): void {
    coreInstallation?.setWireframe?.(ui.coreWireframe)
    viewer?.scene.requestRender()
  }
  function applyLensFlareEnabled(): void {
    runtime?.setLensFlareEnabled(ui.lensFlareEnabled)
  }
  function applyGBufferView(): void {
    if (scenario.coreVisualization !== 'gbuffer-story') return
    runtime?.setGBufferView(ui.gbufferOutput, ui.gbufferDepth)
  }

  function applyVolumetricShape(): void {
    runtime?.setVolumetricShapeParameters({
      target: ui.volumeTarget,
      threshold: ui.volumeThreshold,
      opacity: ui.volumeOpacity,
      range: ui.volumeRange,
      steps: ui.volumeSteps,
      scale: ui.volumeScale
    })
  }

  function applyProceduralCloudViewer(): void {
    runtime?.setProceduralCloudViewerGamma(ui.proceduralGammaCorrect)
  }

  async function saveProceduralCloud(): Promise<void> {
    const owner = runtime
    if (owner == null || destroyed || ui.proceduralExporting) return
    update({ proceduralExportError: '' })
    update({ proceduralExporting: true })
    try {
      await owner.saveProceduralCloudTexture()
    } catch (error) {
      if (!destroyed && runtime === owner) update({ proceduralExportError: safeErrorMessage(error) })
    } finally {
      update({ proceduralExporting: false })
    }
  }
  function applyGBufferMaterial(): void {
    gbufferInstallation?.setMaterial(ui.gbufferMaterial)
    runtime?.resetTemporalHistory()
  }
  function applyLutSource(): void {
    runtime?.setLutSource(ui.lutSource)
  }
  function applyLutViewer(): void {
    runtime?.setLutViewerParameters({
      gammaCorrect: ui.lutGammaCorrect,
      zoom: ui.lutZoom,
      valueScaleLog10: ui.lutValueScaleLog10
    })
  }
  async function applyLutPreviewExr(): Promise<void> {
    const owner = runtime
    try {
      await owner?.setLutPreviewExr(ui.lutPreviewExr)
    } catch (error) {
      if (runtime === owner) update({ lutPreviewExr: false, actionError: safeErrorMessage(error) })
    }
  }
  async function saveLut(format: 'binary' | 'exr'): Promise<void> {
    if (runtime == null || ui.lutExporting) return
    const owner = runtime
    update({ lutExporting: true, actionError: '' })
    try {
      await owner.saveLut(format)
    } catch (error) {
      if (runtime === owner) reportActionError(error)
    } finally {
      update({ lutExporting: false })
    }
  }
  function applyLightingMask(): void {
    runtime?.setAtmosphereParameters({
      lightingMaskEnabled: !ui.disableLightingMask,
      lightingMaskInverted: ui.invertLightingMask,
      lightingMaskDebug: ui.showLightingMask
    })
  }
  function resetHistory(): void {
    runtime?.resetTemporalHistory()
  }
  function restoreSource(): void {
    update({
      ...defaults,
      sourceControlRevision: ui.sourceControlRevision + 1,
      colorGradingFilm: defaults.colorGradingFilm || ui.colorGradingFilms[0]?.path || '',
      colorGradingMessage: ui.colorGradingFilms.length ? '' : ui.colorGradingMessage,
      copyMessage: '',
      actionError: '',
      proceduralExportError: ''
    })
    celestialDate = new Date(scenario.utc)
    if (viewer != null) viewer.clock.currentTime = JulianDate.fromDate(celestialDate)
    runtime?.setDebugView(ui.debugView)
    runtime?.setQualityPreset(ui.quality)
    runtime?.setAtmosphereParameters({ exposure: ui.exposure, ...scenario.runtime.atmosphere })
    springExposure.jump(ui.exposure)
    const sourceClouds = resolveCloudParameters({
      ...sourceCloudQualityParameters(ui.quality),
      ...scenario.runtime.clouds
    })
    const { layers, ...parameters } = sourceClouds
    runtime?.setCloudParameters(parameters)
    runtime?.setCloudLayers(layers)
    if (hasLutControls) {
      runtime?.setLutSource(ui.lutSource)
      applyLutViewer()
      void applyLutPreviewExr()
    }
    runtime?.setCelestialTime({ utc: new Date(scenario.utc), ...scenario.runtime.celestialTime })
    runtime?.resetTemporalHistory()
    // Cancel the old interpolation before configuring the source pose. Otherwise
    // its cached endpoint overwrites this pose on the next Cesium frame.
    cameraTransition?.resetPerspective()
    configureCamera()
    initializeSourceLocationFrame()
    if (sourceLocationTarget != null) updateSourceLocationResources(sourceLocationTarget)
    applyPointOfViewControls()
    applyCoreWireframe()
    applyLensFlareEnabled()
    applyToneMappingMode()
    void applyColorGrading()
    applyCameraMode()
    applyAtmosphereControls()
    applySourceEffectOutput()
    applyGBufferView()
    applyGBufferMaterial()
    applyVolumetricShape()
    applyProceduralCloudViewer()
    applyCloudDebugBox(false)
    updateLittlestTokyo()
    updateSourceIssSunTracking()
    container.setAttribute('data-source-celestial-utc', celestialDate.toISOString())
  }

  function releaseSceneOwners(): string[] {
    if (sceneReleasing) return []
    sceneReleasing = true
    const failures: string[] = []
    const release = (label: string, action: () => void) => {
      try {
        action()
      } catch {
        failures.push(label)
      }
    }
    const ownedViewer = viewer
    const canvas = ownedViewer?.scene.canvas
    viewer = undefined // Late asynchronous results may no longer publish into this generation.
    runtimeStartRevision += 1
    release('render-loop', () => {
      if (ownedViewer != null) ownedViewer.useDefaultRenderLoop = false
    })
    release('scene-abort', () => pageAbortController.abort())
    release('runtime-abort', () => runtimeAbortController?.abort())
    runtimeAbortController = undefined
    release('post-render', () => removePostRender?.())
    removePostRender = undefined
    release('source-fov', () => removeSourceFov?.())
    removeSourceFov = undefined
    release('source-dpr', () => removeSourceDpr?.())
    removeSourceDpr = undefined
    release('volumetric-camera', () => volumetricCamera?.destroy())
    volumetricCamera = undefined
    release('rotation-guard', () => removeZeroAxisRotationGuard?.())
    removeZeroAxisRotationGuard = undefined
    release('globe-clipping', () => removeGlobeCameraClipping?.())
    removeGlobeCameraClipping = undefined
    release('tiles-initial-height', () => removeCloudTilesInitialHeight?.())
    removeCloudTilesInitialHeight = undefined
    release('context-lost-listener', () => {
      if (contextLost != null) canvas?.removeEventListener('webglcontextlost', contextLost)
    })
    release('context-restored-listener', () => {
      if (contextRestored != null) canvas?.removeEventListener('webglcontextrestored', contextRestored)
    })
    release('runtime-fatal-listener', () => {
      if (runtimeFatal != null)
        canvas?.removeEventListener(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, runtimeFatal)
    })
    contextLost = undefined
    contextRestored = undefined
    runtimeFatal = undefined
    release('context-render-guard', () => removeContextLossRenderGuard?.())
    removeContextLossRenderGuard = undefined
    release('runtime', () => {
      runtime?.destroy()
      if (runtime?.diagnostics.cleanupFailures.length)
        failures.push(...runtime.diagnostics.cleanupFailures.map((owner) => `runtime:${owner}`))
    })
    runtime = undefined
    release('pov', () => pointOfViewInteraction?.destroy())
    pointOfViewInteraction = undefined
    release('core', () => coreInstallation?.destroy())
    coreInstallation = undefined
    release('gbuffer', () => gbufferInstallation?.destroy())
    gbufferInstallation = undefined
    release('source-geometry', () => cloudStoryGeometry?.destroy())
    cloudStoryGeometry = undefined
    release('gizmo', () => sourceGizmo?.destroy())
    sourceGizmo = undefined
    release('isolation', () => environmentIsolation?.destroy())
    environmentIsolation = undefined
    release('camera-transition', () => cameraTransition?.destroy())
    cameraTransition = undefined
    release('iss-tracking', () => sourceIssSunTracking?.destroy())
    sourceIssSunTracking = undefined
    release('tiles-plugins', () => sourceTilesPlugins?.destroy())
    sourceTilesPlugins = undefined
    littlestTokyo = undefined
    sourceModel = undefined
    sourceModelLocalMatrix = undefined
    release('viewer', () => {
      if (ownedViewer != null && !ownedViewer.isDestroyed()) ownedViewer.destroy()
    })
    sceneReleasing = false
    return failures
  }

  function destroy() {
    if (destroyed) return
    listeners.clear()
    destroyed = true
    removeExposureSpringChange()
    springExposure.destroy()
    releaseSceneOwners()
    recoverySnapshot = undefined
  }

  const handlers = {
    povLongitude: applyPointOfView,
    povLatitude: applyPointOfView,
    povDistance: applyPointOfView,
    povHeading: applyPointOfView,
    povPitch: applyPointOfView,
    povRoll: applyPointOfView,
    povEnableControls: applyPointOfViewControls,
    coreWireframe: applyCoreWireframe,
    lensFlareEnabled: applyLensFlareEnabled,
    locationLongitude: applySourceLocation,
    locationLatitude: applySourceLocation,
    locationHeight: applySourceLocation,
    toneMappingMode: applyToneMappingMode,
    colorGradingEnabled: applyColorGrading,
    colorGradingFilm: applyColorGrading,
    orthographic: applyCameraMode,
    aerialEnabled: applyAtmosphereControls,
    lightingMode: applyAtmosphereControls,
    atmosphereSunLight: applyAtmosphereControls,
    atmosphereSkyLight: applyAtmosphereControls,
    environmentMapEnabled: applyAtmosphereControls,
    correctAltitude: applyAtmosphereControls,
    correctGeometricError: applyAtmosphereControls,
    atmosphereTransmittance: applyAtmosphereControls,
    atmosphereInscatter: applyAtmosphereControls,
    atmosphereNormals: applyAtmosphereControls,
    albedoScale: applyAtmosphereControls,
    normalOutput: applySourceEffectOutput,
    depthOutput: applySourceEffectOutput,
    gbufferOutput: applyGBufferView,
    gbufferMaterial: applyGBufferMaterial,
    gbufferDepth: applyGBufferView,
    volumeTarget: applyVolumetricShape,
    volumeThreshold: applyVolumetricShape,
    volumeOpacity: applyVolumetricShape,
    volumeRange: applyVolumetricShape,
    volumeSteps: applyVolumetricShape,
    volumeScale: applyVolumetricShape,
    lutSource: applyLutSource,
    lutPreviewExr: applyLutPreviewExr,
    proceduralGammaCorrect: applyProceduralCloudViewer,
    lutGammaCorrect: applyLutViewer,
    lutZoom: applyLutViewer,
    lutValueScaleLog10: applyLutViewer,
    debugView: applyDebugView,
    quality: applyQuality,
    exposure: applyExposure,
    showLightingMask: applyLightingMask,
    invertLightingMask: applyLightingMask,
    disableLightingMask: applyLightingMask
  } satisfies Record<keyof CaseControls, () => void | Promise<void>>

  function setControl<K extends keyof CaseControls>(key: K, value: CaseControls[K]) {
    if (destroyed || ui.state !== 'ready') return
    update({ [key]: value, actionError: '' })
    try {
      const result = handlers[key]()
      if (result) void result.catch(reportActionError)
    } catch (error) {
      reportActionError(error)
    }
  }

  function reportActionError(error: unknown) {
    update({ actionError: safeErrorMessage(error) })
  }

  // Defer renderer creation until after React's development setup/cleanup
  // cycle. A discarded mount cannot allocate a second WebGL context.
  void Promise.resolve()
    .then(initialize)
    .catch((error) => reportPageError(error, '无法初始化场景。'))

  return {
    scenario,
    subscribe,
    getSnapshot: () => ui,
    destroy,
    getScene: () => viewer?.scene,
    flags: {
      hasLutControls,
      hasProceduralCloudControls,
      hasSourceCloudControls,
      hasSourceLocationControl,
      sourceLocationMaxHeight,
      normalizedControls,
      hasDateControls,
      dateUsesLongitude,
      hasToneMappingModeControl,
      hasColorGradingControl,
      hasOrthographicControl,
      hasPovCopyControl,
      hasLightingModeControl,
      hasSunLightControl,
      hasSkyLightControl,
      hasEnvironmentMapControl,
      hasLensFlareControl,
      hasAerialEnabledControl,
      showDebugControl,
      showQualityControl,
      showExposureControl,
      sourceToneMappingControls
    },
    debugViews,
    setControl,
    resetHistory,
    restoreSource,
    copySourcePointOfView,
    applyCloudParameters,
    applyCloudLayers,
    applySourceCloudQuality,
    applyCloudDebugBox,
    applyCelestialDate,
    saveLut,
    saveProceduralCloud,
    queueGpuReadback
  }
}
