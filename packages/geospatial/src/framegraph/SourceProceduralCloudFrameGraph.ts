import { BoundingRectangle, Cartesian2, Color, PixelDatatype } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumTexture } from '../bridge/cesium-1.133'
import copyShader from '../shaders/copy.frag?raw'
import { SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER, SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER } from '../source-port/SourceProceduralCloudViewerShaders'
import type { FrameGraphSettings } from './EnvironmentFrameGraph'
import type { FrameGraphContract } from './FrameGraphContract'
import { FullscreenPass } from './FullscreenPass'

/** Pinned 22–25 generator viewers: no environment assets, GBuffer or post stack. */
export class SourceProceduralCloudFrameGraph implements FrameGraphContract {
  readonly cleanupFailures: string[] = []
  readonly historyValid = false
  readonly unsupportedCommands: readonly string[] = []
  readonly passNames: string[]
  private readonly viewer: FullscreenPass
  private readonly resolution = new Cartesian2()
  private gammaCorrect = false
  private finalTexture?: CesiumTexture
  private copyCommand?: CesiumPrivateDrawCommand
  private destroyed = false

  constructor(
    private readonly context: CesiumPrivateContext,
    private readonly assets: AssetStore,
    settings: FrameGraphSettings,
    private readonly canvas: HTMLCanvasElement
  ) {
    const specs = {
      '22-cloud-local-weather': { name: 'local-weather', size: 512, volume: false },
      '23-cloud-shape': { name: 'cloud-shape', size: 128, volume: true },
      '24-cloud-shape-detail': { name: 'cloud-shape-detail', size: 32, volume: true },
      '25-cloud-turbulence': { name: 'cloud-turbulence', size: 128, volume: false }
    } as const
    const spec = specs[settings.caseId as keyof typeof specs]
    if (spec == null) throw new Error(`[CesiumEffects] no procedural viewer for ${settings.caseId}`)
    this.passNames = [spec.name]
    this.viewer = new FullscreenPass({
      name: spec.name,
      fragmentShader: spec.volume ? SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER : SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      clearColor: Color.TRANSPARENT,
      uniforms: {
        inputTexture: () => assets.get(spec.name),
        resolution: () => this.resolution,
        size: spec.volume ? spec.size : new Cartesian2(spec.size * 2, spec.size * 2),
        ...(spec.volume ? { columns: () => Math.floor(this.resolution.x / spec.size) } : {}),
        gammaCorrect: () => this.gammaCorrect
      }
    })
  }

  setProceduralCloudViewerGamma(enabled: boolean): void {
    this.gammaCorrect = enabled
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] procedural viewer graph destroyed')
    this.finalTexture = undefined
    // Source Fiber size is CSS pixels; texture allocation remains physical pixels.
    this.resolution.x = this.canvas.clientWidth
    this.resolution.y = this.canvas.clientHeight
    this.finalTexture = this.viewer.execute(this.context, this.context.drawingBufferWidth, this.context.drawingBufferHeight)
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no completed procedural viewer texture')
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
    if (this.destroyed) return undefined
    if (name === `${this.viewer.name}-generated`) return this.assets.get(this.viewer.name) as CesiumTexture
    return name === 'final' || name === this.viewer.name ? this.finalTexture : undefined
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.finalTexture = undefined
    const copy = this.copyCommand
    this.copyCommand = undefined
    try { this.viewer.destroy() } catch { this.cleanupFailures.push('viewer') }
    try { copy?.shaderProgram?.destroy?.() } catch { this.cleanupFailures.push('presenter') }
    if (this.cleanupFailures.length > 0) throw new Error(`[CesiumEffects] procedural viewer cleanup failed: ${this.cleanupFailures.join(', ')}`)
  }
}
