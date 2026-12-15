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
  createCesiumGlobeGBufferVertexShader,
  createSourceShadowReceiverVertexShader,
  describeCesiumGlobeNormalFailure,
  getCesiumGlobeNormalSource,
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
import { getSourceModelEmissiveIntensity } from '../bridge/cesium-1.133'
import { adaptSourceSrgbBaseColor, SourceSrgbTextureViews } from '../bridge/cesium-1.133/SourceSrgbTexture'
import sourcePacking from '../vendor/three-geospatial/core/shaders/packing.glsl?raw'

interface DerivedRecord {
  sourceShaderId: number
  sourceRenderState: object
  globeNormalSource: string
  command: any
}

function sourceCommandEmissiveIntensity(command: any): number {
  const factor = command.uniformMap?.u_emissiveFactor?.()
  const isLittlestTokyoSourceMaterial =
    factor?.x === 0.5 && factor?.y === 0.5 && factor?.z === 0.5
  return isLittlestTokyoSourceMaterial
    ? getSourceModelEmissiveIntensity(command.owner)
    : 1
}

const INJECTED_DECLARATIONS = /* glsl */ `
#ifdef SOURCE_STANDARD_INPUTS
layout(location = 1) out vec4 geospatialDistance;
in vec3 v_sourceShadowPositionEC;
#else
layout(location = 1) out float geospatialDistance;
#endif
layout(location = 2) out vec4 geospatialAlbedo;
layout(location = 3) out vec4 geospatialEmissive;
layout(location = 4) out vec4 geospatialSpecular;
vec4 geospatialBaseColor = vec4(0.0);
uniform float geospatialEmissiveIntensity;
float geospatialMetalness = 0.0;
${sourcePacking}
`

const MODEL_OUTPUT = /* glsl */ `
#ifdef SOURCE_STANDARD_INPUTS
geospatialDistance = vec4(length(attributes.positionEC), v_sourceShadowPositionEC);
#else
geospatialDistance = length(attributes.positionEC);
#endif
geospatialAlbedo = geospatialBaseColor;
geospatialSpecular = vec4(material.specular, material.alpha);
out_FragColor = vec4(
  packNormalToVec2(normalize(material.normalEC)),
  geospatialMetalness,
  clamp(material.roughness, 0.0, 1.0)
);
`

const STANDARD_MODEL_OUTPUT = MODEL_OUTPUT.replace(
  'geospatialSpecular = vec4(material.specular, material.alpha);',
  /* glsl */ `
// Source geometry roughness uses the normal before normal-map perturbation.
#ifdef HAS_NORMALS
vec3 nonPerturbedNormal = normalize(attributes.normalEC);
#ifdef HAS_DOUBLE_SIDED_MATERIAL
nonPerturbedNormal *= gl_FrontFacing ? 1.0 : -1.0;
#endif
#else
vec3 nonPerturbedNormal = normalize(cross(dFdx(attributes.positionEC), dFdy(attributes.positionEC)));
#endif
vec3 dxy = max(abs(dFdx(nonPerturbedNormal)), abs(dFdy(nonPerturbedNormal)));
float geometryRoughness = max(max(dxy.x, dxy.y), dxy.z);
#ifdef LIGHTING_PBR
geospatialSpecular = vec4(geometryRoughness, material.occlusion, 1.0, material.alpha);
#else
geospatialSpecular = vec4(geometryRoughness, material.occlusion, 0.0, material.alpha);
#endif
`
)

const GLOBE_OUTPUT = /* glsl */ `
geospatialDistance = length(v_positionEC);
geospatialAlbedo = finalColor;
geospatialEmissive = vec4(0.0);
geospatialSpecular = vec4(0.04, 0.04, 0.04, 1.0);
#ifdef GEOSPATIAL_TERRAIN_FACE_NORMAL
vec3 geospatialNormal = cross(dFdx(v_positionEC), dFdy(v_positionEC));
#else
vec3 geospatialNormal = v_normalEC;
#endif
out_FragColor = vec4(packNormalToVec2(normalize(geospatialNormal)), 1.0, 0.0);
`

