import {
  BlendingState,
  BoundingRectangle,
  Cartesian2,
  Cartesian3,
  Color,
  ComponentDatatype,
  Geometry,
  GeometryAttribute,
  Matrix3,
  Matrix4,
  PrimitiveType,
  Quaternion,
  TextureMagnificationFilter,
  TextureMinificationFilter,
  Transforms,
  type Viewer
} from 'cesium'
import { createSourceGizmoBoxPositions } from '../source-port/SourceGizmoGeometry'
import {
  applySourceQuaternion,
  composeSourceTransform,
  normalizeSourceVector,
  quaternionFromSourceRotationMatrix,
  rotateSourceQuaternionTowards,
  sourceLookAtRotation,
  sourceQuaternionAngleTo
} from '../source-port/SourceTransformMath'

import {
  BufferUsage,
  ClearCommand,
  DrawCommand,
  Pass,
  RenderState,
  Sampler,
  ShaderProgram,
  Texture,
  TextureWrap,
  VertexArray,
  getMaximumTextureFilterAnisotropy
} from '../bridge/cesium-1.133/privateExports'
import { resetCesiumCameraInput } from '../bridge/cesium-1.133/cameraInput'
import type { CesiumPrivateContext } from '../bridge/cesium-1.133/privateTypes'

const SOURCE_MARGIN = 80
const SOURCE_GROUP_SCALE = 40
const SOURCE_TURN_RATE = 2 * Math.PI
const SOURCE_AXIS_COLORS = ['#ff2060', '#20df80', '#2080ff'] as const
const SOURCE_LABELS = ['X', 'Y', 'Z'] as const
const SOURCE_FONT = '18px Inter var, Arial, sans-serif'

const AXIS_VERTEX_SHADER = /* glsl */ `
in vec3 position;
in vec3 color;
uniform mat3 u_gizmoRotation;
uniform vec2 u_viewportCss;
out vec3 v_color;

float sourceDepth(float z) {
  float viewZ = z - 200.0;
  return (-2.0 / 1999.9) * viewZ - (2000.1 / 1999.9);
}

void main() {
  vec3 pixelPosition = u_gizmoRotation * (position * 40.0);
  vec2 anchor = vec2(-u_viewportCss.x * 0.5 + 80.0, u_viewportCss.y * 0.5 - 80.0);
  vec2 sourcePosition = anchor + pixelPosition.xy;
  gl_Position = vec4(sourcePosition * 2.0 / u_viewportCss, sourceDepth(pixelPosition.z), 1.0);
  v_color = color;
}`

const AXIS_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
in vec3 v_color;
void main() {
  out_FragColor = vec4(v_color, 1.0);
}`

const HEAD_VERTEX_SHADER = /* glsl */ `
in vec2 position;
in vec2 st;
uniform mat3 u_gizmoRotation;
uniform vec3 u_direction;
uniform vec2 u_viewportCss;
uniform float u_size;
out vec2 v_st;

float sourceDepth(float z) {
  float viewZ = z - 200.0;
  return (-2.0 / 1999.9) * viewZ - (2000.1 / 1999.9);
}

void main() {
  vec3 center = u_gizmoRotation * (u_direction * 40.0);
  vec2 anchor = vec2(-u_viewportCss.x * 0.5 + 80.0, u_viewportCss.y * 0.5 - 80.0);
  vec2 sourcePosition = anchor + center.xy + position * u_size;
  gl_Position = vec4(sourcePosition * 2.0 / u_viewportCss, sourceDepth(center.z), 1.0);
  v_st = st;
}`

const HEAD_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D u_map;
uniform float u_opacity;
in vec2 v_st;

vec3 sourceLinearToOutput(vec3 value) {
  bvec3 cutoff = lessThanEqual(value, vec3(0.0031308));
  vec3 lower = value * 12.92;
  vec3 higher = 1.055 * pow(value, vec3(1.0 / 2.4)) - 0.055;
  return mix(higher, lower, cutoff);
}

void main() {
  vec4 texel = texture(u_map, v_st);
  texel.a *= u_opacity;
  if (texel.a < 0.3) discard;
  out_FragColor = vec4(sourceLinearToOutput(texel.rgb), texel.a);
}`

