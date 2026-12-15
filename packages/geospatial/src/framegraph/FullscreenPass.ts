import {
  BoundingRectangle,
  Color,
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  Framebuffer,
  SourceComposerTarget,
  SourceFullscreenTriangle,
  ClearCommand,
  RenderState,
  Sampler,
  Texture,
  TextureWrap,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumPrivateDrawCommand,
  type CesiumTexture
} from '../bridge/cesium-1.133'

export type UniformValue = unknown | (() => unknown)

export interface FullscreenPassOptions {
  name: string
  fragmentShader: string
  /** Preserve an upstream vertex stage and its single fullscreen triangle. */
  vertexShader?: string
  uniforms?: Record<string, UniformValue>
  pixelFormat?: PixelFormat
  pixelDatatype?: PixelDatatype
  /** Data targets such as source depth/normal attachments use nearest sampling. */
  nearestSampling?: boolean
  scale?: number
  fixedSize?: readonly [number, number]
  clearColor?: Color
  clearDepth?: number
  /** Source Composer sampling, not Lens internal blur targets. */
  multisampling?: number
  /** Borrow an already prepared target; only this pass's command/program is owned. */
  target?: FullscreenPass
}

export class FullscreenPass {
  readonly name: string
  readonly scale: number
  readonly cleanupFailures: Array<{ resource: string; error: unknown }> = []
  private readonly fixedSize?: readonly [number, number]
  private readonly clear?: InstanceType<typeof ClearCommand>
  private readonly target?: FullscreenPass
  private readonly multisampling: number
  private multisample?: SourceComposerTarget

  private fragmentShader: string
  private vertexShader?: string
  private sourceTriangle?: SourceFullscreenTriangle
  private readonly pixelFormat: PixelFormat
  private readonly pixelDatatype: PixelDatatype
  private readonly nearestSampling: boolean
  private readonly uniforms: Record<string, UniformValue>
  private context?: CesiumPrivateContext
  private command?: CesiumPrivateDrawCommand
  private framebuffer?: CesiumFramebuffer
  private texture?: CesiumTexture
  private width = 0
  private height = 0
  private destroyed = false

  constructor(options: FullscreenPassOptions) {
    this.name = options.name
    this.fragmentShader = options.fragmentShader
    this.vertexShader = options.vertexShader
    this.uniforms = options.uniforms ?? {}
    this.pixelFormat = options.pixelFormat ?? PixelFormat.RGBA
    this.pixelDatatype = options.pixelDatatype ?? PixelDatatype.HALF_FLOAT
    this.nearestSampling = options.nearestSampling ?? false
    this.scale = options.scale ?? 1
    this.fixedSize = options.fixedSize
    this.target = options.target
    this.multisampling = options.multisampling ?? 0
    if (this.multisampling > 0 && (this.target != null || this.pixelFormat !== PixelFormat.RGBA || this.pixelDatatype !== PixelDatatype.HALF_FLOAT)) {
      throw new Error('[CesiumEffects] Composer MSAA requires an owned RGBA16F target')
    }
    this.clear = options.clearColor == null && options.clearDepth == null ? undefined : new ClearCommand({ color: options.clearColor, depth: options.clearDepth })
  }

  setUniform(name: string, value: UniformValue): void {
    this.uniforms[name] = value
  }

  /** Rebuild only when a source compile-time feature variant changes. */
  setFragmentShader(fragmentShader: string): void {
    if (fragmentShader === this.fragmentShader) return
    this.fragmentShader = fragmentShader
    this.releaseCommand()
  }

  /** Vertex and fragment source variants share the same owned program lease. */
  setVertexShader(vertexShader: string): void {
    if (vertexShader === this.vertexShader) return
    this.vertexShader = vertexShader
    this.releaseCommand()
  }

  /** Ensure target and command; dispatches no clear or draw. */
  prepare(context: CesiumPrivateContext, width: number, height: number): void {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    const scaledWidth = this.fixedSize?.[0] ?? Math.max(1, Math.floor(width * this.scale))
    const scaledHeight = this.fixedSize?.[1] ?? Math.max(1, Math.floor(height * this.scale))
    this.ensureResources(context, scaledWidth, scaledHeight)
  }

