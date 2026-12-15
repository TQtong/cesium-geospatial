import {
  BoundingRectangle,
  ComponentDatatype,
  Geometry,
  GeometryAttribute,
  PixelDatatype,
  PixelFormat,
  PrimitiveType,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  BufferUsage,
  DrawCommand,
  Framebuffer,
  RenderState,
  Sampler,
  ShaderProgram,
  Texture,
  TextureWrap,
  VertexArray,
  type CesiumCubeMap,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import {
  createSourceThreePmremGgxShader,
  SOURCE_THREE_CUBEMAP_TO_CUBEUV_SHADER,
  SOURCE_THREE_PMREM_VERTEX_SHADER
} from '../source-port/SourceThreePmremShaders'
import { SkyResourceScope } from './SkyResourceScope'

const LOD_MIN = 4
const EXTRA_LOD_COUNT = 6
const CUBE_SIZE = 64
const LOD_MAX = 6
const TARGET_WIDTH = 3 * Math.max(CUBE_SIZE, 16 * 7)
const TARGET_HEIGHT = 4 * CUBE_SIZE
const ATTRIBUTE_LOCATIONS = { position: 0, uv: 1, faceIndex: 2 }

interface LodPlane {
  size: number
  x: number
  y: number
  vertexArray: any
  command?: any
}

/**
 * Cesium DrawCommand carrier for three@0.184.0 PMREMGenerator.fromCubemap().
 * Atlas dimensions, LOD planes, incremental roughness, two-target copy and
 * the 256-sample GGX VNDF shader are the pinned Three source implementation.
 */
export class SourceSkyPmrem {
  readonly width = TARGET_WIDTH
  readonly height = TARGET_HEIGHT

  private readonly context: CesiumPrivateContext
  private readonly output: CesiumTexture
  private readonly pingPong: CesiumTexture
  private readonly outputFramebuffer: CesiumFramebuffer
  private readonly pingPongFramebuffer: CesiumFramebuffer
  private readonly lodPlanes: LodPlane[]
  private readonly cubemapProgram: any
  private readonly ggxProgram: any
  private readonly resources = new SkyResourceScope()
  private cubemapCommand?: any
  private cubemap?: CesiumCubeMap
  private ggxInput?: CesiumTexture
  private roughness = 0
  private mipInt = 0
  private destroyed = false

  constructor(context: CesiumPrivateContext) {
    this.context = context
    try {
      this.output = this.resources.own(this.createTargetTexture())
      this.pingPong = this.resources.own(this.createTargetTexture())
      this.outputFramebuffer = this.resources.own(
        new Framebuffer({
          context: context as any,
          colorTextures: [this.output],
          destroyAttachments: false
        })
      )
      this.pingPongFramebuffer = this.resources.own(
        new Framebuffer({
          context: context as any,
          colorTextures: [this.pingPong],
          destroyAttachments: false
        })
      )
      this.lodPlanes = this.createLodPlanes()
      this.cubemapProgram = this.resources.own(
        ShaderProgram.fromCache({
          context: context as any,
          vertexShaderSource: SOURCE_THREE_PMREM_VERTEX_SHADER,
          fragmentShaderSource: SOURCE_THREE_CUBEMAP_TO_CUBEUV_SHADER,
          attributeLocations: ATTRIBUTE_LOCATIONS
        })
      )
      this.ggxProgram = this.resources.own(
        ShaderProgram.fromCache({
          context: context as any,
          vertexShaderSource: SOURCE_THREE_PMREM_VERTEX_SHADER,
          fragmentShaderSource: createSourceThreePmremGgxShader(),
          attributeLocations: ATTRIBUTE_LOCATIONS
        })
      )
    } catch (error) {
      throw this.resources.rollback(error)
    }
  }

  execute(cubemap: CesiumCubeMap): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source PMREM destroyed')
    this.cubemap = cubemap
    this.executeCubemapConversion()
    const totalLods = this.lodPlanes.length
    for (let lodOut = 1; lodOut < totalLods; lodOut += 1) {
      const lodIn = lodOut - 1
      const targetRoughness = lodOut / (totalLods - 1)
      const sourceRoughness = lodIn / (totalLods - 1)
      const incrementalRoughness = Math.sqrt(
        targetRoughness * targetRoughness - sourceRoughness * sourceRoughness
      )
      const blurStrength = targetRoughness * 1.25
      this.ggxInput = this.output
      this.roughness = incrementalRoughness * blurStrength
      this.mipInt = LOD_MAX - lodIn
      this.executeGgx(lodOut, this.pingPongFramebuffer)

      this.ggxInput = this.pingPong
      this.roughness = 0
      this.mipInt = LOD_MAX - lodOut
      this.executeGgx(lodOut, this.outputFramebuffer)
    }
    return this.output
  }

  get texture(): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source PMREM destroyed')
    return this.output
  }

  destroy(): void {
    this.destroyed = true
    this.cubemap = undefined
    this.ggxInput = undefined
    this.cubemapCommand = undefined
    this.lodPlanes.forEach((plane) => {
      plane.command = undefined
    })
    this.resources.destroy()
  }

  private executeCubemapConversion(): void {
    const plane = this.lodPlanes[0]
    if (this.cubemapCommand == null)
      this.cubemapCommand = new DrawCommand({
        vertexArray: plane.vertexArray,
        primitiveType: PrimitiveType.TRIANGLES,
        shaderProgram: this.cubemapProgram,
        framebuffer: this.outputFramebuffer,
        renderState: this.renderState(0, 0, 3 * CUBE_SIZE, 2 * CUBE_SIZE),
        uniformMap: {
          envMap: () => this.cubemap,
          // RenderCubeTexture marks its CubeTexture as a render-target texture.
          flipEnvMap: () => 1
        },
        owner: this
      })
    this.cubemapCommand.execute(this.context as any)
  }

  private executeGgx(lod: number, framebuffer: CesiumFramebuffer): void {
    const plane = this.lodPlanes[lod]
    if (plane.command == null) {
      plane.command = new DrawCommand({
        vertexArray: plane.vertexArray,
        primitiveType: PrimitiveType.TRIANGLES,
        shaderProgram: this.ggxProgram,
        renderState: this.renderState(plane.x, plane.y, 3 * plane.size, 2 * plane.size),
        uniformMap: {
          envMap: () => this.ggxInput,
          roughness: () => this.roughness,
          mipInt: () => this.mipInt
        },
        owner: this
      })
    }
    plane.command.framebuffer = framebuffer
    plane.command.execute(this.context as any)
  }

  private createTargetTexture(): CesiumTexture {
    return new Texture({
      context: this.context as any,
      width: TARGET_WIDTH,
      height: TARGET_HEIGHT,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: new Sampler({
        wrapS: TextureWrap.CLAMP_TO_EDGE,
        wrapT: TextureWrap.CLAMP_TO_EDGE,
        minificationFilter: TextureMinificationFilter.LINEAR,
        magnificationFilter: TextureMagnificationFilter.LINEAR
      })
    })
  }

  private createLodPlanes(): LodPlane[] {
    const planes: LodPlane[] = []
    let lod = LOD_MAX
    const totalLods = LOD_MAX - LOD_MIN + 1 + EXTRA_LOD_COUNT
    for (let index = 0; index < totalLods; index += 1) {
      const size = 2 ** lod
      const texelSize = 1 / (size - 2)
      const min = -texelSize
      const max = 1 + texelSize
      const uv1 = [min, min, max, min, max, max, min, min, max, max, min, max]
      const positions = new Float32Array(6 * 6 * 3)
      const uvs = new Float32Array(6 * 6 * 2)
      const faceIndices = new Float32Array(6 * 6)
      for (let face = 0; face < 6; face += 1) {
        const x = ((face % 3) * 2) / 3 - 1
        const y = face > 2 ? 0 : -1
        positions.set(
          [
            x,
            y,
            0,
            x + 2 / 3,
            y,
            0,
            x + 2 / 3,
            y + 1,
            0,
            x,
            y,
            0,
            x + 2 / 3,
            y + 1,
            0,
            x,
            y + 1,
            0
          ],
          face * 18
        )
        uvs.set(uv1, face * 12)
        faceIndices.fill(face, face * 6, face * 6 + 6)
      }
      const geometry = new Geometry({
        attributes: {
          position: new GeometryAttribute({
            componentDatatype: ComponentDatatype.FLOAT,
            componentsPerAttribute: 3,
            values: positions
          }),
          uv: new GeometryAttribute({
            componentDatatype: ComponentDatatype.FLOAT,
            componentsPerAttribute: 2,
            values: uvs
          }),
          faceIndex: new GeometryAttribute({
            componentDatatype: ComponentDatatype.FLOAT,
            componentsPerAttribute: 1,
            values: faceIndices
          })
        } as any,
        primitiveType: PrimitiveType.TRIANGLES
      })
      const filterIndex = index > LOD_MAX - LOD_MIN ? index - LOD_MAX + LOD_MIN : 0
      planes.push({
        size,
        x: 3 * size * filterIndex,
        y: 4 * (CUBE_SIZE - size),
        vertexArray: this.resources.own(
          VertexArray.fromGeometry({
            context: this.context as any,
            geometry,
            attributeLocations: ATTRIBUTE_LOCATIONS,
            bufferUsage: BufferUsage.STATIC_DRAW
          })
        )
      })
      if (lod > LOD_MIN) lod -= 1
    }
    return planes
  }

  private renderState(x: number, y: number, width: number, height: number): any {
    return RenderState.fromCache({
      viewport: new BoundingRectangle(x, y, width, height),
      depthTest: { enabled: false },
      depthMask: false
    })
  }
}
