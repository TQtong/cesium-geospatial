import { Cartesian2, Cartesian4 } from 'cesium'

import type { CesiumPrivateContext, CesiumTexture } from '../bridge/cesium-1.133'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import {
  createSourceKawaseBlurShader,
  createSourceKawaseBlurVertexShader,
  createSourceLensCompositeShader,
  createSourceLensCompositeVertexShader,
  createSourceLensFeaturesShader,
  createSourceLensFeaturesVertexShader,
  createSourceLensThresholdShader,
  createSourceLensThresholdVertexShader,
  createSourceMipmapDownsampleShader,
  createSourceMipmapDownsampleVertexShader,
  createSourceMipmapUpsampleShader,
  createSourceMipmapUpsampleVertexShader,
  createSourceLensCopyShader,
  createSourceLensCopyVertexShader
} from '../source-port/SourcePostProcessShaders'
import {
  SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT,
  type LensFlareParameters
} from '../runtime/types'

const sourceLensDefaults = SOURCE_POST_PROCESS_PARAMETER_SNAPSHOT.lensFlare

/**
 * Cesium resource adapter for three-geospatial LensFlareEffect.
 * Pass topology and values are direct ports:
 * resolutionScale=.5, threshold=10/1, MipmapBlur levels=8/radius=.85,
 * Kawase SMALL=[0,1,1], ghost=.001, halo=.001, aberration=10,
 * final intensity=.005.
 */
export class SourceLensFlarePipeline {
  readonly cleanupFailures: Array<{ pass: string; error: unknown }> = []
  readonly passNames = [
    'lens-threshold',
    ...Array.from(
      { length: sourceLensDefaults.mipmapLevels },
      (_, index) => `lens-down-${index}`
    ),
    ...Array.from(
      { length: sourceLensDefaults.mipmapLevels - 1 },
      (_, index) => `lens-up-${sourceLensDefaults.mipmapLevels - 2 - index}`
    ),
    ...sourceLensDefaults.kawaseKernels.map((_, index) => `lens-kawase-${index}`),
    'lens-preblur-copy',
    'lens-features',
    'lens'
  ]

  private readonly context: CesiumPrivateContext
  private readonly threshold: FullscreenPass
  private readonly downsample: FullscreenPass[]
  private readonly upsample: FullscreenPass[]
  private readonly kawase: FullscreenPass[]
  private readonly preBlurCopy: FullscreenPass
  private readonly features: FullscreenPass
  private readonly composite?: FullscreenPass
  private readonly downInputs: Array<CesiumTexture | undefined> = []
  private readonly upInputs: Array<CesiumTexture | undefined> = []
  private readonly downTexelSizes = Array.from(
    { length: sourceLensDefaults.mipmapLevels },
    () => new Cartesian2()
  )
  private readonly upTexelSizes = Array.from(
    { length: sourceLensDefaults.mipmapLevels - 1 },
    () => new Cartesian2()
  )
  private readonly kawaseTexelSize = new Cartesian4()
  private readonly featureTexelSize = new Cartesian2()
  private sceneInput?: CesiumTexture
  private preBlurInput?: CesiumTexture
  private enabled = true
  private parameters: LensFlareParameters = {
    intensity: sourceLensDefaults.intensity,
    ghostAmount: sourceLensDefaults.ghostAmount,
    haloAmount: sourceLensDefaults.haloAmount
  }
  private destroyed = false

