import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/BuildingBlocks-Irradiance.tsx',
  sourceExport: 'Irradiance',
  story: 'atmosphere/Building Blocks / Irradiance',
  caseId: '09-lut-irradiance',
  title: 'LUT Irradiance',
  description: '64×16 间接天空 irradiance LUT；direct 仅作为 delta 依赖，不进入最终纹理。',
  runtime: { atmosphere: { enabled: true, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'irradiance',
  controls: ['source generator|binary|exr', 'gammaCorrect', 'zoom', 'valueScaleLog10', 'previewEXR', 'saveEXR', 'saveBinary'],
  passes: ['direct irradiance delta / final zero-init', 'indirect irradiance orders 1–3', 'final accumulation', 'viewer'],
  assets: ['atmosphere/irradiance.bin', 'atmosphere/irradiance.exr'],
  assertions: ['normalized RMSE ≤ 2e-3', 'max absolute error ≤ 5e-3', 'no gamma conversion']
})
