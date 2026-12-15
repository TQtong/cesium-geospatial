import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/3DTilesRenderer.stories.tsx#London',
  sourceExport: 'London',
  story: 'clouds/3D Tiles Renderer Integration / London',
  caseId: '33-clouds-tiles-london',
  title: 'Clouds Tiles London',
  description: '冬季低太阳、高曝光、城市云影、Light Shafts 与 Haze。',
  camera: { kind: 'geodetic', longitude: -0.1293, latitude: 51.4836, height: 0, heading: -94, pitch: -7, distance: 3231, fov: 75 },
  // Source Leva normalizes the Story's dayOfYear=0 to its minimum 1.
  // useLocalDateControls then adds that day to January 1 (no -1 correction).
  utc: '2026-01-02T09:24:31.032Z',
  exposure: 15,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctGeometricError: true, albedoScale: 0.6366197723675814, stars: false }, clouds: { enabled: true, coverage: 0.35, localWeatherVelocity: [0.001, 0], temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high' },
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'color grading', 'lensFlare', 'normal', 'depth', 'POV copy', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude', 'correctGeometricError', 'all clouds', 'all debug views'],
  passes: ['Tiles/PVS GBuffer', 'Beer cascades', 'Cloud MRT/TAAU/shafts/Haze', 'Aerial', 'Lens/Tone/SMAA/Dither'],
  assets: ['Google Tiles', 'atmosphere LUTs + cloud/STBN/SMAA/Hald assets (no star catalog)'],
  assertions: ['one shared sun direction', 'no HDR hard clamp', 'cloud shadow reaches city', 'SSIM ≥ .97']
})
