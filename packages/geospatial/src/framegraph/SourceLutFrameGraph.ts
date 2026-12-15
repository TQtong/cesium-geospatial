import { BoundingRectangle, Cartesian2, Cartesian3, Color, PixelDatatype } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumTexture } from '../bridge/cesium-1.133'
import copyShader from '../shaders/copy.frag?raw'
import { SOURCE_DATA_TEXTURE_VIEWER_SHADER, SOURCE_DATA_3D_TEXTURE_VIEWER_SHADER } from '../source-port/SourceLutViewerShaders'
import type { FrameGraphSettings } from './EnvironmentFrameGraph'
import type { FrameGraphContract } from './FrameGraphContract'
import { FullscreenPass } from './FullscreenPass'

/** Source BuildingBlocks viewer only; no scene GBuffer, sky or postprocessing owners. */
export class SourceLutFrameGraph implements FrameGraphContract {
  readonly cleanupFailures: string[] = []
  readonly historyValid = false
  readonly unsupportedCommands: readonly string[] = []
  readonly passNames: string[]
  private readonly viewer: FullscreenPass
  private readonly resolution = new Cartesian2()
  private finalTexture?: CesiumTexture
  private copyCommand?: CesiumPrivateDrawCommand
  private destroyed = false

  constructor(
    private readonly context: CesiumPrivateContext,
    assets: AssetStore,
    settings: FrameGraphSettings,
    private readonly canvas: HTMLCanvasElement
  ) {
    const spec = {
      '07-lut-transmittance': { name: 'transmittance', width: 256, height: 64, depth: 1 },
      '08-lut-scattering': { name: 'scattering', width: 256, height: 128, depth: 32 },
      '09-lut-irradiance': { name: 'irradiance', width: 64, height: 16, depth: 1 },
      '10-lut-single-mie': { name: 'single-mie', width: 256, height: 128, depth: 32 },
      '11-lut-higher-order': { name: 'higher-order', width: 256, height: 128, depth: 32 }
    } as const
    const entry = spec[settings.caseId as keyof typeof spec]
    if (entry == null) throw new Error(`[CesiumEffects] no source LUT viewer for ${settings.caseId}`)
    this.passNames = [entry.name]
    this.viewer = new FullscreenPass({
      name: entry.name,
      fragmentShader: entry.depth === 1 ? SOURCE_DATA_TEXTURE_VIEWER_SHADER : SOURCE_DATA_3D_TEXTURE_VIEWER_SHADER,
      // Source viewer writes to the Canvas, not an HDR composer. No tone mapping.
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      clearColor: Color.TRANSPARENT,
      uniforms: {
        inputTexture: () => assets.getLutViewerTexture(entry.name),
        resolution: () => this.resolution,
        size: entry.depth === 1 ? new Cartesian2(entry.width, entry.height) : new Cartesian3(entry.width, entry.height, entry.depth),
        zoom: () => settings.lutViewer.zoom,
        ...(entry.depth === 1 ? {} : { columns: () => Math.floor(this.resolution.x / entry.width) }),
        gammaCorrect: () => settings.lutViewer.gammaCorrect,
        valueScale: () => 10 ** settings.lutViewer.valueScaleLog10
      }
    })
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] LUT viewer graph destroyed')
    this.finalTexture = undefined
    // Fiber's source `size` is in CSS pixels. The actual target still uses the
    // Cesium drawing buffer, so DPR/resize must not alter slice columns or zoom.
    this.resolution.x = this.canvas.clientWidth
    this.resolution.y = this.canvas.clientHeight
    this.finalTexture = this.viewer.execute(this.context, this.context.drawingBufferWidth, this.context.drawingBufferHeight)
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no completed LUT viewer texture')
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
    if (this.cleanupFailures.length > 0) throw new Error(`[CesiumEffects] LUT viewer cleanup failed: ${this.cleanupFailures.join(', ')}`)
  }
}
