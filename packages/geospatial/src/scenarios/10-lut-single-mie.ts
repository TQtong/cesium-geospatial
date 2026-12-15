import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/BuildingBlocks-SingleMieScattering.tsx',
  sourceExport: 'SingleMieScattering',
  story: 'atmosphere/Building Blocks / SingleMieScattering',
  caseId: '10-lut-single-mie',
  title: 'LUT Single Mie Scattering',
  description: '256×128×32 未乘相函数的单次 Mie 散射 Texture3D；独立于 combined scattering。',
  runtime: { atmosphere: { enabled: true, sun: false, moon: false, stars: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false, smaa: false, dither: false },
  initialDebugView: 'single-mie',
  controls: ['source generator|binary|exr', 'gammaCorrect', 'zoom', 'valueScaleLog10', 'previewEXR', 'saveEXR', 'saveBinary'],
  passes: ['transmittance dependency', 'single Mie integration', 'Texture3D copy', 'viewer'],
  assets: ['atmosphere/single_mie_scattering.bin', 'atmosphere/single_mie_scattering.exr'],
  assertions: ['phase-free single Mie LUT', 'normalized RMSE ≤ 2e-3', 'no scattering texture alias']
})
