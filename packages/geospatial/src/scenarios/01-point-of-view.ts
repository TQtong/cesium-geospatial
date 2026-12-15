import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/core/Camera-PointOfView.tsx',
  sourceExport: 'PointOfView',
  story: 'core/Camera / PointOfView',
  caseId: '01-point-of-view',
  title: 'Point of View',
  description: '移植 PointOfView.decompose：以大地坐标表面点为 target 设置摄像机位置、旋转和 up。',
  camera: {
    kind: 'geodetic',
    longitude: 90,
    latitude: 40,
    height: 0,
    heading: -90,
    pitch: -45,
    distance: 1e6,
    fov: 75,
    near: 1,
    far: 1e8
  },
  runtime: { atmosphere: { enabled: false }, clouds: { enabled: false }, lensFlare: false, toneMapping: false },
  useEnvironmentRuntime: false,
  showGlobe: false,
  coreVisualization: 'point-of-view',
  controls: ['longitude', 'latitude', 'distance', 'heading', 'pitch', 'roll', 'enableControls'],
  passes: ['WGS84 wireframe ellipsoid', 'PointOfView.decompose', 'Cesium camera adapter'],
  assets: [],
  assertions: ['默认 target 为 (90°, 40°)', '默认 distance 为 1000 km', '启用控制时禁止平移']
})
