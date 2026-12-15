import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/BuildingBlocks-HigherOrderScattering.tsx',
  sourceExport: 'HigherOrderScattering',
  story: 'atmosphere/Building Blocks / HigherOrderScattering',
  caseId: '11-lut-higher-order',
  title: 'LUT Higher Order Scattering',
  description: '严格执行 2/3/4 阶散射密度、间接辐照度、多次散射与累加。',
  runtime: { atmosphere: { enabled: true, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'higher-order',
  controls: ['source generator|binary|exr', 'gammaCorrect', 'zoom', 'valueScaleLog10', 'previewEXR', 'saveEXR', 'saveBinary'],
  passes: ['order 2 density/irradiance/scattering', 'order 3', 'order 4', 'ping-pong accumulation'],
  assets: ['atmosphere/higher_order_scattering.bin', 'atmosphere/higher_order_scattering.exr', 'all prerequisite LUTs'],
  assertions: ['orders 2/3/4 exist', 'no same-texture read/write', 'normalized RMSE ≤ 2e-3']
})
