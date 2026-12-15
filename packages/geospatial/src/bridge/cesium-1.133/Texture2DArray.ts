import type { Texture as CesiumTexture } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

function checkError(gl: WebGL2RenderingContext, phase: string): void {
  const error = gl.getError()
  if (error !== gl.NO_ERROR) {
    throw new Error(`[CesiumEffects] cloud shadow texture ${phase}: WebGL error 0x${error.toString(16)}`)
  }
}

/** Keep the primary failure while still attempting every independent restore/release. */
function attempt(errors: unknown[], action: () => void): void {
  try { action() } catch (error) { errors.push(error) }
}

class TextureArrayOperationError extends Error {
  readonly cause: unknown
  constructor(readonly errors: readonly unknown[], phase: string) {
    super(`[CesiumEffects] cloud shadow texture ${phase}: ${String(errors[0])}`)
    this.name = 'TextureArrayOperationError'
    this.cause = errors[0]
  }
}

function rethrow(errors: unknown[], phase: string): void {
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new TextureArrayOperationError(errors, phase)
}

/**
 * Cesium 1.133.1 的 uniform 工厂不处理 SAMPLER_2D_ARRAY，但支持 sampler3D。
 * 该桥只负责等价的离散层存储和把 Cesium 2D pass 结果复制到指定 Z layer，
 * 不包含渲染算法；shader 适配层始终采样每层的 texel 中心，层间不会混合。
 */
export class Texture2DArray {
  readonly _target: number
  readonly _texture: WebGLTexture

  private readonly gl: WebGL2RenderingContext
  private readonly framebuffer: WebGLFramebuffer
  private readonly width: number
  private readonly height: number
  private readonly layers: number
  private destroyed = false

  constructor(context: CesiumPrivateContext, width: number, height: number, layers: number) {
    const gl = context._gl
    if (typeof gl.texStorage3D !== 'function') {
      throw new Error('[CesiumEffects] sampler2DArray requires WebGL2')
    }
    if (![width, height, layers].every(value => Number.isInteger(value) && value > 0)) {
      throw new Error(`[CesiumEffects] invalid cloud shadow texture dimensions ${width}x${height}x${layers}`)
    }
    checkError(gl, 'before allocation')
    const limit = Number(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE))
    if (!Number.isInteger(limit) || Math.max(width, height, layers) > limit) {
      throw new Error(`[CesiumEffects] cloud shadow texture ${width}x${height}x${layers} exceeds MAX_3D_TEXTURE_SIZE ${limit}`)
    }

    this.gl = gl
    this._target = gl.TEXTURE_3D
    this.width = width
    this.height = height
    this.layers = layers

    const previousActive = gl.getParameter(gl.ACTIVE_TEXTURE) as number
    let previousTexture: WebGLTexture | null = null
    let bindingSaved = false
    let texture: WebGLTexture | null = null
    let framebuffer: WebGLFramebuffer | null = null
    const errors: unknown[] = []
    try {
      gl.activeTexture(gl.TEXTURE0)
      previousTexture = gl.getParameter(gl.TEXTURE_BINDING_3D) as WebGLTexture | null
      bindingSaved = true
      texture = gl.createTexture()
      framebuffer = gl.createFramebuffer()
      if (texture == null || framebuffer == null) throw new Error('[CesiumEffects] unable to allocate texture array bridge')
      gl.bindTexture(this._target, texture)
      gl.texStorage3D(this._target, 1, gl.RGBA16F, width, height, layers)
      checkError(gl, `allocate ${width}x${height}x${layers}`)
      gl.texParameteri(this._target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(this._target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(this._target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(this._target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      checkError(gl, 'sampler setup')
    } catch (error) { errors.push(error) }
    if (bindingSaved) {
      // A texture pending deletion can still be reported as a binding, but
      // WebGL forbids binding that handle again. Its restorable state is null.
      attempt(errors, () => gl.bindTexture(this._target, previousTexture != null && gl.isTexture(previousTexture) ? previousTexture : null))
    }
    attempt(errors, () => gl.activeTexture(previousActive))
    if (errors.length > 0) {
      if (framebuffer != null) attempt(errors, () => gl.deleteFramebuffer(framebuffer))
      if (texture != null) attempt(errors, () => gl.deleteTexture(texture))
      rethrow(errors, 'allocation/cleanup failed')
    }
    this._texture = texture!
    this.framebuffer = framebuffer!
  }

  copyLayerFrom(source: CesiumTexture, layer: number): void {
    if (this.destroyed) throw new Error('[CesiumEffects] texture array destroyed')
    const gl = this.gl
    if (!Number.isInteger(layer) || layer < 0 || layer >= this.layers) {
      throw new Error(`[CesiumEffects] cloud shadow layer ${layer} outside [0, ${this.layers})`)
    }
    if (source._target !== gl.TEXTURE_2D || source.width < this.width || source.height < this.height) {
      throw new Error('[CesiumEffects] cloud shadow copy requires a sufficiently large 2D source')
    }
    checkError(gl, 'before layer copy')
    const previousReadFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
    const previousActive = gl.getParameter(gl.ACTIVE_TEXTURE) as number
    let previousTexture: WebGLTexture | null = null
    let bindingSaved = false
    let framebufferBound = false
    const errors: unknown[] = []
    try {
      gl.activeTexture(gl.TEXTURE0)
      previousTexture = gl.getParameter(gl.TEXTURE_BINDING_3D) as WebGLTexture | null
      bindingSaved = true
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.framebuffer)
      framebufferBound = true
      gl.framebufferTexture2D(
        gl.READ_FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        source._target,
        source._texture,
        0
      )
      gl.readBuffer(gl.COLOR_ATTACHMENT0)
      if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('[CesiumEffects] texture array copy framebuffer incomplete')
      }
      gl.bindTexture(this._target, this._texture)
      checkError(gl, 'prepare layer copy')
      gl.copyTexSubImage3D(this._target, 0, 0, 0, layer, 0, 0, this.width, this.height)
      checkError(gl, `copy layer ${layer}`)
    } catch (error) { errors.push(error) }
    // The copy FBO must not retain a borrowed texture after this operation.
    if (framebufferBound) {
      attempt(errors, () => gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0))
    }
    if (bindingSaved) attempt(errors, () => gl.bindTexture(this._target, previousTexture != null && gl.isTexture(previousTexture) ? previousTexture : null))
    attempt(errors, () => gl.activeTexture(previousActive))
    attempt(errors, () => gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previousReadFramebuffer))
    rethrow(errors, 'copy/restore failed')
  }

  isDestroyed(): boolean {
    return this.destroyed
  }

  destroy(): undefined {
    if (!this.destroyed) {
      this.destroyed = true
      const errors: unknown[] = []
      attempt(errors, () => this.gl.deleteFramebuffer(this.framebuffer))
      attempt(errors, () => this.gl.deleteTexture(this._texture))
      rethrow(errors, 'destroy failed')
    }
    return undefined
  }
}