const SOURCE_GBUFFER_STORY_OUTPUT = /* glsl */ `
#ifdef SOURCE_STANDARD_INPUTS
geospatialDistance = vec4(length(v_sourcePositionEC), v_sourceShadowPositionEC);
#else
geospatialDistance = length(v_sourcePositionEC);
#endif
geospatialAlbedo = renderColor;
geospatialEmissive = vec4(0.0);
#if defined(SOURCE_STANDARD_INPUTS) && SOURCE_MATERIAL_MODE >= 3
// Standard/Vanilla's fixed Physical profile is chosen by the light shader. The mesh
// has no normal map; retain the source pre-perturbation derivative here.
vec3 nonPerturbedNormal = normalize(v_sourceNormalEC);
vec3 dxy = max(abs(dFdx(nonPerturbedNormal)), abs(dFdy(nonPerturbedNormal)));
float geometryRoughness = max(max(dxy.x, dxy.y), dxy.z);
geospatialSpecular = vec4(geometryRoughness, 1.0, 1.0, renderColor.a);
#elif defined(SOURCE_LAMBERT_STORY)
#ifdef SOURCE_STANDARD_INPUTS
// Material kind: 0 = unlit, 1 = glTF Standard, 2 = source Lambert ground.
// Alpha stays coverage; it must not select the lighting model.
geospatialSpecular = vec4(0.0, 1.0, 2.0, renderColor.a);
#else
geospatialSpecular = vec4(0.0);
#endif
#else
geospatialSpecular = vec4(v_sourcePbr.x, v_sourcePbr.x, v_sourcePbr.x, 1.0);
#endif
#ifdef SOURCE_RGB_NORMAL_INPUT
// r184 MeshNormalMaterial, smooth/front-side/no-map source profile.
vec3 normal = normalize(v_sourceNormalEC);
out_FragColor = vec4(normalize(normal) * 0.5 + 0.5, 1.0);
#elif SOURCE_MATERIAL_MODE >= 3
out_FragColor = vec4(
  packNormalToVec2(normalize(v_sourceNormalEC)),
  v_sourcePbr.x,
  v_sourcePbr.y
);
#else
out_FragColor = vec4(
  packNormalToVec2(normalize(v_sourceNormalEC)),
  1.0,
  0.0
);
#endif
`

function nearestSampler(): any {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.NEAREST,
    magnificationFilter: TextureMagnificationFilter.NEAREST
  })
}

function adaptFragmentShader(shaderProgram: any, sourceStandardInputs = false, sourceRgbNormals = false, sourceTileColors = false): any | undefined {
  const original = shaderProgram.fragmentShaderSource
  // Ordinary glTF adapters carry Standard/unlit, not Physical extensions.
  // Vanilla uses its separately identified SOURCE_GBUFFER_STORY Physical profile.
  if (sourceStandardInputs && original.defines?.some((define: string) =>
    /^(USE_SPECULAR_GLOSSINESS|USE_SPECULAR|USE_ANISOTROPY|USE_CLEARCOAT)(\s|$)/.test(define))) return undefined
  const sources = sourceTileColors ? adaptSourceSrgbBaseColor(original.sources) : original.sources.slice() as string[]
  let capturedMetalness = false
  for (let i = 0; i < sources.length; i += 1) {
    if (!sources[i].includes('float metalness = setMetallicRoughness(material);')) continue
    sources[i] = sources[i].replace(
      'float metalness = setMetallicRoughness(material);',
      'float metalness = setMetallicRoughness(material);\n        geospatialMetalness = metalness;'
    )
    capturedMetalness = true
  }
  let adapted = false
  for (let i = 0; i < sources.length; i += 1) {
    const source = sources[i]
    if (
      source.includes('SOURCE_GBUFFER_STORY') &&
      source.includes('out_FragColor = renderColor;')
    ) {
      sources[i] = source.replace(
        /out_FragColor\s*=\s*renderColor\s*;(?=\s*})/,
        SOURCE_GBUFFER_STORY_OUTPUT
      )
      adapted = sources[i] !== source
      break
    }
    // Case 30's NormalPass profile is the source Torus only. Do not pass
    // arbitrary Model material normals off as its override MeshNormalMaterial.
    if (sourceRgbNormals) continue
    if (
      source.includes('czm_modelMaterial material') &&
      source.includes('ProcessedAttributes attributes') &&
      source.includes('out_FragColor = color;')
    ) {
      if (!capturedMetalness) return undefined
      sources[i] = source
        .replace(
          'lightingStage(material, attributes);',
          `${sourceStandardInputs
            ? 'geospatialBaseColor = vec4(material.baseColor.rgb, material.alpha);'
            : 'geospatialBaseColor = vec4(material.diffuse, material.alpha);'}\n    geospatialEmissive = vec4(material.emissive * geospatialEmissiveIntensity, material.alpha);\n    lightingStage(material, attributes);`
        )
        .replace(/out_FragColor\s*=\s*color\s*;(?=\s*})/, sourceStandardInputs ? STANDARD_MODEL_OUTPUT : MODEL_OUTPUT)
      adapted = sources[i] !== source
      break
    }
    if (
      source.includes('v_positionEC') &&
      source.includes('v_normalEC') &&
      source.includes('out_FragColor =  finalColor;')
    ) {
      sources[i] = source.replace(/out_FragColor\s*=\s*finalColor\s*;(?=\s*})/, GLOBE_OUTPUT)
      adapted = sources[i] !== source
      break
    }
  }
  if (!adapted) return undefined
  return new ShaderSource({
    defines: [...(original.defines ?? []), ...(sourceStandardInputs ? ['SOURCE_STANDARD_INPUTS'] : []),
      ...(sourceRgbNormals ? ['SOURCE_RGB_NORMAL_INPUT'] : [])],
    sources: [INJECTED_DECLARATIONS, ...sources]
  })
}

