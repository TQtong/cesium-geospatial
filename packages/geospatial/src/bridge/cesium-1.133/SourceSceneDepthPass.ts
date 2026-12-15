import { BoundingRectangle, Color, PixelDatatype, PixelFormat, TextureMagnificationFilter, TextureMinificationFilter, type Scene } from 'cesium'
import { ClearCommand, DrawCommand, Framebuffer, Pass, Sampler, ShaderProgram, ShaderSource, Texture, TextureWrap } from './privateExports'
import type { CesiumPrivateContext, CesiumScenePrivate } from './privateTypes'
import { adaptSourceSrgbBaseColor } from './SourceSrgbTexture'

/** Google KHR_materials_unlit RenderPass input: keep the native material,
 * alpha/fade/discard pipeline, but decode its map before filtering and retain
 * linear HDR output. This is not a replacement lighting algorithm. */
export function createSourceSceneColorShader(program: any): any {
  const fragment = program.fragmentShaderSource
  if (fragment.defines.some((define: string) => /^LIGHTING_PBR\b/u.test(define))) {
    throw new Error('[CesiumEffects] cloud Tiles scene color requires the source unlit material profile')
  }
  return new ShaderSource({
    defines: [...fragment.defines.filter((define: string) => define !== 'HDR'), 'HDR'],
    sources: adaptSourceSrgbBaseColor(fragment.sources)
  })
}

/** Source RenderPass depth semantics for the Google Tiles cloud stories.
 * Replay the already culled native base commands with the complete camera,
 * preserving their material discard/depth-write state. Hardware D24 performs
 * the projection/raster depth write; no radial-distance reconstruction occurs.
 * Cesium's main multi-frustum/log-depth scene and the continuous GBuffer remain
 * unchanged. Borrowed source commands/programs/models/material textures are
 * never owned. The linear color attachment shares the SAME depth test, so the
 * source Aerial color and depth cannot select different overlapping surfaces.
 * Derived shader leases and color/depth targets are owned here; sRGB views are
 * borrowed from the GBuffer owner rather than allocating duplicate city maps.
 */
export class SourceSceneDepthPass {
  readonly name = 'source-cloud-scene-depth'
  readonly cleanupFailures: unknown[] = []
  private readonly scene: CesiumScenePrivate
  private readonly clear = new ClearCommand({ color: Color.TRANSPARENT, depth: 1 })
  private commands = new WeakMap<object, any>()
  private readonly programs = new Map<number, any>()
  private color?: Texture
  private depth?: Texture
  private framebuffer?: Framebuffer
  private valid = false
  private destroyed = false

  constructor(scene: Scene, private readonly sourceColorTexture: (texture: Texture) => Texture) {
    this.scene = scene as unknown as CesiumScenePrivate
  }

  get outputTexture(): Texture | undefined { return this.valid ? this.depth : undefined }
  get colorTexture(): Texture | undefined { return this.valid ? this.color : undefined }

