import type {
  DebugView,
  GeospatialEnvironmentOptions,
  QualityPreset
} from './runtime/types'

export interface GeodeticCamera {
  kind: 'geodetic'
  longitude: number
  latitude: number
  height: number
  heading: number
  pitch: number
  distance: number
  /** Exact source camera position converted into Cesium ENU (east, north, up). */
  localOffset?: [number, number, number]
  /** Optional source OrbitControls target offset in Cesium ENU. */
  targetLocalOffset?: [number, number, number]
  /** Source PerspectiveCamera parameters when the Story overrides/depends on Canvas defaults. */
  fov?: number
  near?: number
  far?: number
}

export interface EcefCamera {
  kind: 'ecef'
  position: [number, number, number]
  heading: number
  pitch: number
  roll?: number
  direction?: [number, number, number]
  up?: [number, number, number]
  fov?: number
  near?: number
  far?: number
}

export interface SourceCaseScenario {
  readonly sourceCommit: string
  readonly sourceFile: string
  readonly sourceExport: string
  readonly story: string
  readonly caseId: string
  readonly title: string
  readonly description: string
  readonly camera: GeodeticCamera | EcefCamera
  readonly utc: string
  readonly exposure: number
  readonly prewarmFrames: number
  readonly runtime: Omit<GeospatialEnvironmentOptions, 'caseId'>
  readonly initialDebugView: DebugView
  readonly controls: readonly string[]
  readonly passes: readonly string[]
  readonly assets: readonly string[]
  readonly assertions: readonly string[]
  readonly coreVisualization?: 'point-of-view' | 'enu' | 'osculating-sphere' | 'gbuffer-story'
  readonly model?: 'iss' | 'littlest-tokyo'
  /** `local-carrier-test` is reserved for the browser GPU harness. */
  readonly tiles?: 'google-photorealistic' | 'local-carrier-test'
  readonly terrainIonAssetId?: number
  readonly useEnvironmentRuntime?: boolean
  readonly showGlobe?: boolean
}

export function defineScenario<T extends SourceCaseScenario>(scenario: T): T {
  if (scenario.sourceCommit !== 'b012ad06d858fc035d88aacfd73f092f93c994e4') {
    throw new Error(`[CesiumEffects] unpinned scenario: ${scenario.caseId}`)
  }
  if (!/^\d{2}-[a-z0-9-]+$/.test(scenario.caseId)) {
    throw new Error(`[CesiumEffects] invalid caseId: ${scenario.caseId}`)
  }
  return Object.freeze(scenario)
}

type ScenarioInput = Pick<
  SourceCaseScenario,
  'sourceFile' | 'sourceExport' | 'story' | 'caseId' | 'title' | 'description'
> &
  Partial<Omit<SourceCaseScenario, 'sourceFile' | 'sourceExport' | 'story' | 'caseId' | 'title' | 'description' | 'sourceCommit'>>

export function sourceScenario(input: ScenarioInput): SourceCaseScenario {
  return defineScenario({
    sourceCommit: 'b012ad06d858fc035d88aacfd73f092f93c994e4',
    camera: {
      kind: 'geodetic',
      longitude: 0,
      latitude: 35,
      height: 2000,
      heading: 0,
      pitch: -20,
      distance: 5000
    },
    utc: '2025-01-01T09:00:00Z',
    exposure: 10,
    prewarmFrames: 32,
    runtime: { qualityPreset: 'high' },
    initialDebugView: 'final',
    controls: [],
    passes: [],
    assets: [],
    assertions: [],
    ...input
  })
}

export function createCaseMeta(scenario: SourceCaseScenario) {
  return {
    title: scenario.title,
    scene: 'shader' as const,
    tags: ['lv-adv', 'eng-cesium', 'tech-shader'] as const,
    desc: scenario.description,
    asset: scenario.assets.join(', ')
  }
}
