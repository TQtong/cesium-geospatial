import { Matrix4, PixelDatatype, PixelFormat, TextureMagnificationFilter, TextureMinificationFilter } from 'cesium'
import sourceCubeProgram from '../source-port/source-lens-environment-program.json'
import {
  CubeMap, Sampler, SourceLensCubeConversion, TextureWrap, copyFramebufferTextureToCubeMapFace,
  type CesiumCubeMap, type CesiumPrivateContext, type CesiumTexture
} from '../bridge/cesium-1.133'

const FACE_NAMES = ['positiveX', 'negativeX', 'positiveY', 'negativeY', 'positiveZ', 'negativeZ'] as const

/** Diagnostic matrices from the same pinned negative-FOV faces actually drawn
 * by SourceLensCubeConversion. No second camera implementation/runtime. */
export function sourceLensCubeMatrices() {
  const matrix = (values: Array<number | string>) =>
    Matrix4.fromArray(values.map(value => value === '-0' ? -0 : Number(value)))
  return sourceCubeProgram.faces.map(face => ({
    inverseProjection: Matrix4.inverse(matrix(face.projectionMatrix), new Matrix4()),
    inverseView: Matrix4.inverse(matrix(face.viewMatrix), new Matrix4())
  }))
}

/** WebGLEnvironments.getCube → WebGLCubeRenderTarget.fromEquirectangularTexture.
 * The source uses image.height (2048), linear half-float faces and no mipmaps.
 * Original BackSide BoxGeometry and shader stages use a reusable Cesium scratch.
 * No inverse-projection replacement, filtering or lighting is invented.
 */
export class SourceLensFlareEnvironment {
  readonly cleanupFailures: Array<{ resource: string; error: unknown }> = []
  private cubeMap?: CesiumCubeMap
  private destroyed = false
  private readonly context: CesiumPrivateContext
  private readonly input: CesiumTexture

  constructor(context: CesiumPrivateContext, input: CesiumTexture) {
    this.context = context
    this.input = input
  }

  get texture(): CesiumCubeMap {
    if (this.cubeMap == null || this.destroyed) throw new Error('[CesiumEffects] lens environment not ready')
    return this.cubeMap
  }

  execute(): CesiumCubeMap {
    if (this.destroyed) throw new Error('[CesiumEffects] lens environment destroyed')
    if (this.cubeMap != null) return this.cubeMap
    const size = this.input.height
    let faceIndex = 0
    const conversion = new SourceLensCubeConversion(() => this.input)
    let candidate: CesiumCubeMap | undefined
    let failed = false
    let primaryError: unknown
    try {
      candidate = new CubeMap({
        context: this.context as any, width: size, height: size,
        pixelFormat: PixelFormat.RGBA, pixelDatatype: PixelDatatype.HALF_FLOAT,
        flipY: false, skipColorSpaceConversion: true,
        sampler: new Sampler({
          wrapS: TextureWrap.CLAMP_TO_EDGE, wrapT: TextureWrap.CLAMP_TO_EDGE,
          minificationFilter: TextureMinificationFilter.LINEAR,
          magnificationFilter: TextureMagnificationFilter.LINEAR
        })
      })
      for (faceIndex = 0; faceIndex < FACE_NAMES.length; faceIndex += 1) {
        const scratch = conversion.execute(this.context, size, faceIndex)
        copyFramebufferTextureToCubeMapFace(this.context, scratch, candidate, FACE_NAMES[faceIndex], size, size)
      }
    } catch (error) {
      failed = true
      primaryError = error
    }
    // Source getCube publishes only after conversion has returned successfully,
    // including scratch cleanup. Preserve draw/copy errors if cleanup also fails.
    try {
      conversion.destroy()
    } catch (error) {
      if (conversion.cleanupFailures?.length) {
        this.cleanupFailures.push(...conversion.cleanupFailures.map(failure => ({
          resource: `conversion.${failure.resource}`, error: failure.error
        })))
      } else {
        this.cleanupFailures.push({ resource: 'conversion', error })
      }
      if (!failed) {
        failed = true
        primaryError = error
      }
    }
    if (failed) {
      this.destroyed = true
      this.releaseCube(candidate)
      throw primaryError
    }
    this.cubeMap = candidate!
    return this.cubeMap
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const cubeMap = this.cubeMap
    this.cubeMap = undefined
    const firstFailure = this.cleanupFailures.length
    this.releaseCube(cubeMap)
    if (this.cleanupFailures.length > firstFailure) throw this.cleanupFailures[firstFailure].error
  }

  private releaseCube(cubeMap: CesiumCubeMap | undefined): void {
    try {
      if (cubeMap != null && !cubeMap.isDestroyed()) cubeMap.destroy()
    } catch (error) {
      this.cleanupFailures.push({ resource: 'cube', error })
    }
  }
}
