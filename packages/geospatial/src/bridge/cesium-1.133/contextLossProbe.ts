import type { Scene } from 'cesium'
import { getCesiumContext } from './sceneInternals'

/** Test-only actual driver event sequence; never dispatch synthetic context events. */
export function probeCesiumContextLoss(scene: Scene, publish: (phase: string) => void): () => void {
  const gl = getCesiumContext(scene)._gl
  const extension = gl.getExtension('WEBGL_lose_context')
  if (extension == null) throw new Error('WEBGL_lose_context unavailable; test not executed')
  const canvas = scene.canvas
  let timer: ReturnType<typeof setTimeout> | undefined
  const restored = () => publish('driver-restored')
  const lost = () => {
    publish('driver-lost')
    timer = setTimeout(() => extension.restoreContext(), 250)
  }
  canvas.addEventListener('webglcontextlost', lost, { once: true })
  canvas.addEventListener('webglcontextrestored', restored, { once: true })
  extension.loseContext()
  return () => {
    clearTimeout(timer)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
  }
}
