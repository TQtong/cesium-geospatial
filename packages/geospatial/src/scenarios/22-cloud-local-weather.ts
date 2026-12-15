import { sourceScenario } from '../definition'

export default sourceScenario({
  showGlobe: false,
  sourceFile: 'storybook/src/clouds/BuildingBlocks-LocalWeather.tsx',
  sourceExport: 'LocalWeather',
  story: 'clouds/Building Blocks / LocalWeather',
  caseId: '22-cloud-local-weather',
  title: 'Cloud Local Weather',
  description: '512² RGBA8 程序天气纹理及四层通道象限查看器。',
  runtime: { atmosphere: { enabled: false, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'local-weather',
  controls: ['gammaCorrect false', 'save'],
  passes: ['LocalWeather GPU generator', 'RGBA texture', 'four-channel viewer'],
  assets: [],
  assertions: ['512×512 RGBA8', '来源 shader 直接生成', 'PNG is not used as generator input']
})
