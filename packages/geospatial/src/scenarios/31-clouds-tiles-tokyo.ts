import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/3DTilesRenderer.stories.tsx#Tokyo',
  sourceExport: 'Tokyo',
  story: 'clouds/3D Tiles Renderer Integration / Tokyo',
  caseId: '31-clouds-tiles-tokyo',
  title: 'Clouds Tiles Tokyo',
  description: '城市低空云、建筑云影、晨光、TAAU 与 Aerial 全链。',
  camera: { kind: 'geodetic', longitude: 139.8146, latitude: 35.7455, height: 0, heading: -110, pitch: -9, distance: 1000, fov: 75 },
  utc: '2026-06-19T22:10:44.496Z',
  exposure: 10,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctGeometricError: true, albedoScale: 0.6366197723675814, stars: false }, clouds: { enabled: true, coverage: 0.35, localWeatherVelocity: [0.001, 0], temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high' },
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'color grading', 'lensFlare', 'normal', 'depth', 'POV copy', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude', 'correctGeometricError', 'all clouds', 'all debug views'],
  passes: ['Tiles/PVS GBuffer', '3× cloud shadows', 'Cloud MRT/TAAU', 'Aerial overlay/shadow/length', 'post'],
  assets: ['Google Tiles', 'atmosphere LUTs + cloud/STBN/SMAA/Hald assets (no star catalog)'],
  assertions: ['wait tilesLoaded/LOD', 'no building-edge ghost', 'cloud shadow lands on buildings', 'SSIM ≥ .97']
})
