import {
  BoundingRectangle,
  BoxGeometry,
  Cartesian3,
  Color,
  CullFace,
  DepthFunction,
  Matrix4,
  PixelDatatype,
  PrimitiveType,
  VertexFormat
} from 'cesium'
import type { Scene } from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import {
  BufferUsage,
  ClearCommand,
  DrawCommand,
  RenderState,
  ShaderProgram,
  SourceComposerTarget,
  VertexArray,
  type CesiumPrivateContext,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import {
  SOURCE_VOLUMETRIC_SHAPE_FRAGMENT_SHADER,
  SOURCE_VOLUMETRIC_SHAPE_VERTEX_SHADER
} from '../source-port/SourceVolumetricShapeShaders'

export interface SourceVolumetricShapeParameters {
  target: 'shape' | 'shapeDetail'
  threshold: number
  opacity: number
  range: number
  steps: number
  scale: number
}

/** Cesium DrawCommand carrier for the pinned VolumetricShape Story. */
export class SourceVolumetricShapePass {
  readonly parameters: SourceVolumetricShapeParameters = {
    target: 'shape',
    threshold: 0.5,
    opacity: 0.25,
    range: 0.25,
    steps: 100,
    scale: 1
  }

  private readonly context: CesiumPrivateContext
  private readonly scene: Scene
  private readonly assets: AssetStore
  private readonly modelMatrix = Matrix4.clone(Matrix4.IDENTITY)
  private readonly modelViewMatrix = new Matrix4()
  // three r184 Color(0x808080) converted from sRGB into Linear-sRGB.
  private readonly base = Cartesian3.fromElements(
    0.21586050010324417,
    0.21586050010324417,
    0.21586050010324417
  )
  private readonly clear = new ClearCommand({ color: Color.TRANSPARENT, depth: 1 })
  private readonly vertexArray: any
  private readonly shaderProgram: any
  private target?: SourceComposerTarget
  private command?: any
  private width = 0
  private height = 0
  private frame = 0
  private destroyed = false

  constructor(context: CesiumPrivateContext, scene: Scene, assets: AssetStore) {
    this.context = context
    this.scene = scene
    this.assets = assets
    const geometry = BoxGeometry.createGeometry(
      BoxGeometry.fromDimensions({
        dimensions: Cartesian3.fromElements(1, 1, 1),
        vertexFormat: VertexFormat.POSITION_ONLY
      })
    )!
    this.vertexArray = VertexArray.fromGeometry({
      context: context as any,
      geometry,
      attributeLocations: { position: 0 },
      bufferUsage: BufferUsage.STATIC_DRAW
    })
    this.shaderProgram = ShaderProgram.fromCache({
      context: context as any,
      vertexShaderSource: SOURCE_VOLUMETRIC_SHAPE_VERTEX_SHADER,
      fragmentShaderSource: SOURCE_VOLUMETRIC_SHAPE_FRAGMENT_SHADER,
      attributeLocations: { position: 0 }
    })
  }

  execute(width: number, height: number): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] volumetric shape pass destroyed')
    this.ensureTarget(width, height)
    this.frame += 1
    Matrix4.multiply(this.scene.camera.viewMatrix, this.modelMatrix, this.modelViewMatrix)
    this.clear.framebuffer = this.target!.framebuffer
    this.clear.execute(this.context as any)
    this.command!.framebuffer = this.target!.framebuffer
    this.command!.execute(this.context as any)
    this.target!.resolve()
    return this.target!.texture
  }

  get sampling() { return this.target?.sampling }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const target = this.target
    this.target = undefined
    this.command = undefined
    const failures: unknown[] = []
    for (const release of [() => target?.destroy(),
      () => { if (!this.vertexArray.isDestroyed()) this.vertexArray.destroy() },
      () => { if (!this.shaderProgram.isDestroyed()) this.shaderProgram.destroy() }]) {
      try { release() } catch (error) { failures.push(error) }
    }
    if (failures.length > 0) throw failures[0]
  }

  private ensureTarget(width: number, height: number): void {
    if (this.target != null && this.width === width && this.height === height) return
    const previous = this.target
    this.target = undefined
    previous?.destroy()
    // Source Fiber Canvas antialias=true: 4 samples and 24 depth bits on the
    // verified browser backend. Keep its RGBA8 values, no HDR or FXAA substitute.
    this.target = new SourceComposerTarget(this.context, width, height, 4, PixelDatatype.UNSIGNED_BYTE)
    this.width = width
    this.height = height
    this.command = new DrawCommand({
      vertexArray: this.vertexArray,
      primitiveType: PrimitiveType.TRIANGLES,
      shaderProgram: this.shaderProgram,
      framebuffer: this.target.framebuffer,
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height),
        depthTest: { enabled: true, func: DepthFunction.LESS_OR_EQUAL },
        depthMask: true,
        cull: { enabled: true, face: CullFace.BACK }
      }),
      uniformMap: {
        modelMatrix: () => this.modelMatrix,
        modelViewMatrix: () => this.modelViewMatrix,
        projectionMatrix: () => (this.scene.camera.frustum as any).projectionMatrix,
        cameraPosition: () => this.scene.camera.positionWC,
        shape: () =>
          this.assets.get(
            this.parameters.target === 'shape' ? 'cloud-shape' : 'cloud-shape-detail'
          ),
        detail: () => this.assets.get('cloud-shape-detail'),
        base: () => this.base,
        threshold: () => this.parameters.threshold,
        opacity: () => this.parameters.opacity,
        range: () => this.parameters.range,
        steps: () => this.parameters.steps,
        frame: () => this.frame,
        scale: () => this.parameters.scale
      },
      owner: this
    })
  }
}
