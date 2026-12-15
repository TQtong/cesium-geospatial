import {
  BoundingRectangle,
  Color,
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
  ShaderSource,
  Texture,
  TextureWrap,
  getCesiumContext,
  getCesiumFrameState,
  getCesiumOpaqueFrustumNearOffset,
  getCesiumRenderView,
  getCesiumShaderCache,
  getCesiumUniformState,
  isCesiumHdr,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumScenePrivate,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import { createSourceLightingMaskShader } from '../source-port/SourceLightingMaskShaders'
import { isLightingMaskCommand } from './LightingMaskSelection'

interface DerivedRecord {
  sourceShaderId: number
  sourceRenderState: object
  command: any
}

interface DistanceTarget {
  color: CesiumTexture
  depth: CesiumTexture
  framebuffer: CesiumFramebuffer
}

const MODEL_DISTANCE_OUTPUT = /* glsl */ `
out_FragColor = vec4(length(attributes.positionEC), 0.0, 0.0, 1.0);
`

const GLOBE_DISTANCE_OUTPUT = /* glsl */ `
out_FragColor = vec4(length(v_positionEC), 0.0, 0.0, 1.0);
`

function nearestSampler(): any {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.NEAREST,
    magnificationFilter: TextureMagnificationFilter.NEAREST
  })
}

function adaptDistanceFragmentShader(shaderProgram: any): any | undefined {
  const original = shaderProgram.fragmentShaderSource
  const sources = original.sources.slice() as string[]
  let adapted = false
  for (let i = 0; i < sources.length; i += 1) {
    const source = sources[i]
    if (
      source.includes('ProcessedAttributes attributes') &&
      source.includes('out_FragColor = color;')
    ) {
      sources[i] = source.replace(
        /out_FragColor\s*=\s*color\s*;(?=\s*})/,
        MODEL_DISTANCE_OUTPUT
      )
      adapted = sources[i] !== source
      break
    }
    if (source.includes('v_positionEC') && source.includes('out_FragColor =  finalColor;')) {
      sources[i] = source.replace(
        /out_FragColor\s*=\s*finalColor\s*;(?=\s*})/,
        GLOBE_DISTANCE_OUTPUT
      )
      adapted = sources[i] !== source
      break
    }
  }
  if (!adapted) return undefined
  return new ShaderSource({
    defines: original.defines?.slice() ?? [],
    sources
  })
}

/**
 * Cesium PVS adapter for the source LightingMaskPass double-depth topology.
 * Both images store continuous eye distance with zero for empty background.
 * The source mask clears white each frame and writes black for keep, including
 * the original inverted/max-depth ordering. Geometry replay is a separate contract.
 */
export class PvsLightingMaskPass {
  readonly unsupportedCommands: string[] = []

  private readonly scene: CesiumScenePrivate
  private readonly context: CesiumPrivateContext
  private readonly derived = new WeakMap<object, DerivedRecord>()
  private readonly fullClear = new ClearCommand({ color: Color.BLACK, depth: 1 })
  private readonly depthClear = new ClearCommand({ depth: 1 })
  private readonly maskPass: FullscreenPass
  private sceneTarget?: DistanceTarget
  private selectionTarget?: DistanceTarget
  private width = 0
  private height = 0
  private inverted = false
  private destroyed = false

  constructor(scene: CesiumScenePrivate) {
    this.scene = scene
    this.context = getCesiumContext(scene)
    this.maskPass = new FullscreenPass({
      name: 'lighting-mask',
      fragmentShader: createSourceLightingMaskShader(false),
      pixelFormat: PixelFormat.RED,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      clearColor: Color.WHITE,
      uniforms: {
        depthBuffer0: () => this.sceneTarget?.color,
        depthBuffer1: () => this.selectionTarget?.color,
        cameraNearFar: () => getCesiumUniformState(this.context).entireFrustum
      }
    })
  }