  execute(context: CesiumPrivateContext, width: number, height: number): Texture {
    this.valid = false
    if (this.destroyed) throw new Error('[CesiumEffects] scene depth pass is destroyed')
    if (context !== this.scene._context || width !== context.drawingBufferWidth || height !== context.drawingBufferHeight) {
      throw new Error('[CesiumEffects] scene depth requires the current Cesium drawing buffer')
    }
    const draws: Array<{ pass: number; command: any }> = []
    const visited = new Set<object>()
    const usedPrograms = new Set<number>()
    // Preflight before touching the output. Never fall back to the final log
    // depth texture or silently skip an unsupported base command.
    for (const batch of [...this.scene._view.frustumCommandsList].reverse()) {
      for (const pass of [Pass.CESIUM_3D_TILE, Pass.OPAQUE, Pass.TRANSLUCENT]) {
        for (let index = 0; index < batch.indices[pass]; index++) {
          const source = batch.commands[pass][index]
          if (visited.has(source)) continue
          visited.add(source)
          const program = source.shaderProgram
          if (!program?.vertexShaderSource || !program.fragmentShaderSource) {
            throw new Error('[CesiumEffects] full camera scene depth requires a Model base shader')
          }
          const defines = [...program.vertexShaderSource.defines, ...program.fragmentShaderSource.defines]
          if (defines.some((define: string) => /^LOG_DEPTH\b/u.test(define)) ||
            !program.fragmentShaderSource.sources.some((text: string) => text.includes('geometryStage(attributes);'))) {
            throw new Error('[CesiumEffects] full camera scene depth requires a Cesium 1.133.1 Model non-log base command')
          }
          const command = DrawCommand.shallowClone(source, this.commands.get(source))
          command.framebuffer = undefined
          let colorProgram = this.programs.get(program.id)
          if (colorProgram == null) {
            colorProgram = ShaderProgram.fromCache({ context, vertexShaderSource: program.vertexShaderSource,
              fragmentShaderSource: createSourceSceneColorShader(program), attributeLocations: program._attributeLocations })
            this.programs.set(program.id, colorProgram)
          }
          usedPrograms.add(program.id)
          command.shaderProgram = colorProgram
          const colorTexture = source.uniformMap?.u_baseColorTexture
          command.uniformMap = colorTexture == null ? source.uniformMap : {
            ...source.uniformMap, u_baseColorTexture: () => this.sourceColorTexture(colorTexture())
          }
          this.commands.set(source, command)
          draws.push({ pass, command })
        }
      }
      if (batch.indices[Pass.GLOBE] > 0) throw new Error('[CesiumEffects] cloud Tiles scene depth does not accept Globe commands')
    }
    for (const [id, program] of this.programs) if (!usedPrograms.has(id)) {
      this.programs.delete(id)
      program.destroy()
    }
    this.ensureTarget(context, width, height)
    const uniforms = context.uniformState, previousPass = uniforms._pass
    const viewport = new BoundingRectangle(0, 0, width, height)
    const passState = { ...this.scene._view.passState, framebuffer: this.framebuffer, viewport,
      scissorTest: { enabled: false, rectangle: viewport } }
    try {
      uniforms.updateFrustum(this.scene.camera.frustum)
      this.clear.framebuffer = this.framebuffer
      this.clear.execute(context, passState)
      for (const draw of draws) {
        uniforms.updatePass(draw.pass)
        draw.command.framebuffer = this.framebuffer
        try { draw.command.execute(context, passState) } finally { draw.command.framebuffer = undefined }
      }
    } finally {
      this.clear.framebuffer = undefined
      try { uniforms.updateFrustum(this.scene.camera.frustum) } finally { uniforms.updatePass(previousPass) }
    }
    this.valid = true
    return this.depth!
  }

  private ensureTarget(context: CesiumPrivateContext, width: number, height: number): void {
    if (this.framebuffer && this.depth?.width === width && this.depth.height === height) return
    this.invalidate()
    const sampler = new Sampler({ wrapS: TextureWrap.CLAMP_TO_EDGE, wrapT: TextureWrap.CLAMP_TO_EDGE,
      minificationFilter: TextureMinificationFilter.NEAREST, magnificationFilter: TextureMagnificationFilter.NEAREST })
    try {
      this.color = new Texture({ context, width, height, pixelFormat: PixelFormat.RGBA, pixelDatatype: PixelDatatype.HALF_FLOAT, sampler })
      this.depth = new Texture({ context, width, height, pixelFormat: PixelFormat.DEPTH_COMPONENT, pixelDatatype: PixelDatatype.UNSIGNED_INT, sampler })
      this.framebuffer = new Framebuffer({ context, colorTextures: [this.color], depthTexture: this.depth, destroyAttachments: false })
      if (this.framebuffer.status !== context._gl.FRAMEBUFFER_COMPLETE) throw new Error('[CesiumEffects] scene depth framebuffer incomplete')
    } catch (error) {
      try { this.invalidate() } catch { /* Keep the allocation cause; cleanup errors are retained. */ }
      throw error
    }
  }

  invalidate(): void {
    const resources = [this.framebuffer, this.depth, this.color]
    this.framebuffer = this.depth = this.color = undefined
    this.valid = false
    const start = this.cleanupFailures.length
    for (const resource of resources) { try { resource?.destroy() } catch (error) { this.cleanupFailures.push(error) } }
    if (this.cleanupFailures.length > start) throw this.cleanupFailures[start]
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.commands = new WeakMap()
    const start = this.cleanupFailures.length
    try { this.invalidate() } catch { /* Continue releasing every shader lease. */ }
    for (const program of this.programs.values()) {
      try { program.destroy() } catch (error) { this.cleanupFailures.push(error) }
    }
    this.programs.clear()
    if (this.cleanupFailures.length > start) throw this.cleanupFailures[start]
  }
}
