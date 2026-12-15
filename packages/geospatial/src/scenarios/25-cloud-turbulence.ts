import { sourceScenario } from '../definition'

export default sourceScenario({
  showGlobe: false,
  sourceFile: 'storybook/src/clouds/BuildingBlocks-Turbulence.tsx',
  sourceExport: 'Turbulence',
  story: 'clouds/Building Blocks / Turbulence',
  caseId: '25-cloud-turbulence',
  title: 'Cloud Turbulence',
  description: '128² RGBA8 tileable curl-noise 位移场及四通道查看器。',
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'cloud-turbulence',
  controls: ['gammaCorrect false', 'save'],
  passes: ['Perlin/tileable GPU generator', 'RGBA texture', 'four-channel viewer'],
  assets: [],
  assertions: ['128² RGBA8 linear data', 'opposite edges tile', 'channels are not aliases']
})
