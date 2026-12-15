import {
  BoundingRectangle,
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  CullFace,
  Ellipsoid,
  Matrix3,
  Matrix4,
  Quaternion,
  Transforms,
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  ClearCommand,
  DrawCommand,
  Framebuffer,
  Pass,
  RenderState,
  Sampler,
  Texture,
  TextureWrap,
  configureDepthTextureComparison,
  getCesiumContext,
  getCesiumRenderView,
  getCesiumUniformState,
  isSourceDirectionalShadowCaster,
  updateCesiumSourceOrthographicCamera,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumScenePrivate,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import {
  composeSourceTransform,
  normalizeSourceVector,
  quaternionFromSourceRotationMatrix,
  sourceLookAtRotation
} from '../source-port/SourceTransformMath'

const MAP_SIZE = 2048
const SHADOW_NEAR = 0
const SHADOW_FAR = 600

export interface SourceDirectionalShadowOptions {
  distance: number
  extent: number
  normalBias: number
  /** Vanilla uses identity ECEF world; the rebased Stories use North-Up-East. */
  worldFrame?: 'nue' | 'ecef'
  far?: number
}

interface DerivedRecord {
  sourceShaderId: number
  sourceRenderState: object
  command: any
}

function linearSampler(): any {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

/**
 * Cesium draw-command carrier for the single Three r184 DirectionalLightShadow
 * used by Atmosphere-LightingMask, WorldOriginRebasing and Vanilla. It replays
 * only owners registered by the matching source Story into its fixed
 * orthographic depth map.
 */
export class SourceDirectionalShadowPass {
  readonly mapSize = new Cartesian2(MAP_SIZE, MAP_SIZE)
  readonly shadowMatrix = new Matrix4()
  readonly normalBias: number

  private readonly context: CesiumPrivateContext
  private readonly origin: Cartesian3
  private readonly derived = new WeakMap<object, DerivedRecord>()
  private readonly clear = new ClearCommand({ color: Color.WHITE, depth: 1 })
  private readonly viewport = new BoundingRectangle(0, 0, MAP_SIZE, MAP_SIZE)
  private readonly lightPosition = new Cartesian3()
  private readonly lightCartographic = new Cartographic()
  private readonly lightDirection = new Cartesian3()
  private readonly lightUp = new Cartesian3()
  private readonly lightRight = new Cartesian3()
  private readonly worldToEcef = new Matrix4()
  private readonly ecefToSourceRotation = new Matrix3()
  private readonly sourceEye = new Cartesian3()
  private readonly sourceTarget = new Cartesian3()
  private readonly sourceDirection = new Cartesian3()
  private readonly sourceCameraRotation = new Matrix4()
  private readonly sourceCameraQuaternion = new Quaternion()
  private readonly sourceCameraMatrix = new Matrix4()
  private readonly lightView = new Matrix4()
  private readonly inverseLightView = new Matrix4()
  private readonly lightProjection = new Matrix4()
  private readonly viewProjection = new Matrix4()
  private readonly textureBias = Matrix4.fromRowMajorArray([
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  ])
  private readonly lightFrustum: any
  private readonly lightCamera: any
  private color?: CesiumTexture
  private depth?: CesiumTexture
  private framebuffer?: CesiumFramebuffer
  private destroyed = false

  constructor(
    private readonly scene: CesiumScenePrivate,
    origin: Cartesian3,
    private readonly options: SourceDirectionalShadowOptions
  ) {
    this.context = getCesiumContext(scene)
    this.origin = Cartesian3.clone(origin)
    this.normalBias = options.normalBias
    this.updateSourceWorldFrame()
    Matrix4.computeOrthographicOffCenter(
      -options.extent,
      options.extent,
      -options.extent,
      options.extent,
      SHADOW_NEAR,
      options.far ?? SHADOW_FAR,
      this.lightProjection
    )
    this.lightFrustum = {
      left: -options.extent,
      right: options.extent,
      bottom: -options.extent,
      top: options.extent,
      near: SHADOW_NEAR,
      far: options.far ?? SHADOW_FAR,
      projectionMatrix: this.lightProjection
    }
    this.lightCamera = {
      positionWC: this.lightPosition,
      directionWC: this.lightDirection,
      rightWC: this.lightRight,
      upWC: this.lightUp,
      positionCartographic: this.lightCartographic,
      viewMatrix: this.lightView,
      inverseViewMatrix: this.inverseLightView,
      frustum: this.lightFrustum
    }
  }

  execute(sunDirection: Cartesian3): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source directional shadow destroyed')
    this.ensureFramebuffer()
    this.updateLightCamera(sunDirection)

    const view = getCesiumRenderView(this.scene)
    const uniformState = getCesiumUniformState(this.context)
    const previousPass = uniformState._pass
    const passState = {
      ...view.passState,
      framebuffer: this.framebuffer,
      viewport: this.viewport
    }
    try {
      updateCesiumSourceOrthographicCamera(uniformState, this.lightCamera)
      uniformState.updatePass(Pass.OPAQUE)
      this.clear.framebuffer = this.framebuffer
      this.clear.execute(this.context as any, passState)
      this.clear.framebuffer = undefined

      for (const commandsForFrustum of view.frustumCommandsList as any[]) {
        const commands = commandsForFrustum.commands[Pass.OPAQUE] as any[]
        const count = commandsForFrustum.indices[Pass.OPAQUE] as number
        for (let index = 0; index < count; index += 1) {
          const command = commands[index]
          if (!isSourceDirectionalShadowCaster(command.owner)) continue
          this.getDerivedCommand(command).execute(this.context as any, passState)
        }
      }
    } finally {
      this.clear.framebuffer = undefined
      uniformState.updateCamera(this.scene.camera)
      uniformState.updatePass(previousPass)
    }
    return this.depth!
  }

  setOrigin(origin: Cartesian3): void {
    Cartesian3.clone(origin, this.origin)
    this.updateSourceWorldFrame()
  }

  get texture(): CesiumTexture | undefined {
    return this.depth
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    if (this.framebuffer != null && !this.framebuffer.isDestroyed()) this.framebuffer.destroy()
    if (this.color != null && !this.color.isDestroyed()) this.color.destroy()
    if (this.depth != null && !this.depth.isDestroyed()) this.depth.destroy()
    this.framebuffer = undefined
    this.color = undefined
    this.depth = undefined
  }

  private updateLightCamera(sunDirection: Cartesian3): void {
    // SunDirectionalLight.update transforms and normalizes in source world.
    Matrix3.multiplyByVector(this.ecefToSourceRotation, sunDirection, this.sourceDirection)
    normalizeSourceVector(this.sourceDirection, this.sourceDirection)
    Cartesian3.multiplyByScalar(this.sourceDirection, this.options.distance, this.sourceEye)
    Cartesian3.add(this.sourceEye, this.sourceTarget, this.sourceEye)
    // LightShadow.camera has its own default Y-up; never copy the observer up.
    sourceLookAtRotation(this.sourceEye, this.sourceTarget, Cartesian3.UNIT_Y, this.sourceCameraRotation)
    quaternionFromSourceRotationMatrix(this.sourceCameraRotation, this.sourceCameraQuaternion)
    composeSourceTransform(this.sourceEye, this.sourceCameraQuaternion, Cartesian3.ONE, this.sourceCameraMatrix)
    Matrix4.multiply(this.worldToEcef, this.sourceCameraMatrix, this.inverseLightView)
    Matrix4.getTranslation(this.inverseLightView, this.lightPosition)
    Ellipsoid.WGS84.cartesianToCartographic(this.lightPosition, this.lightCartographic)
    Cartesian3.fromElements(this.inverseLightView[0], this.inverseLightView[1], this.inverseLightView[2], this.lightRight)
    Cartesian3.fromElements(this.inverseLightView[4], this.inverseLightView[5], this.inverseLightView[6], this.lightUp)
    Cartesian3.fromElements(-this.inverseLightView[8], -this.inverseLightView[9], -this.inverseLightView[10], this.lightDirection)
    Matrix4.inverseTransformation(this.inverseLightView, this.lightView)
    Matrix4.multiply(this.lightProjection, this.lightView, this.viewProjection)
    Matrix4.multiply(this.textureBias, this.viewProjection, this.shadowMatrix)
  }

  private updateSourceWorldFrame(): void {
    if (this.options.worldFrame === 'ecef') {
      Matrix4.clone(Matrix4.IDENTITY, this.worldToEcef)
      Cartesian3.clone(this.origin, this.sourceTarget)
    } else {
      const enu = Transforms.eastNorthUpToFixedFrame(this.origin)
      Matrix4.fromRowMajorArray([
        enu[4], enu[8], enu[0], enu[12],
        enu[5], enu[9], enu[1], enu[13],
        enu[6], enu[10], enu[2], enu[14],
        0, 0, 0, 1
      ], this.worldToEcef)
      Cartesian3.clone(Cartesian3.ZERO, this.sourceTarget)
    }
    Matrix3.transpose(
      Matrix4.getMatrix3(this.worldToEcef, this.ecefToSourceRotation),
      this.ecefToSourceRotation
    )
  }

  private getDerivedCommand(command: any): any {
    const shaderProgram = command.shaderProgram
    const cached = this.derived.get(command)
    if (cached != null && cached.sourceShaderId === shaderProgram.id && cached.sourceRenderState === command.renderState) {
      const shadowState = cached.command.renderState
      DrawCommand.shallowClone(command, cached.command)
      cached.command.renderState = shadowState
      cached.command.framebuffer = this.framebuffer
      return cached.command
    }

    const state = RenderState.getState(command.renderState)
    state.viewport = this.viewport
    state.scissorTest = { enabled: false }
    state.depthTest = { ...state.depthTest, enabled: true }
    state.depthMask = true
    state.blending = { enabled: false }
    state.colorMask = { red: false, green: false, blue: false, alpha: false }
    state.polygonOffset = { enabled: false }
    if (state.cull?.enabled === true) {
      // Source shadowSide defaults exchange FrontSide and BackSide; DoubleSide
      // remains unculled. Explicit custom shadowSide still needs an adapter.
      state.cull = { enabled: true, face: state.cull.face === CullFace.BACK ? CullFace.FRONT : CullFace.BACK }
    }

    const derivedCommand = DrawCommand.shallowClone(command)
    derivedCommand.renderState = RenderState.fromCache(state)
    derivedCommand.framebuffer = this.framebuffer
    const record = { sourceShaderId: shaderProgram.id, sourceRenderState: command.renderState, command: derivedCommand }
    this.derived.set(command, record)
    return derivedCommand
  }

  private ensureFramebuffer(): void {
    if (this.framebuffer != null) return
    this.color = new Texture({
      context: this.context as any,
      width: MAP_SIZE,
      height: MAP_SIZE,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE
    })
    this.depth = new Texture({
      context: this.context as any,
      width: MAP_SIZE,
      height: MAP_SIZE,
      pixelFormat: PixelFormat.DEPTH_COMPONENT,
      pixelDatatype: PixelDatatype.UNSIGNED_INT,
      sampler: linearSampler()
    })
    configureDepthTextureComparison(this.context, this.depth)
    this.framebuffer = new Framebuffer({
      context: this.context as any,
      colorTextures: [this.color],
      depthTexture: this.depth,
      destroyAttachments: false
    })
  }
}
