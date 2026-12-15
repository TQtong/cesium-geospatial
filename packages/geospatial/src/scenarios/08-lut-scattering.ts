import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/BuildingBlocks-Scattering.tsx',
  sourceExport: 'Scattering',
  story: 'atmosphere/Building Blocks / Scattering',
  caseId: '08-lut-scattering',
  title: 'LUT Scattering',
  description: '256×128×32 packed scattering Texture3D：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。',
  runtime: { atmosphere: { enabled: true, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'scattering',
  controls: ['source generator|binary|exr', 'gammaCorrect', 'zoom', 'valueScaleLog10', 'previewEXR', 'saveEXR', 'saveBinary'],
  passes: ['single scattering', '2D slice scratch', 'copyTexSubImage3D', 'slice viewer'],
  assets: ['atmosphere/scattering.bin', 'atmosphere/scattering.exr'],
  assertions: ['slice 0/15/31 orientation', 'normalized RMSE ≤ 2e-3', 'Texture3D is real WebGL2 resource']
})
