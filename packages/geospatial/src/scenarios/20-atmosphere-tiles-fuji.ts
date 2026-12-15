import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/atmosphere/3DTilesRenderer.stories.tsx#Fuji',
  sourceExport: 'Fuji',
  story: 'atmosphere/3D Tiles Renderer Integration / Fuji',
  caseId: '20-atmosphere-tiles-fuji',
  title: 'Atmosphere Tiles Fuji',
  description: '山体远景、多视锥连续距离、低角光与长距离散射。',
  camera: { kind: 'geodetic', longitude: 138.5973, latitude: 35.2138, height: 0, heading: 71, pitch: -31, distance: 7000, fov: 75 },
  utc: '2026-09-18T06:45:36.648Z',
  exposure: 10,
  runtime: { lutSource: 'generator', atmosphere: { enabled: true, correctAltitude: true, correctGeometricError: true, albedoScale: 0.6 }, clouds: { enabled: false } },
  tiles: 'google-photorealistic',
  showGlobe: false,
  controls: ['toneMappingMode', 'exposure', 'color grading', 'local date', 'POV copy', 'orthographic', 'lensFlare', 'normal', 'depth', 'correctAltitude', 'correctGeometricError', 'Aerial', 'sun', 'sky', 'transmittance', 'inscatter', 'normals', 'albedoScale'],
  passes: ['Google Tiles', 'PVS GBuffer', 'Tiles Fade', 'long-range Aerial', 'Lens/Tone/SMAA/Dither'],
  assets: ['Google Photorealistic 3D Tiles', 'atmosphere LUTs', 'stars.bin', 'Hald CLUT catalog', 'SMAA'],
  assertions: ['continuous mountain silhouette', 'no final-depth shortcut', 'frustum seam ≤ 1 px']
})
