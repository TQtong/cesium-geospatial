import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/3DTilesRenderer.stories.tsx#Fuji',
  sourceExport: 'Fuji',
  story: 'clouds/3D Tiles Renderer Integration / Fuji',
  caseId: '32-clouds-tiles-fuji',
  title: 'Clouds Tiles Fuji',
  description: '山体穿云、长距离级联云影、夕照与多视锥 TAAU 遮挡。',
  camera: { kind: 'geodetic', longitude: 138.634, latitude: 35.5, height: 0, heading: -91, pitch: -27, distance: 8444, fov: 75 },
  utc: '2026-07-20T08:15:27.840Z',
  exposure: 10,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctGeometricError: true, albedoScale: 0.6366197723675814, stars: false }, clouds: { enabled: true, coverage: 0.4, localWeatherVelocity: [0.001, 0], temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high' },
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'color grading', 'lensFlare', 'normal', 'depth', 'POV copy', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude', 'correctGeometricError', 'all clouds', 'all debug views'],
  passes: ['Tiles/PVS GBuffer', 'long-range cascades', 'Cloud MRT/TAAU', 'Aerial overlay/shadow/length', 'post'],
  assets: ['Google Tiles', 'atmosphere LUTs + cloud/STBN/SMAA/Hald assets (no star catalog)'],
  assertions: ['mountain correctly intersects clouds', 'frustum/cascade seam ≤ 1 px', 'no silhouette ghost', 'SSIM ≥ .97']
})
