import type { Framebuffer, Texture3D } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

function webGlErrorName(gl: WebGL2RenderingContext, error: number): string {
  switch (error) {
    case gl.INVALID_ENUM: return 'INVALID_ENUM'
    case gl.INVALID_VALUE: return 'INVALID_VALUE'
    case gl.INVALID_OPERATION: return 'INVALID_OPERATION'
    case gl.INVALID_FRAMEBUFFER_OPERATION: return 'INVALID_FRAMEBUFFER_OPERATION'
    case gl.OUT_OF_MEMORY: return 'OUT_OF_MEMORY'
    case gl.CONTEXT_LOST_WEBGL: return 'CONTEXT_LOST_WEBGL'
    default: return `0x${error.toString(16)}`
  }
}

/** WebGL2 bridge used by the source LUT generator's 2D-scratch → 3D-slice adapter. */
export function copyFramebufferToTexture3DSlice(
  context: CesiumPrivateContext,
  framebuffer: Framebuffer,
  texture: Texture3D,
  layer: number,
  width: number,
  height: number
): void {
  const gl = context._gl
  const previousActiveTexture = gl.getParameter(gl.ACTIVE_TEXTURE) as number
  const previousReadFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  const previousReadBuffer = gl.getParameter(gl.READ_BUFFER) as number
  gl.activeTexture(gl.TEXTURE0)
  const previousTexture = gl.getParameter(gl.TEXTURE_BINDING_3D) as WebGLTexture | null
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, (framebuffer as any)._framebuffer)
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
    const status = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(
        `[CesiumEffects] 3D slice source framebuffer is incomplete: 0x${status.toString(16)}`
      )
    }
    gl.bindTexture(gl.TEXTURE_3D, (texture as any)._texture)
    gl.copyTexSubImage3D(gl.TEXTURE_3D, 0, 0, 0, layer, 0, 0, width, height)
    const error = gl.getError()
    if (error !== gl.NO_ERROR) {
      throw new Error(
        `[CesiumEffects] copyTexSubImage3D layer ${layer} failed: ${webGlErrorName(gl, error)}`
      )
    }
  } finally {
    gl.bindTexture(gl.TEXTURE_3D, previousTexture)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previousReadFramebuffer)
    gl.readBuffer(previousReadBuffer)
    gl.activeTexture(previousActiveTexture)
  }
}
