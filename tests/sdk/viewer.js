import { Cartesian3, CustomHeightmapTerrainProvider, Viewer } from 'cesium'
import { attachGeospatial, CESIUM_EFFECTS_RUNTIME_FATAL_EVENT } from 'cesium-geospatial'

const viewer = new Viewer('map', {
  animation: false, timeline: false, geocoder: false, baseLayer: false,
  baseLayerPicker: false, useDefaultRenderLoop: false, infoBox: false
})
const { scene, camera } = viewer
const failures = []
scene.renderError.addEventListener((_, error) => failures.push(String(error)))
scene.canvas.addEventListener(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, e => failures.push(e.detail.message))
camera.setView({
  destination: Cartesian3.fromDegrees(120, 32, 10000),
  orientation: { pitch: -0.2 }
})
viewer.render()
const stages = scene.postProcessStages
const initial = {
  execute: stages.execute, copy: stages.copy, length: stages.length,
  fog: scene.fog.enabled, hdr: scene.highDynamicRange, sky: scene.skyAtmosphere.show
}
const point = viewer.entities.add({ position: Cartesian3.fromDegrees(120, 32) })

export async function exercise(options) {
  if (options.assetBaseUrl) {
    viewer.terrainProvider = new CustomHeightmapTerrainProvider({
      width: 32, height: 32,
      callback: () => Float32Array.from({ length: 1024 }, (_, i) => 800 + (i % 32) * 4)
    })
    // Require actual non-flat geometry without vertex normals before attaching.
    for (let frame = 0; frame < 90; frame++) {
      viewer.render()
      if (scene.globe.getHeight(camera.positionCartographic) > 0) break
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    if (!(scene.globe.getHeight(camera.positionCartographic) > 0)) throw Error('Heightmap not ready')
  }
  const pending = attachGeospatial(viewer, options)
  const duplicate = await attachGeospatial(viewer).then(() => false, error => /already/.test(error.message))
  const runtime = await pending
  runtime.setAtmosphereParameters({ exposure: 8 })
  runtime.setCelestialTime({ utc: new Date('2026-06-01T02:00:00Z') })
  if (options.clouds) runtime.setCloudParameters({ coverage: 0.45 })
  for (let frame = 0; frame < 4; frame++) {
    viewer.render()
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
  const { frameNumber, ready, cleanupFailures, unsupportedCommands } = runtime.diagnostics
  const rendered = runtime.getPassTexture('final') != null &&
    (!options.clouds || runtime.getPassTexture('cloud-raymarch-color') != null)
  const gl = scene.canvas.getContext('webgl2')
  const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
  viewer.render()
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  const colors = new Set(new Uint32Array(pixels.buffer)).size
  runtime.destroy()
  runtime.destroy()
  viewer.render()
  const restored = !viewer.isDestroyed() && viewer.entities.contains(point) &&
    initial.execute === stages.execute && initial.copy === stages.copy &&
    initial.length === stages.length && initial.fog === scene.fog.enabled &&
    initial.hdr === scene.highDynamicRange && initial.sky === scene.skyAtmosphere.show
  return { failures, duplicate, restored, cleanupFailures, frameNumber, unsupportedCommands, ready, rendered, colors }
}
