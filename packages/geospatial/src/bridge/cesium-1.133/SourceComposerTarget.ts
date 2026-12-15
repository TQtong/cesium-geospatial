import { PixelDatatype, PixelFormat, TextureMagnificationFilter, TextureMinificationFilter } from 'cesium'
import { Framebuffer, Sampler, Texture, TextureWrap, VERSION } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

export interface ComposerSampling {
  requested: number
  allocated: number
  color: number
  depth: number
  resolves: number
}

/** Real WebGL2 renderbuffer with Cesium Framebuffer's attachment interface.
 * Cesium 1.133.1 RenderbufferFormat omits the source DEPTH_COMPONENT24 format.
 */
export class ComposerRenderbuffer {
  private handle: WebGLRenderbuffer | null
  samples = 0
  constructor(private readonly gl: WebGL2RenderingContext, readonly width: number, readonly height: number, readonly format: number) {
    this.handle = gl.createRenderbuffer()
    if (this.handle == null) throw new Error('[CesiumEffects] Composer renderbuffer allocation failed')
  }
  allocate(samples: number): void {
    const gl = this.gl
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.handle)
    if (samples > 0) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, this.format, this.width, this.height)
    else gl.renderbufferStorage(gl.RENDERBUFFER, this.format, this.width, this.height)
    assertGl(gl, 'Composer storage')
    this.samples = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES) as number
  }
  _getRenderbuffer(): WebGLRenderbuffer | null { return this.handle }
  isDestroyed(): boolean { return this.handle == null }
  destroy(): void {
    const handle = this.handle
    this.handle = null
    if (handle != null) this.gl.deleteRenderbuffer(handle)
  }
}

function assertGl(gl: WebGL2RenderingContext, phase: string): void {
  const error = gl.getError()
  if (error !== gl.NO_ERROR) throw new Error(`[CesiumEffects] ${phase}: WebGL error 0x${error.toString(16)}`)
}

/** Preserve actual GL bindings so Cesium's framebuffer cache remains truthful. */
function withBindings<T>(gl: WebGL2RenderingContext, action: () => T): T {
  const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  const renderbuffer = gl.getParameter(gl.RENDERBUFFER_BINDING)
  const active = gl.getParameter(gl.ACTIVE_TEXTURE)
  const scissor = gl.isEnabled(gl.SCISSOR_TEST)
  gl.activeTexture(gl.TEXTURE0)
  const texture = gl.getParameter(gl.TEXTURE_BINDING_2D)
  try { return action() } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw)
    gl.bindRenderbuffer(gl.RENDERBUFFER, renderbuffer)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.activeTexture(active)
    if (scissor) gl.enable(gl.SCISSOR_TEST)
    else gl.disable(gl.SCISSOR_TEST)
  }
}

/** Source RGBA16F Composer or RGBA8 Canvas + DEPTH_COMPONENT24 target.
 * Explicit renderbuffer/blit on the existing context; no renderer/canvas/shader.
 */
export class SourceComposerTarget {
  readonly sampling: ComposerSampling
  readonly cleanupFailures: unknown[] = []
  resolved = false
  private color?: ComposerRenderbuffer
  private depth?: ComposerRenderbuffer
  private resolvedDepth?: ComposerRenderbuffer
  private renderFramebuffer?: Framebuffer
  private colorFramebuffer?: Framebuffer
  private colorTexture?: Texture
  private destroyed = false

