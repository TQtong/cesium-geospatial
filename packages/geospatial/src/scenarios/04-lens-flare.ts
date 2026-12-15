import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/effects/LensFlare-Basic.tsx',
  sourceExport: 'Basic',
  story: 'effects/Lens Flare / Basic',
  caseId: '04-lens-flare',
  title: 'HDR Lens Flare',
  description: 'Tone Mapping 前的 threshold、ghost、halo 与 chromatic composite。',
  camera: { kind: 'geodetic', longitude: 0, latitude: 0, height: 0, heading: 0, pitch: 0, distance: 5, localOffset: [0, -5, 0], fov: 75, near: 0.1, far: 1000 },
  exposure: 1,
  prewarmFrames: 32,
  runtime: {
    atmosphere: { enabled: false, stars: false },
    clouds: { enabled: false },
    environmentHdri: 'wooden-lounge',
    lensFlare: true,
    lensFlareParameters: { intensity: 0.1, ghostAmount: 0.1, haloAmount: 0.1 },
    toneMappingMode: 'aces-filmic',
    smaa: false,
    dither: false
  },
  showGlobe: false,
  controls: ['enabled'],
  passes: ['wooden_lounge HDR environment', 'threshold + mipmap blur', 'Kawase pre-blur', '9 ghost + 1 halo features', 'chromatic composite', 'ACES Filmic'],
  assets: ['wooden_lounge_4k.hdr (4096×2048 RGBE, Poly Haven CC0-1.0)'],
  assertions: ['enabled 只切换 LensFlare', 'intensity/ghost/halo 均为 0.1', '最后且仅执行一次 ACES Filmic']
})
