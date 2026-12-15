import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Atmosphere-Vanilla.tsx',
  sourceExport: 'Vanilla',
  story: 'atmosphere/Atmosphere / Vanilla',
  caseId: '15-atmosphere-vanilla',
  title: 'Atmosphere Vanilla',
  description: '不依赖组件副作用的命令式 init/resize/render/destroy 装配。',
  camera: { kind: 'geodetic', longitude: 0, latitude: 67, height: 1000, heading: 0, pitch: -90, distance: 1000, localOffset: [0, 0, 1000], fov: 75, near: 10, far: 1e6 },
  utc: '2000-06-01T10:00:00Z',
  exposure: 10,
  // Source Date adds Timer seconds * 5e6 milliseconds; Cesium consumes seconds.
  runtime: { atmosphere: { enabled: true, lightingMode: 'light-source', stars: true, starIntensity: 10, sunLight: true, skyLight: true }, clouds: { enabled: false }, celestialTime: { utc: new Date('2000-06-01T10:00:00Z'), animate: true, timeScale: 5e3, loopSeconds: 86400 }, lutSource: 'generator', smaa: false },
  showGlobe: false,
  controls: [],
  passes: ['imperative Render/GBuffer', 'Stars', 'Sun/Sky lighting', 'Aerial', 'Lens/AgX/Dither'],
  assets: ['GPU-generated atmosphere LUTs', 'stars.bin'],
  assertions: ['deterministic after resize/remount', 'no second canvas/context', 'destroy is idempotent']
})
