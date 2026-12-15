import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/MinimalSetup.stories.tsx',
  sourceExport: 'MinimalSetup',
  story: 'clouds/Minimal Setup / MinimalSetup',
  caseId: '21-clouds-minimal',
  title: 'Clouds Minimal Setup',
  description: 'Clouds→Aerial→Lens→AgX 的完整 high 质量最小组合。',
  camera: {
    kind: 'ecef',
    position: [4529893.894855564, 2615333.425024031, 3638042.815326614],
    direction: [0.2886675784513433, 0.5735765582244068, -0.7666035226937594],
    up: [0.7094064060348458, 0.40957597951268176, 0.5735765581707037],
    heading: -48,
    pitch: -17,
    fov: 75,
    near: 1,
    far: 4e5
  },
  showGlobe: false,
  utc: '2025-01-01T07:00:00Z',
  exposure: 10,
  runtime: { atmosphere: { enabled: true, stars: false }, clouds: { enabled: true, coverage: 0.3, resolutionScale: 1, temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high', smaa: false, dither: false },
  controls: [],
  passes: ['cloud shadows', 'cloud raymarch MRT', 'TAAU/shadow length', 'Aerial', 'Lens', 'AgX'],
  assets: ['atmosphere LUTs (no star catalog)', 'LocalWeather/Shape/Detail/Turbulence/STBN'],
  assertions: ['all high features enabled', 'no stationary shimmer', 'history reset has no ghost']
})
