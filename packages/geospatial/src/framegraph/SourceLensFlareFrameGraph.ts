import { BoundingRectangle, Cartesian3, Color, Matrix3, Matrix4, PixelDatatype, Transforms } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumTexture } from '../bridge/cesium-1.133'
import { SourceLensFlareEnvironment } from '../effects/SourceLensFlareEnvironment'
import { SourceLensFlarePipeline } from '../effects/SourceLensFlarePipeline'
import type { ToneMappingMode } from '../runtime/types'
import copyShader from '../shaders/copy.frag?raw'
import { SOURCE_LENS_FLARE_HDRI_SHADER } from '../source-port/SourceLensFlareStoryShaders'
import { withSourceSrgbOutput } from '../source-port/SourcePostProcessShaders'
import { createSourceToneMappingShader, type FrameGraphSettings } from './EnvironmentFrameGraph'
import type { FrameGraphContract } from './FrameGraphContract'
import { FullscreenPass } from './FullscreenPass'

/** LensFlare-Basic owner tree, executed entirely in Cesium's existing context. */
export class SourceLensFlareFrameGraph implements FrameGraphContract {
  readonly cleanupFailures: string[] = []
  readonly historyValid = false
  readonly unsupportedCommands: readonly string[] = []
  private readonly lensEnvironment: SourceLensFlareEnvironment
  private readonly environment: FullscreenPass
  private readonly environmentWorldToLocal = new Matrix3()
  private readonly passTextures = new Map<string, CesiumTexture>()
  private lens?: SourceLensFlarePipeline
  private tone?: FullscreenPass
  private composerEnabled?: boolean
  private toneInput?: CesiumTexture
  private finalTexture?: CesiumTexture
  private copyCommand?: CesiumPrivateDrawCommand
  private destroyed = false

  constructor(
    private readonly context: CesiumPrivateContext,
    assets: AssetStore,
    private readonly settings: FrameGraphSettings
  ) {
    this.setEnvironmentOrigin(Cartesian3.fromArray(settings.environmentOrigin ?? [6378137, 0, 0]))
    try {
      this.lensEnvironment = new SourceLensFlareEnvironment(context, assets.get('wooden-lounge-hdr') as CesiumTexture)
      this.environment = new FullscreenPass({
        name: 'environment-hdr', fragmentShader: SOURCE_LENS_FLARE_HDRI_SHADER,
        multisampling: 8, clearColor: Color.TRANSPARENT, clearDepth: 1,
        uniforms: {
          environmentCubeMap: () => this.lensEnvironment.texture,
          environmentWorldToLocal: () => this.environmentWorldToLocal,
          inverseProjectionMatrix: () => context.uniformState.inverseProjection,
          inverseViewMatrix: () => context.uniformState.inverseView
        }
      })
      this.rebuildComposer()
    } catch (error) {
      try { this.destroy() } catch { /* Retain the constructor error; cleanup labels remain available. */ }
      throw error
    }
  }

  get passNames(): string[] {
    return ['environment-hdr', ...(this.lens?.passNames ?? []), 'tone-mapping']
  }

  get multisampling() {
    return { 'environment-hdr': this.environment.sampling, lens: this.lens?.sampling }
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] Lens Story graph destroyed')
    this.clearFrame()
    try {
      if (this.composerEnabled !== this.settings.lensFlare) this.rebuildComposer()
      const width = this.context.drawingBufferWidth
      const height = this.context.drawingBufferHeight
      this.lensEnvironment.execute()
      const hdr = this.environment.execute(this.context, width, height)
      this.toneInput = this.lens?.execute(hdr, width, height, true, this.settings.lensFlareParameters) ?? hdr
      const final = this.tone!.execute(this.context, width, height)
      // Publish a complete frame only. A failed draw/remount cannot expose stale targets.
      this.passTextures.set('environment-hdr', hdr)
      for (const [name, texture] of this.lens?.getPassTextures() ?? []) this.passTextures.set(name, texture)
      this.passTextures.set('tone-mapping', final)
      this.finalTexture = final
    } catch (error) {
      this.clearFrame()
      throw error
    }
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no final Lens Story texture')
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

  setToneMappingMode(mode: ToneMappingMode): void {
    this.settings.toneMappingMode = mode
    this.clearFrame()
    this.tone?.setFragmentShader(withSourceSrgbOutput(createSourceToneMappingShader(mode)))
  }

  setEnvironmentOrigin(origin: Cartesian3): void {
    this.settings.environmentOrigin = [origin.x, origin.y, origin.z]
    const enu = Matrix4.getMatrix3(Transforms.eastNorthUpToFixedFrame(origin), new Matrix3())
    const east = Matrix3.getColumn(enu, 0, new Cartesian3())
    const up = Matrix3.getColumn(enu, 2, new Cartesian3())
    const back = Cartesian3.negate(Matrix3.getColumn(enu, 1, new Cartesian3()), new Cartesian3())
    Matrix3.fromRowMajorArray([east.x, east.y, east.z, up.x, up.y, up.z, back.x, back.y, back.z], this.environmentWorldToLocal)
    this.clearFrame()
  }

  private rebuildComposer(): void {
    const lens = this.lens, tone = this.tone
    this.lens = undefined
    this.tone = undefined
    this.composerEnabled = undefined
    this.clearFrame()
    const failureStart = this.cleanupFailures.length
    this.release('lens', () => lens?.destroy())
    this.release('tone', () => tone?.destroy())
    // Environment's cube/material survive the source key; Composer input storage does not.
    this.release('composer-input', () => this.environment?.invalidate())
    this.assertCleanup(failureStart)
    // The source enabled key remounts Lens AND Tone, but not Environment.
    if (this.settings.lensFlare) this.lens = new SourceLensFlarePipeline(this.context, 8)
    this.tone = new FullscreenPass({
      name: 'tone-mapping',
      fragmentShader: withSourceSrgbOutput(createSourceToneMappingShader(this.settings.toneMappingMode)),
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      uniforms: {
        inputBuffer: () => this.toneInput,
        toneMappingExposure: () => this.settings.atmosphere.exposure,
        enabled: () => Number(this.settings.toneMapping)
      }
    })
    this.composerEnabled = this.settings.lensFlare
  }

  private clearFrame(): void {
    this.finalTexture = undefined
    this.toneInput = undefined
    this.passTextures.clear()
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.clearFrame()
    const lens = this.lens, tone = this.tone, copy = this.copyCommand
    this.lens = undefined
    this.tone = undefined
    this.copyCommand = undefined
    const failureStart = this.cleanupFailures.length
    this.release('lens', () => lens?.destroy())
    this.release('tone', () => tone?.destroy())
    this.release('environment', () => this.environment?.destroy())
    this.release('cube', () => this.lensEnvironment?.destroy())
    this.release('presenter', () => copy?.shaderProgram?.destroy?.())
    this.assertCleanup(failureStart)
  }

  private release(label: string, action: () => unknown): void {
    try { action() } catch { this.cleanupFailures.push(label) }
  }

  private assertCleanup(start: number): void {
    if (this.cleanupFailures.length > start) {
      throw new Error(`[CesiumEffects] Lens Story cleanup failed: ${this.cleanupFailures.slice(start).join(', ')}`)
    }
  }
}