export type SourceGizmoFrame = 'ecef' | 'east-north-up' | 'north-up-east'

export interface SourceGizmoViewportOptions {
  frame: SourceGizmoFrame
  anchorPosition?: Cartesian3
  focusTarget: Cartesian3
  defaultUp: Cartesian3
  depth?: boolean
  /** Native Cesium navigation distance; omit to keep the source-origin radius. */
  getNavigationDistance?: () => number
}

export interface SourceGizmoViewportInstallation {
  setAnchor(anchorPosition: Cartesian3): void
  setFocusTarget(target: Cartesian3): void
  cancelAnimation(): void
  destroy(): void
}

interface SourceHead {
  direction: Cartesian3
  positive: boolean
  texture?: any
  command?: any
}

function createAxisGeometry(): Geometry {
  // Direct GizmoViewport Axis geometry: BoxGeometry(.8,.05,.05), translated
  // by (.4,0,0), then rotated exactly as the X/Y/Z source groups.
  const sourcePosition = createSourceGizmoBoxPositions()
  const positions: number[] = []
  const colors: number[] = []
  const parsedColors = SOURCE_AXIS_COLORS.map(value => Color.fromCssColorString(value))
  for (let axis = 0; axis < 3; axis += 1) {
    const color = parsedColors[axis]
    for (let index = 0; index < sourcePosition.length; index += 3) {
      const x = sourcePosition[index] + 0.4
      const y = sourcePosition[index + 1]
      const z = sourcePosition[index + 2]
      if (axis === 0) positions.push(x, y, z)
      else if (axis === 1) positions.push(-y, x, z)
      else positions.push(-z, y, x)
      colors.push(color.red, color.green, color.blue)
    }
  }
  return new Geometry({
    attributes: {
      position: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 3,
        values: new Float32Array(positions)
      }),
      color: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 3,
        values: new Float32Array(colors)
      })
    } as any,
    primitiveType: PrimitiveType.TRIANGLES
  })
}

function createHeadGeometry(): Geometry {
  return new Geometry({
    attributes: {
      position: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 2,
        values: new Float32Array([
          -0.5, -0.5,
          0.5, -0.5,
          0.5, 0.5,
          -0.5, 0.5
        ])
      }),
      st: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 2,
        values: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1])
      })
    } as any,
    indices: new Uint16Array([0, 1, 2, 0, 2, 3]),
    primitiveType: PrimitiveType.TRIANGLES
  })
}

function createAxisHeadCanvas(color: string, label?: string): HTMLCanvasElement {
  // Direct AxisHead CanvasTexture production from drei 10.7.7.
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context == null) throw new Error('[CesiumEffects] GizmoViewport 2D canvas unavailable')
  context.beginPath()
  context.arc(32, 32, 16, 0, 2 * Math.PI)
  context.closePath()
  context.fillStyle = color
  context.fill()
  if (label != null) {
    context.font = SOURCE_FONT
    context.textAlign = 'center'
    context.fillStyle = '#000'
    context.fillText(label, 32, 41)
  }
  return canvas
}

function sourceToWorldFrame(
  frame: SourceGizmoFrame,
  anchor: Cartesian3,
  result: Matrix4
): Matrix4 {
  if (frame === 'ecef') return Matrix4.clone(Matrix4.IDENTITY, result)
  if (frame === 'east-north-up') {
    return Transforms.eastNorthUpToFixedFrame(anchor, undefined, result)
  }
  const enu = Transforms.eastNorthUpToFixedFrame(anchor)
  return Matrix4.fromArray([
    enu[4], enu[5], enu[6], 0,
    enu[8], enu[9], enu[10], 0,
    enu[0], enu[1], enu[2], 0,
    anchor.x, anchor.y, anchor.z, 1
  ], 0, result)
}

