import {
  BoundingRectangle, Color, CullFace, DepthFunction, IndexDatatype, Matrix4,
  PixelDatatype, PixelFormat, PrimitiveType, TextureMagnificationFilter, TextureMinificationFilter
} from 'cesium'
import {
  Buffer, BufferUsage, ClearCommand, ComponentDatatype, DrawCommand, Framebuffer,
  RenderState, Sampler, ShaderProgram, Texture, VertexArray
} from './privateExports'
import type { CesiumPrivateContext, CesiumPrivateDrawCommand } from './privateTypes'
import type { Texture as CesiumTexture } from './privateExports'
import source from '../../source-port/source-lens-environment-program.json'

const matrix = (values: Array<number | string>) => Matrix4.fromArray(values.map(value => value === '-0' ? -0 : Number(value)))

/** Original r184 BackSide BoxGeometry(5,5,5), CubeCamera and shader program.
 * Only buffer/FBO/uniform ownership is implemented here; no replacement ray math. */
export class SourceLensCubeConversion {
  readonly name = 'source-lens-equirect-to-cube'
  readonly cleanupFailures: Array<{ resource: string; error: unknown }> = []
  private color?: CesiumTexture
  private depth?: CesiumTexture
  private framebuffer?: Framebuffer
  private buffer?: Buffer
  private indices?: Buffer
  private vertexArray?: VertexArray
  private program?: ShaderProgram
  private command?: CesiumPrivateDrawCommand
  private face = 0
  private size = 0
  private context?: CesiumPrivateContext
  private destroyed = false
  private readonly matrices = source.faces.map(face => ({
    model: matrix(face.modelMatrix), view: matrix(face.viewMatrix), projection: matrix(face.projectionMatrix)
  }))

  constructor(private readonly input: () => CesiumTexture) {}

  execute(context: CesiumPrivateContext, size: number, face: number): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] cube conversion destroyed')
    if (!Number.isInteger(size) || size < 1 || !Number.isInteger(face) || face < 0 || face > 5) throw new Error('[CesiumEffects] invalid cube conversion dimensions/face')
    if (this.command != null && (this.context !== context || this.size !== size)) this.release()
    this.face = face
    try {
      if (this.command == null) this.allocate(context, size)
      // Scratch depth is reused between distinct source cube faces. Each face
      // must start with an independent cleared depth attachment.
      new ClearCommand({ framebuffer: this.framebuffer, color: Color.TRANSPARENT, depth: 1 }).execute(context)
      this.command!.execute(context)
      return this.color!
    } catch (error) {
      try { this.destroy() } catch { /* Preserve the allocation/draw failure. */ }
      throw error
    }
  }

  private allocate(context: CesiumPrivateContext, size: number): void {
    this.context = context; this.size = size
    this.color = new Texture({ context, width: size, height: size, pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT, sampler: new Sampler() })
    // WebGL2 DEPTH_COMPONENT + UNSIGNED_INT allocates DEPTH_COMPONENT24 in Cesium.
    this.depth = new Texture({ context, width: size, height: size, pixelFormat: PixelFormat.DEPTH_COMPONENT,
      pixelDatatype: PixelDatatype.UNSIGNED_INT, sampler: new Sampler({
        minificationFilter: TextureMinificationFilter.NEAREST, magnificationFilter: TextureMagnificationFilter.NEAREST }) })
    this.framebuffer = new Framebuffer({ context, colorTextures: [this.color], depthTexture: this.depth, destroyAttachments: false })
    this.buffer = Buffer.createVertexBuffer({ context, usage: BufferUsage.STATIC_DRAW, typedArray: new Float32Array(source.geometry.positions) })
    this.indices = Buffer.createIndexBuffer({ context, usage: BufferUsage.STATIC_DRAW,
      typedArray: new Uint16Array(source.geometry.indices), indexDatatype: IndexDatatype.UNSIGNED_SHORT })
    this.vertexArray = new VertexArray({ context, indexBuffer: this.indices, attributes: [{ index: 0, vertexBuffer: this.buffer,
      componentDatatype: ComponentDatatype.FLOAT, componentsPerAttribute: 3 }] })
    this.program = ShaderProgram.fromCache({ context, vertexShaderSource: source.program.vertex,
      fragmentShaderSource: source.program.fragment, attributeLocations: { position: 0 } })
    this.command = new DrawCommand({ owner: this, framebuffer: this.framebuffer, vertexArray: this.vertexArray,
      shaderProgram: this.program, primitiveType: PrimitiveType.TRIANGLES, count: source.geometry.indices.length,
      uniformMap: { tEquirect: this.input, modelMatrix: () => this.matrices[this.face].model,
        modelViewMatrix: () => this.matrices[this.face].view, projectionMatrix: () => this.matrices[this.face].projection },
      renderState: RenderState.fromCache({ viewport: new BoundingRectangle(0, 0, size, size),
        cull: { enabled: true, face: CullFace.FRONT }, depthTest: { enabled: true, func: DepthFunction.LESS_OR_EQUAL }, depthMask: true }) })
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.release()
  }

  private release(): void {
    const { program, vertexArray, buffer, indices, framebuffer, depth, color } = this
    this.command = this.program = this.vertexArray = this.buffer = this.indices = this.framebuffer = this.depth = this.color = undefined
    this.context = undefined; this.size = 0
    const start = this.cleanupFailures.length
    const release = (resource: string, action: () => void) => {
      try { action() } catch (error) { this.cleanupFailures.push({ resource, error }) }
    }
    release('program', () => program?.destroy())
    if (vertexArray != null) release('geometry', () => vertexArray.destroy())
    else { release('indices', () => indices?.destroy()); release('vertices', () => buffer?.destroy()) }
    release('framebuffer', () => framebuffer?.destroy())
    release('depth', () => depth?.destroy())
    release('color', () => color?.destroy())
    if (this.cleanupFailures.length > start) throw this.cleanupFailures[start].error
  }
}
