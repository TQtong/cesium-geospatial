import { BoundingRectangle, Color, CullFace, DepthFunction, PrimitiveType } from 'cesium'

import { ClearCommand, DrawCommand, Pass as PassIds, RenderState, ShaderProgram, ShaderSource } from './privateExports'
import type { Framebuffer } from './privateExports'
import type { CesiumScenePrivate } from './privateTypes'

/**
 * Source: postprocessing NormalPass + r184 ShaderLib/meshnormal.glsl.js (MIT).
 * The default override material uses interpolated geometry normals, opacity 1,
 * FrontSide, and no maps. In particular it has NO output color-space transfer.
 * Cesium supplies Model vertex transforms/RTE. The source override uses the
 * complete camera projection, not Cesium's per-frustum/log-depth scene ABI.
 */
export const SOURCE_NORMAL_SCREEN_FRAGMENT = /* glsl */ `
in vec3 v_normalEC;
void main() {
  vec3 normal = normalize(v_normalEC);
  out_FragColor = vec4(normalize(normal) * 0.5 + 0.5, 1.0);
}
`

export function createSourceNormalScreenShader(program: any): any {
  const vertex = program?.vertexShaderSource
  const fragment = program?.fragmentShaderSource
  const vertexText = vertex?.sources?.join('\n') ?? ''
  const fragmentText = fragment?.sources?.join('\n') ?? ''
  if (!vertex?.defines?.includes('HAS_NORMALS') ||
      !vertexText.includes('v_normalEC = normalize(normal * attributes.normalMC);') ||
      !fragmentText.includes('ProcessedAttributes attributes;') ||
      !fragmentText.includes('geometryStage(attributes);')) {
    throw new Error('[CesiumEffects] NormalPass screen requires a Cesium 1.133.1 Model with geometry normals')
  }
  if ([...vertex.defines, ...fragment.defines].some((define: string) => /^LOG_DEPTH\b/u.test(define))) {
    throw new Error('[CesiumEffects] NormalPass requires a non-log Model base command')
  }
  return new ShaderSource({
    sources: [SOURCE_NORMAL_SCREEN_FRAGMENT]
  })
}

/** Geometry replay shared by the screen and offscreen NormalPass targets. */
export class SourceNormalScreenPass {
  // Source ClearPass converts 0x7777ff in the previous (linear input) target.
  // Then WebGLBackground auto-clears with the Story's untouched Fiber defaults.
  // Retain both requests; these are not the diagnostic colors in doc 03 §4.8.
  private readonly overrideClear = new ClearCommand({
    color: new Color(0.1844749944900301, 0.1844749944900301, 1, 1), depth: 1
  })
  private readonly backgroundClear = new ClearCommand({ color: Color.TRANSPARENT, depth: 1, stencil: 0 })
  private readonly programs = new Map<number, any>()
  private commands = new WeakMap<object, any>()
  private destroyed = false

  constructor(private readonly scene: CesiumScenePrivate) {}

