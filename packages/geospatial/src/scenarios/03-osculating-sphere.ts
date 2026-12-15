import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/core/Ellipsoid-OsculatingSphere.tsx',
  sourceExport: 'OsculatingSphere',
  story: 'core/Ellipsoid / OsculatingSphere',
  caseId: '03-osculating-sphere',
  title: 'Osculating Sphere',
  description: '移植 projectOnSurface/getSurfaceNormal/getOsculatingSphereCenter，用鼠标更新半径 9.5 的密切球。',
  camera: {
    kind: 'geodetic',
    longitude: 0,
    latitude: 35,
    height: 0,
    heading: 90,
    pitch: 0,
    distance: 50,
    localOffset: [50, 0, 0],
    fov: 30,
    near: 0.1,
    far: 1000
  },
  runtime: { atmosphere: { enabled: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false },
  useEnvironmentRuntime: false,
  showGlobe: false,
  coreVisualization: 'osculating-sphere',
  controls: ['wireframe'],
  passes: ['pointer ray carrier', 'Ellipsoid.projectOnSurface port', 'osculating sphere DrawCommand'],
  assets: [],
  assertions: ['椭球黄色，密切球青色', '表面点和法线为红色', '椭球与球共享 wireframe 开关']
})
