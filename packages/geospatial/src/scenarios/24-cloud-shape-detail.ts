import { sourceScenario } from '../definition'

export default sourceScenario({
  showGlobe: false,
  sourceFile: 'storybook/src/clouds/BuildingBlocks-ShapeDetail.tsx',
  sourceExport: 'ShapeDetail',
  story: 'clouds/Building Blocks / ShapeDetail',
  caseId: '24-cloud-shape-detail',
  title: 'Cloud Shape Detail Texture3D',
  description: '32³ R8 Worley FBM 侵蚀细节逐层生成、平铺与数值验收。',
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'cloud-shape-detail',
  controls: ['gammaCorrect false', 'save'],
  passes: ['2D scratch slice', 'copyTexSubImage3D ×32', 'Texture3D viewer'],
  assets: [],
  assertions: ['32³ R8', 'three-axis tiling', '来源 shader 直接生成']
})
