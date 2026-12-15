import { SceneMode } from 'cesium'

/**
 * Bind a source orthographic camera, including its legal zero near plane.
 * Cesium 1.133.1's OrthographicFrustum getter rejects near=0, and UniformState
 * identifies projection type by instanceof rather than the supplied matrix.
 * Keep the source matrix/range and adapt only that automatic-uniform flag.
 * The caller must restore the scene camera in its frame-scoped finally block.
 */
export function updateCesiumSourceOrthographicCamera(uniformState: any, camera: any): void {
  uniformState.updateCamera(camera)
  uniformState._orthographicIn3D = uniformState._mode !== SceneMode.SCENE2D
  uniformState._inverseProjectionDirty = true
}