  execute(inverted = false): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] LightingMaskPass destroyed')
    this.ensureTargets()
    if (this.inverted !== inverted) {
      this.inverted = inverted
      this.maskPass.setFragmentShader(createSourceLightingMaskShader(inverted))
    }
    this.renderDistances(this.sceneTarget!, false)
    this.renderDistances(this.selectionTarget!, true)
    return this.maskPass.execute(this.context, this.width, this.height)
  }

  get texture(): CesiumTexture | undefined {
    return this.maskPass.outputTexture
  }

  get sceneDistanceTexture(): CesiumTexture | undefined {
    return this.sceneTarget?.color
  }

  get selectionDistanceTexture(): CesiumTexture | undefined {
    return this.selectionTarget?.color
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.maskPass.destroy()
    this.releaseTargets()
    this.unsupportedCommands.length = 0
  }

  private renderDistances(target: DistanceTarget, selectionOnly: boolean): void {
    const view = getCesiumRenderView(this.scene)
    const frameState = getCesiumFrameState(this.scene)
    const camera = this.scene.camera as any
    const uniformState = getCesiumUniformState(this.context)
    const previousPass = uniformState._pass
    const frustum = camera.frustum.clone()
    const passState = {
      ...view.passState,
      framebuffer: target.framebuffer,
      viewport: new BoundingRectangle(0, 0, this.width, this.height)
    }

    try {
      this.fullClear.framebuffer = target.framebuffer
      this.fullClear.execute(this.context as any, passState)
      this.fullClear.framebuffer = undefined

      const lists = view.frustumCommandsList as any[]
      for (let iteration = 0; iteration < lists.length; iteration += 1) {
        const index = lists.length - iteration - 1
        const commandsForFrustum = lists[index]
        frustum.near =
          index !== 0
            ? commandsForFrustum.near * getCesiumOpaqueFrustumNearOffset(this.scene)
            : commandsForFrustum.near
        frustum.far = commandsForFrustum.far
        uniformState.updateFrustum(frustum)
        if (iteration > 0) {
          this.depthClear.framebuffer = target.framebuffer
          this.depthClear.execute(this.context as any, passState)
          this.depthClear.framebuffer = undefined
        }
        this.executePass(commandsForFrustum, Pass.GLOBE, passState, frameState, selectionOnly)
        this.executePass(commandsForFrustum, Pass.CESIUM_3D_TILE, passState, frameState, selectionOnly)
        this.executePass(commandsForFrustum, Pass.OPAQUE, passState, frameState, selectionOnly)
        this.executePass(commandsForFrustum, Pass.TRANSLUCENT, passState, frameState, selectionOnly)
      }
    } finally {
      this.fullClear.framebuffer = undefined
      this.depthClear.framebuffer = undefined
      try {
        uniformState.updateFrustum(camera.frustum)
      } finally {
        uniformState.updatePass(previousPass)
      }
    }
  }

  private executePass(
    frustumCommands: any,
    pass: number,
    passState: any,
    frameState: any,
    selectionOnly: boolean
  ): void {
    const commands = frustumCommands.commands[pass] as any[] | undefined
    const count = Number(frustumCommands.indices[pass] ?? 0)
    if (commands == null || count === 0) return
    getCesiumUniformState(this.context).updatePass(pass)
    for (let i = 0; i < count; i += 1) {
      const sourceCommand = commands[i]
      if (selectionOnly && !isLightingMaskCommand(sourceCommand)) continue
      let command = sourceCommand
      if (frameState.useLogDepth && command.derivedCommands?.logDepth != null) {
        command = command.derivedCommands.logDepth.command
      }
      if (isCesiumHdr(this.scene) && command.derivedCommands?.hdr != null) {
        command = command.derivedCommands.hdr.command
      }
      const derived = this.getDerivedCommand(command)
      if (derived != null) derived.execute(this.context as any, passState)
    }
  }

  private getDerivedCommand(command: any): any | undefined {
    const shaderProgram = command.shaderProgram
    if (shaderProgram == null) return undefined
    const cached = this.derived.get(command)
    if (
      cached != null &&
      cached.sourceShaderId === shaderProgram.id &&
      cached.sourceRenderState === command.renderState
    ) {
      const derivedShader = cached.command.shaderProgram
      const derivedState = cached.command.renderState
      DrawCommand.shallowClone(command, cached.command)
      cached.command.shaderProgram = derivedShader
      cached.command.renderState = derivedState
      cached.command.framebuffer = undefined
      return cached.command
    }
    const fragmentShaderSource = adaptDistanceFragmentShader(shaderProgram)
    if (fragmentShaderSource == null) {
      const label = `${command.owner?.constructor?.name ?? 'Unknown'}#${shaderProgram.id}`
      if (!this.unsupportedCommands.includes(label)) this.unsupportedCommands.push(label)
      return undefined
    }

    const key = `cesium-effects-lighting-mask-depth-${shaderProgram.id}`
    const shaderCache = getCesiumShaderCache(this.context)
    let derivedShader = shaderCache.getDerivedShaderProgram(shaderProgram, key)
    if (derivedShader == null) {
      derivedShader = shaderCache.createDerivedShaderProgram(shaderProgram, key, {
        vertexShaderSource: shaderProgram.vertexShaderSource,
        fragmentShaderSource,
        attributeLocations: shaderProgram._attributeLocations
      })
    }
    const state = RenderState.getState(command.renderState)
    state.depthMask = true
    state.blending = { enabled: false }
    state.colorMask = { red: true, green: true, blue: true, alpha: true }
    const derivedCommand = DrawCommand.shallowClone(command)
    derivedCommand.shaderProgram = derivedShader
    derivedCommand.renderState = RenderState.fromCache(state)
    derivedCommand.framebuffer = undefined
    const record = {
      sourceShaderId: shaderProgram.id,
      sourceRenderState: command.renderState,
      command: derivedCommand
    }
    this.derived.set(command, record)
    return derivedCommand
  }

  private ensureTargets(): void {
    const width = this.context.drawingBufferWidth
    const height = this.context.drawingBufferHeight
    if (this.sceneTarget != null && width === this.width && height === this.height) return
    this.releaseTargets()
    this.width = width
    this.height = height
    this.sceneTarget = this.createTarget(width, height)
    this.selectionTarget = this.createTarget(width, height)
  }

  private createTarget(width: number, height: number): DistanceTarget {
    const color = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RED,
      pixelDatatype: PixelDatatype.FLOAT,
      sampler: nearestSampler()
    })
    const depth = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.DEPTH_STENCIL,
      pixelDatatype: PixelDatatype.UNSIGNED_INT_24_8,
      sampler: nearestSampler()
    })
    const framebuffer = new Framebuffer({
      context: this.context as any,
      colorTextures: [color],
      depthStencilTexture: depth,
      destroyAttachments: false
    })
    return { color, depth, framebuffer }
  }

  private releaseTargets(): void {
    for (const target of [this.sceneTarget, this.selectionTarget]) {
      if (target == null) continue
      if (!target.framebuffer.isDestroyed()) target.framebuffer.destroy()
      if (!target.color.isDestroyed()) target.color.destroy()
      if (!target.depth.isDestroyed()) target.depth.destroy()
    }
    this.sceneTarget = undefined
    this.selectionTarget = undefined
    this.width = 0
    this.height = 0
  }
}
