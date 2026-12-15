import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Sky-EnvironmentMap.tsx',
  sourceExport: 'EnvironmentMap',
  story: 'atmosphere/Sky / EnvironmentMap',
  caseId: '17-sky-environment-map',
  title: 'Physical Sky Environment Map',
  description: '六面 64² HDR 物理天空 cubemap 驱动自定义 PBR/sky light。',
  camera: {
    kind: 'geodetic',
    longitude: 0,
    latitude: 35,
    height: 2000,
    heading: 0,
    pitch: 0,
    distance: 5,
    // useApplyLocation rotates the default R3F camera offset (0, 0, 5)
    // from Canvas Y-up into the geodetic surface normal. Expressed here in
    // the same target's Cesium ENU frame.
    localOffset: [-2.8678821817552294, 4.095760221444959, 0],
    fov: 75,
    near: 0.1,
    far: 1000
  },
  utc: '2026-01-01T09:00:00Z',
  exposure: 10,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctAltitude: true, sunLight: false, skyLight: false, stars: false }, clouds: { enabled: false }, smaa: false },
  initialDebugView: 'final',
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'altitude', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude'],
  passes: ['source SkyMaterial', 'six 64x64 source SkyMaterial faces (sunAngularRadius 0.1)', 'source MeshPhysicalMaterial torus knot', 'source LensFlare', 'source ToneMapping', 'source Dithering'],
  assets: ['source GPU generator four combined-scattering outputs'],
  showGlobe: false,
  assertions: ['six faces share time', 'no cube seams', 'does not read Cesium SkyBox']
})
