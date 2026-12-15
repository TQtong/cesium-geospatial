import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/core/Ellipsoid-EastNorthUp.tsx',
  sourceExport: 'EastNorthUp',
  story: 'core/Ellipsoid / EastNorthUp',
  caseId: '02-east-north-up',
  title: 'East North Up',
  description: '移植 Ellipsoid.getEastNorthUpFrame：鼠标拾取 10×10×9 椭球后更新东、北、天三轴。',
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
  coreVisualization: 'enu',
  controls: ['pointer orbit'],
  passes: ['pointer ray carrier', 'Ellipsoid.getEastNorthUpFrame port', 'axis DrawCommands'],
  assets: [],
  assertions: ['East 红色、North 绿色、Up 蓝色', '三轴长度 1，箭头长宽 0.2', '椭球线框颜色为黄色']
})
