import { sourceScenario } from '../definition'

export default sourceScenario({
  sourceFile: 'storybook/src/effects/GBuffer-Basic.tsx',
  sourceExport: 'Basic',
  story: 'effects/G-Buffer / Basic',
  caseId: '05-gbuffer',
  title: 'G-Buffer',
  description: '移植 GBuffer-Basic：10×10 球阵列、五种 ShaderLib 材质与 Geometry/Depth Effect。',
  camera: { kind: 'geodetic', longitude: 0, latitude: 0, height: 0, heading: 0, pitch: 0, distance: 5, localOffset: [0, -5, 0], fov: 75, near: 0.1, far: 1000 },
  runtime: {
    atmosphere: { enabled: false, sun: false, moon: false, stars: false, sunLight: false, skyLight: false, exposure: 1 },
    clouds: { enabled: false },
    lensFlare: false,
    toneMapping: true,
    toneMappingMode: 'agx',
    smaa: false,
    dither: false,
    gbufferOutput: 'normal',
    gbufferDepth: false
  },
  initialDebugView: 'normal',
  coreVisualization: 'gbuffer-story',
  showGlobe: false,
  controls: ['output render|normal|pbr', 'material basic|lambert|phong|standard|physical', 'depth'],
  passes: ['10×10 source sphere draw', 'PVS GeometryPass replay', 'normal/pbr GeometryEffect', 'optional Turbo DepthEffect', 'render-only AgX'],
  assets: [],
  assertions: ['默认 output=normal/material=physical/depth=false', 'PBR 显示 metalness 与 roughness 梯度', 'depth 开启时 Turbo 覆盖其他 output']
})
