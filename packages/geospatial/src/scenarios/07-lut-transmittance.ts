import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/BuildingBlocks-Transmittance.tsx',
  sourceExport: 'Transmittance',
  story: 'atmosphere/Building Blocks / Transmittance',
  caseId: '07-lut-transmittance',
  title: 'LUT Transmittance',
  description: '256×64 Bruneton transmittance LUT：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。',
  runtime: { atmosphere: { enabled: true, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'transmittance',
  controls: ['source generator|binary|exr', 'gammaCorrect', 'zoom', 'valueScaleLog10', 'previewEXR', 'saveEXR', 'saveBinary'],
  passes: ['transmittance GPU precompute/load', 'LUT viewer', 'baseline readback metrics'],
  assets: ['atmosphere/transmittance.bin', 'atmosphere/transmittance.exr'],
  assertions: ['normalized RMSE ≤ 2e-3', 'max absolute error ≤ 5e-3', 'linear float/half-float data']
})