  constructor(context: CesiumPrivateContext, composerSamples = 0, composeOutput = true) {
    this.context = context
    if (!composeOutput) this.passNames = this.passNames.filter(name => name !== 'lens')
    this.threshold = new FullscreenPass({
      name: 'lens-threshold',
      vertexShader: createSourceLensThresholdVertexShader(),
      fragmentShader: createSourceLensThresholdShader(),
      uniforms: {
        inputBuffer: () => this.sceneInput,
        texelSize: () => this.featureTexelSize,
        thresholdLevel: sourceLensDefaults.thresholdLevel,
        thresholdRange: sourceLensDefaults.thresholdRange
      }
    })

    const downsampleShader = createSourceMipmapDownsampleShader()
    this.downsample = Array.from({ length: sourceLensDefaults.mipmapLevels }, (_, index) =>
      new FullscreenPass({
        name: `lens-down-${index}`,
        vertexShader: createSourceMipmapDownsampleVertexShader(),
        fragmentShader: downsampleShader,
        uniforms: {
          inputBuffer: () => this.downInputs[index],
          texelSize: () => this.downTexelSizes[index]
        }
      })
    )

    const upsampleShader = createSourceMipmapUpsampleShader()
    this.upsample = Array.from({ length: sourceLensDefaults.mipmapLevels - 1 }, (_, index) =>
      new FullscreenPass({
        name: `lens-up-${index}`,
        vertexShader: createSourceMipmapUpsampleVertexShader(),
        fragmentShader: upsampleShader,
        uniforms: {
          inputBuffer: () => this.upInputs[index],
          supportBuffer: () => this.downsample[index].outputTexture,
          texelSize: () => this.upTexelSizes[index],
          radius: sourceLensDefaults.mipmapRadius
        }
      })
    )

    const kawaseShader = createSourceKawaseBlurShader()
    const kernels = sourceLensDefaults.kawaseKernels
    this.kawase = []
    kernels.forEach((kernel, index) =>
      this.kawase.push(new FullscreenPass({
        name: `lens-kawase-${index}`,
        vertexShader: createSourceKawaseBlurVertexShader(),
        target: index >= 2 ? this.kawase[index % 2] : undefined,
        fragmentShader: kawaseShader,
        uniforms: {
          inputBuffer: () =>
            index === 0 ? this.threshold.outputTexture : this.kawase[index - 1].outputTexture,
          texelSize: () => this.kawaseTexelSize,
          kernel,
          scale: 1
        }
      }))
    )
    this.preBlurCopy = new FullscreenPass({
      name: 'lens-preblur-copy',
      vertexShader: createSourceLensCopyVertexShader(),
      fragmentShader: createSourceLensCopyShader(),
      uniforms: { inputBuffer: () => this.preBlurInput, opacity: 1 }
    })
    this.features = new FullscreenPass({
      name: 'lens-features',
      target: this.threshold,
      vertexShader: createSourceLensFeaturesVertexShader(),
      fragmentShader: createSourceLensFeaturesShader(),
      uniforms: {
        inputBuffer: () => this.preBlurCopy.outputTexture,
        texelSize: () => this.featureTexelSize,
        ghostAmount: () => this.parameters.ghostAmount,
        haloAmount: () => this.parameters.haloAmount,
        chromaticAberration: sourceLensDefaults.chromaticAberration
      }
    })
    this.composite = composeOutput ? new FullscreenPass({
      name: 'lens',
      multisampling: composerSamples,
      vertexShader: createSourceLensCompositeVertexShader(),
      fragmentShader: createSourceLensCompositeShader(),
      uniforms: {
        inputBuffer: () => this.sceneInput,
        bloomBuffer: () => this.upsample[0].outputTexture,
        featuresBuffer: () => this.features.outputTexture,
        intensity: () => this.parameters.intensity,
        e0BlendOpacity: 1
      }
    }) : undefined
  }

  /** A missing source Effect releases its targets without an update/draw. */
  deactivate(): void {
    if (!this.enabled) return
    this.enabled = false
    this.sceneInput = undefined
    const failures: string[] = []
    for (const pass of this.allPasses()) {
      try { pass.invalidate() } catch { failures.push(pass.name) }
    }
    if (failures.length > 0) throw new Error(`[CesiumEffects] Lens deactivation failed: ${failures.join(', ')}`)
  }

  execute(
    input: CesiumTexture,
    width: number,
    height: number,
    enabled: boolean,
    parameters: LensFlareParameters
  ): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source lens flare pipeline destroyed')
    this.sceneInput = input
    // LensFlare-Basic removes the effect when disabled. Release its GPU targets
    // once, bypass all lens draws, and lazily recreate them on re-enable.
    if (!enabled) {
      if (this.enabled) this.allPasses().forEach(pass => pass.invalidate())
      this.enabled = false
      return input
    }
    this.enabled = enabled
    this.parameters = parameters
    const lensWidth = Math.max(1, Math.round(width * sourceLensDefaults.resolutionScale))
    const lensHeight = Math.max(1, Math.round(height * sourceLensDefaults.resolutionScale))
    this.featureTexelSize.x = 1 / lensWidth
    this.featureTexelSize.y = 1 / lensHeight
    const threshold = this.threshold.execute(this.context, lensWidth, lensHeight)

