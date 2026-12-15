import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/Clouds-Basic.tsx',
  sourceExport: 'Basic',
  story: 'clouds/Clouds / Basic',
  caseId: '27-clouds-basic',
  title: 'Volumetric Clouds Basic',
  description: '默认四层、三层 BSM、MRT、TAAU、Shape Detail、Turbulence、Light Shafts 与 Haze。',
  camera: { kind: 'geodetic', longitude: 30, latitude: 35, height: 300, heading: 0, pitch: 0, distance: 1000, localOffset: [-352.3979956302308, 935.8502298315666, 0], fov: 75, near: 1, far: 4e5 },
  utc: '2026-01-01T07:00:00Z',
  exposure: 10,
  runtime: { atmosphere: { enabled: true, correctAltitude: true, stars: false }, clouds: { enabled: true, coverage: 0.3, resolutionScale: 1, temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high', lutSource: 'generator' },
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'location/time', 'correctAltitude', 'all rendering/scattering/weather/cascade/advanced/layer controls', 'showBox', 'all debug views'],
  passes: ['3×512² Beer shadows', 'full-res Cloud MRT', 'TAAU/shadow-length', 'Aerial', 'Lens/Tone/SMAA/Dither'],
  assets: ['atmosphere LUTs + cloud/STBN/SMAA assets (no star catalog)'],
  assertions: ['high means all features on', 'stationary stability', 'motion history rejection', 'SSIM ≥ .97']
})
