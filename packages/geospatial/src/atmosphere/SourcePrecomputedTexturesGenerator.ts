import {
  BlendEquation,
  BlendFunction,
  BoundingRectangle,
  Matrix3,
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  Framebuffer,
  RenderState,
  Sampler,
  Texture,
  Texture3D,
  TextureWrap,
  copyFramebufferToTexture3DSlice,
  readCesiumFramebufferFloatRgba,
  readCesiumTextureFloatRgba,
  type CesiumFramebuffer,
  type CesiumPrivateContext,
  type CesiumPrivateDrawCommand,
  type CesiumTexture,
  type CesiumTexture3D
} from '../bridge/cesium-1.133'
import type { UniformValue } from '../framegraph/FullscreenPass'
import { createSourceAtmosphereParameterUniforms } from '../source-port/SourceAtmosphereUniforms'
import {
  SOURCE_LUT_DIMENSIONS,
  SOURCE_ATMOSPHERE_DENSITY_UNIFORM_PROBE_SHADER,
  SOURCE_ATMOSPHERE_HIGHER_ORDER_UNIFORM_PROBE_SHADER,
  SOURCE_SCATTERING_DENSITY_SHADER,
  SOURCE_TRANSMITTANCE_PRECOMPUTE_SHADER,
  createSourceDirectIrradianceShader,
  createSourceIndirectIrradianceShader,
  createSourceMultipleScatteringShader,
  createSourceSingleScatteringShader
} from '../source-port/SourcePrecomputeShaders'

interface Target2D {
  texture: CesiumTexture
  framebuffer: CesiumFramebuffer
  width: number
  height: number
}

type LutAllocation = CesiumTexture | CesiumTexture3D | CesiumFramebuffer

class LutConstructionRollbackError extends Error {
  readonly cause: unknown
  readonly errors: readonly unknown[]

  constructor(cause: unknown, cleanupErrors: unknown[]) {
    super(`[CesiumEffects] LUT construction failed: ${String(cause)}; rollback: ${cleanupErrors.map(String).join('; ')}`)
    this.name = 'LutConstructionRollbackError'
    this.cause = cause
    this.errors = [cause, ...cleanupErrors]
  }
}

export interface SourcePrecomputedTextures {
  transmittance: CesiumTexture
  scattering: CesiumTexture3D
  irradiance: CesiumTexture
  singleMie?: CesiumTexture3D
  higherOrder: CesiumTexture3D
  /** Sum of the local source terms for finite-ray integration in the Tiles stories. */
  scatteringDensity?: CesiumTexture3D
}

export interface LutValidationMetrics {
  normalizedRmse: number
  maxAbsoluteError: number
  actualMinimum: number
  actualMaximum: number
  actualMean: number
  maxErrorIndex: number
  expectedAtMaxError: number
  actualAtMaxError: number
}

function halfToFloat(value: number): number {
  const sign = (value & 0x8000) === 0 ? 1 : -1
  const exponent = (value >>> 10) & 0x1f
  const fraction = value & 0x3ff
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024)
  if (exponent === 0x1f) return fraction === 0 ? sign * Infinity : Number.NaN
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024)
}

const identityLuminance = Matrix3.clone(Matrix3.IDENTITY)
const precomputePixelDatatype = PixelDatatype.FLOAT

