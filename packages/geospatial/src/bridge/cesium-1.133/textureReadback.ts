import type { Framebuffer as CesiumFramebuffer, Texture as CesiumTexture, Texture3D as CesiumTexture3D } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

function assertNoReadbackError(gl: WebGL2RenderingContext, phase: string): void {
  const error = gl.getError()
  if (error !== gl.NO_ERROR) {
    throw new Error(`[CesiumEffects] ${phase}: WebGL error 0x${error.toString(16)}; readback rejected`)
  }
}

function assertReadFramebufferComplete(gl: WebGL2RenderingContext): void {
  if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('[CesiumEffects] texture readback framebuffer incomplete')
  }
}

/** Keep Cesium's draw FBO untouched and restore every WebGL2 pixel-pack binding. */
function withReadFramebuffer<T>(
  context: CesiumPrivateContext,
  execute: (gl: WebGL2RenderingContext) => T,
  existingFramebuffer?: WebGLFramebuffer
): T {
  const gl = context._gl
  // Report existing errors explicitly; never drain and hide another renderer's error.
  assertNoReadbackError(gl, 'before readback')
  const previousFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  const previousReadBuffer = gl.getParameter(gl.READ_BUFFER) as number
  const previousPackBuffer = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) as WebGLBuffer | null
  const packNames = [gl.PACK_ALIGNMENT, gl.PACK_ROW_LENGTH, gl.PACK_SKIP_PIXELS, gl.PACK_SKIP_ROWS]
  const previousPack = packNames.map(name => gl.getParameter(name) as number)
  const framebuffer = existingFramebuffer ?? gl.createFramebuffer()
  if (framebuffer == null) throw new Error('[CesiumEffects] readback framebuffer allocation failed')
  let targetReadBuffer: number | undefined
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer)
    targetReadBuffer = gl.getParameter(gl.READ_BUFFER) as number
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    packNames.forEach((name, index) => gl.pixelStorei(name, index === 0 ? 1 : 0))
    const result = execute(gl)
    assertNoReadbackError(gl, 'after readback')
    return result
  } finally {
    if (existingFramebuffer != null && targetReadBuffer != null) gl.readBuffer(targetReadBuffer)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previousFramebuffer)
    gl.readBuffer(previousReadBuffer)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, previousPackBuffer)
    packNames.forEach((name, index) => gl.pixelStorei(name, previousPack[index]))
    if (existingFramebuffer == null) gl.deleteFramebuffer(framebuffer)
  }
}

export function readCesiumFramebufferFloatRgba(
  context: CesiumPrivateContext,
  framebuffer: CesiumFramebuffer,
  width: number,
  height: number
): Float32Array {
  return withReadFramebuffer(context, gl => {
    const output = new Float32Array(width * height * 4)
    assertReadFramebufferComplete(gl)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, output)
    return output
  }, (framebuffer as any)._framebuffer)
}

export function readCesiumTextureFloatRgba(
  context: CesiumPrivateContext,
  texture: CesiumTexture | CesiumTexture3D,
  width: number,
  height: number,
  depth = 1
): Float32Array {
  return withReadFramebuffer(context, gl => {
    const sliceLength = width * height * 4
    const output = new Float32Array(sliceLength * depth)
    for (let layer = 0; layer < depth; layer += 1) {
      if (depth === 1) {
        gl.framebufferTexture2D(
          gl.READ_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          (texture as any)._texture,
          0
        )
      } else {
        gl.framebufferTextureLayer(
          gl.READ_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          (texture as any)._texture,
          0,
          layer
        )
      }
      assertReadFramebufferComplete(gl)
      gl.readPixels(
        0,
        0,
        width,
        height,
        gl.RGBA,
        gl.FLOAT,
        output.subarray(layer * sliceLength, (layer + 1) * sliceLength)
      )
      assertNoReadbackError(gl, `float readback layer ${layer}`)
    }
    return output
  })
}

/** Driver-reported attachment channel sizes, not just the Texture descriptor. */
export function readCesiumTextureAttachmentFormat(context: CesiumPrivateContext, texture: CesiumTexture) {
  return withReadFramebuffer(context, gl => {
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture._texture, 0)
    assertReadFramebufferComplete(gl)
    const get = (name: number): number => gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, name) as number
    return {
      componentType: get(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE),
      bits: [gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE, gl.FRAMEBUFFER_ATTACHMENT_GREEN_SIZE,
        gl.FRAMEBUFFER_ATTACHMENT_BLUE_SIZE, gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE].map(get)
    }
  })
}

export function readCesiumTextureUnsignedByte(
  context: CesiumPrivateContext,
  texture: CesiumTexture | CesiumTexture3D,
  width: number,
  height: number,
  depth: number,
  channels: 'red' | 'rgba',
  mipLevel = 0
): Uint8Array {
  return withReadFramebuffer(context, gl => {
    const componentCount = channels === 'red' ? 1 : 4
    const sliceLength = width * height * componentCount
    const output = new Uint8Array(sliceLength * depth)
    // Normalized R8 attachments guarantee RGBA/UNSIGNED_BYTE, not RED reads.
    // Read one reusable RGBA slice and retain R without changing row/Z order.
    const rgbaSlice = channels === 'red' ? new Uint8Array(width * height * 4) : undefined
    for (let layer = 0; layer < depth; layer += 1) {
      if (depth === 1) {
        gl.framebufferTexture2D(
          gl.READ_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          (texture as any)._texture,
          mipLevel
        )
      } else {
        gl.framebufferTextureLayer(
          gl.READ_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          (texture as any)._texture,
          mipLevel,
          layer
        )
      }
      assertReadFramebufferComplete(gl)
      gl.readPixels(
        0,
        0,
        width,
        height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        rgbaSlice ?? output.subarray(layer * sliceLength, (layer + 1) * sliceLength)
      )
      assertNoReadbackError(gl, `byte readback layer ${layer}`)
      if (rgbaSlice != null) {
        for (let pixel = 0; pixel < sliceLength; pixel += 1) {
          output[layer * sliceLength + pixel] = rgbaSlice[pixel * 4]
        }
      }
    }
    return output
  })
}
