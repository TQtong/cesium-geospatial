import { sourceScenario } from '../definition'

export default sourceScenario({
  showGlobe: false,
  sourceFile: 'storybook/src/clouds/BuildingBlocks-Shape.tsx',
  sourceExport: 'Shape',
  story: 'clouds/Building Blocks / Shape',
  caseId: '23-cloud-shape',
  title: 'Cloud Shape Texture3D',
  description: '128³ R8 Perlin-Worley 主云形状的逐 Z slice GPU 生成与查看。',
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'cloud-shape',
  controls: ['gammaCorrect false', 'save'],
  passes: ['2D scratch slice', 'copyTexSubImage3D ×128', 'Texture3D viewer'],
  assets: [],
  assertions: ['128³ R8', 'slices 0/31/63/95/127', '来源 shader 直接生成']
})