class SourceGizmoViewportPrimitive {
  show = true
  private readonly canvas: HTMLCanvasElement
  private readonly sourceToWorld = new Matrix4()
  private readonly worldToSource = new Matrix4()
  private readonly gizmoRotation = new Matrix3()
  private readonly viewportCss = new Cartesian2(1, 1)
  private readonly sourceCameraMatrix = new Matrix4()
  private readonly sourceCameraQuaternion = Quaternion.clone(Quaternion.IDENTITY)
  private readonly gizmoQuaternion = Quaternion.clone(Quaternion.IDENTITY)
  private readonly q1 = Quaternion.clone(Quaternion.IDENTITY)
  private readonly q2 = Quaternion.clone(Quaternion.IDENTITY)
  private readonly sourceCameraPosition = new Cartesian3()
  private readonly sourceFocus = new Cartesian3()
  private readonly sourceDefaultUp = new Cartesian3()
  private readonly sourceRight = new Cartesian3()
  private readonly sourceUp = new Cartesian3()
  private readonly sourceBack = new Cartesian3()
  private readonly sourceTargetPosition = new Cartesian3()
  private readonly sourceWorldPosition = new Cartesian3()
  private readonly sourceWorldUp = new Cartesian3()
  private readonly sourceWorldDirection = new Cartesian3()
  private readonly scratchCesium = new Cartesian3()
  private readonly heads: SourceHead[]
  private anchor: Cartesian3
  private focusTarget: Cartesian3
  private axisVertexArray?: any
  private headVertexArray?: any
  private axisProgram?: any
  private headProgram?: any
  private axisCommand?: any
  private clearCommand?: any
  private context?: CesiumPrivateContext
  private activeHead = -1
  private animating = false
  private savedEnableInputs: boolean | undefined
  private radius = 0
  private lastTime = performance.now()
  private lastDrawingWidth = 0
  private lastDrawingHeight = 0
  private frameCount = 0
  private tweenCount = 0
  private lastTweenDirection?: [number, number, number]
  private destroyed = false

