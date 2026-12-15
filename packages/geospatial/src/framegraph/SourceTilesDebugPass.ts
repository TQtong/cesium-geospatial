import { Cartesian2, Cartesian4, Matrix4, PixelDatatype, PixelFormat, type Camera } from 'cesium'
import type { CesiumPrivateContext, CesiumTexture } from '../bridge/cesium-1.133'
import type { PvsGBufferPass } from '../gbuffer/PvsGBufferPass'
import { SOURCE_PROJECTED_DEPTH_INPUT } from '../source-port/SourceGBufferShaders'
import programs from '../source-port/source-tiles-debug-output.json'
import packing from '../vendor/three-geospatial/core/shaders/packing.glsl?raw'
import { FullscreenPass, type UniformValue } from './FullscreenPass'

// Convert the Cesium PVS representation, not the source depth-display formula.
// The captured source pass below retains read/reverse/linearize/Turbo unchanged.
export const SOURCE_TILES_PROJECTED_DEPTH = `
precision highp float;
uniform sampler2D distanceBuffer;
in vec2 v_textureCoordinates;
${SOURCE_PROJECTED_DEPTH_INPUT}
void main() {
  out_FragColor = vec4(readDepthValue(distanceBuffer, v_textureCoordinates), 0.0, 0.0, 1.0);
}`

export const SOURCE_TILES_NORMAL_INPUT = `
precision highp float;
uniform sampler2D geometryBuffer;
uniform sampler2D distanceBuffer;
uniform vec4 sourceClearNormal;
uniform bool hasNormalPass;
in vec2 v_textureCoordinates;
${packing}
void main() {
  if (!hasNormalPass) { out_FragColor = vec4(0.0); return; }
  if (texture(distanceBuffer, v_textureCoordinates).r == 0.0) {
    out_FragColor = sourceClearNormal;
  } else {
    vec3 normal = unpackVec2ToNormal(texture(geometryBuffer, v_textureCoordinates).xy);
    out_FragColor = vec4(normal * 0.5 + 0.5, 1.0);
  }
}`

export const SOURCE_TILES_NORMAL_CLEAR = Cartesian4.fromArray(programs.normalClear)

/** Cesium data adapters plus the unmodified source final Depth -> Normal program. */
export class SourceTilesDebugPass {
  private readonly projectedDepth: FullscreenPass
  private readonly inverseProjection = new Matrix4()
  private readonly resolution = new Cartesian2()
  private readonly texelSize = new Cartesian2()
  private readonly textures = new Map<string, CesiumTexture>()
  private output?: FullscreenPass
  private key = ''
  private input?: CesiumTexture
  private destroyed = false

  constructor(private readonly context: CesiumPrivateContext, private readonly camera: Camera, gbuffer: PvsGBufferPass,
    private readonly normalTexture: () => CesiumTexture | undefined) {
    this.projectedDepth = new FullscreenPass({
      name: 'source-tiles-projected-depth', fragmentShader: SOURCE_TILES_PROJECTED_DEPTH,
      pixelFormat: PixelFormat.RED, pixelDatatype: PixelDatatype.FLOAT, nearestSampling: true,
      uniforms: { distanceBuffer: () => gbuffer.distanceTexture,
        projectionMatrix: () => camera.frustum.projectionMatrix, inverseProjectionMatrix: () => this.inverseProjection }
    })
  }

  execute(input: CesiumTexture, normal: boolean, depth: boolean, width: number, height: number): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] Tiles debug pass destroyed')
    if (!normal && !depth) throw new Error('[CesiumEffects] absent Tiles debug branch')
    this.textures.clear()
    this.input = input
    Cartesian2.fromElements(width, height, this.resolution)
    Cartesian2.fromElements(1 / width, 1 / height, this.texelSize)
    Matrix4.inverse(this.camera.frustum.projectionMatrix, this.inverseProjection)
    const key = `${'fov' in this.camera.frustum ? 'perspective' : 'orthographic'}-${normal ? depth ? 'both' : 'normal' : 'depth'}` as keyof typeof programs.programs
    if (this.key !== key) {
      this.output?.destroy()
      this.output = undefined
      this.key = ''
      const program = programs.programs[key]
      const uniforms: Record<string, UniformValue> = {}
      for (const [name, value] of Object.entries(program.uniforms)) {
        if (value === 'inputBuffer') uniforms[name] = () => this.input
        else if (value === 'depthBuffer') uniforms[name] = () => this.projectedDepth.outputTexture
        else if (value === 'normalBuffer') uniforms[name] = this.normalTexture
        else if (name.endsWith('InverseProjectionMatrix')) uniforms[name] = () => this.inverseProjection
        else if (name.endsWith('ProjectionMatrix')) uniforms[name] = () => this.camera.frustum.projectionMatrix
        else if (name === 'resolution') uniforms[name] = () => this.resolution
        else if (name === 'texelSize') uniforms[name] = () => this.texelSize
        else if (name === 'aspect') uniforms[name] = () => this.resolution.x / this.resolution.y
        else if (name === 'cameraNear') uniforms[name] = () => this.camera.frustum.near
        else if (name === 'cameraFar') uniforms[name] = () => this.camera.frustum.far
        else uniforms[name] = value
      }
      this.output = new FullscreenPass({ name: 'source-tiles-debug-output', vertexShader: program.vertex,
        fragmentShader: program.fragment, pixelDatatype: PixelDatatype.UNSIGNED_BYTE, uniforms })
      this.key = key
    }
    if (depth) this.textures.set(this.projectedDepth.name, this.projectedDepth.execute(this.context, width, height))
    else this.projectedDepth.invalidate()
    if (normal) {
      const texture = this.normalTexture()
      if (texture == null) throw new Error('[CesiumEffects] missing shared Tiles normal input')
      this.textures.set('source-tiles-normal-input', texture)
    }
    const result = this.output!.execute(this.context, width, height)
    this.textures.set(this.output!.name, result)
    return result
  }

  getPassTextures(): ReadonlyMap<string, CesiumTexture> { return this.textures }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.textures.clear()
    this.input = undefined
    const failures: unknown[] = []
    for (const pass of [this.projectedDepth, this.output]) {
      try { pass?.destroy() } catch (error) { failures.push(error) }
    }
    this.output = undefined
    if (failures.length > 0) throw Object.assign(new Error('[CesiumEffects] Tiles debug cleanup failed'), { cleanupFailures: failures })
  }
}
