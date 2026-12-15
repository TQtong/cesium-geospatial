import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/Clouds-Vanilla.tsx',
  sourceExport: 'Vanilla',
  story: 'clouds/Clouds / Vanilla',
  caseId: '30-clouds-vanilla',
  title: 'Clouds Vanilla',
  description: '命令式 CloudsEffect 事件联动 overlay、shadow 与 shadowLength。',
  // Source init + first controls.update(): constructor runs before target.copy.
  // Captured by scripts/capture-cesium-effects-cloud-vanilla-camera.mjs;
  // these are source pose values, not a runtime dependency on its controls.
  camera: { kind: 'geodetic', longitude: 0, latitude: 67, height: 500, heading: 0.27574090948847174, pitch: 0.5425466613724328, distance: 1000, localOffset: [-4.81235241483985, -999.9435872640461, -9.469084075652063], fov: 75, near: 10, far: 1e6 },
  utc: '2000-06-01T10:00:00Z',
  exposure: 10,
  runtime: { lutSource: 'exr', atmosphere: { enabled: true, stars: false }, clouds: { enabled: true, coverage: 0.4, localWeatherVelocity: [0.001, 0], temporalUpscale: true, lightShafts: true, shapeDetail: true, turbulence: true, haze: true }, qualityPreset: 'high', smaa: false },
  showGlobe: false,
  controls: [],
  passes: ['imperative Render/GBuffer', 'Clouds change events', 'Aerial sync', 'Lens/AgX/Dither'],
  assets: ['atmosphere LUTs + cloud/STBN assets (no star catalog)'],
  assertions: ['three properties update independently', 'no one-frame lag', 'idempotent destroy']
})
