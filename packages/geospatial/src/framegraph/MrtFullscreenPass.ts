import {
  BoundingRectangle,
  PixelDatatype,
  PixelFormat,
  PrimitiveType,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  Buffer,
  BufferUsage,
  ComponentDatatype,
  DrawCommand,
  Framebuffer,
  RenderState,
  Sampler,
  ShaderProgram,
  Texture,
  TextureWrap,
  VertexArray,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumPrivateDrawCommand,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import type { UniformValue } from './FullscreenPass'

export interface MrtFullscreenPassOptions {
  name: string
  fragmentShader: string
  /** Original source vertex stage; uses postprocessing 6.39.1 fullscreen triangle. */
  vertexShader?: string
  attachments: number
  /** Per-slot source formats; extra slots may be enabled by a later variant. */
  attachmentFormats?: readonly PixelFormat[]
  uniforms?: Record<string, UniformValue>
  pixelDatatype?: PixelDatatype
}

/** Persistent floating-point targets; source variants may reduce MRT to one output. */
export class MrtFullscreenPass {
  readonly name: string
  readonly cleanupFailures: Array<{ resource: string; error: unknown }> = []

  private fragmentShader: string
  private readonly vertexShader?: string
  private attachmentCount: number
  private readonly attachmentFormats?: readonly PixelFormat[]
  private readonly uniforms: Record<string, UniformValue>
  private readonly pixelDatatype: PixelDatatype
  private context?: CesiumPrivateContext
  private command?: CesiumPrivateDrawCommand
  private vertexArray?: any
  private framebuffer?: CesiumFramebuffer
  private textures: CesiumTexture[] = []
  private width = 0
  private height = 0
  private destroyed = false

  constructor(options: MrtFullscreenPassOptions) {
    if (!Number.isInteger(options.attachments) || options.attachments < 1) {
      throw new Error('[CesiumEffects] render target requires a positive integer attachment count')
    }
    if (options.attachmentFormats != null && (options.attachmentFormats.length < options.attachments ||
      options.attachmentFormats.some(format => format !== PixelFormat.RED && format !== PixelFormat.RGBA))) {
      throw new Error('[CesiumEffects] MRT requires a RED or RGBA format for each attachment slot')
    }
    this.name = options.name
    this.fragmentShader = options.fragmentShader
    this.vertexShader = options.vertexShader
    this.attachmentCount = options.attachments
    this.attachmentFormats = options.attachmentFormats?.slice()
    this.uniforms = options.uniforms ?? {}
    this.pixelDatatype = options.pixelDatatype ?? PixelDatatype.HALF_FLOAT
  }

  setUniform(name: string, value: UniformValue): void {
    this.uniforms[name] = value
  }

  /** Match the source variant's declared outputs, not just its shader defines. */
  setAttachmentCount(attachments: number): void {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    if (!Number.isInteger(attachments) || attachments < 1) {
      throw new Error('[CesiumEffects] render target requires a positive integer attachment count')
    }
    if (this.attachmentFormats != null && attachments > this.attachmentFormats.length) {
      throw new Error('[CesiumEffects] MRT attachment count exceeds its source format slots')
    }
    if (attachments === this.attachmentCount) return
    this.releaseResources()
    this.attachmentCount = attachments
  }

  /** Rebuild only when a source compile-time feature variant changes. */
  setFragmentShader(fragmentShader: string): void {
    if (fragmentShader === this.fragmentShader) return
    this.fragmentShader = fragmentShader
    this.releaseCommand()
  }

  /** Ensure targets and command; dispatches no clear or draw. */
  prepare(context: CesiumPrivateContext, width: number, height: number): void {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    this.ensureResources(context, Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)))
  }

  /** Release current resources; after successful release, prepare/execute allocates again. */
  invalidate(): void {
    if (!this.destroyed) this.releaseResources()
  }

  execute(context: CesiumPrivateContext, width: number, height: number): readonly CesiumTexture[] {
    if (this.destroyed) throw new Error(`[CesiumEffects] pass destroyed: ${this.name}`)
    this.ensureResources(context, Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)))
    this.command!.framebuffer = this.framebuffer
    this.command!.execute(context)
    return this.textures
  }

  get outputTextures(): readonly CesiumTexture[] {
    return this.framebuffer == null ? [] : this.textures
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.releaseResources()
  }

  private ensureResources(context: CesiumPrivateContext, width: number, height: number): void {
    const resourcesMatch =
      this.context === context &&
      this.textures.length === this.attachmentCount &&
      this.framebuffer != null &&
      this.width === width &&
      this.height === height
    if (!resourcesMatch) {
      this.releaseResources()
      this.context = context
      this.width = width
      this.height = height
      const sampler = new Sampler({
        wrapS: TextureWrap.CLAMP_TO_EDGE,
        wrapT: TextureWrap.CLAMP_TO_EDGE,
        minificationFilter: TextureMinificationFilter.LINEAR,
        magnificationFilter: TextureMagnificationFilter.LINEAR
      })
      try {
        for (let index = 0; index < this.attachmentCount; index += 1) {
          // Record each successful return immediately; Array.from loses the
          // earlier textures if a later attachment's constructor throws.
          this.textures.push(new Texture({
            context: context as any,
            width,
            height,
            pixelFormat: this.attachmentFormats?.[index] ?? PixelFormat.RGBA,
            pixelDatatype: this.pixelDatatype,
            sampler
          }))
        }
        this.framebuffer = new Framebuffer({
          context: context as any,
          colorTextures: this.textures,
          destroyAttachments: false
        })
      } catch (error) {
        try { this.releaseResources() } catch { /* recorded by releaseResources */ }
        throw error
      }
    }
    if (this.command == null) this.createCommand(context, width, height)
  }

  private createCommand(context: CesiumPrivateContext, width: number, height: number): void {
    const uniformMap: Record<string, () => unknown> = {}
    for (const name of Object.keys(this.uniforms)) {
      uniformMap[name] = () => {
        const value = this.uniforms[name]
        return typeof value === 'function' ? (value as () => unknown)() : value
      }
    }
    const options = {
      framebuffer: this.framebuffer,
      uniformMap,
      owner: this,
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height)
      })
    }
    if (this.vertexShader == null) {
      this.command = context.createViewportQuadCommand(this.fragmentShader, options)
      return
    }

    // postprocessing@6.39.1 Pass.fullscreenGeometry; preserve topology and
    // vertex interpolation instead of moving source calculations to fragment.
    const buffer = Buffer.createVertexBuffer({
      context,
      typedArray: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
      usage: BufferUsage.STATIC_DRAW
    })
    let vertexArray: InstanceType<typeof VertexArray> | undefined
    let shaderProgram: ReturnType<typeof ShaderProgram.fromCache> | undefined
    try {
      vertexArray = new VertexArray({
        context,
        attributes: [{
          index: 0,
          vertexBuffer: buffer,
          componentsPerAttribute: 3,
          componentDatatype: ComponentDatatype.FLOAT
        }]
      })
      shaderProgram = ShaderProgram.fromCache({
        context,
        vertexShaderSource: this.vertexShader,
        fragmentShaderSource: this.fragmentShader,
        attributeLocations: { position: 0 }
      })
      this.command = new DrawCommand({
        ...options,
        vertexArray,
        shaderProgram,
        primitiveType: PrimitiveType.TRIANGLES,
        count: 3
      })
      this.vertexArray = vertexArray
    } catch (error) {
      this.attemptCleanup('program', () => {
        if (shaderProgram != null && !shaderProgram.isDestroyed()) shaderProgram.destroy()
      })
      // VertexArray owns its buffer after successful construction.
      this.attemptCleanup(vertexArray != null ? 'vertex-array' : 'vertex-buffer', () => {
        if (vertexArray != null) {
          if (!vertexArray.isDestroyed()) vertexArray.destroy()
        } else if (!buffer.isDestroyed()) buffer.destroy()
      })
      throw error
    }
  }

  private releaseResources(): void {
    const command = this.command
    const vertexArray = this.vertexArray
    const framebuffer = this.framebuffer
    const textures = this.textures
    // Reentrant getters must not publish resources being released. A failed
    // lease release must not prevent sibling attachments from being released.
    this.command = undefined
    this.vertexArray = undefined
    this.framebuffer = undefined
    this.textures = []
    this.width = 0
    this.height = 0
    const firstFailure = this.cleanupFailures.length
    this.attemptCleanup('program', () => command?.shaderProgram?.destroy?.())
    this.attemptCleanup('vertex-array', () => {
      if (vertexArray != null && !vertexArray.isDestroyed()) vertexArray.destroy()
    })
    this.attemptCleanup('framebuffer', () => {
      if (framebuffer != null && !framebuffer.isDestroyed()) framebuffer.destroy()
    })
    textures.forEach((texture, index) => this.attemptCleanup(`texture-${index}`, () => {
      if (!texture.isDestroyed()) texture.destroy()
    }))
    if (this.cleanupFailures.length > firstFailure) throw this.cleanupFailures[firstFailure].error
  }

  private releaseCommand(): void {
    const command = this.command
    const vertexArray = this.vertexArray
    this.vertexArray = undefined
    this.command = undefined
    const firstFailure = this.cleanupFailures.length
    this.attemptCleanup('program', () => command?.shaderProgram?.destroy?.())
    this.attemptCleanup('vertex-array', () => {
      if (vertexArray != null && !vertexArray.isDestroyed()) vertexArray.destroy()
    })
    if (this.cleanupFailures.length > firstFailure) throw this.cleanupFailures[firstFailure].error
  }

  private attemptCleanup(resource: string, release: () => unknown): void {
    try { release() } catch (error) { this.cleanupFailures.push({ resource, error }) }
  }
}