  /** Release current resources; after successful release, prepare/execute allocates again. */
  invalidate(): void {
    if (!this.destroyed) this.releaseResources()
  }

  /** Prepare a final screen draw without allocating an intermediate texture. */
  prepareScreen(context: CesiumPrivateContext, width: number, height: number): void {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    if (this.target != null || this.multisampling > 0 || this.scale !== 1 || this.fixedSize != null) {
      throw new Error(`[CesiumEffects] ${this.name} is not a full-size direct presenter`)
    }
    if (this.context !== context || this.texture != null) this.releaseResources()
    this.context = context
    if (this.command != null && (this.width !== width || this.height !== height)) {
      this.command.renderState = RenderState.fromCache({ viewport: new BoundingRectangle(0, 0, width, height) })
    }
    this.width = width
    this.height = height
    if (this.command == null) this.createCommand(context, width, height)
  }

  /** The source final EffectPass writes the destination directly, not via HDR. */
  executeScreen(context: CesiumPrivateContext, width: number, height: number, framebuffer?: CesiumFramebuffer): void {
    this.prepareScreen(context, width, height)
    const passState = {
      // RenderState.applyViewport updates this context's automatic uniforms,
      // even when the command already supplies an explicit viewport.
      context,
      framebuffer,
      viewport: new BoundingRectangle(0, 0, width, height),
      blendingEnabled: false,
      scissorTest: { enabled: false, rectangle: new BoundingRectangle(0, 0, width, height) }
    }
    const command = this.command!
    try {
      command.framebuffer = framebuffer
      command.execute(context, passState)
    } finally {
      command.framebuffer = undefined
    }
  }

  execute(context: CesiumPrivateContext, width: number, height: number): CesiumTexture {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    const scaledWidth = this.fixedSize?.[0] ?? Math.max(1, Math.floor(width * this.scale))
    const scaledHeight = this.fixedSize?.[1] ?? Math.max(1, Math.floor(height * this.scale))
    this.ensureResources(context, scaledWidth, scaledHeight)
    if (this.multisample != null) this.multisample.resolved = false
    if (this.clear != null) {
      this.clear.framebuffer = this.framebuffer
      this.clear.execute(context)
    }
    this.command!.framebuffer = this.framebuffer
    this.command!.execute(context)
    this.multisample?.resolve()
    return this.texture!
  }

  get outputTexture(): CesiumTexture | undefined {
    if (this.framebuffer == null) return undefined
    if (this.multisample != null && !this.multisample.resolved) return undefined
    if (this.target != null && this.texture !== this.target.outputTexture) return undefined
    return this.texture
  }

