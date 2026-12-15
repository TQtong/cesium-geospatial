import { BoundingRectangle, Cartesian3, Color, PixelDatatype, type Camera } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumTexture } from '../bridge/cesium-1.133'
import { StarCatalogPass } from '../sky/StarCatalogPass'
import type { ToneMappingMode } from '../runtime/types'
import copyShader from '../shaders/copy.frag?raw'
import sourceOutput from '../source-port/postprocessing-6.39.1-stars-output.json'
import type { FrameGraphSettings } from './EnvironmentFrameGraph'
import type { FrameGraphContract } from './FrameGraphContract'
import { FullscreenPass } from './FullscreenPass'

/** Pinned Stars-Basic: black RenderPass with depth, finite catalog Points,
 * followed by the original ToneMapping EffectPass (no other effect owner). */
export class SourceStarsFrameGraph implements FrameGraphContract {
  readonly cleanupFailures: string[] = []
  readonly historyValid = false
  readonly unsupportedCommands: readonly string[] = []
  readonly passNames = ['stars', 'source-stars-tone']
  private readonly stars: StarCatalogPass
  private readonly output: FullscreenPass
  private starsTexture?: CesiumTexture
  private finalTexture?: CesiumTexture
  private copyCommand?: CesiumPrivateDrawCommand
  private destroyed = false

  constructor(
    private readonly context: CesiumPrivateContext,
    assets: AssetStore,
    private readonly settings: FrameGraphSettings,
    private readonly camera: Camera,
    canvas: HTMLCanvasElement
  ) {
    try {
      if (assets.stars == null) throw new Error('[CesiumEffects] Stars Basic requires its 9096-record catalog')
      this.stars = new StarCatalogPass(context, assets, assets.stars, {
        foregroundOnly: true, depth: true, clearColor: Color.BLACK, camera, canvas,
        // Fiber Canvas defaults to dpr=[1,2]. Do not infer fractional DPR from
        // an integer-rounded drawing-buffer width.
        pixelRatio: () => Math.min(2, Math.max(1, canvas.ownerDocument?.defaultView?.devicePixelRatio ?? 1))
      })
      const program = sourceOutput.programs[settings.toneMappingMode]
      this.output = new FullscreenPass({
        name: 'source-stars-tone', vertexShader: program.vertex, fragmentShader: program.fragment,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        uniforms: {
          inputBuffer: () => this.starsTexture,
          toneMappingExposure: () => settings.atmosphere.exposure,
          e0BlendOpacity: 1, e0WhitePoint: program.uniforms.e0WhitePoint,
          e0MiddleGrey: program.uniforms.e0MiddleGrey,
          e0AverageLuminance: program.uniforms.e0AverageLuminance
        }
      })
    } catch (error) {
      try { this.destroy() } catch { /* Preserve initialization cause and cleanup labels. */ }
      throw error
    }
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] Stars Story graph destroyed')
    this.clearFrame()
    try {
      this.stars.setParameters({
        date: this.settings.julianDate, enabled: true, background: false,
        perspectiveCamera: 'fov' in this.camera.frustum,
        pointSize: this.settings.atmosphere.starPointSize,
        intensity: this.settings.atmosphere.starIntensity, scale: 2,
        correctAltitude: false, sunDirection: Cartesian3.ZERO
      })
      const width = this.context.drawingBufferWidth, height = this.context.drawingBufferHeight
      this.starsTexture = this.stars.execute(width, height)
      this.finalTexture = this.output.execute(this.context, width, height)
    } catch (error) { this.clearFrame(); throw error }
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no final Stars texture')
    this.copyCommand ??= this.context.createViewportQuadCommand(copyShader, {
      uniformMap: { u_color: () => this.finalTexture }, owner: this
    })
    this.copyCommand.renderState = RenderState.fromCache({ viewport:
      new BoundingRectangle(0, 0, this.context.drawingBufferWidth, this.context.drawingBufferHeight) })
    this.copyCommand.framebuffer = framebuffer
    try { this.copyCommand.execute(this.context) } finally { this.copyCommand.framebuffer = undefined }
  }

  getPassTexture(name: string): CesiumTexture | undefined {
    if (this.finalTexture == null) return undefined
    if (name === 'stars') return this.starsTexture
    return name === 'final' || name === 'source-stars-tone' ? this.finalTexture : undefined
  }

  setToneMappingMode(mode: ToneMappingMode): void {
    this.settings.toneMappingMode = mode
    this.clearFrame()
    this.output.setFragmentShader(sourceOutput.programs[mode].fragment)
  }

  private clearFrame(): void {
    this.starsTexture = undefined
    this.finalTexture = undefined
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.clearFrame()
    const copy = this.copyCommand
    this.copyCommand = undefined
    const release = (name: string, callback: () => void) => {
      try { callback() } catch { this.cleanupFailures.push(name) }
    }
    release('stars', () => this.stars?.destroy())
    release('tone', () => this.output?.destroy())
    release('presenter', () => copy?.shaderProgram?.destroy?.())
    if (this.cleanupFailures.length) throw new Error(`[CesiumEffects] Stars graph cleanup failed: ${this.cleanupFailures.join(', ')}`)
  }
}
