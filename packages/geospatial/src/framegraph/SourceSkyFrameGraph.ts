import { BoundingRectangle, Cartesian3, Ellipsoid, Matrix4, PixelDatatype } from 'cesium'
import type { Camera } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumScenePrivate, type CesiumTexture } from '../bridge/cesium-1.133'
import { SourceLensFlarePipeline } from '../effects/SourceLensFlarePipeline'
import type { ToneMappingMode } from '../runtime/types'
import copyShader from '../shaders/copy.frag?raw'
import { createSourceSkyShader } from '../source-port/SourceAtmosphereShaders'
import { createSourceAtmosphereUniforms } from '../source-port/SourceAtmosphereUniforms'
import { getSourceSunDirectionEcef, getSourceMoonDirectionEcef } from '../source-port/SourceCelestialDirections'
import sourceOutput from '../source-port/postprocessing-6.39.1-sky-output.json'
import { SOURCE_SKY_TORUS_COMPOSITE_SHADER } from '../source-port/SourceThreePhysicalShaders'
import { SourceSkyEnvironmentMap } from '../sky/SourceSkyEnvironmentMap'
import { SourceEnvironmentTorusPass } from '../sky/SourceEnvironmentTorusPass'
import type { FrameGraphSettings } from './EnvironmentFrameGraph'
import type { FrameGraphContract } from './FrameGraphContract'
import { FullscreenPass } from './FullscreenPass'

/** Sky Stories' owner trees. No scene replay, Stars, Aerial, or SMAA. */
export class SourceSkyFrameGraph implements FrameGraphContract {
  readonly cleanupFailures: string[] = []
  readonly historyValid = false
  readonly unsupportedCommands: readonly string[] = []
  private readonly sky: FullscreenPass
  private readonly lens: SourceLensFlarePipeline
  private readonly output: FullscreenPass
  private readonly environmentMap?: SourceSkyEnvironmentMap
  private readonly torus?: SourceEnvironmentTorusPass
  private readonly sceneComposite?: FullscreenPass
  private skyTexture?: CesiumTexture
  private readonly inverseProjection = Matrix4.clone(Matrix4.IDENTITY)
  private readonly cameraPosition = new Cartesian3()
  private readonly altitudeCorrection = new Cartesian3()
  private readonly surfacePosition = new Cartesian3()
  private readonly surfaceNormal = new Cartesian3()
  private readonly sunDirection = new Cartesian3()
  private readonly moonDirection = new Cartesian3()
  private readonly passTextures = new Map<string, CesiumTexture>()
  private toneInput?: CesiumTexture
  private finalTexture?: CesiumTexture
  private copyCommand?: CesiumPrivateDrawCommand
  private perspective?: boolean
  private destroyed = false

  constructor(
    private readonly context: CesiumPrivateContext,
    private readonly assets: AssetStore,
    private readonly settings: FrameGraphSettings,
    private readonly camera: Camera,
    scene?: CesiumScenePrivate
  ) {
    try {
      if (!assets.combinedScattering) throw new Error('[CesiumEffects] Sky Stories require four combined-scattering GPU LUTs')
      this.perspective = 'fov' in camera.frustum
      this.sky = new FullscreenPass({
        name: 'source-sky', fragmentShader: this.skyShader(),
        uniforms: {
          ...createSourceAtmosphereUniforms(assets),
          inverseProjectionMatrix: () => this.inverseProjection,
          inverseViewMatrix: () => camera.inverseViewMatrix,
          cameraPosition: () => this.cameraPosition,
          worldToECEFMatrix: Matrix4.IDENTITY,
          altitudeCorrection: () => this.altitudeCorrection,
          sunDirection: () => this.sunDirection,
          // <Sky /> supplies no sunAngularRadius prop. Preserve the pinned
          // constructor value, not a correction inferred from this name.
          cosSunAngularRadius: 0.004675,
          moonDirection: () => this.moonDirection,
          moonAngularRadius: 0.0045, lunarRadianceScale: 1,
          groundAlbedo: Cartesian3.ZERO
        }
      })
      if (settings.caseId === '17-sky-environment-map') {
        if (scene == null || settings.environmentOrigin == null) throw new Error('[CesiumEffects] Environment Map requires its Cesium scene and geodetic anchor')
        const origin = Cartesian3.fromArray(settings.environmentOrigin)
        this.environmentMap = new SourceSkyEnvironmentMap(context, assets, origin,
          () => this.sunDirection, () => this.moonDirection,
          { correctAltitude: settings.atmosphere.correctAltitude, sunAngularRadius: 0.1 })
        this.torus = new SourceEnvironmentTorusPass(context, scene, origin, assets)
        this.sceneComposite = new FullscreenPass({
          name: 'environment-sky-torus-hdr', fragmentShader: SOURCE_SKY_TORUS_COMPOSITE_SHADER,
          uniforms: { skyBuffer: () => this.skyTexture, torusBuffer: () => this.torus?.outputTexture }
        })
      }
      this.lens = new SourceLensFlarePipeline(context, 0)
      const program = sourceOutput.programs[settings.toneMappingMode]
      this.output = new FullscreenPass({
        name: 'source-tone-dither', vertexShader: program.vertex, fragmentShader: program.fragment,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        uniforms: {
          inputBuffer: () => this.toneInput,
          toneMappingExposure: () => settings.atmosphere.exposure,
          e0BlendOpacity: 1, e1BlendOpacity: 1,
          e0WhitePoint: program.uniforms.e0WhitePoint,
          e0MiddleGrey: program.uniforms.e0MiddleGrey,
          e0AverageLuminance: program.uniforms.e0AverageLuminance
        }
      })
    } catch (error) {
      try { this.destroy() } catch { /* Keep the creation error and all cleanup labels. */ }
      throw error
    }
  }