  execute(framebuffer?: Framebuffer, destination: 'screen' | 'normal-target' = 'screen'): void {
    if (this.destroyed) throw new Error('[CesiumEffects] NormalPass screen is destroyed')
    const context = this.scene._context
    const view = this.scene._view
    const uniforms = context.uniformState
    const previousPass = uniforms._pass
    const passState = {
      ...view.passState, framebuffer,
      blendingEnabled: false,
      scissorTest: { enabled: false, rectangle: new BoundingRectangle(0, 0, context.drawingBufferWidth, context.drawingBufferHeight) },
      viewport: new BoundingRectangle(0, 0, context.drawingBufferWidth, context.drawingBufferHeight)
    }
    const usedPrograms = new Set<number>()
    try {
      // Validate and prepare before touching the destination. No fallback to
      // material normals, old scene color, or a partially supported globe.
      const draws: Array<{ pass: number; command: any }> = []
      const visited = new Set<object>()
      for (const list of [...view.frustumCommandsList].reverse()) {
        for (const pass of [PassIds.GLOBE, PassIds.CESIUM_3D_TILE, PassIds.OPAQUE, PassIds.TRANSLUCENT]) {
          for (let index = 0; index < list.indices[pass]; index++) {
            const source = list.commands[pass][index]
            if (visited.has(source)) continue
            visited.add(source)
            draws.push({ pass, command: this.getCommand(source, usedPrograms) })
          }
        }
      }
      // With active depth consumers, the source depth blit leaves the previous
      // target at screen before ClearPass sets its override. Empty Effects leave
      // the linear input target bound instead. Both subsequently auto-clear to
      // the untouched Story background (black, alpha zero).
      const override = destination === 'normal-target' ? 0.46667254497134564 : 0.1844749944900301
      this.overrideClear.color.red = this.overrideClear.color.green = override
      this.overrideClear.color.blue = destination === 'normal-target' ? 0.9999999999999999 : 1
      for (const clear of [this.overrideClear, this.backgroundClear]) {
        clear.framebuffer = framebuffer
        clear.execute(context, passState)
      }
      // PVS still supplies culling, but duplicated commands must not redraw
      // with different near/far or clear away nearer geometry between batches.
      uniforms.updateFrustum(this.scene.camera.frustum)
      for (const draw of draws) {
        uniforms.updatePass(draw.pass)
        draw.command.framebuffer = framebuffer
        try { draw.command.execute(context, passState) } finally { draw.command.framebuffer = undefined }
      }
    } finally {
      for (const clear of [this.overrideClear, this.backgroundClear]) clear.framebuffer = undefined
      try { uniforms.updateFrustum(this.scene.camera.frustum) } finally { uniforms.updatePass(previousPass) }
      // These programs were acquired through fromCache, not the borrowed
      // getDerivedShaderProgram API. Each entry owns exactly one root lease.
      for (const [id, program] of this.programs) if (!usedPrograms.has(id)) {
        this.programs.delete(id)
        program.destroy()
      }
    }
  }

  private getCommand(source: any, usedPrograms: Set<number>): any {
    const original = source.shaderProgram
    if (![PrimitiveType.TRIANGLES, PrimitiveType.TRIANGLE_STRIP, PrimitiveType.TRIANGLE_FAN].includes(source.primitiveType)) {
      throw new Error('[CesiumEffects] NormalPass screen requires Model triangle geometry')
    }
    if (original == null) throw new Error('[CesiumEffects] NormalPass screen command has no program')
    let program = this.programs.get(original.id)
    if (program == null) {
      const fragmentShaderSource = createSourceNormalScreenShader(original)
      program = ShaderProgram.fromCache({
        context: this.scene._context,
        vertexShaderSource: original.vertexShaderSource,
        fragmentShaderSource,
        attributeLocations: original._attributeLocations
      })
      this.programs.set(original.id, program)
    }
    usedPrograms.add(original.id)
    // Refresh every borrowed field (VA, matrices, uniforms, offsets, instances)
    // after LOD/animation changes; only the derived object identity is cached.
    const command = DrawCommand.shallowClone(source, this.commands.get(source))
    this.commands.set(source, command)
    command.framebuffer = undefined
    command.shaderProgram = program
    command.renderState = RenderState.fromCache({
      frontFace: source.renderState.frontFace,
      cull: { enabled: true, face: CullFace.BACK },
      depthTest: { enabled: true, func: DepthFunction.LESS_OR_EQUAL },
      depthMask: true
    })
    return command
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const programs = [...this.programs.values()]
    this.programs.clear()
    this.commands = new WeakMap()
    const failures: string[] = []
    for (const program of programs) {
      try { program.destroy() } catch { failures.push('normal-screen-program') }
    }
    if (failures.length > 0) throw new Error(`[CesiumEffects] cleanup failed: ${failures.join(', ')}`)
  }
}
