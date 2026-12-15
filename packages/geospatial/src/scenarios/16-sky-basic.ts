import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Sky-Basic.tsx',
  sourceExport: 'Basic',
  story: 'atmosphere/Sky / Basic',
  caseId: '16-sky-basic',
  title: 'Physical Sky Basic',
  description: '直接移植 SkyMaterial：不经过 Aerial/GBuffer 的物理天空、太阳、月亮与黑色地表。',
  camera: {
    kind: 'geodetic',
    longitude: 0,
    latitude: 35,
    height: 2000,
    heading: 0,
    pitch: 0,
    distance: 5,
    localOffset: [-2.8678821817552294, 4.095760221444959, 0],
    fov: 75,
    near: 0.1,
    far: 1000
  },
  utc: '2026-01-01T09:00:00Z',
  exposure: 10,
  runtime: { atmosphere: { enabled: true, correctAltitude: true, sunLight: false, skyLight: false, stars: false }, clouds: { enabled: false }, smaa: false, lutSource: 'generator' },
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'altitude', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'correctAltitude'],
  passes: ['source SkyMaterial', 'source LensFlare', 'source ToneMapping', 'source Dithering'],
  assets: ['source GPU generator four combined-scattering outputs'],
  showGlobe: false,
  assertions: ['no Cesium SkyBox/Sun/Moon', 'continuous horizon', 'fixed UTC determines both disks']
})