  get sampling() { return this.multisample == null ? undefined : { ...this.multisample.sampling } }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.releaseResources()
  }

  private ensureResources(context: CesiumPrivateContext, width: number, height: number): void {
    if (this.target != null) {
      this.ensureBorrowedTarget(context, width, height)
      return
    }
    const resourcesMatch =
      this.context === context &&
      this.texture != null &&
      this.framebuffer != null &&
      this.width === width &&
      this.height === height
    if (!resourcesMatch) {
      this.releaseResources()
      this.context = context
      this.width = width
      this.height = height
      try {
        if (this.multisampling > 0) {
          this.multisample = new SourceComposerTarget(context, width, height, this.multisampling)
          this.texture = this.multisample.texture
          this.framebuffer = this.multisample.framebuffer
        } else {
          this.texture = new Texture({
            context: context as any,
            width,
            height,
            pixelFormat: this.pixelFormat,
            pixelDatatype: this.pixelDatatype,
            sampler: new Sampler({
              wrapS: TextureWrap.CLAMP_TO_EDGE,
              wrapT: TextureWrap.CLAMP_TO_EDGE,
              minificationFilter: this.nearestSampling ? TextureMinificationFilter.NEAREST : TextureMinificationFilter.LINEAR,
              magnificationFilter: this.nearestSampling ? TextureMagnificationFilter.NEAREST : TextureMagnificationFilter.LINEAR
            })
          })
          this.framebuffer = new Framebuffer({
            context: context as any,
            colorTextures: [this.texture],
            destroyAttachments: false
          })
        }
      } catch (error) {
        // Drop incomplete output and visit each owner already returned by its
        // constructor. Cleanup failures remain in diagnostics, not as a new cause.
        try { this.releaseResources() } catch { /* recorded by releaseResources */ }
        throw error
      }
    }
    if (this.command == null) this.createCommand(context, width, height)
  }

  private ensureBorrowedTarget(context: CesiumPrivateContext, width: number, height: number): void {
    const target = this.target!
    // Never resize or allocate the producer here: its earlier draws are inputs
    // to this frame. Reject an incomplete/stale lease instead of replacing them.
    if (
      target.destroyed || target.context !== context ||
      target.outputTexture == null || target.framebuffer == null ||
      target.width !== width || target.height !== height ||
      target.pixelFormat !== this.pixelFormat || target.pixelDatatype !== this.pixelDatatype
    ) {
      this.releaseResources()
      throw new Error(`[CesiumEffects] target not prepared for ${this.name}: ${target.name}`)
    }
    if (this.context !== context) this.releaseResources()
    this.context = context
    this.texture = target.outputTexture
    this.framebuffer = target.framebuffer
    if (this.command != null && (this.width !== width || this.height !== height)) {
      this.command.renderState = RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height)
      })
    }
    this.width = width
    this.height = height
    if (this.command == null) this.createCommand(context, width, height)
    this.command!.framebuffer = this.framebuffer
  }

  private createCommand(context: CesiumPrivateContext, width: number, height: number): void {
    const uniformMap: Record<string, () => unknown> = {}
    Object.keys(this.uniforms).forEach((name) => {
      uniformMap[name] = () => {
        const value = this.uniforms[name]
        return typeof value === 'function' ? (value as () => unknown)() : value
      }
    })
    const options = {
      framebuffer: this.framebuffer,
      uniformMap,
      owner: this,
      // execute(context) uses Cesium's default PassState, not the current Scene
      // pass. Pin the scaled target's viewport; otherwise the fallback uses the
      // drawing-buffer dimensions rather than this attachment's dimensions.
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height)
      })
    }
    if (this.vertexShader != null) {
      this.sourceTriangle = new SourceFullscreenTriangle(context, this.vertexShader, this.fragmentShader, options)
      this.command = this.sourceTriangle.command
    } else {
      this.command = context.createViewportQuadCommand(this.fragmentShader, options)
    }
  }

  private releaseResources(): void {
    const command = this.command
    const triangle = this.sourceTriangle
    const multisample = this.multisample
    const framebuffer = this.target == null && multisample == null ? this.framebuffer : undefined
    const texture = this.target == null && multisample == null ? this.texture : undefined
    if (this.target != null && command != null) command.framebuffer = undefined
    // Withdraw aliases before invoking driver/lease cleanup, which may throw.
    this.command = undefined
    this.sourceTriangle = undefined
    this.framebuffer = undefined
    this.texture = undefined
    this.multisample = undefined
    this.width = 0
    this.height = 0
    if (this.clear != null) this.clear.framebuffer = undefined
    const firstFailure = this.cleanupFailures.length
    this.attemptCleanup('program', () => triangle != null ? triangle.destroy() : command?.shaderProgram?.destroy?.())
    this.attemptCleanup('multisample', () => multisample?.destroy())
    this.attemptCleanup('framebuffer', () => {
      if (framebuffer != null && !framebuffer.isDestroyed()) framebuffer.destroy()
    })
    this.attemptCleanup('texture', () => {
      if (texture != null && !texture.isDestroyed()) texture.destroy()
    })
    if (this.cleanupFailures.length > firstFailure) throw this.cleanupFailures[firstFailure].error
  }

  private releaseCommand(): void {
    const command = this.command
    const triangle = this.sourceTriangle
    this.command = undefined
    this.sourceTriangle = undefined
    const firstFailure = this.cleanupFailures.length
    this.attemptCleanup('program', () => triangle != null ? triangle.destroy() : command?.shaderProgram?.destroy?.())
    if (this.cleanupFailures.length > firstFailure) throw this.cleanupFailures[firstFailure].error
  }

  private attemptCleanup(resource: string, release: () => unknown): void {
    try {
      release()
    } catch (error) {
      this.cleanupFailures.push({ resource, error })
    }
  }
}
