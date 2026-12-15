import {
  BoundingRectangle,
  Cartesian3,
  Color,
  ComponentDatatype,
  CullFace,
  Geometry,
  GeometryAttribute,
  Matrix3,
  Matrix4,
  PixelDatatype,
  PixelFormat,
  PrimitiveType,
  TextureMagnificationFilter,
  TextureMinificationFilter,
  Transforms
} from 'cesium'

import {
  BufferUsage,
  ClearCommand,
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
  type CesiumScenePrivate,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import {
  createSourceThreePhysicalFragmentShader,
  SOURCE_THREE_PHYSICAL_VERTEX_SHADER
} from '../source-port/SourceThreePhysicalShaders'
import type { AssetStore } from '../assets/AssetStore'

const ATTRIBUTE_LOCATIONS = { position: 0, normal: 1 }

/**
 * Direct carrier for the pinned `<TorusKnot args={[1, .3, 256, 64]}>`
 * and its three@0.184 MeshPhysicalMaterial environment-only program.
 */
export class SourceEnvironmentTorusPass {
  private readonly context: CesiumPrivateContext
  private readonly scene: CesiumScenePrivate
  private readonly modelMatrix: Matrix4
  private readonly dfgLut: CesiumTexture
  private readonly modelViewMatrix = new Matrix4()
  private readonly normalMatrix = new Matrix3()
  private readonly envMapRotation = Matrix3.clone(Matrix3.IDENTITY)
  private readonly vertexArray: any
  private readonly shaderProgram: any
  private readonly clear = new ClearCommand({ color: Color.TRANSPARENT, depth: 1 })
  private pmrem?: CesiumTexture
  private color?: CesiumTexture
  private depth?: CesiumTexture
  private framebuffer?: CesiumFramebuffer
  private command?: any
  private width = 0
  private height = 0
  private destroyed = false

  constructor(
    context: CesiumPrivateContext,
    scene: CesiumScenePrivate,
    origin: Cartesian3,
    assets: AssetStore
  ) {
    this.context = context
    this.scene = scene
    this.dfgLut = assets.get('three-dfg') as CesiumTexture
    this.modelMatrix = Transforms.eastNorthUpToFixedFrame(origin)
    this.vertexArray = this.createGeometry()
    this.shaderProgram = ShaderProgram.fromCache({
      context: context as any,
      vertexShaderSource: SOURCE_THREE_PHYSICAL_VERTEX_SHADER,
      fragmentShaderSource: createSourceThreePhysicalFragmentShader(),
      attributeLocations: ATTRIBUTE_LOCATIONS
    })
  }

  execute(pmrem: CesiumTexture, width: number, height: number): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source torus pass destroyed')
    this.pmrem = pmrem
    this.ensureTarget(width, height)
    this.updateMatrices()
    this.clear.framebuffer = this.framebuffer
    this.clear.execute(this.context as any)
    this.command!.framebuffer = this.framebuffer
    this.command!.execute(this.context as any)
    return this.color!
  }

  get outputTexture(): CesiumTexture | undefined {
    return this.color
  }

  setOrigin(origin: Cartesian3): void {
    Matrix4.clone(Transforms.eastNorthUpToFixedFrame(origin), this.modelMatrix)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.framebuffer != null && !this.framebuffer.isDestroyed()) this.framebuffer.destroy()
    if (this.color != null && !this.color.isDestroyed()) this.color.destroy()
    if (this.depth != null && !this.depth.isDestroyed()) this.depth.destroy()
    if (!this.vertexArray.isDestroyed()) this.vertexArray.destroy()
    if (!this.shaderProgram.isDestroyed()) this.shaderProgram.destroy()
    this.framebuffer = undefined
    this.color = undefined
    this.depth = undefined
    this.command = undefined
  }

  private updateMatrices(): void {
    Matrix4.multiply(this.scene.camera.viewMatrix, this.modelMatrix, this.modelViewMatrix)
    Matrix4.getMatrix3(this.modelViewMatrix, this.normalMatrix)
    Matrix3.inverse(this.normalMatrix, this.normalMatrix)
    Matrix3.transpose(this.normalMatrix, this.normalMatrix)
  }

  private ensureTarget(width: number, height: number): void {
    if (this.color != null && this.width === width && this.height === height) return
    if (this.framebuffer != null && !this.framebuffer.isDestroyed()) this.framebuffer.destroy()
    if (this.color != null && !this.color.isDestroyed()) this.color.destroy()
    if (this.depth != null && !this.depth.isDestroyed()) this.depth.destroy()
    this.width = width
    this.height = height
    this.color = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: new Sampler({
        wrapS: TextureWrap.CLAMP_TO_EDGE,
        wrapT: TextureWrap.CLAMP_TO_EDGE,
        minificationFilter: TextureMinificationFilter.LINEAR,
        magnificationFilter: TextureMagnificationFilter.LINEAR
      })
    })
    this.depth = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.DEPTH_COMPONENT,
      pixelDatatype: PixelDatatype.UNSIGNED_INT,
      sampler: new Sampler({
        wrapS: TextureWrap.CLAMP_TO_EDGE,
        wrapT: TextureWrap.CLAMP_TO_EDGE,
        minificationFilter: TextureMinificationFilter.NEAREST,
        magnificationFilter: TextureMagnificationFilter.NEAREST
      })
    })
    this.framebuffer = new Framebuffer({
      context: this.context as any,
      colorTextures: [this.color],
      depthTexture: this.depth,
      destroyAttachments: false
    })
    this.clear.framebuffer = this.framebuffer
    this.command = new DrawCommand({
      vertexArray: this.vertexArray,
      primitiveType: PrimitiveType.TRIANGLES,
      shaderProgram: this.shaderProgram,
      framebuffer: this.framebuffer,
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height),
        depthTest: { enabled: true },
        depthMask: true,
        cull: { enabled: true, face: CullFace.BACK }
      }),
      uniformMap: {
        modelViewMatrix: () => this.modelViewMatrix,
        projectionMatrix: () => (this.scene.camera.frustum as any).projectionMatrix,
        normalMatrix: () => this.normalMatrix,
        viewMatrix: () => this.scene.camera.viewMatrix,
        envMapRotation: () => this.envMapRotation,
        envMapIntensity: () => 1,
        envMap: () => this.pmrem,
        dfgLUT: () => this.dfgLut
      },
      owner: this
    })
  }

  private createGeometry(): any {
    const radius = 1
    const tube = 0.3
    const tubularSegments = 256
    const radialSegments = 64
    const p = 2
    const q = 3
    const indices: number[] = []
    const vertices: number[] = []
    const normals: number[] = []
    const vertex = new Cartesian3()
    const normal = new Cartesian3()
    const p1 = new Cartesian3()
    const p2 = new Cartesian3()
    const b = new Cartesian3()
    const t = new Cartesian3()
    const n = new Cartesian3()

    const calculatePositionOnCurve = (u: number, result: Cartesian3): void => {
      const cu = Math.cos(u)
      const su = Math.sin(u)
      const quOverP = (q / p) * u
      const cs = Math.cos(quOverP)
      result.x = radius * (2 + cs) * 0.5 * cu
      result.y = radius * (2 + cs) * su * 0.5
      result.z = radius * Math.sin(quOverP) * 0.5
    }

    for (let i = 0; i <= tubularSegments; i += 1) {
      const u = (i / tubularSegments) * p * Math.PI * 2
      calculatePositionOnCurve(u, p1)
      calculatePositionOnCurve(u + 0.01, p2)
      Cartesian3.subtract(p2, p1, t)
      Cartesian3.add(p2, p1, n)
      Cartesian3.cross(t, n, b)
      Cartesian3.cross(b, t, n)
      Cartesian3.normalize(b, b)
      Cartesian3.normalize(n, n)
      for (let j = 0; j <= radialSegments; j += 1) {
        const v = (j / radialSegments) * Math.PI * 2
        const cx = -tube * Math.cos(v)
        const cy = tube * Math.sin(v)
        vertex.x = p1.x + (cx * n.x + cy * b.x)
        vertex.y = p1.y + (cx * n.y + cy * b.y)
        vertex.z = p1.z + (cx * n.z + cy * b.z)
        vertices.push(vertex.x, vertex.y, vertex.z)
        Cartesian3.subtract(vertex, p1, normal)
        Cartesian3.normalize(normal, normal)
        normals.push(normal.x, normal.y, normal.z)
      }
    }
    for (let j = 1; j <= tubularSegments; j += 1) {
      for (let i = 1; i <= radialSegments; i += 1) {
        const a = (radialSegments + 1) * (j - 1) + (i - 1)
        const bIndex = (radialSegments + 1) * j + (i - 1)
        const c = (radialSegments + 1) * j + i
        const d = (radialSegments + 1) * (j - 1) + i
        indices.push(a, bIndex, d, bIndex, c, d)
      }
    }
    const geometry = new Geometry({
      attributes: {
        position: new GeometryAttribute({
          componentDatatype: ComponentDatatype.FLOAT,
          componentsPerAttribute: 3,
          values: new Float32Array(vertices)
        }),
        normal: new GeometryAttribute({
          componentDatatype: ComponentDatatype.FLOAT,
          componentsPerAttribute: 3,
          values: new Float32Array(normals)
        })
      } as any,
      indices: new Uint16Array(indices),
      primitiveType: PrimitiveType.TRIANGLES
    })
    return VertexArray.fromGeometry({
      context: this.context as any,
      geometry,
      attributeLocations: ATTRIBUTE_LOCATIONS,
      bufferUsage: BufferUsage.STATIC_DRAW
    })
  }
}
