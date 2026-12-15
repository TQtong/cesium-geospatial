import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Atmosphere-Basic.tsx',
  sourceExport: 'Basic',
  story: 'atmosphere/Atmosphere / Basic',
  caseId: '12-atmosphere-lighting',
  title: 'Atmosphere Lighting',
  description: 'post-process/light-source 两类太阳与天空重光照及完整 Aerial 控制。',
  camera: { kind: 'geodetic', longitude: 138.5, latitude: 36.2, height: 5000, heading: -90, pitch: -20, distance: 2000, fov: 75, near: 100, far: 1e6 },
  utc: '2026-08-31T01:00:00Z',
  exposure: 10,
  runtime: { atmosphere: { enabled: true, correctAltitude: true, transmittance: true, inscatter: true, sun: true, skyLight: true, sunLight: true }, clouds: { enabled: false } },
  // User-approved data substitution: the source PLATEAU asset 3258112 is
  // unavailable. Keep the source camera/effects; use real World Terrain data.
  terrainIonAssetId: 1,
  controls: ['toneMappingMode', 'exposure', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'lightingMode post-process|light-source', 'sun', 'sky', 'correctAltitude', 'Aerial enabled', 'transmittance', 'inscatter', 'lensFlare', 'normal', 'depth'],
  passes: ['Cesium HDR', 'PVS GBuffer', 'Aerial', 'Lens', 'Tone', 'SMAA', 'Dither'],
  assets: ['Cesium World Terrain (ion 1; replaces source PLATEAU 3258112)', 'source GPU generator four combined-scattering outputs', 'stars.bin'],
  assertions: ['no double lighting', 'terrain normals are real', 'horizon and surface lighting share sun direction']
})
