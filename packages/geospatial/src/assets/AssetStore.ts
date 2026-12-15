import {
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'
import { fromHalfFloat } from '../source-port/codecs/SourceHalfFloat.js'
import { decodeSourceEXR } from '../source-port/codecs/SourceEXRDecode.js'
import { decodeSourceHDR } from '../source-port/codecs/SourceHDRDecode.js'

import {
  Sampler,
  Texture,
  Texture3D,
  TextureWrap,
  type CesiumPrivateContext,
  type CesiumTexture,
  type CesiumTexture3D
} from '../bridge/cesium-1.133'
import type { LutSource } from '../runtime/types'

const ROOT = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/textures/EffectList/three-geospatial`
// Pinned three-geospatial source default from packages/core/src/constants.ts.
// The application fetches the upstream reference object instead of bundling
// NVIDIA's SDK data as a standalone redistributed local asset.
const SOURCE_STBN_URL = import.meta.env.VITE_STBN_URL ||
  'https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/9627216cc50057994c98a2118f3c4a23765d43b9/packages/core/assets/stbn.bin'
const SOURCE_STBN_SHA256 = '51f52f21e5578384585050390821a0a486dcb81e11a716fa7b92fbb6515ba852'
const ATMOSPHERE_TEXTURE_NAMES = [
  'transmittance',
  'irradiance',
  'scattering',
  'single-mie',
  'higher-order'
] as const
type AtmosphereTextureName = (typeof ATMOSPHERE_TEXTURE_NAMES)[number]

interface BinaryTexture2D {
  width: number
  height: number
  channels: number
}

interface BinaryTexture3D extends BinaryTexture2D {
  depth: number
}

async function fetchChecked(path: string, byteLength: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(`${ROOT}/${path}`, { signal })
  if (!response.ok) throw new Error(`[CesiumEffects] asset ${path}: HTTP ${response.status}`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength !== byteLength) {
    throw new Error(`[CesiumEffects] asset ${path}: ${buffer.byteLength} != ${byteLength}`)
  }
  return buffer
}

async function fetchSourceStbn(signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(SOURCE_STBN_URL, { signal })
  if (!response.ok) throw new Error(`[CesiumEffects] source STBN: HTTP ${response.status}`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength !== 128 * 128 * 64) {
    throw new Error(`[CesiumEffects] source STBN length: ${buffer.byteLength}`)
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
  const actual = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('')
  if (actual !== SOURCE_STBN_SHA256) {
    throw new Error(`[CesiumEffects] source STBN SHA-256 mismatch: ${actual}`)
  }
  return buffer
}

function clampLinear(): Sampler {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

/**
 * `PrecomputedTexturesLoader.setType(renderer)` selects FloatType whenever
 * float-linear sampling is available, then expands the source binary16 bits
 * before upload. CesiumEffects hard-gates that capability, so the Cesium
 * carrier follows the same branch instead of keeping the decoded assets in a
 * half-float GPU texture.
 */
function expandSourceFloat16(buffer: ArrayBufferLike): Float32Array {
  const source = new Uint16Array(buffer)
  const output = new Float32Array(source.length)
  for (let index = 0; index < source.length; index += 1) {
    output[index] = fromHalfFloat(source[index])
  }
  return output
}

function clampNearest(): Sampler {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.NEAREST,
    magnificationFilter: TextureMagnificationFilter.NEAREST
  })
}

function repeatLinear(): Sampler {
  return new Sampler({
    wrapR: TextureWrap.REPEAT,
    wrapS: TextureWrap.REPEAT,
    wrapT: TextureWrap.REPEAT,
    minificationFilter: TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

function repeatMipmapLinear(): Sampler {
  return new Sampler({
    wrapR: TextureWrap.REPEAT,
    wrapS: TextureWrap.REPEAT,
    wrapT: TextureWrap.REPEAT,
    minificationFilter: TextureMinificationFilter.LINEAR_MIPMAP_LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

class AssetStoreCleanupError extends Error {
  readonly cause: unknown
  readonly cleanupFailures: readonly string[]

  constructor(phase: 'destroy' | 'exr-rollback', cleanupFailures: readonly string[], cause?: unknown) {
    super(`[CesiumEffects] assets ${phase} failed for ${cleanupFailures.join(', ')}`)
    this.name = 'AssetStoreCleanupError'
    this.cause = cause
    this.cleanupFailures = [...cleanupFailures]
  }
}

export class AssetStore {
  combinedScattering = false
  private selectedAtmosphereSource: LutSource = 'binary'
  private readonly combinedSources = new Set<LutSource>()
  private readonly lightDataSources = new Map<LutSource, { transmittance: Float32Array; irradiance: Float32Array }>()
  readonly cleanupFailures: string[] = []
  readonly textures = new Map<string, CesiumTexture | CesiumTexture3D>()
  readonly binaryBuffers = new Map<string, ArrayBuffer>()
  readonly generatorBaselineBuffers = new Map<string, ArrayBuffer>()
  readonly atmosphereSources = new Map<
    LutSource,
    Map<AtmosphereTextureName, CesiumTexture | CesiumTexture3D>
  >()
  readonly lutViewerOverrides = new Map<AtmosphereTextureName, CesiumTexture | CesiumTexture3D>()
  stars?: ArrayBuffer
  haldClutSize?: number
  /** Identity of the texture actually published, not a pending UI selection. */
  haldClutFilm?: string

  private readonly context: CesiumPrivateContext
  private readonly loadAbort = new AbortController()
  // EXR uploads are owned immediately, before the four/five-texture source commits.
  private readonly pendingTextures = new Set<CesiumTexture | CesiumTexture3D>()
  // Teardown and asynchronous EXR rollback may observe the same allocation.
  // Record the attempt before calling into Cesium: a throwing destroy is not retry-safe.
  private readonly releaseAttempts = new WeakSet<CesiumTexture | CesiumTexture3D>()
  private destroyed = false

  constructor(context: CesiumPrivateContext) {
    this.context = context
  }

  async loadAtmosphere({ includeStars = true }: { includeStars?: boolean } = {}): Promise<void> {
    const tasks: Promise<void>[] = [
      this.loadHalf2D('transmittance', 'atmosphere/transmittance.bin', 131072, {
        width: 256,
        height: 64,
        channels: 4
      }, PixelFormat.RGBA, true),
      this.loadHalf2D('irradiance', 'atmosphere/irradiance.bin', 8192, {
        width: 64,
        height: 16,
        channels: 4
      }, PixelFormat.RGBA, true),
      this.loadHalf3D('scattering', 'atmosphere/scattering.bin', 8388608, {
        width: 256,
        height: 128,
        depth: 32,
        channels: 4
      }),
      this.loadHalf3D('single-mie', 'atmosphere/single_mie_scattering.bin', 8388608, {
        width: 256,
        height: 128,
        depth: 32,
        channels: 4
      }),
      this.loadHalf3D('higher-order', 'atmosphere/higher_order_scattering.bin', 8388608, {
        width: 256,
        height: 128,
        depth: 32,
        channels: 4
      })
    ]
    if (includeStars) {
      tasks.push(this.loadStars())
    }
    await Promise.all(tasks)
    this.registerAtmosphereSource(
      'binary',
      Object.fromEntries(
        ATMOSPHERE_TEXTURE_NAMES.map(name => [name, this.get(name)])
      ) as Record<AtmosphereTextureName, CesiumTexture | CesiumTexture3D>
    )
  }

  async loadStars(): Promise<void> {
    const buffer = await fetchChecked('atmosphere/stars.bin', 90960, this.loadAbort.signal)
    this.assertAlive()
    this.stars = buffer
  }

  async loadAtmosphereExr({ combinedScattering = false } = {}): Promise<void> {
    this.assertAlive()
    const staged = new Set<CesiumTexture | CesiumTexture3D>()
    let failed = false
    const own = async (pending: Promise<CesiumTexture | CesiumTexture3D>, index: number) => {
      const texture = await pending
      if (failed || this.destroyed) {
        this.releaseTexture(texture, `exr.late.${index}`)
        throw new Error('[CesiumEffects] EXR batch failed or asset store destroyed during load')
      }
      staged.add(texture)
      this.pendingTextures.add(texture)
      return texture
    }
    try {
      const textures = await Promise.all([
        this.loadExr2D('atmosphere/transmittance.exr', 256, 64),
        this.loadExr2D('atmosphere/irradiance.exr', 64, 16),
        this.loadExr3D('atmosphere/scattering.exr', 256, 128, 32),
        ...(combinedScattering ? [] : [this.loadExr3D('atmosphere/single_mie_scattering.exr', 256, 128, 32)]),
        this.loadExr3D('atmosphere/higher_order_scattering.exr', 256, 128, 32)
      ].map(own))
      this.registerAtmosphereSource('exr', {
        transmittance: textures[0],
        irradiance: textures[1],
        scattering: textures[2],
        ...(combinedScattering ? {} : { 'single-mie': textures[3] }),
        'higher-order': textures[textures.length - 1]
      }, { combinedScattering })
    } catch (error) {
      failed = true
      const failureStart = this.cleanupFailures.length
      for (const [index, texture] of [...staged].entries()) {
        this.releaseTexture(texture, `exr.rollback.${index}`)
      }
      if (this.cleanupFailures.length > failureStart) {
        throw new AssetStoreCleanupError('exr-rollback', this.cleanupFailures.slice(failureStart), error)
      }
      throw error
    } finally {
      for (const texture of staged) this.pendingTextures.delete(texture)
    }
  }

  async loadClouds(): Promise<void> {
    await Promise.all([
      this.loadByte3D('cloud-shape', 'clouds/shape.bin', 2097152, 128, 128, 128, true),
      this.loadByte3D(
        'cloud-shape-detail',
        'clouds/shape_detail.bin',
        32768,
        32,
        32,
        32,
        true
      ),
      this.loadSourceStbn(),
      this.loadImage('local-weather', 'clouds/local_weather.png', true, 512, 512),
      this.loadImage('cloud-turbulence', 'clouds/turbulence.png', true, 128, 128)
    ])
  }

  async loadAtmosphereGeneratorBaselines({ combinedScattering = false } = {}): Promise<void> {
    const root = 'atmosphere/baseline-generator-b012ad06'
    const entries = [
      ['transmittance', 'transmittance.bin', 131072],
      ['irradiance', 'irradiance.bin', 8192],
      ['scattering', 'scattering.bin', 8388608],
      ['single-mie', 'single_mie_scattering.bin', 8388608],
      ['higher-order', 'higher_order_scattering.bin', 8388608]
    ] as const
    await Promise.all(
      entries.filter(([name]) => !combinedScattering || name !== 'single-mie').map(async ([name, file, byteLength]) => {
        const buffer = await fetchChecked(`${root}/${file}`, byteLength, this.loadAbort.signal)
        this.assertAlive()
        this.generatorBaselineBuffers.set(name, buffer)
      })
    )
  }

  async loadPostprocess(): Promise<void> {
    await Promise.all([
      this.loadByte2D('smaa-area', 'postprocess/smaa/area.bin', 179200, 160, 560, PixelFormat.RG),
      this.loadByte2D(
        'smaa-search',
        'postprocess/smaa/search.bin',
        1024,
        64,
        16,
        PixelFormat.RED,
        true
      )
    ])
  }

  /** Exact lookup textures used by the three@0.184.0 physical-light path. */
  async loadThreeDfg(): Promise<void> {
    await this.loadHalf2D(
      'three-dfg',
      'three-r184/dfg.bin',
      1024,
      { width: 16, height: 16, channels: 2 },
      PixelFormat.RG
    )
  }

  async loadThreePhysicalLookups(): Promise<void> {
    await Promise.all([
      this.loadThreeDfg(),
      this.loadFloat2D('three-ltc-1', 'three-r184/ltc_1.bin', 65536, 64, 64),
      this.loadFloat2D('three-ltc-2', 'three-r184/ltc_2.bin', 65536, 64, 64)
    ])
  }

  /** Loads the exact HDRI used by storybook/src/effects/LensFlare-Basic.tsx. */
  async loadLensFlareHdri(): Promise<void> {
    const path = 'hdri/wooden_lounge_4k.hdr'
    const response = await fetch(`${ROOT}/${path}`, { signal: this.loadAbort.signal })
    if (!response.ok) throw new Error(`[CesiumEffects] asset ${path}: HTTP ${response.status}`)
    const parsed = decodeSourceHDR(await response.arrayBuffer())
    const parsedData = parsed.data as unknown
    if (
      parsed.width !== 4096 ||
      parsed.height !== 2048 ||
      !(parsedData instanceof Uint16Array) ||
      parsedData.length !== 4096 * 2048 * 4
    ) {
      throw new Error('[CesiumEffects] wooden_lounge_4k.hdr must decode to 4096x2048 RGBA16F')
    }
    this.assertAlive()
    this.textures.set(
      'wooden-lounge-hdr',
      new Texture({
        context: this.context as any,
        source: { width: parsed.width, height: parsed.height, arrayBufferView: parsedData },
        pixelFormat: PixelFormat.RGBA,
        pixelDatatype: PixelDatatype.HALF_FLOAT,
        sampler: clampLinear(),
        // drei useEnvironment's RGBELoader.load configures flipY=true.
        // parse() alone does not apply those texture-upload settings.
        flipY: true,
        skipColorSpaceConversion: true
      })
    )
  }

  get(name: string): CesiumTexture | CesiumTexture3D {
    const texture = this.textures.get(name)
    if (texture == null) throw new Error(`[CesiumEffects] texture not ready: ${name}`)
    return texture
  }

  has(name: string): boolean {
    return this.textures.has(name)
  }

  getLutViewerTexture(name: AtmosphereTextureName): CesiumTexture | CesiumTexture3D {
    return this.lutViewerOverrides.get(name) ?? this.get(name)
  }

  setLutViewerTexture(
    name: AtmosphereTextureName,
    texture: CesiumTexture | CesiumTexture3D | undefined
  ): void {
    const previous = this.lutViewerOverrides.get(name)
    if (previous != null && previous !== texture && !previous.isDestroyed()) previous.destroy()
    if (texture == null) this.lutViewerOverrides.delete(name)
    else this.lutViewerOverrides.set(name, texture)
  }

  replace(name: string, texture: CesiumTexture | CesiumTexture3D): void {
    this.assertAlive()
    const previous = this.textures.get(name)
    if (previous != null && previous !== texture && !previous.isDestroyed()) previous.destroy()
    this.textures.set(name, texture)
  }

  registerAtmosphereSource(
    source: LutSource,
    textures: Record<Exclude<AtmosphereTextureName, 'single-mie'>, CesiumTexture | CesiumTexture3D> &
      Partial<Record<'single-mie', CesiumTexture3D>>,
    options: { combinedScattering?: boolean; lightData?: { transmittance: Float32Array; irradiance: Float32Array } } = {}
  ): void {
    this.assertAlive()
    this.atmosphereSources.set(source, new Map(Object.entries(textures) as Array<[
      AtmosphereTextureName,
      CesiumTexture | CesiumTexture3D
    ]>))
    if (options.combinedScattering === true) this.combinedSources.add(source)
    else this.combinedSources.delete(source)
    if (options.lightData != null) this.lightDataSources.set(source, options.lightData)
  }

  selectAtmosphereSource(source: LutSource): void {
    this.assertAlive()
    const textures = this.atmosphereSources.get(source)
    if (textures == null) throw new Error(`[CesiumEffects] LUT source not ready: ${source}`)
    for (const name of ATMOSPHERE_TEXTURE_NAMES) {
      if (name === 'single-mie' && this.combinedSources.has(source)) {
        this.textures.delete(name)
        continue
      }
      const texture = textures.get(name)
      if (texture == null) throw new Error(`[CesiumEffects] ${source} LUT missing: ${name}`)
      this.textures.set(name, texture)
    }
    this.combinedScattering = this.combinedSources.has(source)
    this.selectedAtmosphereSource = source
  }

  getLightData(name: 'transmittance' | 'irradiance'): ArrayBuffer | Float32Array {
    return this.lightDataSources.get(this.selectedAtmosphereSource)?.[name] ?? this.getBinary(name)
  }

  getBinary(name: string): ArrayBuffer {
    const buffer = this.binaryBuffers.get(name)
    if (buffer == null) throw new Error(`[CesiumEffects] binary asset not ready: ${name}`)
    return buffer
  }

  getGeneratorBaseline(name: string): ArrayBuffer {
    const buffer = this.generatorBaselineBuffers.get(name)
    if (buffer == null) {
      throw new Error(`[CesiumEffects] generator baseline not ready: ${name}`)
    }
    return buffer
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    // Selected LUTs and viewer textures can alias a source entry. These maps
    // describe one texture owner, not independent ref-counted leases.
    const textures = new Set(this.pendingTextures)
    for (const texture of this.textures.values()) textures.add(texture)
    for (const source of this.atmosphereSources.values()) {
      for (const texture of source.values()) textures.add(texture)
    }
    for (const texture of this.lutViewerOverrides.values()) textures.add(texture)

    // Detach public lookups before abort listeners or child cleanup can reenter.
    this.pendingTextures.clear()
    this.textures.clear()
    this.atmosphereSources.clear()
    this.lutViewerOverrides.clear()
    this.binaryBuffers.clear()
    this.generatorBaselineBuffers.clear()
    this.combinedSources.clear()
    this.lightDataSources.clear()
    this.stars = undefined
    this.haldClutSize = undefined
    this.haldClutFilm = undefined
    try {
      this.loadAbort.abort()
    } catch {
      this.cleanupFailures.push('abort-loads')
    }
    for (const [index, texture] of [...textures].entries()) {
      this.releaseTexture(texture, `texture.${index}`)
    }
    if (this.cleanupFailures.length > 0) {
      throw new AssetStoreCleanupError('destroy', this.cleanupFailures)
    }
  }

  private releaseTexture(texture: CesiumTexture | CesiumTexture3D, label: string): void {
    if (this.releaseAttempts.has(texture)) return
    this.releaseAttempts.add(texture)
    try {
      if (!texture.isDestroyed()) texture.destroy()
    } catch {
      // Fixed labels only: never expose URLs/credentials from cleanup errors.
      this.cleanupFailures.push(label)
    }
  }

  private async loadHalf2D(
    name: string,
    path: string,
    byteLength: number,
    dimensions: BinaryTexture2D,
    pixelFormat: PixelFormat = PixelFormat.RGBA,
    expandToFloat = false
  ): Promise<void> {
    const buffer = await fetchChecked(path, byteLength, this.loadAbort.signal)
    this.assertAlive()
    this.binaryBuffers.set(name, buffer)
    this.textures.set(
      name,
      new Texture({
        context: this.context as any,
        source: {
          width: dimensions.width,
          height: dimensions.height,
          arrayBufferView: expandToFloat
            ? expandSourceFloat16(buffer)
            : new Uint16Array(buffer)
        },
        pixelFormat,
        pixelDatatype: expandToFloat ? PixelDatatype.FLOAT : PixelDatatype.HALF_FLOAT,
        sampler: clampLinear(),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadFloat2D(
    name: string,
    path: string,
    byteLength: number,
    width: number,
    height: number
  ): Promise<void> {
    const buffer = await fetchChecked(path, byteLength, this.loadAbort.signal)
    this.assertAlive()
    this.binaryBuffers.set(name, buffer)
    this.textures.set(
      name,
      new Texture({
        context: this.context as any,
        source: { width, height, arrayBufferView: new Float32Array(buffer) },
        pixelFormat: PixelFormat.RGBA,
        pixelDatatype: PixelDatatype.FLOAT,
        sampler: clampLinear(),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadExr2D(
    path: string,
    width: number,
    height: number
  ): Promise<CesiumTexture> {
    const response = await fetch(`${ROOT}/${path}`, { signal: this.loadAbort.signal })
    if (!response.ok) throw new Error(`[CesiumEffects] asset ${path}: HTTP ${response.status}`)
    const parsed = decodeSourceEXR(await response.arrayBuffer())
    if (parsed.width !== width || parsed.height !== height) {
      throw new Error(
        `[CesiumEffects] EXR ${path}: ${parsed.width}x${parsed.height} != ${width}x${height}`
      )
    }
    if (!(parsed.data instanceof Uint16Array) || parsed.data.length !== width * height * 4) {
      throw new Error(`[CesiumEffects] EXR ${path}: expected RGBA Float16 data`)
    }
    this.assertAlive()
    return new Texture({
      context: this.context as any,
        source: { width, height, arrayBufferView: expandSourceFloat16(parsed.data.buffer) },
        pixelFormat: PixelFormat.RGBA,
        pixelDatatype: PixelDatatype.FLOAT,
      sampler: clampLinear(),
      flipY: false,
      skipColorSpaceConversion: true
    })
  }

  private async loadExr3D(
    path: string,
    width: number,
    height: number,
    depth: number
  ): Promise<CesiumTexture3D> {
    const response = await fetch(`${ROOT}/${path}`, { signal: this.loadAbort.signal })
    if (!response.ok) throw new Error(`[CesiumEffects] asset ${path}: HTTP ${response.status}`)
    const parsed = decodeSourceEXR(await response.arrayBuffer())
    if (
      parsed.width !== width ||
      parsed.height !== height * depth ||
      !(parsed.data instanceof Uint16Array) ||
      parsed.data.length !== width * height * depth * 4
    ) {
      throw new Error(
        `[CesiumEffects] EXR ${path}: expected ${width}x${height * depth} RGBA Float16 atlas`
      )
    }
    this.assertAlive()
    return new Texture3D({
      context: this.context as any,
      source: {
        width,
        height,
        depth,
        arrayBufferView: expandSourceFloat16(parsed.data.buffer)
      },
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.FLOAT,
      sampler: clampLinear(),
      flipY: false,
      skipColorSpaceConversion: true
    })
  }

  private async loadHalf3D(
    name: string,
    path: string,
    byteLength: number,
    dimensions: BinaryTexture3D
  ): Promise<void> {
    const buffer = await fetchChecked(path, byteLength, this.loadAbort.signal)
    this.assertAlive()
    this.binaryBuffers.set(name, buffer)
    this.textures.set(
      name,
      new Texture3D({
        context: this.context as any,
        source: {
          width: dimensions.width,
          height: dimensions.height,
          depth: dimensions.depth,
          arrayBufferView: expandSourceFloat16(buffer)
        },
        pixelFormat: PixelFormat.RGBA,
        pixelDatatype: PixelDatatype.FLOAT,
        sampler: clampLinear(),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadByte3D(
    name: string,
    path: string,
    byteLength: number,
    width: number,
    height: number,
    depth: number,
    repeat: boolean
  ): Promise<void> {
    const buffer = await fetchChecked(path, byteLength, this.loadAbort.signal)
    this.assertAlive()
    this.textures.set(
      name,
      new Texture3D({
        context: this.context as any,
        source: { width, height, depth, arrayBufferView: new Uint8Array(buffer) },
        pixelFormat: PixelFormat.RED,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        sampler: repeat ? repeatLinear() : clampLinear(),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadSourceStbn(): Promise<void> {
    const buffer = await fetchSourceStbn(this.loadAbort.signal)
    this.assertAlive()
    this.textures.set(
      'stbn',
      new Texture3D({
        context: this.context as any,
        source: {
          width: 128,
          height: 128,
          depth: 64,
          arrayBufferView: new Uint8Array(buffer)
        },
        pixelFormat: PixelFormat.RED,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        // STBNLoader uses nearest filtering and repeat wrapping.
        sampler: new Sampler({
          wrapR: TextureWrap.REPEAT,
          wrapS: TextureWrap.REPEAT,
          wrapT: TextureWrap.REPEAT,
          minificationFilter: TextureMinificationFilter.NEAREST,
          magnificationFilter: TextureMagnificationFilter.NEAREST
        }),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadByte2D(
    name: string,
    path: string,
    byteLength: number,
    width: number,
    height: number,
    pixelFormat: PixelFormat,
    nearest = false
  ): Promise<void> {
    const buffer = await fetchChecked(path, byteLength, this.loadAbort.signal)
    this.assertAlive()
    this.textures.set(
      name,
      new Texture({
        context: this.context as any,
        source: { width, height, arrayBufferView: new Uint8Array(buffer) },
        pixelFormat,
        pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
        sampler: nearest ? clampNearest() : clampLinear(),
        flipY: false,
        skipColorSpaceConversion: true
      })
    )
  }

  private async loadImage(name: string, path: string, repeat: boolean, width: number, height: number): Promise<void> {
    const response = await fetch(`${ROOT}/${path}`, { signal: this.loadAbort.signal })
    if (!response.ok) throw new Error(`[CesiumEffects] asset ${path}: HTTP ${response.status}`)
    const image = await createImageBitmap(await response.blob(), {
      // Source TextureLoader uses an HTML image with flipY=true. WebGL ignores
      // UNPACK_FLIP_Y_WEBGL for ImageBitmap: own the single flip at decode time.
      imageOrientation: 'flipY',
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none'
    })
    try {
      this.assertAlive()
      if (image.width !== width || image.height !== height) {
        throw new Error(`[CesiumEffects] asset ${path} dimensions: ${image.width}x${image.height}, expected ${width}x${height}`)
      }
      let texture: CesiumTexture | undefined
      try {
        texture = new Texture({
          context: this.context as any,
          source: image,
          sampler: repeat ? repeatMipmapLinear() : clampLinear(),
          pixelFormat: PixelFormat.RGBA,
          pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
          preMultiplyAlpha: false,
          flipY: false,
          skipColorSpaceConversion: true
        })
        // Source r3f/Clouds.tsx installs LinearMipMapLinearFilter, and the
        // cloud medium samples LocalWeather with explicit textureLod calls.
        texture.generateMipmap()
        this.textures.set(name, texture)
      } catch (error) {
        if (texture != null && !texture.isDestroyed()) texture.destroy()
        throw error
      }
    } finally {
      image.close()
    }
  }

  private assertAlive(): void {
    if (this.destroyed) throw new Error('[CesiumEffects] asset store destroyed during load')
  }
}