  get passNames(): string[] {
    return [
      ...(this.environmentMap == null ? [] : ['source-sky-cubemap-0', 'source-sky-cubemap-1',
        'source-sky-cubemap-2', 'source-sky-cubemap-3', 'source-sky-cubemap-4', 'source-sky-cubemap-5',
        'environment-pmrem', 'environment-torus-hdr']),
      'source-sky', ...(this.sceneComposite == null ? [] : ['environment-sky-torus-hdr']),
      ...this.lens.passNames, 'source-tone-dither'
    ]
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] Sky Story graph destroyed')
    this.clearFrame()
    try {
      this.updateCamera()
      getSourceSunDirectionEcef(this.settings.julianDate, this.sunDirection)
      getSourceMoonDirectionEcef(this.settings.julianDate, this.moonDirection)
      const width = this.context.drawingBufferWidth, height = this.context.drawingBufferHeight
      if (this.environmentMap != null && this.torus != null) {
        this.environmentMap.correctAltitude = this.settings.atmosphere.correctAltitude
        const pmrem = this.environmentMap.execute()
        this.passTextures.set('environment-pmrem', pmrem)
        this.passTextures.set('environment-torus-hdr', this.torus.execute(pmrem, width, height))
      }
      const sky = this.sky.execute(this.context, width, height)
      this.skyTexture = sky
      const scene = this.sceneComposite?.execute(this.context, width, height) ?? sky
      if (this.sceneComposite != null) this.passTextures.set('environment-sky-torus-hdr', scene)
      this.toneInput = this.lens.execute(scene, width, height, true, this.settings.lensFlareParameters)
      const final = this.output.execute(this.context, width, height)
      this.passTextures.set('source-sky', sky)
      for (const [name, texture] of this.lens.getPassTextures()) this.passTextures.set(name, texture)
      this.passTextures.set('source-tone-dither', final)
      this.finalTexture = final
    } catch (error) { this.clearFrame(); throw error }
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no final Sky Story texture')
    this.copyCommand ??= this.context.createViewportQuadCommand(copyShader, {
      uniformMap: { u_color: () => this.finalTexture }, owner: this
    })
    this.copyCommand.renderState = RenderState.fromCache({
      viewport: new BoundingRectangle(0, 0, this.context.drawingBufferWidth, this.context.drawingBufferHeight)
    })
    this.copyCommand.framebuffer = framebuffer
    try { this.copyCommand.execute(this.context) } finally { this.copyCommand.framebuffer = undefined }
  }

  getPassTexture(name: string): CesiumTexture | undefined {
    return name === 'final' ? this.finalTexture : this.passTextures.get(name)
  }

  setEnvironmentOrigin(origin: Cartesian3): void {
    this.settings.environmentOrigin = [origin.x, origin.y, origin.z]
    this.environmentMap?.setPosition(origin)
    this.torus?.setOrigin(origin)
    this.clearFrame()
  }

  setToneMappingMode(mode: ToneMappingMode): void {
    this.settings.toneMappingMode = mode
    this.clearFrame()
    // Captured vertex stages differ only in unused tone-function defines;
    // tone mapping and both dithering operations execute in the fragment stage.
    this.output.setFragmentShader(sourceOutput.programs[mode].fragment)
  }

  private skyShader(): string {
    return createSourceSkyShader({ combinedScattering: this.assets.combinedScattering,
      perspectiveCamera: this.perspective, sun: true, moon: true,
      ground: true, groundAlbedo: false, shadowLength: false })
  }

  private updateCamera(): void {
    const perspective = 'fov' in this.camera.frustum
    if (perspective !== this.perspective) {
      this.perspective = perspective
      this.sky.setFragmentShader(this.skyShader())
    }
    // Full camera projection, never the final Cesium PVS slice's near/far.
    Matrix4.inverse(this.camera.frustum.projectionMatrix, this.inverseProjection)
    Cartesian3.clone(this.camera.positionWC, this.cameraPosition)
    const surface = Ellipsoid.WGS84.scaleToGeodeticSurface(this.cameraPosition, this.surfacePosition)
    if (surface == null || !this.settings.atmosphere.correctAltitude) {
      Cartesian3.clone(Cartesian3.ZERO, this.altitudeCorrection)
    } else {
      // Source getAltitudeCorrectionOffset: negate the osculating sphere center.
      Ellipsoid.WGS84.geodeticSurfaceNormal(surface, this.surfaceNormal)
      Cartesian3.multiplyByScalar(this.surfaceNormal, 6360000, this.altitudeCorrection)
      Cartesian3.subtract(this.altitudeCorrection, surface, this.altitudeCorrection)
    }
  }

  private clearFrame(): void {
    this.finalTexture = undefined
    this.skyTexture = undefined
    this.toneInput = undefined
    this.passTextures.clear()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.clearFrame()
    const copy = this.copyCommand
    this.copyCommand = undefined
    const release = (label: string, action: () => unknown) => {
      try { action() } catch { this.cleanupFailures.push(label) }
    }
    release('sky', () => this.sky?.destroy())
    release('environment-torus', () => this.torus?.destroy())
    release('environment-map', () => this.environmentMap?.destroy())
    release('scene-composite', () => this.sceneComposite?.destroy())
    release('lens', () => this.lens?.destroy())
    release('tone-dither', () => this.output?.destroy())
    release('presenter', () => copy?.shaderProgram?.destroy?.())
    if (this.cleanupFailures.length) throw new Error(`[CesiumEffects] Sky cleanup failed: ${this.cleanupFailures.join(', ')}`)
  }
}