  constructor(private readonly context: CesiumPrivateContext, readonly width: number, readonly height: number, requested: number,
    pixelDatatype: PixelDatatype = PixelDatatype.HALF_FLOAT) {
    if (VERSION !== '1.133.1' || !context.webgl2) throw new Error('[CesiumEffects] Composer target requires Cesium 1.133.1 WebGL2')
    if (pixelDatatype !== PixelDatatype.HALF_FLOAT && pixelDatatype !== PixelDatatype.UNSIGNED_BYTE) {
      throw new Error('[CesiumEffects] unsupported source multisample color format')
    }
    const gl = context._gl
    assertGl(gl, 'before Composer allocation')
    const allocated = Math.min(Number(gl.getParameter(gl.MAX_SAMPLES)), requested)
    if (!Number.isInteger(allocated) || allocated < 2) throw new Error('[CesiumEffects] Composer MSAA unavailable; no single-sample fallback')
    this.sampling = { requested, allocated, color: 0, depth: 0, resolves: 0 }
    withBindings(gl, () => {
      try {
        this.colorTexture = new Texture({ context, width, height, pixelFormat: PixelFormat.RGBA, pixelDatatype,
          sampler: new Sampler({ wrapS: TextureWrap.CLAMP_TO_EDGE, wrapT: TextureWrap.CLAMP_TO_EDGE,
            minificationFilter: pixelDatatype === PixelDatatype.UNSIGNED_BYTE ? TextureMinificationFilter.NEAREST : TextureMinificationFilter.LINEAR,
            magnificationFilter: pixelDatatype === PixelDatatype.UNSIGNED_BYTE ? TextureMagnificationFilter.NEAREST : TextureMagnificationFilter.LINEAR }) })
        this.color = new ComposerRenderbuffer(gl, width, height, pixelDatatype === PixelDatatype.UNSIGNED_BYTE ? gl.RGBA8 : gl.RGBA16F)
        this.color.allocate(allocated)
        this.depth = new ComposerRenderbuffer(gl, width, height, gl.DEPTH_COMPONENT24)
        this.depth.allocate(allocated)
        this.resolvedDepth = new ComposerRenderbuffer(gl, width, height, gl.DEPTH_COMPONENT24)
        this.resolvedDepth.allocate(0)
        this.sampling.color = this.color.samples
        this.sampling.depth = this.depth.samples
        if (this.color.samples !== this.depth.samples || this.color.samples < allocated) {
          throw new Error('[CesiumEffects] Composer color/depth sample counts do not match')
        }
        this.renderFramebuffer = new Framebuffer({ context, colorRenderbuffers: [this.color], depthRenderbuffer: this.depth, destroyAttachments: false })
        this.colorFramebuffer = new Framebuffer({ context, colorTextures: [this.colorTexture], depthRenderbuffer: this.resolvedDepth, destroyAttachments: false })
        this.checkFramebuffers()
        assertGl(gl, 'Composer allocation')
      } catch (error) {
        try { this.destroy() } catch { /* Preserve allocation cause; expose cleanup failures separately. */ }
        throw error
      }
    })
  }

  get texture(): Texture { return this.colorTexture }
  get framebuffer(): Framebuffer { return this.renderFramebuffer }

  resolve(): void {
    this.resolved = false
    if (this.destroyed) throw new Error('[CesiumEffects] Composer target destroyed')
    const gl = this.context._gl
    assertGl(gl, 'before Composer resolve')
    withBindings(gl, () => {
      this.checkFramebuffers()
      gl.disable(gl.SCISSOR_TEST)
      // Source r184 default resolveDepthBuffer=true, stencilBuffer=false.
      gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height,
        gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
      assertGl(gl, 'Composer resolve')
    })
    this.sampling.resolves++
    this.resolved = true
  }

  private checkFramebuffers(): void {
    const gl = this.context._gl
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.renderFramebuffer._framebuffer)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.colorFramebuffer._framebuffer)
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE ||
        gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('[CesiumEffects] Composer multisample/resolve framebuffer incomplete')
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.resolved = false
    const resources = [this.renderFramebuffer, this.colorFramebuffer, this.color, this.depth, this.resolvedDepth, this.colorTexture]
    this.renderFramebuffer = this.colorFramebuffer = this.colorTexture = undefined
    this.color = this.depth = this.resolvedDepth = undefined
    for (const resource of resources) {
      try { if (resource != null && !resource.isDestroyed()) resource.destroy() } catch (error) { this.cleanupFailures.push(error) }
    }
    if (this.cleanupFailures.length) throw this.cleanupFailures[0]
  }
}