export class PvsGBufferPass {
  readonly unsupportedCommands: string[] = []

  private readonly scene: CesiumScenePrivate
  private readonly context: CesiumPrivateContext
  private readonly derived = new WeakMap<object, DerivedRecord>()
  private readonly srgbViews?: SourceSrgbTextureViews
  private readonly fullClear = new ClearCommand({ color: Color.TRANSPARENT, depth: 1 })
  private readonly depthClear = new ClearCommand({ depth: 1 })
  private readonly normalClear?: any
  private normalClearFramebuffer?: CesiumFramebuffer
  private normalMaterial?: CesiumTexture
  private distance?: CesiumTexture
  private albedo?: CesiumTexture
  private emissive?: CesiumTexture
  private specular?: CesiumTexture
  private depthStencil?: CesiumTexture
  private framebuffer?: CesiumFramebuffer
  private width = 0
  private height = 0
  private destroyed = false

  constructor(
    scene: CesiumScenePrivate,
    private readonly sourceStandardInputs = false,
    private readonly sourceShadowNormalBias: () => number = () => 0,
    private readonly sourceRgbNormalClear?: Color,
    private readonly sourceTileColors = false,
    private readonly allowTerrainFaceNormals = false
  ) {
    this.scene = scene
    this.context = getCesiumContext(scene)
    if (sourceTileColors) this.srgbViews = new SourceSrgbTextureViews(this.context)
    if (sourceRgbNormalClear != null) this.normalClear = new ClearCommand({ color: sourceRgbNormalClear })
  }

