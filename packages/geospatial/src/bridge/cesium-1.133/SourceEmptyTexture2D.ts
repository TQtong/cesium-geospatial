import { PixelDatatype, PixelFormat, TextureMagnificationFilter, TextureMinificationFilter } from 'cesium'
import { Sampler, Texture, TextureWrap } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

/**
 * r184 WebGLTextures.setTexture2D -> WebGLState.bindTexture: a disposed
 * render-target texture has no GL handle and binds the 1x1 zero RGBA8 texture.
 * This is a sampler carrier, not a replacement cloud output or history.
 */
export class SourceEmptyTexture2D {
  readonly texture: Texture

  constructor(context: CesiumPrivateContext) {
    this.texture = new Texture({
      context,
      source: { width: 1, height: 1, arrayBufferView: new Uint8Array(4) },
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      sampler: new Sampler({
        wrapS: TextureWrap.REPEAT,
        wrapT: TextureWrap.REPEAT,
        minificationFilter: TextureMinificationFilter.NEAREST,
        magnificationFilter: TextureMagnificationFilter.NEAREST
      })
    })
  }

  destroy(): void {
    if (!this.texture.isDestroyed()) this.texture.destroy()
  }
}
