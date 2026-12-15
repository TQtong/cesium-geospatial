import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/Atmosphere-LightingMask.tsx',
  sourceExport: 'LightingMask',
  story: 'atmosphere/Atmosphere / LightingMask',
  caseId: '13-atmosphere-lighting-mask',
  title: 'Atmosphere Lighting Mask',
  description: '双深度几何遮罩、invert/disable/show 与天空环境 cubemap。',
  camera: {
    kind: 'geodetic',
    longitude: -110,
    latitude: 45,
    height: 408000,
    heading: 0,
    pitch: 0,
    distance: Math.sqrt(80 * 80 + 80 * 80 + 100 * 100),
    // Source camera [80, 80, 100] is North-Up-East; Cesium uses East-North-Up.
    localOffset: [100, 80, 80],
    fov: 50,
    near: 10,
    far: 1e7
  },
  utc: '2026-06-01T00:20:00Z',
  exposure: 8,
  runtime: {
    atmosphere: {
      enabled: true,
      lightingMode: 'light-source',
      environmentMapEnabled: true,
      correctAltitude: true,
      sunLight: true,
      skyLight: true,
      stars: false,
      lightingMaskEnabled: true,
      lightingMaskInverted: false,
      lightingMaskDebug: false
    },
    clouds: { enabled: false }
  },
  initialDebugView: 'final',
  model: 'iss',
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'height', 'dayOfYear', 'timeOfDay', 'speed', 'animate', 'showMask', 'invertMask', 'disableMask', 'useEnvMap', 'correctAltitude'],
  passes: ['PVS double depth', 'LightingMask', '64² sky cubemap', 'Aerial', 'Lens/Tone/SMAA/Dither'],
  assets: ['demos/iss.glb', 'Google Photorealistic 3D Tiles', 'source GPU generator four combined-scattering outputs', 'three r184 DFG lookup'],
  assertions: ['mask follows geometry', 'invert and disable have distinct semantics', 'environment map is custom physical sky']
})
