import { PixelDatatype, PixelFormat, TextureMagnificationFilter, TextureMinificationFilter } from 'cesium'

import { ComposerRenderbuffer } from './SourceComposerTarget'
import { SourceNormalScreenPass } from './SourceNormalScreenPass'
import { Framebuffer, Sampler, Texture, TextureWrap } from './privateExports'
import type { CesiumScenePrivate } from './privateTypes'

/**
 * Source: postprocessing 6.39.1 NormalPass and the pinned Story EffectComposer
 * helper. Geometry override, not a conversion of GeometryPass/material data.
 * The helper upgrades its first normal target to HalfFloat exactly once. A
 * replacement Camera reconstructs the inner Composer, not that layout effect.
 * Effect Fragment keys and cloud Debug do not reconstruct this owner.
 */
export class SourceTilesNormalPass {
  readonly name = 'source-tiles-normal-input'
  private readonly replay: SourceNormalScreenPass
  private camera: CesiumScenePrivate['camera']
  private pixelDatatype = PixelDatatype.HALF_FLOAT
  private width = 0
  private height = 0
  private texture?: Texture
  private depth?: ComposerRenderbuffer
  private framebuffer?: Framebuffer
  private valid = false
  private destroyed = false

  constructor(private readonly scene: CesiumScenePrivate) {
    this.camera = scene.camera
    this.replay = new SourceNormalScreenPass(scene)
  }

  /** Size/camera notifications still apply when NormalPass renders to screen.
   * No target is allocated or rendered by this notification alone. */
  prepareFrame(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] Tiles NormalPass is destroyed')
    const { drawingBufferWidth: width, drawingBufferHeight: height } = this.scene._context
    const cameraChanged = this.camera !== this.scene.camera
    if (cameraChanged || width !== this.width || height !== this.height) {
      this.camera = this.scene.camera
      if (cameraChanged) this.pixelDatatype = PixelDatatype.UNSIGNED_BYTE
      this.width = width
      this.height = height
      this.releaseTarget()
    }
  }

  execute(): Texture {
    this.valid = false
    this.prepareFrame()
    if (this.framebuffer == null) this.allocateTarget()
    this.replay.execute(this.framebuffer, 'normal-target')
    this.valid = true
    return this.texture!
  }

  get outputTexture(): Texture | undefined { return this.valid ? this.texture : undefined }

  private allocateTarget(): void {
    const context = this.scene._context
    const gl = context._gl
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const renderbuffer = gl.getParameter(gl.RENDERBUFFER_BINDING)
    const active = gl.getParameter(gl.ACTIVE_TEXTURE)
    gl.activeTexture(gl.TEXTURE0)
    const texture = gl.getParameter(gl.TEXTURE_BINDING_2D)
    try {
      this.texture = new Texture({ context, width: this.width, height: this.height,
        pixelFormat: PixelFormat.RGBA, pixelDatatype: this.pixelDatatype,
        sampler: new Sampler({ wrapS: TextureWrap.CLAMP_TO_EDGE, wrapT: TextureWrap.CLAMP_TO_EDGE,
          minificationFilter: TextureMinificationFilter.NEAREST, magnificationFilter: TextureMagnificationFilter.NEAREST }) })
      this.depth = new ComposerRenderbuffer(gl, this.width, this.height, gl.DEPTH_COMPONENT24)
      this.depth.allocate(0)
      this.framebuffer = new Framebuffer({ context, colorTextures: [this.texture], depthRenderbuffer: this.depth, destroyAttachments: false })
      if (this.framebuffer.status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('[CesiumEffects] Tiles NormalPass framebuffer incomplete')
    } catch (error) {
      try { this.releaseTarget() } catch { /* Keep the allocation failure as the cause. */ }
      throw error
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw)
      gl.bindRenderbuffer(gl.RENDERBUFFER, renderbuffer)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.activeTexture(active)
    }
  }

  private releaseTarget(): void {
    const resources = [this.framebuffer, this.depth, this.texture]
    this.framebuffer = this.texture = undefined
    this.depth = undefined
    this.valid = false
    const failures: string[] = []
    for (const [index, resource] of resources.entries()) {
      try { resource?.destroy() } catch { failures.push(['framebuffer', 'depth', 'normal'][index]) }
    }
    if (failures.length > 0) throw new Error(`[CesiumEffects] Tiles NormalPass cleanup failed: ${failures.join(', ')}`)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    try { this.releaseTarget() } finally { this.replay.destroy() }
  }
}