  execute(): void {
    if (this.destroyed) return
    this.srgbViews?.prune()
    this.ensureFramebuffer()
    const view = getCesiumRenderView(this.scene)
    const frameState = getCesiumFrameState(this.scene)
    const camera = this.scene.camera as any
    const uniformState = getCesiumUniformState(this.context)
    const previousPass = uniformState._pass
    const frustum = camera.frustum.clone()
    const passState = {
      ...view.passState,
      framebuffer: this.framebuffer,
      viewport: new BoundingRectangle(0, 0, this.width, this.height)
    }

    try {
      this.fullClear.framebuffer = this.framebuffer
      this.fullClear.execute(this.context as any, passState)
      this.fullClear.framebuffer = undefined

      if (this.normalClear != null) {
        this.normalClear.framebuffer = this.normalClearFramebuffer
        this.normalClear.execute(this.context as any, { ...passState, framebuffer: this.normalClearFramebuffer })
        this.normalClear.framebuffer = undefined
      }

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
          this.depthClear.framebuffer = this.framebuffer
          this.depthClear.execute(this.context as any, passState)
          this.depthClear.framebuffer = undefined
        }
        this.executePass(commandsForFrustum, Pass.GLOBE, passState, frameState)
        this.executePass(commandsForFrustum, Pass.CESIUM_3D_TILE, passState, frameState)
        this.executePass(commandsForFrustum, Pass.OPAQUE, passState, frameState)
      }
    } finally {
      this.fullClear.framebuffer = undefined
      this.depthClear.framebuffer = undefined
      if (this.normalClear != null) this.normalClear.framebuffer = undefined
      try {
        uniformState.updateFrustum(camera.frustum)
      } finally {
        uniformState.updatePass(previousPass)
      }
    }
  }

  get normalTexture(): CesiumTexture | undefined {
    return this.normalMaterial
  }

  get distanceTexture(): CesiumTexture | undefined {
    return this.distance
  }

  get albedoTexture(): CesiumTexture | undefined {
    return this.albedo
  }

  get emissiveTexture(): CesiumTexture | undefined {
    return this.emissive
  }

  get specularTexture(): CesiumTexture | undefined {
    return this.specular
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    try { this.releaseFramebuffer() }
    finally {
      try { this.srgbViews?.destroy() }
      finally { this.unsupportedCommands.length = 0 }
    }
  }

  private executePass(
    frustumCommands: any,
    pass: number,
    passState: any,
    frameState: any
  ): void {
    getCesiumUniformState(this.context).updatePass(pass)
    const commands = frustumCommands.commands[pass] as any[]
    const count = frustumCommands.indices[pass] as number
    for (let i = 0; i < count; i += 1) {
      let command = commands[i]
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
    if (this.sourceTileColors && !shaderProgram.fragmentShaderSource.defines?.includes('LIGHTING_UNLIT')) {
      const label = `${command.owner?.constructor?.name ?? 'Unknown'}#${shaderProgram.id}: source Tiles color adapter requires the Google unlit material`
      if (!this.unsupportedCommands.includes(label)) this.unsupportedCommands.push(label)
      return undefined
    }
    const globeNormalSource = getCesiumGlobeNormalSource(this.scene, command, this.allowTerrainFaceNormals)
    if (globeNormalSource === 'unsupported') {
      const label = `Globe#${shaderProgram.id}: terrain mesh has no vertex normals (${describeCesiumGlobeNormalFailure(command)})`
      if (!this.unsupportedCommands.includes(label)) this.unsupportedCommands.push(label)
      return undefined
    }
    const cached = this.derived.get(command)
    if (
      cached != null &&
      cached.sourceShaderId === shaderProgram.id &&
      cached.globeNormalSource === globeNormalSource &&
      cached.sourceRenderState === command.renderState
    ) {
      // Cesium reuses source commands while replacing tile geometry/uniforms.
      // Refresh borrowed fields without reallocating the derived shader/state.
      const derivedShader = cached.command.shaderProgram
      const derivedState = cached.command.renderState
      DrawCommand.shallowClone(command, cached.command)
      cached.command.shaderProgram = derivedShader
      cached.command.renderState = derivedState
      cached.command.framebuffer = undefined
      cached.command.uniformMap = {
        ...command.uniformMap,
        ...this.sourceColorUniforms(command),
        geospatialShadowNormalBias: this.sourceShadowNormalBias,
        geospatialEmissiveIntensity: () => sourceCommandEmissiveIntensity(command)
      }
      return cached.command
    }
    const fragmentShaderSource = adaptFragmentShader(shaderProgram, this.sourceStandardInputs, this.sourceRgbNormalClear != null, this.sourceTileColors)
    if (fragmentShaderSource == null) {
      const label = `${command.owner?.constructor?.name ?? 'Unknown'}#${shaderProgram.id}`
      if (!this.unsupportedCommands.includes(label)) this.unsupportedCommands.push(label)
      return undefined
    }

    const key = `cesium-effects-gbuffer-${shaderProgram.id}-${globeNormalSource}${this.sourceStandardInputs ? '-standard-shadow-vertex' : ''}${this.sourceRgbNormalClear != null ? '-rgb-byte-normal' : ''}${this.sourceTileColors ? '-srgb-tile-base-color' : ''}`
    const shaderCache = getCesiumShaderCache(this.context)
    let derivedShader = shaderCache.getDerivedShaderProgram(shaderProgram, key)
    if (derivedShader == null) {
      const vertexShaderSource = this.sourceStandardInputs
        ? createSourceShadowReceiverVertexShader(shaderProgram.vertexShaderSource)
        : createCesiumGlobeGBufferVertexShader(shaderProgram.vertexShaderSource, globeNormalSource)
      if (vertexShaderSource == null) {
        const label = `${command.owner?.constructor?.name ?? 'Unknown'}#${shaderProgram.id}: unsupported shadow receiver vertex shader`
        if (!this.unsupportedCommands.includes(label)) this.unsupportedCommands.push(label)
        return undefined
      }
      if (globeNormalSource === 'face') fragmentShaderSource.defines.push('GEOSPATIAL_TERRAIN_FACE_NORMAL')
      derivedShader = shaderCache.createDerivedShaderProgram(shaderProgram, key, {
        vertexShaderSource,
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
    derivedCommand.uniformMap = {
      ...command.uniformMap,
      ...this.sourceColorUniforms(command),
      geospatialShadowNormalBias: this.sourceShadowNormalBias,
      geospatialEmissiveIntensity: () => sourceCommandEmissiveIntensity(command)
    }
    const record = {
      sourceShaderId: shaderProgram.id,
      globeNormalSource,
      sourceRenderState: command.renderState,
      command: derivedCommand
    }
    this.derived.set(command, record)
    return derivedCommand
  }

  /** Borrow the same immutable source-color view for the full-camera replay. */
  getSourceTileColorTexture(encoded: CesiumTexture): CesiumTexture {
    if (this.srgbViews == null) throw new Error('[CesiumEffects] source tile color views are not enabled')
    return this.srgbViews.get(encoded)
  }

  private sourceColorUniforms(command: any): Record<string, () => CesiumTexture> {
    if (this.srgbViews == null || command.uniformMap?.u_baseColorTexture == null) return {}
    const view = this.getSourceTileColorTexture(command.uniformMap.u_baseColorTexture())
    return { u_baseColorTexture: () => view }
  }

  private ensureFramebuffer(): void {
    const width = this.context.drawingBufferWidth
    const height = this.context.drawingBufferHeight
    if (this.framebuffer != null && width === this.width && height === this.height) return
    this.releaseFramebuffer()
    this.width = width
    this.height = height
    this.normalMaterial = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: this.sourceRgbNormalClear == null ? PixelDatatype.HALF_FLOAT : PixelDatatype.UNSIGNED_BYTE,
      sampler: nearestSampler()
    })
    this.distance = new Texture({
      context: this.context as any,
      width,
      height,
      // R remains continuous distance. GBA preserves the interpolated,
      // vertex-biased eye position at float32 precision for source shadows.
      pixelFormat: this.sourceStandardInputs ? PixelFormat.RGBA : PixelFormat.RED,
      pixelDatatype: PixelDatatype.FLOAT,
      sampler: nearestSampler()
    })
    this.albedo = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: nearestSampler()
    })
    this.emissive = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: nearestSampler()
    })
    this.specular = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: nearestSampler()
    })
    this.depthStencil = new Texture({
      context: this.context as any,
      width,
      height,
      pixelFormat: PixelFormat.DEPTH_STENCIL,
      pixelDatatype: PixelDatatype.UNSIGNED_INT_24_8,
      sampler: nearestSampler()
    })
    this.framebuffer = new Framebuffer({
      context: this.context as any,
      colorTextures: [
        this.normalMaterial,
        this.distance,
        this.albedo,
        this.emissive,
        this.specular
      ],
      depthStencilTexture: this.depthStencil,
      destroyAttachments: false
    })
    if (this.sourceRgbNormalClear != null) {
      this.normalClearFramebuffer = new Framebuffer({
        context: this.context as any, colorTextures: [this.normalMaterial], destroyAttachments: false
      })
    }
  }

  private releaseFramebuffer(): void {
    if (this.normalClearFramebuffer != null && !this.normalClearFramebuffer.isDestroyed()) this.normalClearFramebuffer.destroy()
    this.normalClearFramebuffer = undefined
    if (this.framebuffer != null && !this.framebuffer.isDestroyed()) this.framebuffer.destroy()
    for (const texture of [
      this.normalMaterial,
      this.distance,
      this.albedo,
      this.emissive,
      this.specular,
      this.depthStencil
    ]) {
      if (texture != null && !texture.isDestroyed()) texture.destroy()
    }
    this.framebuffer = undefined
    this.normalMaterial = undefined
    this.distance = undefined
    this.albedo = undefined
    this.emissive = undefined
    this.specular = undefined
    this.depthStencil = undefined
  }
}
