import type { ReferenceSection } from './reference-model'

export const coreReference: ReferenceSection[] = [
  {
    id: 'api',
    title: '创建实例',
    description: '从 cesium-geospatial 按名称导入。viewer 必须是未销毁的 Cesium.Viewer 实例，不能传 DOM 节点、容器 ID 或 Scene。两个函数都在资源与渲染流程就绪后兑现 Promise，首帧的诊断数据需等下一次绘制。',
    kind: 'methods',
    rows: [
      ['attachGeospatial', '(viewer: Viewer, options?: GeospatialOptions)', 'Promise<GeospatialEnvironmentRuntime>', '给已有地图添加天空。省略 options 等同于传 {}，默认开启大气和星空，关闭云。保留相机、地图时钟、地形和数据源。', 'const sky = await attachGeospatial(viewer, { atmosphere: { exposure: 8 } })'],
      ['createGeospatialEnvironmentRuntime', '(viewer: Viewer, options: GeospatialEnvironmentOptions)', 'Promise<GeospatialEnvironmentRuntime>', '底层入口。必须传带 caseId 的配置。按案例选择渲染流程，不会创建案例模型、设置相机或加载地形。想运行完整案例请用 createCaseController。', "const sky = await createGeospatialEnvironmentRuntime(viewer, { caseId: 'environment', strict: false })"]
    ],
    note: '同一 Scene 在加载中和就绪后均只能持有一个实例。无效 Viewer 会导致 TypeError。重复接入、显卡能力不足、资源加载或校验失败都会让 Promise 拒绝。用 try/catch 处理初始化失败，渲染阶段的致命错误需另行监听。',
    code: `import { attachGeospatial, type GeospatialOptions } from 'cesium-geospatial'
import type { Viewer } from 'cesium'

export async function mountSky(viewer: Viewer) {
  const options: GeospatialOptions = {
    atmosphere: { exposure: 8, stars: true, starIntensity: 2 },
    celestialTime: { utc: new Date('2026-06-01T04:00:00Z') },
    toneMappingMode: 'agx'
  }
  const sky = await attachGeospatial(viewer, options)
  sky.setAtmosphereParameters({ exposure: 12 })
  return sky // 离开页面时先调用 sky.destroy()，再销毁 Viewer
}`
  },
  {
    id: 'options',
    title: '初始化参数',
    description: 'GeospatialOptions 是 attachGeospatial 的第二个参数。下列字段全部可选，默认值按省略该字段计算。Partial<T> 表示只需传要覆盖的顶层字段。不要把 undefined 当作恢复默认值的指令。',
    rows: [
      ['atmosphere', 'Partial<AtmosphereParameters>', 'DEFAULT_ATMOSPHERE', '大气散射、太阳、月亮、星点与曝光。接入后用 setAtmosphereParameters 局部更新。', '{ stars: true, exposure: 8 }'],
      ['clouds', "boolean | GeospatialEnvironmentOptions['clouds']", 'false', 'true 加载默认云，{} 也会启用云。对象中的 enabled: false 阻止资源加载。未加载时要先销毁再重新接入才能开启。', '{ coverage: 0.4, layers: [{ altitude: 900 }] }'],
      ['qualityPreset', 'QualityPreset', "'high'", "云质量预设，取 'low'、'medium'、'high' 或 'ultra'。初始化先应用预设再叠加 clouds 字段，不会自动开云。", "'medium'"],
      ['celestialTime', 'CelestialTime', '接入时的 Viewer 时钟', '传对象就必须包含 utc。只影响天体位置，不会持续读取或改写 viewer.clock。', '{ utc: viewer.clock.currentTime, animate: true, timeScale: 60 }'],
      ['lensFlare', 'boolean', 'true', '是否合成镜头光晕。运行时可调用 setLensFlareEnabled。', 'false'],
      ['lensFlareParameters', 'Partial<LensFlareParameters>', '见镜头光晕', '创建时调整光晕强度和形态。运行时的开关方法不接受这个对象。', '{ intensity: 0.003 }'],
      ['toneMapping', 'boolean', 'true', '是否将高动态范围颜色映射到屏幕显示范围。关闭时曝光与映射曲线不再参与此步骤。', 'true'],
      ['toneMappingMode', 'ToneMappingMode', "'agx'", '选择色调映射曲线。运行时用 setToneMappingMode 更换，不能用它打开已关闭的 toneMapping。', "'aces-filmic'"],
      ['colorGrading', 'Partial<ColorGradingParameters>', '{ enabled: false }', '在色调映射之后应用 Hald 颜色查找表。启用时同时配置 film 和 clutBaseUrl。', "{ enabled: true, film: 'Demo/Warm.png' }"],
      ['smaa', 'boolean', 'true', '是否应用 SMAA 边缘抗锯齿。不改变 Viewer 的多重采样设置。', 'false'],
      ['dither', 'boolean', 'true', '在最终输出加入轻微抖动，减轻天空渐变的色带。', 'true'],
      ['debugView', 'DebugView', "'final'", '选择渲染结果或中间纹理。可用项取决于场景和本帧渲染的效果，查看 diagnostics.availableDebugViews。', "'scene-hdr'"],
      ['strict', 'boolean', 'false', '设为 true 时，不支持的绘制命令可能终止当前渲染。false 时可检查 diagnostics.unsupportedCommands。不会跳过版本、显卡或资源校验。', 'true'],
      ['signal', 'AbortSignal', '未绑定', '传 AbortController.signal。abort() 在加载时取消初始化，就绪后销毁实例。再次接入需使用新信号。', 'lifetime.signal'],
      ['assetBaseUrl', 'string', '项目站点的纹理目录', 'SDK 资源的目录 URL，支持绝对地址或相对当前文档的路径。末尾斜杠可省略。与 Cesium 的静态资源根目录分开。', "'/sky/'"],
      ['stbnUrl', 'string', '上游 stbn.bin', '启用云时所需的 STBN 噪声文件 URL，须包含文件名。使用前检查许可，文件长度与 SHA-256 必须匹配。', "'/licensed/stbn.bin'"],
      ['clutBaseUrl', 'string', '未设置', '授权的 Hald 胶片目录 URL。film 将拼在此路径后，案例面板还会从目录读取 index.json。', "'/films/'"]
    ],
    note: 'assetBaseUrl、stbnUrl、clutBaseUrl 也可单独用 GeospatialAssetOptions 类型声明。默认资源地址、文件规范及许可见资源自托管。'
  },
  {
    id: 'atmosphere',
    title: '大气、光照与星空',
    description: 'AtmosphereParameters 通过 options.atmosphere 或 sky.setAtmosphereParameters({...}) 传入。两处都可以只写要调整的字段。数值建议用于调试，SDK 不会自动把所有输入限制在建议范围内。',
    rows: [
      ['enabled', 'boolean', 'true', '控制大气效果，包括天空、透射、散射和大气光照。星点与云分别有自己的开关。', 'false'],
      ['exposure', 'number', '10', '色调映射的曝光乘数，越大越亮。建议从 1 到 100 调试。这里用线性倍数，不按相机 EV 档位计算。', '8'],
      ['sun', 'boolean', 'true', '在天空绘制太阳圆盘。只想关闭太阳直射光时用 sunLight。', 'false'],
      ['moon', 'boolean', 'true', '绘制月亮，能否看到还取决于天文时间和观察方向。', 'false'],
      ['stars', 'boolean', 'true', '启用星表绘制。白天亮度可能掩盖星光，部分专用案例没有星表。', 'true'],
      ['starPointSize', 'number', '1', '星点大小，建议使用正数。按像素比缩放，最终点尺寸受设备限制。', '1.5'],
      ['starIntensity', 'number', '1', '星点亮度系数，建议非负。设为 2 提升星光强度，隐藏星空可直接关闭 stars。', '2'],
      ['starsBackground', 'boolean', 'true', 'true 按远处天空背景投影星点并使用大气数据，false 使用前景星点投影。普通地球场景建议保留 true。', 'true'],
      ['lightingMode', "'post-process' | 'light-source'", "'post-process'", '前者在后处理阶段根据表面颜色和法线计算光照，后者走独立光源流程。会影响 sunLight 和 skyLight 的合成位置。', "'light-source'"],
      ['sunLight', 'boolean', 'true', '计算太阳直射光对场景表面的贡献，独立于太阳圆盘是否绘制。', 'false'],
      ['skyLight', 'boolean', 'true', '计算天空散射光对表面的照明，影响阴影区域亮度。', 'true'],
      ['transmittance', 'boolean', 'true', '根据视线穿过的大气衰减远处物体的颜色。可与 inscatter 分开调试。', 'false'],
      ['inscatter', 'boolean', 'true', '叠加沿视线散射到相机的光，形成远景的空气透视效果。', 'true'],
      ['normals', 'boolean', 'true', '让大气光照使用法线信息。没有法线的地形可从三角面估算，地形服务提供顶点法线时更平滑。', 'true'],
      ['albedoScale', 'number', '1', '漫反射计算中的表面反照率倍数，建议非负。地表过亮可适当减小。', '0.65'],
      ['groundAlbedo', '[number, number, number]', '[0, 0, 0]', '按红、绿、蓝顺序给出线性反照率，建议各项 0～1。供启用地面反照率的天空路径使用（案例 14），普通接入不会用它给地形染色。', '[0.3, 0.25, 0.2]'],
      ['correctAltitude', 'boolean', 'true', '修正椭球表面和大气模型之间的海拔差。关闭可用于排查地平线偏移。', 'true'],
      ['correctGeometricError', 'boolean', 'true', '在空气透视计算中补偿近地几何误差，减轻地表和椭球不贴合造成的伪影。', 'true'],
      ['environmentMapEnabled', 'boolean', 'false', '案例 13 的环境贴图光照开关。普通接入不会据此创建环境贴图。', 'true'],
      ['lightingMaskEnabled', 'boolean', 'true', '案例 13 中用遮罩区分参与光照的对象。普通接入没有该遮罩阶段。', 'false'],
      ['lightingMaskInverted', 'boolean', 'false', '案例 13 反转光照遮罩的选中区域。', 'true'],
      ['lightingMaskDebug', 'boolean', 'false', '案例 13 在启用遮罩时显示其调试结果。', 'true']
    ],
    code: `// sky 来自 await attachGeospatial(viewer)
sky.setAtmosphereParameters({
  sun: true, sunLight: false,
  stars: true, starPointSize: 1.5, starIntensity: 2
})
// 仅更新曝光，保留刚刚设置的星空和太阳参数
sky.setAtmosphereParameters({ exposure: 8 })`
  },
  {
    id: 'time',
    title: '天文时间',
    description: 'CelestialTime 通过 options.celestialTime 或 sky.setCelestialTime(time) 传入。每次设置会重置时间起点，省略的播放选项恢复默认。只需要跟随地图时间时，先在应用里订阅时钟变化，再传当时的 JulianDate。',
    rows: [
      ['utc', 'Date | JulianDate', '对象内必填', '有效的 JS Date 实例或 Cesium.JulianDate。用带 Z 或时区偏移的字符串构造 Date，不能直接传字符串、Unix 时间戳或普通 JSON 对象。', "new Date('2026-06-01T12:00:00Z')"],
      ['animate', 'boolean', 'false', 'true 时随渲染帧之间的实际时间推进天体运动。按需渲染的应用仍需确保有新帧。', 'true'],
      ['timeScale', 'number', '1', '每经过 1 秒推进多少天文秒。仅 animate 为 true 时生效。60 表示每秒过一分钟，0 表示暂停。', '60'],
      ['loopSeconds', 'number', '不循环', '循环周期，单位为天文秒。使用有限正数，0 会造成无效的取余运算。86400 表示从 utc 起每个天文日循环一次。', '86400']
    ],
    code: `sky.setCelestialTime({
  utc: new Date('2026-06-01T00:00:00Z'),
  animate: true, timeScale: 3600, loopSeconds: 86400
})
// 恢复到地图当前时刻并停止自动推进
// sky.setCelestialTime({ utc: viewer.clock.currentTime })`
  },
  {
    id: 'lens',
    title: '镜头光晕',
    description: 'LensFlareParameters 用于 options.lensFlareParameters。三个值均为无单位的强度系数，建议从默认值附近的小正数开始。整体关闭请设 lensFlare: false。',
    rows: [
      ['intensity', 'number', '0.005', '光晕叠加到原画面的总强度。', '0.003'],
      ['ghostAmount', 'number', '0.001', '亮光源产生的镜头鬼影强度。调为 0 可以单独去掉鬼影。', '0.0005'],
      ['haloAmount', 'number', '0.001', '环状光晕的强度。调为 0 可以单独去掉光环。', '0.002']
    ]
  },
  {
    id: 'tone',
    title: '色调映射',
    description: 'ToneMappingMode 是区分大小写的字符串。只传下列五个值之一。用 options.toneMappingMode 初始化，运行中可调用 sky.setToneMappingMode(mode)。',
    kind: 'values',
    rows: [
      ["'agx'", 'ToneMappingMode', '默认', 'AgX 曲线，平滑压缩高光并控制亮部饱和度。', "sky.setToneMappingMode('agx')"],
      ["'reinhard'", 'ToneMappingMode', '可选', '用简单的非线性曲线压缩亮部。'],
      ["'cineon'", 'ToneMappingMode', '可选', '使用电影胶片风格的对比曲线。'],
      ["'aces-filmic'", 'ToneMappingMode', '可选', '使用 ACES Filmic 近似曲线处理高动态范围颜色。'],
      ["'linear'", 'ToneMappingMode', '可选', '按曝光线性缩放后截取显示范围，过亮部分可能成为纯白。']
    ]
  },
  {
    id: 'grading',
    title: '胶片调色',
    description: 'ColorGradingParameters 用于 options.colorGrading 和异步方法 sky.setColorGrading()。需要自行部署有权使用的 Hald PNG。图片必须为正方形，像素总数为整数的立方，例如 512 × 512 对应边长 64 的三维查找表。',
    rows: [
      ['enabled', 'boolean', 'false', '开启时需有 film 及可访问的 clutBaseUrl。关闭后保留已选文件路径。', 'true'],
      ['film', 'string', '未设置', '相对 clutBaseUrl 的文件路径，不能以 / 开头或含 . 与 .. 路径段。目录中的空格由 SDK 编码。', "'Demo/Warm.png'"]
    ],
    note: '示例要求预先部署 /films/Demo/Warm.png。案例面板读取的 /films/index.json 应以 application/json 返回数组，例如 [{"manufacturer":"Demo","file":"Warm.png"}]。直接指定 film 时无需加载目录索引。',
    code: `import { attachGeospatial } from 'cesium-geospatial'

const sky = await attachGeospatial(viewer, { clutBaseUrl: '/films/' })
try {
  await sky.setColorGrading({ enabled: true, film: 'Demo/Warm.png' })
} catch (error) {
  await sky.setColorGrading({ enabled: false })
  console.error(error)
}`
  },
  {
    id: 'advanced',
    title: '底层运行时选项',
    description: 'GeospatialEnvironmentOptions 是 createGeospatialEnvironmentRuntime 的必传第二参数。除了以下新增或有差异的字段，其余选项与 GeospatialOptions 相同。普通地图优先使用 attachGeospatial。此处的案例编号指站内案例的完整 caseId 前两位。',
    rows: [
      ['caseId', 'string', '必填', "通用天空用 'environment'。复用特定案例时使用 scenarios 里的完整标识，并通过 runtimeOptions(scenario) 一并获取所需配置。", "'environment'"],
      ['strict', 'boolean', 'true', '底层接口默认严格检查不支持的绘制命令，普通接入默认为 false。', 'false'],
      ['clouds', "Partial<Omit<CloudParameters, 'layers'>> & { layers?: Partial<CloudLayerParameters>[]; disableDefaultLayers?: boolean }", '关闭', "只接受对象。caseId 为 'environment' 时必须显式传 enabled: true 才会加载云资源，仅传 coverage 不会开启云。案例 27～33 即使关闭云仍会下载云纹理和 STBN。案例 22～26 自行生成预览纹理。", '{ enabled: true, coverage: 0.3 }'],
      ['celestialTime', 'CelestialTime', '2025-01-01T09:00:00Z', '底层入口省略时使用固定 UTC 时刻。要读取地图时间需显式传 utc。', '{ utc: viewer.clock.currentTime }'],
      ['lutSource', "'generator' | 'binary' | 'exr'", '按 caseId 选择', "大气查找表来源。普通接入使用 binary。07～11、27～29 默认 generator，30 只接受 exr。15～17、19～20、27～29、31～33 要求 generator，需保留对应案例配置。", "'binary'"],
      ['environmentHdri', "'wooden-lounge'", '未设置', '选择内置室内全景环境，不能传自定义 HDR 文件 URL。', "'wooden-lounge'"],
      ['environmentOrigin', '[number, number, number]', '未指定', '局部坐标系原点，按地心地固坐标 ECEF 的 [x, y, z] 排列，单位米。运行时 setEnvironmentOrigin 则接收 Cartesian3。', '[6378137, 0, 0]'],
      ['gbufferOutput', "'render' | 'normal' | 'pbr'", "'render'", 'GBufferOutput 分别为合成结果、法线、物理材质通道。调试可用项与实际案例有关。', "'normal'"],
      ['gbufferDepth', 'boolean', 'false', '显示深度图。还原一般输出时同时设置 gbufferOutput 为 render 和 gbufferDepth 为 false。', 'true']
    ],
    code: `import { createGeospatialEnvironmentRuntime } from 'cesium-geospatial'

const sky = await createGeospatialEnvironmentRuntime(viewer, {
  caseId: 'environment',
  strict: false,
  celestialTime: { utc: viewer.clock.currentTime },
  clouds: { enabled: false }
})
sky.setGBufferView('normal', false)
// 看完法线后，调用 sky.setGBufferView('render', false)`
  },
  {
    id: 'constants',
    title: '导出常量',
    kind: 'values',
    description: '从 cesium-geospatial 导入。默认对象和数组由模块共享，按只读数据使用。需要修改时先复制，嵌套数组和密度曲线也要单独复制。',
    rows: [
      ['DEFAULT_ATMOSPHERE', 'AtmosphereParameters', '大气默认值', '完整的大气与天体设置。', 'DEFAULT_ATMOSPHERE.exposure'],
      ['DEFAULT_CLOUDS', 'CloudParameters', '云默认值', '默认关闭，包含四层初始设置。直接把整个对象传给 clouds 会保留 enabled: false。', '{ ...DEFAULT_CLOUDS, enabled: true }'],
      ['DEFAULT_CLOUD_LAYERS', 'CloudLayerParameters[]', '4 层', '按索引排列的默认图层，可用于恢复图层设置。', 'sky.setCloudLayers(DEFAULT_CLOUD_LAYERS)'],
      ['SUPPORTED_CESIUM_VERSION', 'string', "'1.133.1'", '当前 SDK 对接的 CesiumJS 版本。'],
      ['SOURCE_COMMIT', 'string', 'b012ad06d858fc035d88aacfd73f092f93c994e4', '所参考的 three-geospatial 源码提交标识，与 npm 包版本分开。'],
      ['CESIUM_EFFECTS_RUNTIME_FATAL_EVENT', 'string', "'cesium-effects-runtime-fatal'", '运行中致命错误的事件名，在 viewer.scene.canvas 上监听。']
    ]
  }
]
