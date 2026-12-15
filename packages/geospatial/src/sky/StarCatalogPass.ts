import {
  BoundingRectangle,
  Cartesian2,
  Cartesian3,
  Color,
  ComponentDatatype,
  DepthFunction,
  Ellipsoid,
  Geometry,
  GeometryAttribute,
  Matrix3,
  Matrix4,
  PixelDatatype,
  PixelFormat,
  PrimitiveType,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'
import type { Camera, JulianDate } from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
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
  getCesiumStarCameraBindings,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import { createSourceAtmosphereUniforms } from '../source-port/SourceAtmosphereUniforms'
import { getSourceEciToEcefRotationMatrix } from '../source-port/SourceCelestialDirections'
import { createSourceStarsShaders } from '../source-port/SourceStarsShaders'
import { SkyResourceScope } from './SkyResourceScope'

interface StarCatalogOptions {
  camera?: Camera
  canvas?: HTMLCanvasElement
  pixelRatio?: () => number
  /** Source Stars Basic has no background variant or atmospheric LUT owner. */
  foregroundOnly?: boolean
  /** Standalone RenderPass owns depth; scene-background composition is separate. */
  depth?: boolean
  clearColor?: Color
}

export interface SourceStarParameters {
  date: JulianDate
  enabled: boolean
  background: boolean
  perspectiveCamera: boolean
  pointSize: number
  intensity: number
  scale: number
  correctAltitude: boolean
  sunDirection: Cartesian3
}

/** Direct port of `StarsGeometry` and `StarsMaterial` with Cesium bindings. */
export class StarCatalogPass {
  private readonly context: CesiumPrivateContext
  private readonly assets: AssetStore
  private readonly eciToEcef = new Matrix3()
  private readonly matrixWorld = Matrix4.clone(Matrix4.IDENTITY)
  private readonly modelViewMatrix = Matrix4.clone(Matrix4.IDENTITY)
  private readonly identity = Matrix4.clone(Matrix4.IDENTITY)
  private readonly cameraPosition = new Cartesian3()
  private readonly altitudeCorrection = new Cartesian3()
  private readonly surfacePosition = new Cartesian3()
  private readonly surfaceNormal = new Cartesian3()
  private readonly sunDirection = new Cartesian3(1, 0, 0)
  private readonly magnitudeRange = new Cartesian2(-2, 8)
  private readonly clear: InstanceType<typeof ClearCommand>
  private readonly resources = new SkyResourceScope()
  private readonly targetResources = new SkyResourceScope()
  private vertexArray?: any
  private readonly commands = new Map<string, any>()
  private texture?: CesiumTexture
  private framebuffer?: CesiumFramebuffer
  private width = 0
  private height = 0
  private date?: JulianDate
  private enabled = true
  private background = true
  private perspectiveCamera = true
  private pointSize = 1
  private intensity = 1
  private scale = 1
  private correctAltitude = true
  private destroyed = false

  constructor(
    context: CesiumPrivateContext,
    assets: AssetStore,
    data: ArrayBuffer,
    private readonly options: StarCatalogOptions = {}
  ) {
    this.context = context
    this.assets = assets
    this.background = options.foregroundOnly !== true
    this.clear = new ClearCommand({
      color: options.clearColor ?? Color.TRANSPARENT,
      depth: options.depth ? 1 : undefined
    })
    try {
      this.createGeometry(data)
      this.resources.own(this.vertexArray)
      for (const background of options.foregroundOnly ? [false] : [true, false]) {
        for (const perspectiveCamera of [true, false]) {
          this.commands.set(
            `${background}:${perspectiveCamera}`,
            this.createCommand(background, perspectiveCamera)
          )
        }
      }
    } catch (error) {
      this.commands.clear()
      this.vertexArray = undefined
      throw this.resources.rollback(error)
    }
  }

  setParameters(parameters: SourceStarParameters): void {
    if (this.options.foregroundOnly && parameters.background)
      throw new Error('[CesiumEffects] foreground-only Stars has no background/LUT owner')
    this.date = parameters.date
    this.enabled = parameters.enabled
    this.background = parameters.background
    this.perspectiveCamera = parameters.perspectiveCamera
    this.pointSize = parameters.pointSize
    this.intensity = parameters.intensity
    this.scale = parameters.scale
    this.correctAltitude = parameters.correctAltitude
    Cartesian3.clone(parameters.sunDirection, this.sunDirection)
  }

  execute(width: number, height: number): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] stars pass destroyed')
    this.ensureTarget(width, height)
    this.updateSourceUniforms()
    this.clear.framebuffer = this.framebuffer
    this.clear.execute(this.context as any)
    if (this.enabled) {
      const command = this.commands.get(`${this.background}:${this.perspectiveCamera}`)!
      command.framebuffer = this.framebuffer
      command.execute(this.context as any)
    }
    return this.texture!
  }

  destroy(): void {
    this.destroyed = true
    const errors: unknown[] = []
    try {
      this.releaseTarget()
    } catch (error) {
      errors.push(error)
    }
    try {
      this.resources.destroy()
    } catch (error) {
      errors.push(error)
    }
    this.vertexArray = undefined
    this.commands.clear()
    if (errors.length)
      throw Object.assign(new Error('[CesiumEffects] Stars cleanup failed'), { errors })
  }

  private createGeometry(data: ArrayBuffer): void {
    if (data.byteLength !== 90960) throw new Error('[CesiumEffects] stars.bin length mismatch')
    const view = new DataView(data)
    const count = data.byteLength / 10
    const positions = new Float32Array(count * 3)
    const magnitudes = new Float32Array(count)
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      const offset = i * 10
      // Float attributes are an API adapter for the source normalized
      // Int16/Uint8 interleaved attributes; no photometric transform is made.
      positions[i * 3] = Math.max(-1, view.getInt16(offset, true) / 32767)
      positions[i * 3 + 1] = Math.max(-1, view.getInt16(offset + 2, true) / 32767)
      positions[i * 3 + 2] = Math.max(-1, view.getInt16(offset + 4, true) / 32767)
      magnitudes[i] = view.getUint8(offset + 6) / 255
      colors[i * 3] = view.getUint8(offset + 7) / 255
      colors[i * 3 + 1] = view.getUint8(offset + 8) / 255
      colors[i * 3 + 2] = view.getUint8(offset + 9) / 255
    }
    const geometry = new Geometry({
      attributes: {
        position: new GeometryAttribute({
          componentDatatype: ComponentDatatype.FLOAT,
          componentsPerAttribute: 3,
          values: positions
        }),
        magnitude: new GeometryAttribute({
          componentDatatype: ComponentDatatype.FLOAT,
          componentsPerAttribute: 1,
          values: magnitudes
        }),
        color: new GeometryAttribute({
          componentDatatype: ComponentDatatype.FLOAT,
          componentsPerAttribute: 3,
          values: colors
        })
      } as any,
      primitiveType: PrimitiveType.POINTS
    })
    this.vertexArray = VertexArray.fromGeometry({
      context: this.context as any,
      geometry,
      attributeLocations: { position: 0, magnitude: 1, color: 2 },
      bufferUsage: BufferUsage.STATIC_DRAW
    })
  }

  private createCommand(background: boolean, perspectiveCamera: boolean): any {
    const shaders = createSourceStarsShaders(
      background,
      perspectiveCamera,
      this.assets.combinedScattering
    )
    const sourceUniforms = background ? createSourceAtmosphereUniforms(this.assets) : {}
    const uniformMap: Record<string, () => unknown> = {}
    Object.entries(sourceUniforms).forEach(([name, value]) => {
      uniformMap[name] = () => (typeof value === 'function' ? value() : value)
    })
    Object.assign(uniformMap, {
      projectionMatrix: () =>
        this.options.camera?.frustum.projectionMatrix ??
        getCesiumStarCameraBindings(this.context).projection,
      modelViewMatrix: () => this.modelViewMatrix,
      viewMatrix: () =>
        this.options.camera?.viewMatrix ?? getCesiumStarCameraBindings(this.context).view,
      matrixWorld: () => this.matrixWorld,
      cameraPosition: () => this.cameraPosition,
      cameraFar: () =>
        this.options.camera?.frustum.far ?? getCesiumStarCameraBindings(this.context).far,
      worldToECEFMatrix: () => this.identity,
      altitudeCorrection: () => this.altitudeCorrection,
      pointSize: () => this.pointSize * this.pixelRatio(),
      magnitudeRange: () => this.magnitudeRange,
      intensity: () => this.intensity,
      sunDirection: () => this.sunDirection
    })
    const shaderProgram = this.resources.own(
      ShaderProgram.fromCache({
        context: this.context as any,
        vertexShaderSource: shaders.vertexShader,
        fragmentShaderSource: shaders.fragmentShader,
        attributeLocations: { position: 0, magnitude: 1, color: 2 }
      })
    )
    return new DrawCommand({
      vertexArray: this.vertexArray,
      primitiveType: PrimitiveType.POINTS,
      shaderProgram,
      renderState: RenderState.fromCache({
        depthTest: { enabled: this.options.depth === true, func: DepthFunction.LESS_OR_EQUAL },
        depthMask: this.options.depth === true
      }),
      uniformMap,
      owner: this
    })
  }

  private updateSourceUniforms(): void {
    if (this.date != null) {
      getSourceEciToEcefRotationMatrix(this.date, this.eciToEcef)
      Matrix4.fromRotationTranslation(this.eciToEcef, Cartesian3.ZERO, this.matrixWorld)
      Matrix4.multiplyByUniformScale(this.matrixWorld, this.scale, this.matrixWorld)
    }
    const camera = this.options.camera
    const frame = camera == null ? getCesiumStarCameraBindings(this.context) : undefined
    Matrix4.multiply(camera?.viewMatrix ?? frame!.view, this.matrixWorld, this.modelViewMatrix)
    Cartesian3.clone(camera?.positionWC ?? frame!.position, this.cameraPosition)
    const surface = Ellipsoid.WGS84.scaleToGeodeticSurface(
      this.cameraPosition,
      this.surfacePosition
    )
    if (surface == null || !this.correctAltitude) {
      Cartesian3.clone(Cartesian3.ZERO, this.altitudeCorrection)
      return
    }
    Ellipsoid.WGS84.geodeticSurfaceNormal(surface, this.surfaceNormal)
    Cartesian3.multiplyByScalar(this.surfaceNormal, 6360000, this.altitudeCorrection)
    Cartesian3.subtract(this.altitudeCorrection, surface, this.altitudeCorrection)
  }

  private pixelRatio(): number {
    if (this.options.pixelRatio != null) return this.options.pixelRatio()
    const canvas = this.options.canvas
    return canvas?.clientWidth
      ? this.context.drawingBufferWidth / canvas.clientWidth
      : getCesiumStarCameraBindings(this.context).pixelRatio
  }

  private ensureTarget(width: number, height: number): void {
    if (
      this.texture != null &&
      this.framebuffer != null &&
      this.width === width &&
      this.height === height
    )
      return
    this.releaseTarget()
    try {
      const texture = this.targetResources.own(
        new Texture({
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
      )
      const depthTexture = this.options.depth
        ? this.targetResources.own(
            new Texture({
              context: this.context as any,
              width,
              height,
              pixelFormat: PixelFormat.DEPTH_COMPONENT,
              pixelDatatype: PixelDatatype.UNSIGNED_INT,
              sampler: new Sampler({
                minificationFilter: TextureMinificationFilter.NEAREST,
                magnificationFilter: TextureMagnificationFilter.NEAREST
              })
            })
          )
        : undefined
      const framebuffer = this.targetResources.own(
        new Framebuffer({
          context: this.context as any,
          colorTextures: [texture],
          depthTexture,
          destroyAttachments: false
        })
      )
      this.commands.forEach((command) => {
        command.renderState = RenderState.fromCache({
          viewport: new BoundingRectangle(0, 0, width, height),
          depthTest: { enabled: this.options.depth === true, func: DepthFunction.LESS_OR_EQUAL },
          depthMask: this.options.depth === true
        })
      })
      this.texture = texture
      this.framebuffer = framebuffer
      this.width = width
      this.height = height
    } catch (error) {
      this.targetResources.rollback(error)
    }
  }

  private releaseTarget(): void {
    this.framebuffer = undefined
    this.texture = undefined
    this.clear.framebuffer = undefined
    this.commands.forEach((command) => {
      command.framebuffer = undefined
    })
    this.width = 0
    this.height = 0
    this.targetResources.destroy()
  }
}
