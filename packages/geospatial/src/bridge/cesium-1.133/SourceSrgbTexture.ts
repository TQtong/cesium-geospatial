import { PixelDatatype, PixelFormat, TextureMinificationFilter } from 'cesium'
import { Sampler, Texture } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'
import { readCesiumTextureUnsignedByte } from './textureReadback'

/** r184 WebGLTextures selects SRGB8_ALPHA8 for unsigned-byte sRGB color maps.
 * Retain the encoded bytes and let the same WebGL2 sampler decode BEFORE filtering.
 * The borrowed Cesium texture and sampler are never changed or destroyed.
 */
export function createSourceSrgbTexture(context: CesiumPrivateContext, encoded: Texture): Texture {
  const gl = context._gl
  if (encoded.pixelDatatype !== PixelDatatype.UNSIGNED_BYTE || encoded._target !== gl.TEXTURE_2D ||
    (encoded.pixelFormat !== PixelFormat.RGBA && encoded.pixelFormat !== PixelFormat.RGB)) throw new Error('[CesiumEffects] sRGB view requires an uncompressed byte RGB(A) 2D color texture')
  const priorError = gl.getError()
  if (priorError !== gl.NO_ERROR) throw new Error(`[CesiumEffects] pre-existing GL error before sRGB view: ${priorError}`)
  const active = gl.getParameter(gl.ACTIVE_TEXTURE)
  gl.activeTexture(gl.TEXTURE0)
  const binding = gl.getParameter(gl.TEXTURE_BINDING_2D)
  const unpackBuffer = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING)
  const unpack = [gl.UNPACK_ALIGNMENT, gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS,
    gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_IMAGES, gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
    gl.UNPACK_COLORSPACE_CONVERSION_WEBGL].map(key => [key, gl.getParameter(key)] as const)
  let result: Texture | undefined
  try {
    // WebGL2 rejects RGBA8 -> SRGB8_ALPHA8 copyTexImage2D (INVALID_OPERATION).
    // Preserve byte identity explicitly; this happens once per immutable tile image.
    const bytes = readCesiumTextureUnsignedByte(context, encoded, encoded.width, encoded.height, 1, 'rgba')
    const sampler = encoded.sampler
    const min = sampler.minificationFilter
    // Source TileCompressionPlugin disables generated mipmaps on ordinary images.
    const minificationFilter = min === TextureMinificationFilter.NEAREST || min === TextureMinificationFilter.LINEAR
      ? min : TextureMinificationFilter.LINEAR
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
    unpack.forEach(([key]) => gl.pixelStorei(key, key === gl.UNPACK_ALIGNMENT ? 1 : 0))
    result = new Texture({ context, width: encoded.width, height: encoded.height,
      pixelFormat: PixelFormat.RGBA, pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      sampler: new Sampler({ wrapS: sampler.wrapS, wrapT: sampler.wrapT, minificationFilter,
        magnificationFilter: sampler.magnificationFilter, maximumAnisotropy: sampler.maximumAnisotropy }),
      flipY: false, skipColorSpaceConversion: true })
    unpack.forEach(([key]) => gl.pixelStorei(key, key === gl.UNPACK_ALIGNMENT ? 1 : 0))
    gl.bindTexture(gl.TEXTURE_2D, result._texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, encoded.width, encoded.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    const error = gl.getError()
    if (error !== gl.NO_ERROR) throw new Error(`[CesiumEffects] sRGB encoded copy failed: ${error}`)
    result._internalFormat = gl.SRGB8_ALPHA8
    return result
  } catch (error) {
    try { result?.destroy() } catch { /* Preserve the allocation/copy failure. */ }
    throw error
  } finally {
    gl.bindTexture(gl.TEXTURE_2D, binding)
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, unpackBuffer)
    unpack.forEach(([key, value]) => gl.pixelStorei(key, value))
    gl.activeTexture(active)
  }
}

/** Per-PVS ownership. Tile image storage is immutable; borrowed cache textures
 * remain owned by Cesium. Evict views when their image is unloaded or resampled.
 */
export class SourceSrgbTextureViews {
  private readonly views = new Map<Texture, { view: Texture; sampler: unknown }>()
  private destroyed = false
  constructor(private readonly context: CesiumPrivateContext) {}

  get(encoded: Texture): Texture {
    if (this.destroyed || encoded == null || encoded.isDestroyed()) throw new Error('[CesiumEffects] invalid sRGB texture owner')
    const cached = this.views.get(encoded)
    if (cached != null && cached.sampler === encoded.sampler) return cached.view
    const view = createSourceSrgbTexture(this.context, encoded)
    try { cached?.view.destroy() } catch (error) { view.destroy(); throw error }
    this.views.set(encoded, { view, sampler: encoded.sampler })
    return view
  }

  prune(): void {
    for (const [encoded, entry] of this.views) {
      if (!encoded.isDestroyed()) continue
      this.views.delete(encoded)
      entry.view.destroy()
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const failures: unknown[] = []
    for (const { view } of this.views.values()) {
      try { view.destroy() } catch (error) { failures.push(error) }
    }
    this.views.clear()
    if (failures.length) throw new Error(`[CesiumEffects] ${failures.length} sRGB views failed to release`)
  }
}

/** The sampler already performed r184's sRGB decode. Keep factors, UV transform,
 * vertex colors and alpha in the original Cesium material stage unchanged.
 */
export function adaptSourceSrgbBaseColor(sources: readonly string[]): string[] {
  const from = 'czm_srgbToLinear(texture(u_baseColorTexture, baseColorTexCoords))'
  const matches = sources.reduce((count, source) => count + source.split(from).length - 1, 0)
  if (matches !== 1) throw new Error('[CesiumEffects] Cesium 1.133.1 base-color decoder signature mismatch')
  return sources.map(source => source.replace(from, 'texture(u_baseColorTexture, baseColorTexCoords)'))
}
