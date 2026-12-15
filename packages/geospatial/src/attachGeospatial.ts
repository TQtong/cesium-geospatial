import type { Viewer } from 'cesium'
import { createGeospatialEnvironmentRuntime } from './runtime/GeospatialEnvironmentRuntime'
import type { GeospatialEnvironmentOptions, GeospatialEnvironmentRuntime } from './runtime/types'

export interface GeospatialOptions extends Omit<GeospatialEnvironmentOptions,
  'caseId' | 'clouds' | 'gbufferDepth' | 'gbufferOutput' | 'environmentHdri' | 'environmentOrigin' | 'lutSource'> {
  /** A settings object enables volumetric clouds unless enabled is explicitly false. */
  clouds?: boolean | GeospatialEnvironmentOptions['clouds']
}

/**
 * Attach atmosphere, stars and optional clouds to an existing CesiumJS Viewer.
 * Uses its current time as the initial sky time, leaving its camera, clock,
 * data sources and terrain unchanged. Call destroy() before destroying the Viewer.
 */
export async function attachGeospatial(
  viewer: Viewer,
  options: GeospatialOptions = {}
): Promise<GeospatialEnvironmentRuntime> {
  const { clouds, ...settings } = options
  return createGeospatialEnvironmentRuntime(viewer, {
    ...settings,
    caseId: 'environment',
    celestialTime: options.celestialTime ?? { utc: viewer?.clock?.currentTime },
    strict: options.strict ?? false,
    clouds: typeof clouds === 'object'
      ? { enabled: true, ...clouds }
      : { enabled: clouds ?? false }
  })
}
