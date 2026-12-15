import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/MinimalSetup.stories.tsx',
  sourceExport: 'MinimalSetup',
  story: 'atmosphere/Minimal Setup / MinimalSetup',
  caseId: '06-atmosphere-minimal',
  title: 'Atmosphere Minimal Setup',
  description: '物理天空、太阳/天空重光照、Aerial、Lens 与 AgX 的来源最小链。',
  camera: {
    kind: 'ecef',
    position: [5232062.795055689, -2.8678862431699113, 3639017.417296496],
    direction: [0.46984664946794535, 0.5735772486339826, -0.6710091399028901],
    up: [0.8191514755821464, 1.2009226946219087e-11, 0.573577248547737],
    heading: -68.1,
    pitch: -28,
    fov: 75,
    near: 0.1,
    far: 1000
  },
  utc: '2025-01-01T09:00:00Z',
  showGlobe: false,
  runtime: { atmosphere: { enabled: true, sunLight: true, skyLight: true, stars: false }, clouds: { enabled: false }, smaa: false, dither: false },
  controls: [],
  passes: ['Cesium HDR', 'PVS GBuffer', 'Aerial Perspective', 'Lens Flare', 'AgX'],
  assets: ['source default GPU generator: four combined-scattering outputs; current carrier: five binary LUTs (incomplete)'],
  assertions: ['continuous horizon', 'custom celestial disks', 'no Cesium native atmosphere/fog/tone mapping']
})
