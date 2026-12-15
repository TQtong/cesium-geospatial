import { Matrix4, OrthographicFrustum, OrthographicOffCenterFrustum } from 'cesium'
import { VERSION } from './privateExports'

const adapted = new WeakSet<OrthographicOffCenterFrustum>()
const nativeProjection = Object.getOwnPropertyDescriptor(OrthographicOffCenterFrustum.prototype, 'projectionMatrix')!.get!
const nativePixels = OrthographicOffCenterFrustum.prototype.getPixelDimensions
const nativeClone = OrthographicOffCenterFrustum.prototype.clone

/**
 * 1.133.1 accepts near=0 in OrthographicFrustum but rejects it in its inner
 * off-center update. Publish the exact public Matrix4 calculation to that
 * instance's cache; positive/invalid ranges still use the native checks.
 * No prototype is patched. Native Camera/Scene clones retain this capability.
 */
function adaptOffCenter(frustum: OrthographicOffCenterFrustum): void {
  if (adapted.has(frustum)) return
  const internal = frustum as any
  if (VERSION !== '1.133.1' || !(frustum instanceof OrthographicOffCenterFrustum) ||
      !['_left', '_right', '_top', '_bottom', '_near', '_far', '_orthographicMatrix'].every(key => key in internal)) {
    throw new Error('[CesiumEffects] Cesium 1.133.1 zero-near frustum bridge signature mismatch')
  }
  const prepare = (): void => {
    if (frustum.near !== 0) return
    const { left, right, bottom, top, far } = frustum
    if (![left, right, bottom, top, far].every(Number.isFinite) ||
        left! >= right! || bottom! >= top! || far <= 0) {
      throw new Error('[CesiumEffects] invalid zero-near orthographic range')
    }
    if (internal._left === left && internal._right === right && internal._bottom === bottom &&
        internal._top === top && internal._near === 0 && internal._far === far) return
    Matrix4.computeOrthographicOffCenter(left!, right!, bottom!, top!, 0, far, internal._orthographicMatrix)
    internal._left = left
    internal._right = right
    internal._bottom = bottom
    internal._top = top
    internal._near = 0
    internal._far = far
  }
  Object.defineProperty(frustum, 'projectionMatrix', {
    get() { prepare(); return nativeProjection.call(frustum) }
  })
  frustum.getPixelDimensions = function(...args) {
    prepare()
    return nativePixels.apply(this, args)
  }
  frustum.clone = function(result) {
    const copy = nativeClone.call(this, result)
    adaptOffCenter(copy)
    return copy
  }
  adapted.add(frustum)
}

/** A real native frustum: preserves instanceof, pixel sizing and culling. */
export function createSourceOrthographicFrustum(options: ConstructorParameters<typeof OrthographicFrustum>[0]): OrthographicFrustum {
  const frustum = new OrthographicFrustum(options)
  adaptOffCenter((frustum as any)._offCenterFrustum)
  return frustum
}