    let previous = threshold
    let previousWidth = lensWidth
    let previousHeight = lensHeight
    const downWidths: number[] = []
    const downHeights: number[] = []
    for (let index = 0; index < this.downsample.length; ++index) {
      this.downInputs[index] = previous
      this.downTexelSizes[index].x = 1 / previousWidth
      this.downTexelSizes[index].y = 1 / previousHeight
      const targetWidth = Math.max(1, Math.round(previousWidth * 0.5))
      const targetHeight = Math.max(1, Math.round(previousHeight * 0.5))
      downWidths[index] = targetWidth
      downHeights[index] = targetHeight
      previous = this.downsample[index].execute(this.context, targetWidth, targetHeight)
      previousWidth = targetWidth
      previousHeight = targetHeight
    }

    for (let index = this.upsample.length - 1; index >= 0; --index) {
      this.upInputs[index] = previous
      this.upTexelSizes[index].x = 1 / previousWidth
      this.upTexelSizes[index].y = 1 / previousHeight
      previous = this.upsample[index].execute(
        this.context,
        downWidths[index],
        downHeights[index]
      )
      previousWidth = downWidths[index]
      previousHeight = downHeights[index]
    }

    this.kawaseTexelSize.x = 1 / lensWidth
    this.kawaseTexelSize.y = 1 / lensHeight
    this.kawaseTexelSize.z = 0.5 / lensWidth
    this.kawaseTexelSize.w = 0.5 / lensHeight
    const kawaseWidth = Math.max(1, Math.round(lensWidth * 0.5))
    const kawaseHeight = Math.max(1, Math.round(lensHeight * 0.5))
    let kawaseOutput = threshold
    for (const pass of this.kawase) {
      kawaseOutput = pass.execute(this.context, kawaseWidth, kawaseHeight)
    }
    this.preBlurInput = kawaseOutput
    this.preBlurCopy.execute(this.context, lensWidth, lensHeight)
    this.features.execute(this.context, lensWidth, lensHeight)
    // Imperative Vanilla combines Lens + Tone + Dither in a later single draw.
    // In that profile this method performs only the source LensEffect.update.
    return this.composite?.execute(this.context, width, height) ?? input
  }

  getPassTextures(): ReadonlyMap<string, CesiumTexture> {
    const result = new Map<string, CesiumTexture>()
    if (!this.enabled) return result
    const lastWriters = new Map<CesiumTexture, string>()
    for (const pass of this.allPasses()) {
      const texture = pass.outputTexture
      if (texture != null) lastWriters.set(texture, pass.name)
    }
    // A reused target is not a snapshot of an earlier pass. Publish only its
    // last writer (features / Kawase 2), never a mislabeled threshold / Kawase 0.
    for (const [texture, name] of lastWriters) result.set(name, texture)
    return result
  }

  get bloomTexture(): CesiumTexture | undefined { return this.upsample[0].outputTexture }
  get featuresTexture(): CesiumTexture | undefined { return this.features.outputTexture }

  get sampling() { return this.composite?.sampling }

  private allPasses(): FullscreenPass[] {
    return [
      this.threshold,
      ...this.downsample,
      ...this.upsample,
      ...this.kawase,
      this.preBlurCopy,
      this.features,
      ...(this.composite == null ? [] : [this.composite])
    ]
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.enabled = false
    this.sceneInput = undefined
    this.preBlurInput = undefined
    this.downInputs.length = 0
    this.upInputs.length = 0
    for (const pass of this.allPasses()) {
      try { pass.destroy() } catch (error) { this.cleanupFailures.push({ pass: pass.name, error }) }
    }
    if (this.cleanupFailures.length) throw this.cleanupFailures[0].error
  }
}
