import type { Texture } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

/**
 * Cesium 1.133.1 does not recognize sampler2DShadow in its uniform binder.
 * The current carrier disables comparison for its manual texelFetch helper.
 * This is not proof of equivalence to driver PCF. Restoring the source shadow
 * sampler requires a program-factory bridge; see design docs 03 §4.11 / 06 §6.7.
 */
export function configureDepthTextureComparison(
  context: CesiumPrivateContext,
  texture: Texture
): void {
  const gl = context._gl
  const previousActiveTexture = gl.getParameter(gl.ACTIVE_TEXTURE) as number
  gl.activeTexture(gl.TEXTURE0)
  const previousTexture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null
  try {
    gl.bindTexture(gl.TEXTURE_2D, (texture as any)._texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.NONE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  } finally {
    gl.bindTexture(gl.TEXTURE_2D, previousTexture)
    gl.activeTexture(previousActiveTexture)
  }
}
