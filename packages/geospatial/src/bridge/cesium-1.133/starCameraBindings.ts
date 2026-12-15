import type { Cartesian3, Matrix4 } from 'cesium'
import type { CesiumPrivateContext } from './privateTypes'

/** Legacy scene-star inputs stay behind the 1.133 private boundary. Standalone
 * Stories use the public Camera projection to avoid the final PVS slice. */
export function getCesiumStarCameraBindings(context: CesiumPrivateContext) {
  const state = (context as any).uniformState
  const canvas = (context as any)._canvas as HTMLCanvasElement | undefined
  return {
    view: state.view as Matrix4,
    projection: state.projection as Matrix4,
    position: state._cameraPosition as Cartesian3,
    far: state.entireFrustum?.y as number,
    pixelRatio: canvas?.clientWidth ? context.drawingBufferWidth / canvas.clientWidth : 1
  }
}
