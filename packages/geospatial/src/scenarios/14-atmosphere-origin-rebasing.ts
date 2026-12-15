import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Atmosphere-WorldOriginRebasing.tsx',
  sourceExport: 'WorldOriginRebasing',
  story: 'atmosphere/Atmosphere / WorldOriginRebasing',
  caseId: '14-atmosphere-origin-rebasing',
  title: 'Atmosphere Origin Rebasing',
  description: '把来源 North-Up-East 局部世界映射到 Cesium ECEF/RTE，并保留完整天空、灯光、阴影与模型材质。',
  camera: { kind: 'geodetic', longitude: 0, latitude: 35, height: 500, heading: 0, pitch: 0, distance: 10.36532681587995, targetLocalOffset: [0, 0, 1.8], localOffset: [9, 5, 1.2], fov: 50, near: 0.1, far: 1000 },
  utc: '2026-01-01T07:18:00Z',
  exposure: 10,
  runtime: { atmosphere: { enabled: true, lightingMode: 'light-source', correctAltitude: true, groundAlbedo: [1, 1, 1] }, clouds: { enabled: false }, smaa: false },
  model: 'littlest-tokyo',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'height', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude'],
  passes: ['Cesium DOUBLE/RTE carrier', 'DirectionalLightShadow 2048² PCF', 'Stars/Sky/Sun/SkyLight', 'Littlest Tokyo point/LTC lights', 'Aerial', 'Lens/Tone/Dither'],
  assets: ['littlest_tokyo.glb', 'littlest_tokyo_emissive.jpg', 'stars.bin', 'atmosphere LUTs', 'three r184 DFG/LTC lookups'],
  assertions: ['rebase jump ≤ 0.5 px', 'history invalid on rebase frame', 'stars do not drift', 'shadow map 2048²; orthographic ±4; near/far 0/600', 'directional PCF = 5 Vogel × 4 linear comparison taps']
})
