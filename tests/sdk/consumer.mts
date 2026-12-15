// Copy this file to a clean npm consumer with no React or ambient Vite types.
import { attachGeospatial, type GeospatialOptions, SUPPORTED_CESIUM_VERSION } from 'cesium-geospatial'
import { createCaseController, scenarios } from 'cesium-geospatial/examples'
import type { Viewer } from 'cesium'

const options: GeospatialOptions = {
  clouds: { coverage: 0.6 },
  atmosphere: { stars: true },
  qualityPreset: 'medium'
}
export async function mount(viewer: Viewer) {
  const sdk = await attachGeospatial(viewer, options)
  sdk.setAtmosphereParameters({ exposure: 8 })
  sdk.setCloudParameters({ coverage: 0.2 })
  sdk.destroy()
}
if (scenarios.length !== 33 || typeof createCaseController !== 'function' || typeof attachGeospatial !== 'function') {
  throw Error('SDK entrypoint check failed')
}
console.log('Standalone SDK loaded', SUPPORTED_CESIUM_VERSION, scenarios.length)
