import { BoundingRectangle, type Scene } from 'cesium'
import type { AssetStore } from '../assets/AssetStore'
import { RenderState, type CesiumFramebuffer, type CesiumPrivateContext, type CesiumPrivateDrawCommand, type CesiumTexture } from '../bridge/cesium-1.133'
import { SourceVolumetricShapePass, type SourceVolumetricShapeParameters } from '../clouds/SourceVolumetricShapePass'
import copyShader from '../shaders/copy.frag?raw'
import type { FrameGraphContract } from './FrameGraphContract'

/** Pinned standalone unit-box Story: no environment/GBuffer/postprocessing owners. */
export class SourceVolumetricShapeFrameGraph implements FrameGraphContract {
  readonly passNames = ['source-volumetric-shape']
  readonly cleanupFailures: string[] = []
  readonly unsupportedCommands: readonly string[] = []
  readonly historyValid = false
  private readonly volume: SourceVolumetricShapePass
  private finalTexture?: CesiumTexture
  private presenter?: CesiumPrivateDrawCommand
  private destroyed = false

  constructor(private readonly context: CesiumPrivateContext, scene: Scene, assets: AssetStore) {
    this.volume = new SourceVolumetricShapePass(context, scene, assets)
  }

  setVolumetricShapeParameters(parameters: Partial<SourceVolumetricShapeParameters>): void {
    Object.assign(this.volume.parameters, parameters)
  }

  execute(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] volumetric graph destroyed')
    this.finalTexture = undefined
    this.finalTexture = this.volume.execute(this.context.drawingBufferWidth, this.context.drawingBufferHeight)
  }

  copy(framebuffer?: CesiumFramebuffer): void {
    if (this.finalTexture == null) throw new Error('[CesiumEffects] no completed volumetric texture')
    this.presenter ??= this.context.createViewportQuadCommand(copyShader, {
      uniformMap: { u_color: () => this.finalTexture }, owner: this
    })
    this.presenter.renderState = RenderState.fromCache({
      viewport: new BoundingRectangle(0, 0, this.context.drawingBufferWidth, this.context.drawingBufferHeight)
    })
    this.presenter.framebuffer = framebuffer
    try { this.presenter.execute(this.context) } finally { this.presenter.framebuffer = undefined }
  }

  getPassTexture(name: string): CesiumTexture | undefined {
    return name === 'final' || name === 'source-volumetric-shape' ? this.finalTexture : undefined
  }

  get multisampling() {
    return { 'source-volumetric-shape': this.finalTexture == null ? undefined : this.volume.sampling }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.finalTexture = undefined
    const presenter = this.presenter
    this.presenter = undefined
    try { this.volume.destroy() } catch { this.cleanupFailures.push('volume') }
    try { presenter?.shaderProgram?.destroy?.() } catch { this.cleanupFailures.push('presenter') }
    if (this.cleanupFailures.length > 0) throw new Error(`[CesiumEffects] volumetric cleanup failed: ${this.cleanupFailures.join(', ')}`)
  }
}
