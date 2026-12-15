import { caseReference } from './case-reference'
import { cloudReference } from './cloud-reference'
import { coreReference } from './core-reference'
import { runtimeReference } from './runtime-reference'
import type { ReferenceSection } from './reference-model'

export const groups = [
  { title: '入口与渲染配置', sections: coreReference },
  { title: '运行时 API', sections: runtimeReference },
  { title: '体积云参数', sections: cloudReference },
  { title: '案例与 React', sections: caseReference }
]
export const reference = groups.flatMap(group => group.sections)

export function rowId(id: string, name: string) {
  return id + '-' + name.replace(/[^a-zA-Z0-9_.-]/g, '')
}

export const typeLinks: Record<string, string> = {
  GeospatialOptions: 'options',
  GeospatialEnvironmentOptions: 'advanced',
  GeospatialAssetOptions: 'options-assetBaseUrl',
  AtmosphereParameters: 'atmosphere',
  CloudParameters: 'cloud-options',
  CloudLayerParameters: 'cloud-layers',
  QualityPreset: 'cloud-quality',
  CelestialTime: 'time',
  ColorGradingParameters: 'grading',
  LensFlareParameters: 'lens',
  ToneMappingMode: 'tone',
  LutSource: 'advanced-lutSource',
  GBufferOutput: 'advanced-gbufferOutput',
  GeospatialEnvironmentRuntime: 'runtime-api',
  RuntimeDiagnostics: 'runtime-diagnostics',
  CapabilityReport: 'runtime-capabilities',
  GeospatialRecoveryState: 'runtime-recovery',
  ComposerSampling: 'runtime-sampling',
  LutValidationMetrics: 'runtime-validation',
  GeospatialRecoveryFrameState: 'runtime-frame',
  SourceCloudPersistentState: 'runtime-source',
  SourceCloudMaterialDefines: 'runtime-defines',
  SourceCloudLayerBounds: 'runtime-bounds',
  DebugView: 'runtime-debug',
  LutViewerParameters: 'runtime-lut-viewer',
  VolumetricShapeParameters: 'runtime-volume',
  CaseController: 'case-controller',
  CasePageProps: 'case-props',
  SourceCaseScenario: 'case-scenario',
  ScenarioInput: 'case-scenario',
  GeodeticCamera: 'case-geodetic',
  EcefCamera: 'case-ecef',
  CaseSnapshot: 'case-snapshot',
  scenarios: 'case-catalog-scenarios',
  GeospatialCasePage: 'case-react-GeospatialCasePage',
  CaseControls: 'case-controls-pov'
}

// Link related API names in descriptions and signatures, including nested Partial<T>.
export const apiLinks = new Map(Object.entries(typeLinks))
for (const { id, kind, rows } of reference) {
  if (kind === 'methods' || id === 'constants') {
    for (const [name] of rows) {
      if (!apiLinks.has(name)) apiLinks.set(name, rowId(id, name))
    }
  }
}

// Multiple members of the same name live in different objects (e.g. enabled).
// Index the normal call-site path as well as the member name.
export function memberScope({ id }: ReferenceSection) {
  if (id === 'options') return 'options GeospatialOptions GeospatialEnvironmentOptions'
  if (id === 'advanced') return 'options GeospatialEnvironmentOptions'
  if (id === 'time') return 'options celestialTime'
  if (id === 'lens') return 'options lensFlareParameters'
  if (id === 'grading') return 'options colorGrading'
  if (id === 'cloud-layers' || id === 'cloud-density') return 'options clouds layers CloudLayerParameters densityProfile'
  if (id.startsWith('cloud-')) return 'options clouds CloudParameters'
  if (id === 'runtime-capabilities') return 'sky diagnostics RuntimeDiagnostics capabilityReport'
  if (id === 'runtime-validation') return 'sky diagnostics RuntimeDiagnostics lutValidation'
  if (id === 'runtime-grading') return 'sky diagnostics RuntimeDiagnostics colorGrading'
  if (id === 'runtime-sampling') return 'sky diagnostics RuntimeDiagnostics multisampling'
  if (id === 'runtime-diagnostics') return 'sky diagnostics'
  if (id.startsWith('runtime-')) return 'sky runtime GeospatialEnvironmentRuntime'
  if (id.startsWith('case-controls-')) return 'controller controls CaseControls'
  if (id.startsWith('case-')) return 'controller case CaseController'
  return 'options ' + id
}