  constructor(
    private readonly viewer: Viewer,
    private readonly options: SourceGizmoViewportOptions
  ) {
    this.canvas = viewer.scene.canvas
    this.anchor = Cartesian3.clone(options.anchorPosition ?? Cartesian3.ZERO)
    this.focusTarget = Cartesian3.clone(options.focusTarget)
    Cartesian3.clone(options.defaultUp, this.sourceDefaultUp)
    this.heads = [
      { direction: new Cartesian3(1, 0, 0), positive: true },
      { direction: new Cartesian3(0, 1, 0), positive: true },
      { direction: new Cartesian3(0, 0, 1), positive: true },
      { direction: new Cartesian3(-1, 0, 0), positive: false },
      { direction: new Cartesian3(0, -1, 0), positive: false },
      { direction: new Cartesian3(0, 0, -1), positive: false }
    ]
    this.canvas.addEventListener('pointermove', this.handlePointerMove, true)
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave, true)
    this.canvas.addEventListener('pointerdown', this.handlePointerDown, true)
    this.updateFrame()
    this.publishDiagnostics('installed')
  }

  setAnchor(anchorPosition: Cartesian3): void {
    if (!Cartesian3.equals(anchorPosition, this.anchor)) this.cancelAnimation()
    Cartesian3.clone(anchorPosition, this.anchor)
    this.updateFrame()
  }

  setFocusTarget(target: Cartesian3): void {
    if (!Cartesian3.equals(target, this.focusTarget)) this.cancelAnimation()
    Cartesian3.clone(target, this.focusTarget)
    this.updateSourceFocus()
  }

  cancelAnimation(): void {
    this.animating = false
    if (this.savedEnableInputs != null && !this.viewer.isDestroyed()) {
      const controller = this.viewer.scene.screenSpaceCameraController
      if (!controller.enableInputs) {
        resetCesiumCameraInput(controller)
        controller.enableInputs = this.savedEnableInputs
      }
    }
    this.savedEnableInputs = undefined
    if (!this.destroyed) this.publishDiagnostics('rendering')
  }

  update(frameState: any): void {
    if (!this.show || this.destroyed || frameState.passes?.render === false) return
    this.context = frameState.context as CesiumPrivateContext
    this.frameCount += 1
    this.updateAnimation()
    this.updateCameraRotation()
    try {
      this.ensureResources(this.context)
    } catch (error) {
      this.publishDiagnostics(
        'error',
        error instanceof Error ? error.message : String(error)
      )
      throw error
    }
    this.updateRenderStates(this.context)
    if (this.clearCommand != null) frameState.commandList.push(this.clearCommand)
    frameState.commandList.push(this.axisCommand)
    for (const head of this.heads) frameState.commandList.push(head.command)
    if (this.frameCount === 1) this.publishDiagnostics('rendering')
  }

  isDestroyed(): boolean {
    return this.destroyed
  }

  destroy(): undefined {
    if (this.destroyed) return
    this.cancelAnimation()
    this.destroyed = true
    this.canvas.removeEventListener('pointermove', this.handlePointerMove, true)
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave, true)
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown, true)
    if (this.axisVertexArray != null && !this.axisVertexArray.isDestroyed()) this.axisVertexArray.destroy()
    if (this.headVertexArray != null && !this.headVertexArray.isDestroyed()) this.headVertexArray.destroy()
    if (this.axisProgram != null && !this.axisProgram.isDestroyed()) this.axisProgram.destroy()
    if (this.headProgram != null && !this.headProgram.isDestroyed()) this.headProgram.destroy()
    for (const head of this.heads) {
      if (head.texture != null && !head.texture.isDestroyed()) head.texture.destroy()
      head.texture = undefined
      head.command = undefined
    }
    this.axisVertexArray = undefined
    this.headVertexArray = undefined
    this.axisProgram = undefined
    this.headProgram = undefined
    this.axisCommand = undefined
    this.clearCommand = undefined
    this.canvas.removeAttribute('data-source-gizmo')
    this.canvas.closest('.geospatial-case')?.removeAttribute('data-source-gizmo')
    return undefined
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const next = this.pickHead(event)
    if (next === this.activeHead) return
    this.activeHead = next
    this.publishDiagnostics(next === -1 ? 'rendering' : 'hover')
    this.viewer.scene.requestRender()
  }

  private readonly handlePointerLeave = (): void => {
    if (this.activeHead === -1) return
    this.activeHead = -1
    this.publishDiagnostics('rendering')
    this.viewer.scene.requestRender()
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    const headIndex = this.pickHead(event)
    if (headIndex === -1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    this.beginTween(this.heads[headIndex].direction)
  }

  private pickHead(event: PointerEvent): number {
    this.updateCameraRotation()
    const bounds = this.canvas.getBoundingClientRect()
    const pointerX = event.clientX - bounds.left
    const pointerY = event.clientY - bounds.top
    let result = -1
    let nearestZ = -Infinity
    this.heads.forEach((head, index) => {
      const center = applySourceQuaternion(head.direction, this.gizmoQuaternion, this.scratchCesium)
      const size = (head.positive ? 1 : 0.75) * (index === this.activeHead ? 1.2 : 1) * SOURCE_GROUP_SCALE
      const centerX = SOURCE_MARGIN + center.x * SOURCE_GROUP_SCALE
      const centerY = SOURCE_MARGIN - center.y * SOURCE_GROUP_SCALE
      if (
        Math.abs(pointerX - centerX) <= size / 2 &&
        Math.abs(pointerY - centerY) <= size / 2 &&
        center.z > nearestZ
      ) {
        result = index
        nearestZ = center.z
      }
    })
    return result
  }

  private beginTween(direction: Cartesian3): void {
    this.syncSourceCamera()
    const controller = this.viewer.scene.screenSpaceCameraController
    if (this.savedEnableInputs == null) this.savedEnableInputs = controller.enableInputs
    resetCesiumCameraInput(controller)
    controller.enableInputs = false
    this.animating = true
    this.tweenCount += 1
    this.lastTweenDirection = [direction.x, direction.y, direction.z]
    this.radius = this.options.getNavigationDistance?.() ?? Cartesian3.magnitude(this.sourceCameraPosition)
    Quaternion.clone(this.sourceCameraQuaternion, this.q1)
    Cartesian3.multiplyByScalar(direction, this.radius, this.sourceTargetPosition)
    // Source dummy is a parentless Object3D, not a camera: its lookAt swaps
    // eye/target and has zero translation. Keep that exact positive-Z basis.
    sourceLookAtRotation(this.sourceTargetPosition, Cartesian3.ZERO, this.sourceDefaultUp, this.sourceCameraMatrix)
    quaternionFromSourceRotationMatrix(this.sourceCameraMatrix, this.q2)
    this.lastTime = performance.now()
    this.publishDiagnostics('animating')
    this.viewer.scene.requestRender()
  }

  private updateAnimation(): void {
    const now = performance.now()
    const delta = (now - this.lastTime) / 1000
    this.lastTime = now
    if (!this.animating) return
    if (sourceQuaternionAngleTo(this.q1, this.q2) < 0.01) {
      this.cancelAnimation()
      return
    }
    rotateSourceQuaternionTowards(this.q1, this.q2, delta * SOURCE_TURN_RATE, this.q1)
    applySourceQuaternion(Cartesian3.UNIT_Z, this.q1, this.sourceWorldPosition)
    Cartesian3.multiplyByScalar(this.sourceWorldPosition, this.radius, this.sourceWorldPosition)
    Cartesian3.add(this.sourceWorldPosition, this.sourceFocus, this.sourceWorldPosition)
    applySourceQuaternion(Cartesian3.UNIT_Y, this.q1, this.sourceWorldUp)
    normalizeSourceVector(this.sourceWorldUp, this.sourceWorldUp)
    Cartesian3.fromElements(0, 0, -1, this.sourceWorldDirection)
    applySourceQuaternion(this.sourceWorldDirection, this.q1, this.sourceWorldDirection)
    normalizeSourceVector(this.sourceWorldDirection, this.sourceWorldDirection)
    const destination = Matrix4.multiplyByPoint(
      this.sourceToWorld,
      new Cartesian3(
        this.sourceWorldPosition.x,
        this.sourceWorldPosition.y,
        this.sourceWorldPosition.z
      ),
      new Cartesian3()
    )
    const direction = Cartesian3.normalize(
      Matrix4.multiplyByPointAsVector(
        this.sourceToWorld,
        new Cartesian3(
          this.sourceWorldDirection.x,
          this.sourceWorldDirection.y,
          this.sourceWorldDirection.z
        ),
        new Cartesian3()
      ),
      new Cartesian3()
    )
    const up = Cartesian3.normalize(
      Matrix4.multiplyByPointAsVector(
        this.sourceToWorld,
        new Cartesian3(this.sourceWorldUp.x, this.sourceWorldUp.y, this.sourceWorldUp.z),
        new Cartesian3()
      ),
      new Cartesian3()
    )
    // Keep the source quaternion basis, including polar views. setView would
    // convert it to HPR again; public camera vectors are in the current reference frame.
    const camera = this.viewer.camera
    const inverseTransform = camera.inverseTransform
    Matrix4.multiplyByPoint(inverseTransform, destination, camera.position)
    Matrix4.multiplyByPointAsVector(inverseTransform, direction, camera.direction)
    Matrix4.multiplyByPointAsVector(inverseTransform, up, camera.up)
    Cartesian3.normalize(Cartesian3.cross(camera.direction, camera.up, camera.right), camera.right)
    this.viewer.scene.requestRender()
  }

  private updateFrame(): void {
    sourceToWorldFrame(this.options.frame, this.anchor, this.sourceToWorld)
    Matrix4.inverseTransformation(this.sourceToWorld, this.worldToSource)
    this.updateSourceFocus()
  }

  private updateSourceFocus(): void {
    const source = Matrix4.multiplyByPoint(
      this.worldToSource,
      this.focusTarget,
      this.scratchCesium
    )
    Cartesian3.clone(source, this.sourceFocus)
  }

  private syncSourceCamera(): void {
    const camera = this.viewer.camera
    const position = Matrix4.multiplyByPoint(
      this.worldToSource,
      camera.positionWC,
      this.scratchCesium
    )
    Cartesian3.clone(position, this.sourceCameraPosition)
    const right = Matrix4.multiplyByPointAsVector(
      this.worldToSource,
      camera.rightWC,
      this.scratchCesium
    )
    normalizeSourceVector(right, this.sourceRight)
    const up = Matrix4.multiplyByPointAsVector(
      this.worldToSource,
      camera.upWC,
      this.scratchCesium
    )
    normalizeSourceVector(up, this.sourceUp)
    Cartesian3.negate(camera.directionWC, this.scratchCesium)
    const back = Matrix4.multiplyByPointAsVector(
      this.worldToSource,
      this.scratchCesium,
      this.scratchCesium
    )
    normalizeSourceVector(back, this.sourceBack)
    Matrix4.fromArray([
      this.sourceRight.x, this.sourceRight.y, this.sourceRight.z, 0,
      this.sourceUp.x, this.sourceUp.y, this.sourceUp.z, 0,
      this.sourceBack.x, this.sourceBack.y, this.sourceBack.z, 0,
      0, 0, 0, 1
    ], 0, this.sourceCameraMatrix)
    quaternionFromSourceRotationMatrix(this.sourceCameraMatrix, this.sourceCameraQuaternion)
  }

  private updateCameraRotation(): void {
    this.syncSourceCamera()
    Quaternion.conjugate(this.sourceCameraQuaternion, this.gizmoQuaternion)
    composeSourceTransform(Cartesian3.ZERO, this.gizmoQuaternion, Cartesian3.ONE, this.sourceCameraMatrix)
    Matrix4.getMatrix3(this.sourceCameraMatrix, this.gizmoRotation)
    this.viewportCss.x = Math.max(1, this.canvas.clientWidth)
    this.viewportCss.y = Math.max(1, this.canvas.clientHeight)
  }

  private ensureResources(context: CesiumPrivateContext): void {
    if (this.axisCommand != null) return
    this.axisVertexArray = VertexArray.fromGeometry({
      context: context as any,
      geometry: createAxisGeometry(),
      attributeLocations: { position: 0, color: 1 },
      bufferUsage: BufferUsage.STATIC_DRAW
    })
    this.headVertexArray = VertexArray.fromGeometry({
      context: context as any,
      geometry: createHeadGeometry(),
      attributeLocations: { position: 0, st: 1 },
      bufferUsage: BufferUsage.STATIC_DRAW
    })
    this.axisProgram = ShaderProgram.fromCache({
      context: context as any,
      vertexShaderSource: AXIS_VERTEX_SHADER,
      fragmentShaderSource: AXIS_FRAGMENT_SHADER,
      attributeLocations: { position: 0, color: 1 }
    })
    this.headProgram = ShaderProgram.fromCache({
      context: context as any,
      vertexShaderSource: HEAD_VERTEX_SHADER,
      fragmentShaderSource: HEAD_FRAGMENT_SHADER,
      attributeLocations: { position: 0, st: 1 }
    })
    const depthEnabled = this.options.depth !== false
    this.axisCommand = new DrawCommand({
      owner: this,
      vertexArray: this.axisVertexArray,
      primitiveType: PrimitiveType.TRIANGLES,
      shaderProgram: this.axisProgram,
      renderState: RenderState.fromCache({
        depthTest: { enabled: depthEnabled },
        depthMask: depthEnabled
      }),
      uniformMap: {
        u_gizmoRotation: () => this.gizmoRotation,
        u_viewportCss: () => this.viewportCss
      },
      pass: Pass.OVERLAY
    })
    const maximumAnisotropy = getMaximumTextureFilterAnisotropy()
    this.heads.forEach((head, index) => {
      const axis = index % 3
      const canvas = createAxisHeadCanvas(
        SOURCE_AXIS_COLORS[axis],
        head.positive ? SOURCE_LABELS[axis] : undefined
      )
      head.texture = new Texture({
        context: context as any,
        source: canvas,
        sampler: new Sampler({
          wrapS: TextureWrap.CLAMP_TO_EDGE,
          wrapT: TextureWrap.CLAMP_TO_EDGE,
          minificationFilter: TextureMinificationFilter.LINEAR_MIPMAP_LINEAR,
          magnificationFilter: TextureMagnificationFilter.LINEAR,
          maximumAnisotropy
        })
      })
      head.texture.generateMipmap()
      head.command = new DrawCommand({
        owner: this,
        vertexArray: this.headVertexArray,
        primitiveType: PrimitiveType.TRIANGLES,
        shaderProgram: this.headProgram,
        renderState: RenderState.fromCache({
          depthTest: { enabled: depthEnabled },
          depthMask: depthEnabled,
          blending: BlendingState.ALPHA_BLEND
        }),
        uniformMap: {
          u_gizmoRotation: () => this.gizmoRotation,
          u_direction: () => head.direction,
          u_viewportCss: () => this.viewportCss,
          u_size: () =>
            (head.positive ? 1 : 0.75) *
            (this.activeHead === index ? 1.2 : 1) *
            SOURCE_GROUP_SCALE,
          u_map: () => head.texture,
          u_opacity: () => head.positive ? 1 : 0.75
        },
        pass: Pass.OVERLAY
      })
    })
  }

  private updateRenderStates(context: CesiumPrivateContext): void {
    const width = context.drawingBufferWidth
    const height = context.drawingBufferHeight
    if (width === this.lastDrawingWidth && height === this.lastDrawingHeight) return
    this.lastDrawingWidth = width
    this.lastDrawingHeight = height
    if (this.options.depth === false) return
    const pixelRatioX = width / Math.max(1, this.canvas.clientWidth)
    const pixelRatioY = height / Math.max(1, this.canvas.clientHeight)
    const regionWidth = Math.min(width, Math.ceil(160 * pixelRatioX))
    const regionHeight = Math.min(height, Math.ceil(160 * pixelRatioY))
    this.clearCommand = new ClearCommand({
      owner: this,
      depth: 1,
      renderState: RenderState.fromCache({
        scissorTest: {
          enabled: true,
          rectangle: new BoundingRectangle(
            0,
            Math.max(0, height - regionHeight),
            regionWidth,
            regionHeight
          )
        },
        depthMask: true
      }),
      pass: Pass.OVERLAY
    })
  }

  private publishDiagnostics(state: string, error?: string): void {
    const value = JSON.stringify({
      state,
      frame: this.frameCount,
      activeHead: this.activeHead,
      animating: this.animating,
      commandCount: this.axisCommand == null ? 0 : 7,
      tweenCount: this.tweenCount,
      lastTweenDirection: this.lastTweenDirection,
      radius: this.radius,
      focusDistance: Cartesian3.distance(this.viewer.camera.positionWC, this.focusTarget),
      error
    })
    this.canvas.setAttribute('data-source-gizmo', value)
    this.canvas.closest('.geospatial-case')?.setAttribute('data-source-gizmo', value)
  }
}

/**
 * GizmoHelper/GizmoViewport paths ported from drei 10.7.7. Cesium owns the
 * math carriers, native camera, persistent GPU resources and OVERLAY schedule.
 */
export function installSourceGizmoViewport(
  viewer: Viewer,
  options: SourceGizmoViewportOptions
): SourceGizmoViewportInstallation {
  const primitive = new SourceGizmoViewportPrimitive(viewer, options)
  viewer.scene.primitives.add(primitive as any)
  return {
    setAnchor(anchorPosition: Cartesian3): void {
      primitive.setAnchor(anchorPosition)
    },
    setFocusTarget(target: Cartesian3): void {
      primitive.setFocusTarget(target)
    },
    cancelAnimation(): void {
      primitive.cancelAnimation()
    },
    destroy(): void {
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(primitive as any)
    }
  }
}