function linearSampler(): any {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    wrapR: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

function createTarget2D(
  context: CesiumPrivateContext,
  width: number,
  height: number,
  allocations: LutAllocation[]
): Target2D {
  const texture = new Texture({
    context: context as any,
    width,
    height,
    pixelFormat: PixelFormat.RGBA,
    pixelDatatype: precomputePixelDatatype,
    sampler: linearSampler()
  })
  allocations.push(texture)
  const framebuffer = new Framebuffer({
    context: context as any,
    colorTextures: [texture],
    destroyAttachments: false
  })
  allocations.push(framebuffer)
  return { texture, framebuffer, width, height }
}

function createTarget3D(
  context: CesiumPrivateContext,
  width: number,
  height: number,
  depth: number,
  allocations: LutAllocation[]
): CesiumTexture3D {
  const texture = new Texture3D({
    context: context as any,
    width,
    height,
    depth,
    pixelFormat: PixelFormat.RGBA,
    pixelDatatype: precomputePixelDatatype,
    sampler: linearSampler(),
    flipY: false,
    skipColorSpaceConversion: true
  })
  allocations.push(texture)
  return texture
}

class PrecomputeCommand {
  private readonly context: CesiumPrivateContext
  private readonly values: Record<string, UniformValue>
  private readonly command: CesiumPrivateDrawCommand

  constructor(
    context: CesiumPrivateContext,
    fragmentShader: string,
    width: number,
    height: number,
    uniforms: Record<string, UniformValue>,
    additive = false
  ) {
    this.context = context
    this.values = { ...uniforms }
    const uniformMap: Record<string, () => unknown> = {}
    for (const name of Object.keys(this.values)) {
      uniformMap[name] = () => {
        const value = this.values[name]
        return typeof value === 'function' ? (value as () => unknown)() : value
      }
    }
    this.command = context.createViewportQuadCommand(fragmentShader, {
      uniformMap,
      owner: this,
      renderState: RenderState.fromCache({
        viewport: new BoundingRectangle(0, 0, width, height),
        blending: additive
          ? {
              enabled: true,
              equationRgb: BlendEquation.ADD,
              equationAlpha: BlendEquation.ADD,
              functionSourceRgb: BlendFunction.ONE,
              functionSourceAlpha: BlendFunction.ONE,
              functionDestinationRgb: BlendFunction.ONE,
              functionDestinationAlpha: BlendFunction.ONE
            }
          : { enabled: false }
      })
    })
  }

  execute(framebuffer: CesiumFramebuffer, values: Record<string, UniformValue> = {}): void {
    Object.assign(this.values, values)
    this.command.framebuffer = framebuffer
    this.command.execute(this.context)
  }

  destroy(): void {
    this.command.shaderProgram?.destroy?.()
  }
}

const SUM_3D_SLICE_SHADER = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D accumulatedTexture;
uniform sampler2D contributionTexture;
uniform int layer;
in vec2 v_textureCoordinates;
layout(location = 0) out vec4 out_FragColor;
void main() {
  vec3 uvw = vec3(v_textureCoordinates, (float(layer) + 0.5) / 32.0);
  out_FragColor = texture(accumulatedTexture, uvw)
    + texture(contributionTexture, v_textureCoordinates);
}
`

function nextIdle(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('[CesiumEffects] LUT generation canceled', 'AbortError'))
      return
    }
    const request = globalThis.requestIdleCallback
    const abort = () => {
      if (request != null) globalThis.cancelIdleCallback?.(handle as number)
      else clearTimeout(handle)
      signal?.removeEventListener('abort', abort)
      reject(new DOMException('[CesiumEffects] LUT generation canceled', 'AbortError'))
    }
    const resume = () => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }
    signal?.addEventListener('abort', abort, { once: true })
    // Cesium can continuously fill the frame budget while real Tiles stream.
    // An idle request without a timeout may never run, stranding ready forever.
    // Bound only the host scheduling wait; all source passes/orders and the
    // existing cancellation boundaries still execute without approximation.
    const handle = request != null ? request(resume, { timeout: 100 }) : setTimeout(resume, 0)
  })
}

/** Direct Cesium port of three-atmosphere `PrecomputedTexturesGenerator`. */
export class SourcePrecomputedTexturesGenerator {
  readonly textures: SourcePrecomputedTextures

  private readonly context: CesiumPrivateContext
  private readonly atmosphereUniforms: Record<string, UniformValue>
  private readonly commands: PrecomputeCommand[] = []
  private readonly transmittance: Target2D
  private readonly uniformProbe: Target2D
  private readonly deltaIrradiance: Target2D
  private readonly irradianceA: Target2D
  private readonly sliceScratch: Target2D
  private readonly sliceSum: Target2D
  private readonly deltaRayleigh: CesiumTexture3D
  private readonly deltaMie: CesiumTexture3D
  private readonly deltaDensity: CesiumTexture3D
  private readonly scatteringA: CesiumTexture3D
  private readonly scatteringB: CesiumTexture3D
  private readonly singleMie?: CesiumTexture3D
  private readonly higherOrderA: CesiumTexture3D
  private readonly higherOrderB: CesiumTexture3D
  private scatteringCurrent: CesiumTexture3D
  private higherOrderCurrent: CesiumTexture3D
  private outputTransferred = false
  private completed = false
  private destroyed = false

  constructor(context: CesiumPrivateContext, { combinedScattering = true, retainDensity = false } = {}) {
    this.context = context
    const d = SOURCE_LUT_DIMENSIONS
    this.atmosphereUniforms = createSourceAtmosphereParameterUniforms()
    // Journal returned owners immediately, including a 2D texture whose FBO fails.
    // A constructor that throws before returning its own GL handle is an engine boundary.
    const allocations: LutAllocation[] = []
    const target2D = (width: number, height: number) =>
      createTarget2D(context, width, height, allocations)
    const target3D = () => createTarget3D(
      context, d.scatteringWidth, d.scatteringHeight, d.scatteringDepth, allocations
    )
    try {
      this.transmittance = target2D(d.transmittanceWidth, d.transmittanceHeight)
      this.uniformProbe = target2D(1, 1)
      this.deltaIrradiance = target2D(d.irradianceWidth, d.irradianceHeight)
      this.irradianceA = target2D(d.irradianceWidth, d.irradianceHeight)
      this.sliceScratch = target2D(d.scatteringWidth, d.scatteringHeight)
      this.sliceSum = target2D(d.scatteringWidth, d.scatteringHeight)
      this.deltaRayleigh = target3D()
      this.deltaMie = target3D()
      this.deltaDensity = target3D()
      this.scatteringA = target3D()
      this.scatteringB = target3D()
      if (!combinedScattering) this.singleMie = target3D()
      this.higherOrderA = target3D()
      this.higherOrderB = target3D()
      this.scatteringCurrent = this.scatteringA
      this.higherOrderCurrent = this.higherOrderA
      this.textures = {
        transmittance: this.transmittance.texture,
        scattering: this.scatteringCurrent,
        irradiance: this.irradianceA.texture,
        singleMie: this.singleMie,
        higherOrder: this.higherOrderCurrent,
        scatteringDensity: retainDensity ? target3D() : undefined
      }
    } catch (error) {
      const cleanupErrors: unknown[] = []
      for (const allocation of allocations.reverse()) {
        try {
          if (!allocation.isDestroyed()) allocation.destroy()
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError)
        }
      }
      if (cleanupErrors.length > 0) {
        throw new LutConstructionRollbackError(error, cleanupErrors)
      }
      throw error
    }
  }

  async update(signal?: AbortSignal): Promise<SourcePrecomputedTextures> {
    this.assertActive(signal)
    this.completed = false
    const d = SOURCE_LUT_DIMENSIONS

    this.command(
      SOURCE_ATMOSPHERE_DENSITY_UNIFORM_PROBE_SHADER,
      1,
      1,
      this.atmosphereUniforms
    ).execute(
      this.uniformProbe.framebuffer
    )
    let probe = this.readTarget(this.uniformProbe)
    if (
      Math.abs(probe[0] - 1) > 1e-3 ||
      Math.abs(probe[1] - 0.125) > 1e-3 ||
      Math.abs(probe[2] - 1) > 1e-3 ||
      Math.abs(probe[3] - 1) > 1e-3
    ) {
      throw new Error(
        `[CesiumEffects] atmosphere density uniform bridge mismatch: ${Array.from(probe)}`
      )
    }
    this.command(
      SOURCE_ATMOSPHERE_HIGHER_ORDER_UNIFORM_PROBE_SHADER,
      1,
      1,
      this.atmosphereUniforms
    ).execute(this.uniformProbe.framebuffer)
    probe = this.readTarget(this.uniformProbe)
    if (Array.from(probe).some(value => Math.abs(value - 1) > 1e-3)) {
      throw new Error(
        `[CesiumEffects] atmosphere higher-order uniform bridge mismatch: ${Array.from(probe)}`
      )
    }

    this.command(
      SOURCE_TRANSMITTANCE_PRECOMPUTE_SHADER,
      d.transmittanceWidth,
      d.transmittanceHeight,
      this.atmosphereUniforms
    ).execute(this.transmittance.framebuffer)
    this.command(
      createSourceDirectIrradianceShader('deltaIrradiance'),
      d.irradianceWidth,
      d.irradianceHeight,
      { ...this.atmosphereUniforms, transmittanceTexture: this.transmittance.texture }
    ).execute(this.deltaIrradiance.framebuffer)
    this.command(
      createSourceDirectIrradianceShader('irradiance'),
      d.irradianceWidth,
      d.irradianceHeight,
      { ...this.atmosphereUniforms, transmittanceTexture: this.transmittance.texture }
    ).execute(this.irradianceA.framebuffer)
    await nextIdle(signal)
    this.assertActive(signal)

    this.render3D(
      createSourceSingleScatteringShader('deltaRayleigh'),
      this.deltaRayleigh,
      {
        ...this.atmosphereUniforms,
        luminanceFromRadiance: identityLuminance,
        transmittanceTexture: this.transmittance.texture,
        layer: 0
      }
    )
    this.render3D(createSourceSingleScatteringShader('deltaMie'), this.deltaMie, {
      ...this.atmosphereUniforms,
      luminanceFromRadiance: identityLuminance,
      transmittanceTexture: this.transmittance.texture,
      layer: 0
    })
    this.render3D(createSourceSingleScatteringShader('scattering'), this.scatteringCurrent, {
      ...this.atmosphereUniforms,
      luminanceFromRadiance: identityLuminance,
      transmittanceTexture: this.transmittance.texture,
      layer: 0
    })
    if (this.singleMie != null) {
      this.render3D(createSourceSingleScatteringShader('singleMieScattering'), this.singleMie, {
        ...this.atmosphereUniforms,
        luminanceFromRadiance: identityLuminance,
        transmittanceTexture: this.transmittance.texture,
        layer: 0
      })
    }
    await nextIdle(signal)
    this.assertActive(signal)

    for (let scatteringOrder = 2; scatteringOrder <= 4; scatteringOrder += 1) {
      // ComputeMultipleScattering is linear in the density. Keep the original
      // per-order delta for precomputation and sum a second copy for short rays.
      const density = this.textures.scatteringDensity
      this.render3D(SOURCE_SCATTERING_DENSITY_SHADER, this.deltaDensity, {
        ...this.atmosphereUniforms,
        transmittanceTexture: this.transmittance.texture,
        singleRayleighScatteringTexture: this.deltaRayleigh,
        singleMieScatteringTexture: this.deltaMie,
        multipleScatteringTexture: this.deltaRayleigh,
        irradianceTexture: this.deltaIrradiance.texture,
        scatteringOrder,
        layer: 0
      }, scatteringOrder > 2 ? density : undefined, density)

      this.command(
        createSourceIndirectIrradianceShader('deltaIrradiance'),
        d.irradianceWidth,
        d.irradianceHeight,
        {
          ...this.atmosphereUniforms,
          luminanceFromRadiance: identityLuminance,
          singleRayleighScatteringTexture: this.deltaRayleigh,
          singleMieScatteringTexture: this.deltaMie,
          multipleScatteringTexture: this.deltaRayleigh,
          scatteringOrder: scatteringOrder - 1
        }
      ).execute(this.deltaIrradiance.framebuffer)

      this.command(
        createSourceIndirectIrradianceShader('irradiance'),
        d.irradianceWidth,
        d.irradianceHeight,
        {
          ...this.atmosphereUniforms,
          luminanceFromRadiance: identityLuminance,
          singleRayleighScatteringTexture: this.deltaRayleigh,
          singleMieScatteringTexture: this.deltaMie,
          multipleScatteringTexture: this.deltaRayleigh,
          scatteringOrder: scatteringOrder - 1
        },
        true
      ).execute(this.irradianceA.framebuffer)

      this.render3D(
        createSourceMultipleScatteringShader('deltaMultipleScattering'),
        this.deltaRayleigh,
        {
          ...this.atmosphereUniforms,
          luminanceFromRadiance: identityLuminance,
          transmittanceTexture: this.transmittance.texture,
          scatteringDensityTexture: this.deltaDensity,
          layer: 0
        }
      )
      const scatteringNext =
        this.scatteringCurrent === this.scatteringA ? this.scatteringB : this.scatteringA
      this.render3D(
        createSourceMultipleScatteringShader('scattering'),
        scatteringNext,
        {
          ...this.atmosphereUniforms,
          luminanceFromRadiance: identityLuminance,
          transmittanceTexture: this.transmittance.texture,
          scatteringDensityTexture: this.deltaDensity,
          layer: 0
        },
        this.scatteringCurrent
      )
      this.scatteringCurrent = scatteringNext
      const higherOrderNext =
        this.higherOrderCurrent === this.higherOrderA
          ? this.higherOrderB
          : this.higherOrderA
      this.render3D(
        createSourceMultipleScatteringShader('scattering'),
        higherOrderNext,
        {
          ...this.atmosphereUniforms,
          luminanceFromRadiance: identityLuminance,
          transmittanceTexture: this.transmittance.texture,
          scatteringDensityTexture: this.deltaDensity,
          layer: 0
        },
        this.higherOrderCurrent
      )
      this.higherOrderCurrent = higherOrderNext
      await nextIdle(signal)
      this.assertActive(signal)
    }

    this.textures.scattering = this.scatteringCurrent
    this.textures.higherOrder = this.higherOrderCurrent
    this.completed = true
    return this.textures
  }

  transferOutputs(): SourcePrecomputedTextures {
    if (this.destroyed || !this.completed || this.outputTransferred) {
      throw new Error('[CesiumEffects] LUT outputs incomplete, destroyed or already transferred')
    }
    this.outputTransferred = true
    return this.textures
  }

  private assertActive(signal?: AbortSignal): void {
    if (this.destroyed || signal?.aborted) {
      throw new DOMException('[CesiumEffects] LUT generation canceled or destroyed', 'AbortError')
    }
    if (this.outputTransferred) throw new Error('[CesiumEffects] LUT generator no longer owns outputs')
  }

  validate2D(
    name: 'transmittance' | 'irradiance',
    baseline: ArrayBuffer
  ): LutValidationMetrics {
    const target = name === 'transmittance' ? this.transmittance : this.irradianceA
    const actual = this.readTarget(target)
    return this.compareWithHalfBaseline(name, actual, baseline)
  }

  validate3D(
    name: 'scattering' | 'single-mie' | 'higher-order',
    baseline: ArrayBuffer
  ): LutValidationMetrics {
    const texture =
      name === 'scattering'
        ? this.scatteringCurrent
        : name === 'single-mie'
          ? this.singleMie
          : this.higherOrderCurrent
    if (texture == null) throw new Error(`[CesiumEffects] ${name} absent from combined LUT topology`)
    return this.compareWithHalfBaseline(name, this.readTexture3D(texture), baseline)
  }

  /** Source generator publishes FloatType imageData for SunDirectionalLight/SkyLightProbe. */
  readLightData(): { transmittance: Float32Array; irradiance: Float32Array } {
    this.assertActive()
    if (!this.completed) throw new Error('[CesiumEffects] LUT light data not complete')
    return {
      transmittance: this.readTarget(this.transmittance),
      irradiance: this.readTarget(this.irradianceA)
    }
  }

  private compareWithHalfBaseline(
    name: string,
    actual: Float32Array,
    baseline: ArrayBuffer
  ): LutValidationMetrics {
    const expectedHalf = new Uint16Array(baseline)
    if (expectedHalf.length !== actual.length) {
      throw new Error(`[CesiumEffects] ${name} validation length mismatch`)
    }
    let squaredError = 0
    let maxAbsoluteError = 0
    let minimum = Infinity
    let maximum = -Infinity
    let actualMinimum = Infinity
    let actualMaximum = -Infinity
    let actualSum = 0
    let maxErrorIndex = -1
    let expectedAtMaxError = 0
    let actualAtMaxError = 0
    for (let i = 0; i < actual.length; i += 1) {
      const expected = halfToFloat(expectedHalf[i])
      if (!Number.isFinite(expected) || !Number.isFinite(actual[i])) {
        throw new Error(
          `[CesiumEffects] ${name} validation contains non-finite texel at ${i}: ${actual[i]} vs ${expected}`
        )
      }
      const error = Math.abs(actual[i] - expected)
      squaredError += error * error
      if (error > maxAbsoluteError) {
        maxAbsoluteError = error
        maxErrorIndex = i
        expectedAtMaxError = expected
        actualAtMaxError = actual[i]
      }
      minimum = Math.min(minimum, expected)
      maximum = Math.max(maximum, expected)
      actualMinimum = Math.min(actualMinimum, actual[i])
      actualMaximum = Math.max(actualMaximum, actual[i])
      actualSum += actual[i]
    }
    const rmse = Math.sqrt(squaredError / actual.length)
    return {
      normalizedRmse: rmse / Math.max(maximum - minimum, 1e-8),
      maxAbsoluteError,
      actualMinimum,
      actualMaximum,
      actualMean: actualSum / actual.length,
      maxErrorIndex,
      expectedAtMaxError,
      actualAtMaxError
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.commands.forEach(command => command.destroy())
    this.destroyTarget(this.deltaIrradiance)
    this.destroyTarget(this.uniformProbe)
    this.destroyTarget(this.sliceScratch)
    this.destroyTarget(this.sliceSum)
    for (const texture of [this.deltaRayleigh, this.deltaMie, this.deltaDensity]) {
      if (!texture.isDestroyed()) texture.destroy()
    }
    if (!this.outputTransferred) {
      this.destroyTarget(this.transmittance)
      this.destroyTarget(this.irradianceA)
      for (const texture of [
        this.scatteringA,
        this.scatteringB,
        this.singleMie,
        this.textures.scatteringDensity,
        this.higherOrderA,
        this.higherOrderB
      ]) {
        if (texture != null && !texture.isDestroyed()) texture.destroy()
      }
    } else {
      this.destroyFramebufferOnly(this.transmittance)
      this.destroyFramebufferOnly(this.irradianceA)
      for (const texture of [
        this.scatteringCurrent === this.scatteringA ? this.scatteringB : this.scatteringA,
        this.higherOrderCurrent === this.higherOrderA ? this.higherOrderB : this.higherOrderA
      ]) {
        if (!texture.isDestroyed()) texture.destroy()
      }
    }
  }

  private command(
    fragmentShader: string,
    width: number,
    height: number,
    uniforms: Record<string, UniformValue>,
    additive = false
  ): PrecomputeCommand {
    const command = new PrecomputeCommand(
      this.context,
      fragmentShader,
      width,
      height,
      uniforms,
      additive
    )
    this.commands.push(command)
    return command
  }

  private render3D(
    fragmentShader: string,
    target: CesiumTexture3D,
    uniforms: Record<string, UniformValue>,
    accumulatedTexture?: CesiumTexture3D,
    separateSumTarget?: CesiumTexture3D
  ): void {
    const d = SOURCE_LUT_DIMENSIONS
    const source = this.command(
      fragmentShader,
      d.scatteringWidth,
      d.scatteringHeight,
      uniforms
    )
    const sum = accumulatedTexture != null
      ? this.command(SUM_3D_SLICE_SHADER, d.scatteringWidth, d.scatteringHeight, {
          accumulatedTexture,
          contributionTexture: this.sliceScratch.texture,
          layer: 0
        })
      : undefined
    for (let layer = 0; layer < d.scatteringDepth; layer += 1) {
      source.execute(this.sliceScratch.framebuffer, { layer })
      if (separateSumTarget != null) {
        copyFramebufferToTexture3DSlice(
          this.context, this.sliceScratch.framebuffer, target, layer, d.scatteringWidth, d.scatteringHeight
        )
      }
      const copySource = sum == null ? this.sliceScratch : this.sliceSum
      if (sum != null) {
        sum.execute(this.sliceSum.framebuffer, { layer, accumulatedTexture })
      }
      copyFramebufferToTexture3DSlice(
        this.context,
        copySource.framebuffer,
        separateSumTarget ?? target,
        layer,
        d.scatteringWidth,
        d.scatteringHeight
      )
    }
  }

  private readTarget(target: Target2D): Float32Array {
    return readCesiumFramebufferFloatRgba(
      this.context,
      target.framebuffer,
      target.width,
      target.height
    )
  }

  private readTexture3D(texture: CesiumTexture3D): Float32Array {
    const d = SOURCE_LUT_DIMENSIONS
    return readCesiumTextureFloatRgba(
      this.context,
      texture,
      d.scatteringWidth,
      d.scatteringHeight,
      d.scatteringDepth
    )
  }

  private destroyTarget(target: Target2D): void {
    this.destroyFramebufferOnly(target)
    if (!target.texture.isDestroyed()) target.texture.destroy()
  }

  private destroyFramebufferOnly(target: Target2D): void {
    if (!target.framebuffer.isDestroyed()) target.framebuffer.destroy()
  }
}
