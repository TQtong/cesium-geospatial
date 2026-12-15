import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/3DTilesRenderer.stories.tsx#Manhattan',
  sourceExport: 'Manhattan',
  story: 'atmosphere/3D Tiles Renderer Integration / Manhattan',
  caseId: '19-atmosphere-tiles-manhattan',
  title: 'Atmosphere Tiles Manhattan',
  description: '城市 Tiles 多视锥 GBuffer、Fade、低角晨光与完整 Aerial。',
  camera: { kind: 'geodetic', longitude: -73.9709, latitude: 40.7589, height: 0, heading: -155, pitch: -35, distance: 3000, fov: 75 },
  utc: '2026-01-02T12:31:53.016Z',
  exposure: 60,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctAltitude: true, correctGeometricError: true, albedoScale: 0.6 }, clouds: { enabled: false } },
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'color grading', 'local date', 'POV copy', 'orthographic', 'lensFlare', 'normal', 'depth', 'correctAltitude', 'correctGeometricError', 'Aerial', 'sun', 'sky', 'transmittance', 'inscatter', 'normals', 'albedoScale'],
  passes: ['Google Tiles', 'PVS GBuffer', 'Tiles Fade', 'Aerial', 'Lens/Tone/SMAA/Dither'],
  assets: ['Google Photorealistic 3D Tiles', 'atmosphere LUTs', 'stars.bin', 'Hald CLUT catalog', 'SMAA'],
  assertions: ['wait tilesLoaded + 32 stable frames', 'frustum seam ≤ 1 px', 'real Model material semantics']
})
