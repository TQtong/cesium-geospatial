import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/Clouds-WorldOriginRebasing.tsx',
  sourceExport: 'WorldOriginRebasing',
  story: 'clouds/Clouds / WorldOriginRebasing',
  caseId: '29-clouds-origin-rebasing',
  title: 'Clouds Origin Rebasing',
  description: '把来源 North-Up-East 局部世界直接映射到 Cesium ECEF/RTE，云、云影、天空与星空共用同一固定地理锚点。',
  camera: { kind: 'geodetic', longitude: 30, latitude: 35, height: 300, heading: 0, pitch: 0, distance: 2.8722813232690143, targetLocalOffset: [0, 0, 0.5], localOffset: [2, 2, 0.5], fov: 75, near: 0.1, far: 1e5 },
  utc: '2026-01-01T07:00:00Z',
  exposure: 10,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctAltitude: true, lightingMode: 'light-source' }, clouds: { enabled: true, coverage: 0.3, temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high' },
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'altitude', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude', 'all cloud controls', 'all debug views'],
  passes: ['Cesium DOUBLE/RTE carrier', 'Sky/Stars/Lights', 'Cloud shadow/MRT/TAAU', 'Aerial/post'],
  assets: ['all atmosphere/cloud/stars/STBN/SMAA assets'],
  assertions: ['source local sphere stays anchored', 'camera motion reprojection remains stable', 'cloud shadow and atmosphere use the same ECEF frame']
})
