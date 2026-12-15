import type { CubeMap, Texture } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

/**
 * WebGL2 adapter for RenderCubeTexture's RGBA16F faces. Cesium's public
 * CubeMapFace.copyMipmapFromFramebuffer intentionally rejects HALF_FLOAT, even
 * though WebGL2 copyTexSubImage2D supports the color-renderable format.
 */
export function copyFramebufferTextureToCubeMapFace(
  context: CesiumPrivateContext,
  source: Texture,
  cubeMap: CubeMap,
  face: 'positiveX' | 'negativeX' | 'positiveY' | 'negativeY' | 'positiveZ' | 'negativeZ',
  width: number,
  height: number
): void {
  const gl = context._gl
  // Cesium Framebuffer's constructor binds/unbinds GL.FRAMEBUFFER without
  // updating Context._currentFramebuffer. Reusing the scratch DrawCommand
  // would then draw to the default FBO while Cesium thinks scratch is bound.
  // A READ-only temporary FBO leaves both draw binding and Cesium cache intact.
  const framebuffer = gl.createFramebuffer()
  if (framebuffer == null) throw new Error('[CesiumEffects] cubemap read framebuffer allocation failed')
  const previousActiveTexture = gl.getParameter(gl.ACTIVE_TEXTURE) as number
  const previousReadFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  const previousReadBuffer = gl.getParameter(gl.READ_BUFFER) as number
  gl.activeTexture(gl.TEXTURE0)
  const previousCubeMap = gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP) as WebGLTexture | null
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, (source as any)._texture, 0)
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('[CesiumEffects] cubemap conversion framebuffer incomplete')
    }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, (cubeMap as any)._texture)
    gl.copyTexSubImage2D((cubeMap as any)[face]._target, 0, 0, 0, 0, 0, width, height)
    const error = gl.getError()
    if (error !== gl.NO_ERROR) throw new Error(`[CesiumEffects] cubemap copy GL error: ${error}`)
  } finally {
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, previousCubeMap)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previousReadFramebuffer)
    gl.readBuffer(previousReadBuffer)
    gl.activeTexture(previousActiveTexture)
    gl.deleteFramebuffer(framebuffer)
  }
}
