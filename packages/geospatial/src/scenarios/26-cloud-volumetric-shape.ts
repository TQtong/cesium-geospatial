import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/BuildingBlocks-VolumetricShape.tsx',
  sourceExport: 'VolumetricShape',
  story: 'clouds/Building Blocks / VolumetricShape',
  caseId: '26-cloud-volumetric-shape',
  title: 'Cloud Volumetric Shape',
  description: '单位盒 ray-box、密度阈值、抖动步进与前向 alpha 合成。',
  camera: {
    kind: 'ecef',
    position: [-1, 1, -1],
    direction: [0.577350269189626, -0.5773502691896258, 0.5773502691896256],
    up: [0.4082482904638631, 0.816496580927726, 0.40824829046386296],
    heading: 0,
    pitch: 0,
    fov: 75,
    near: 0.1,
    far: 1000
  },
  showGlobe: false,
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'cloud-color',
  controls: ['target shape|shapeDetail', 'threshold .5', 'opacity .25', 'range .25', 'steps 100', 'scale 1'],
  passes: ['Shape/Detail generation', 'unit ray-box', 'density raymarch', 'front-to-back composite'],
  assets: [],
  assertions: ['box exterior discards', 'target changes frequency', 'steps=0 preserves the source shader floating-point behavior']
})
