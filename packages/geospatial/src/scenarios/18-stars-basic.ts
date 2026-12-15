import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Stars-Basic.tsx',
  sourceExport: 'Basic',
  story: 'atmosphere/Stars / Basic',
  caseId: '18-stars-basic',
  title: '9,096 Catalog Stars',
  description: '固定星表、星等、线性颜色与来源 astronomy-engine ECI→ECEF 日期旋转。',
  camera: {
    kind: 'ecef',
    position: [0, 0, 5],
    direction: [0, 0, -1],
    up: [0, 1, 0],
    heading: 0,
    pitch: 0,
    fov: 75,
    near: 0.1,
    far: 1000
  },
  utc: '2026-08-31T01:00:00Z',
  exposure: 50,
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: true, starIntensity: 5, starsBackground: false, sunLight: false, skyLight: false }, clouds: { enabled: false }, lensFlare: false, smaa: false, dither: false },
  initialDebugView: 'final',
  controls: ['toneMappingMode', 'exposure', 'dayOfYear', 'timeOfDay', 'speed', 'animate'],
  passes: ['catalog vertex DrawCommand', 'source ECI→ECEF', 'HDR Stars buffer', 'Tone Mapping'],
  assets: ['atmosphere/stars.bin'],
  showGlobe: false,
  assertions: ['record count = 9096', 'magnitude order retained', 'finite scale-2 star sphere follows source model-view projection and ECI rotation']
})
