import {
  BoundingRectangle,
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  Framebuffer,
  RenderState,
  Sampler,
  Texture,
  Texture3D,
  TextureWrap,
  copyFramebufferToTexture3DSlice,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumPrivateDrawCommand,
  type CesiumTexture,
  type CesiumTexture3D
} from '../bridge/cesium-1.133'
import {
  createSourceProceduralCloudShader,
  type SourceProceduralCloudKind
} from '../source-port/SourceProceduralCloudShaders'

export interface SourceProceduralCloudOutputs {
  'local-weather'?: CesiumTexture
  shape?: CesiumTexture3D
  'shape-detail'?: CesiumTexture3D
  turbulence?: CesiumTexture
}

interface Target2D {
  texture: CesiumTexture
  framebuffer: CesiumFramebuffer
}

function repeatSampler(mipmaps: boolean): Sampler {
  return new Sampler({
    wrapS: TextureWrap.REPEAT,
    wrapT: TextureWrap.REPEAT,
    wrapR: TextureWrap.REPEAT,
    minificationFilter: mipmaps
      ? TextureMinificationFilter.LINEAR_MIPMAP_LINEAR
      : TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

class ProceduralCommand {
  private readonly context: CesiumPrivateContext
  private readonly command: CesiumPrivateDrawCommand
  private layer = 0

  constructor(
    context: CesiumPrivateContext,
    shader: string,
    size: number,
    hasLayer: boolean
  ) {
    this.context = context
    this.command = context.createViewportQuadCommand(shader, {
      owner: this,
      uniformMap: hasLayer ? { layer: () => this.layer } : {},
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, size, size),
        depthTest: { enabled: false }
      })
    })
  }

  execute(framebuffer: CesiumFramebuffer, layer = 0): void {
    this.layer = layer
    this.command.framebuffer = framebuffer
    this.command.execute(this.context)
  }

  destroy(): void {
    this.command.shaderProgram?.destroy?.()
  }
}

/**
 * Direct Cesium carrier for LocalWeather, CloudShape, CloudShapeDetail and
 * Turbulence procedural targets. Sizes, formats, layer coordinates, wrapping,
 * filtering and mipmap policy match the pinned source classes.
 */
export class SourceProceduralCloudTextures {
  readonly outputs: SourceProceduralCloudOutputs = {}

  private readonly context: CesiumPrivateContext
  private readonly commands: ProceduralCommand[] = []
  private readonly framebuffers: CesiumFramebuffer[] = []
  // Register immediately after allocation, before a later framebuffer/draw can fail.
  private readonly ownedTextures = new Set<CesiumTexture | CesiumTexture3D>()
  private transferred = false
  private failed = false
  private destroyed = false

  constructor(context: CesiumPrivateContext) {
    this.context = context
  }

  generate(kinds: readonly SourceProceduralCloudKind[]): SourceProceduralCloudOutputs {
    if (this.destroyed) throw new Error('[CesiumEffects] procedural cloud generator destroyed')
    if (this.failed || this.transferred) {
      throw new Error('[CesiumEffects] procedural cloud generator no longer owns a writable output set')
    }
    try {
      for (const kind of kinds) {
        // Source ProceduralTextureBase.needsRender allows one generation only.
        if (this.outputs[kind] != null) continue
        if (kind === 'local-weather') this.outputs[kind] = this.generate2D(kind, 512)
        else if (kind === 'turbulence') this.outputs[kind] = this.generate2D(kind, 128)
        else if (kind === 'shape') this.outputs[kind] = this.generate3D(kind, 128)
        else this.outputs[kind] = this.generate3D(kind, 32)
      }
    } catch (error) {
      this.failed = true
      throw error
    }
    return this.outputs
  }

  transferOutputs(): SourceProceduralCloudOutputs {
    if (this.destroyed || this.failed) {
      throw new Error('[CesiumEffects] cannot transfer incomplete procedural cloud outputs')
    }
    this.transferred = true
    Object.values(this.outputs).forEach(texture => this.ownedTextures.delete(texture))
    return this.outputs
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.commands.forEach(command => command.destroy())
    this.framebuffers.forEach(framebuffer => {
      if (!framebuffer.isDestroyed()) framebuffer.destroy()
    })
    this.ownedTextures.forEach(texture => {
      if (!texture.isDestroyed()) texture.destroy()
    })
    this.ownedTextures.clear()
  }

  private generate2D(kind: 'local-weather' | 'turbulence', size: number): CesiumTexture {
    const target = this.create2DTarget(size, PixelFormat.RGBA, true)
    const command = new ProceduralCommand(
      this.context,
      createSourceProceduralCloudShader(kind),
      size,
      false
    )
    this.commands.push(command)
    command.execute(target.framebuffer)
    target.texture.generateMipmap()
    return target.texture
  }

  private generate3D(kind: 'shape' | 'shape-detail', size: number): CesiumTexture3D {
    const target = new Texture3D({
      context: this.context as any,
      width: size,
      height: size,
      depth: size,
      pixelFormat: PixelFormat.RED,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      sampler: repeatSampler(false),
      flipY: false,
      skipColorSpaceConversion: true
    })
    this.ownedTextures.add(target)
    const scratch = this.create2DTarget(size, PixelFormat.RED, false)
    const command = new ProceduralCommand(
      this.context,
      createSourceProceduralCloudShader(kind),
      size,
      true
    )
    this.commands.push(command)
    for (let layer = 0; layer < size; layer += 1) {
      command.execute(scratch.framebuffer, layer / size)
      copyFramebufferToTexture3DSlice(
        this.context,
        scratch.framebuffer,
        target,
        layer,
        size,
        size
      )
    }
    return target
  }

  private create2DTarget(size: number, pixelFormat: PixelFormat, mipmaps: boolean): Target2D {
    const texture = new Texture({
      context: this.context as any,
      width: size,
      height: size,
      pixelFormat,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      sampler: repeatSampler(mipmaps),
      flipY: false,
      skipColorSpaceConversion: true
    })
    this.ownedTextures.add(texture)
    const framebuffer = new Framebuffer({
      context: this.context as any,
      colorTextures: [texture],
      destroyAttachments: false
    })
    this.framebuffers.push(framebuffer)
    return { texture, framebuffer }
  }
}
