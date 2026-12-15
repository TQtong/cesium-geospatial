import { Cartesian3 } from 'cesium'
import type { GeospatialEnvironmentOptions, QualityPreset } from './runtime/types'
import type { SourceCaseScenario } from './definition'
export * from './definition'

export function runtimeOptions(scenario: SourceCaseScenario): GeospatialEnvironmentOptions {
  const origin =
    scenario.camera.kind === 'geodetic'
      ? Cartesian3.fromDegrees(
          scenario.camera.longitude,
          scenario.camera.latitude,
          scenario.camera.height
        )
      : Cartesian3.fromArray(scenario.camera.position)
  const environmentOrigin: [number, number, number] = [origin.x, origin.y, origin.z]
  return {
    ...scenario.runtime,
    caseId: scenario.caseId,
    debugView: scenario.initialDebugView,
    atmosphere: { exposure: scenario.exposure, ...scenario.runtime.atmosphere },
    celestialTime: { utc: new Date(scenario.utc), ...scenario.runtime.celestialTime },
    environmentOrigin
  }
}

export const QUALITY_PRESETS: readonly QualityPreset[] = ['low', 'medium', 'high', 'ultra']
