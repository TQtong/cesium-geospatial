import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/clouds/Clouds-CustomLayers.tsx',
  sourceExport: 'CustomLayers',
  story: 'clouds/Clouds / CustomLayers',
  caseId: '28-clouds-custom-layers',
  title: 'Clouds Custom Layers',
  description: '禁用默认云层并以 LocalWeather RGBA 明确配置四层 density profile。',
  camera: { kind: 'geodetic', longitude: 30, latitude: 35, height: 500, heading: 0, pitch: 0, distance: 1000, localOffset: [-352.3979956302308, 935.8502298315666, 0], fov: 75, near: 1, far: 4e5 },
  utc: '2026-01-01T11:00:00Z',
  exposure: 10,
  runtime: {
    lutSource: 'generator',
    atmosphere: { enabled: true, stars: false }, qualityPreset: 'high',
    clouds: { enabled: true, coverage: 0.3, disableDefaultLayers: true, layers: [
      { channel: 'r', altitude: 1000, height: 1000, shapeAmount: 0.8, weatherExponent: 0.6, shadow: true },
      { channel: 'g', altitude: 2000, height: 800, shapeAmount: 0.8, shapeAlteringBias: 0.5, densityScale: 0.1, shadow: false },
      { channel: 'b', altitude: 2000, height: 2000, densityScale: 0.002, shapeAmount: 0.3, shadow: false },
      { channel: 'a', altitude: 0, height: 300, densityScale: 0.05, shapeAmount: 0.2, shapeDetailAmount: 0, shapeAlteringBias: 0.5, coverageFilterWidth: 1, shadow: false, densityProfile: { expTerm: 1, exponent: 0.001, constantTerm: 0, linearTerm: 0 } }
    ] }
  },
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'longitude', 'latitude', 'height', 'dayOfYear', 'timeOfDay', 'speed', 'animate'],
  passes: ['RGBA weather routing', 'four layer density profiles', 'layer 0 shadow', 'Cloud MRT/TAAU', 'Aerial/post'],
  assets: ['atmosphere LUTs + cloud/STBN/SMAA assets (no star catalog)'],
  assertions: ['default layers disabled', 'R/G/B/A independently visible', 'only layer 0 casts shadow']
})
