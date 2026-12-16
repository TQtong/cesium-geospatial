import type { ReferenceSection } from './reference-model'

export const caseReference: ReferenceSection[] = [
  {
    id: 'case-api',
    title: '创建独立案例',
    description: '从 cesium-geospatial/examples 导入。直接运行内置案例时，从 scenarios 选一个配置传给 createCaseController 即可。只有自定义案例或单独提取渲染参数时才需要另外两个函数。',
    kind: 'methods',
    rows: [
      ['createCaseController', '(container: HTMLDivElement, props: CasePageProps)', 'CaseController', '两个参数都必填。在浏览器中传入有宽高的空 div 和案例属性。同步返回控制器，随后异步创建自己的 Viewer。初始化失败时读取快照的 errorMessage。', 'const controller = createCaseController(host, { scenario })'],
      ['sourceScenario', '(input: ScenarioInput)', 'SourceCaseScenario', '传入案例信息，补齐省略的字段并冻结返回对象的顶层。caseId 格式错误时同步抛出异常。不会把新案例加入 scenarios。', 'const scenario = sourceScenario(input)'],
      ['runtimeOptions', '(scenario: SourceCaseScenario)', 'GeospatialEnvironmentOptions', '将配置转换为底层渲染参数。根据相机原点计算地心坐标 environmentOrigin，写入 caseId 和 initialDebugView 对应的 debugView。调用本身不创建 Viewer、模型、瓦片或地形。', 'const options = runtimeOptions(scenario)']
    ],
    note: 'runtimeOptions 先用 exposure 和 new Date(utc) 填入曝光与天文时间，再用 runtime.atmosphere 和 runtime.celestialTime 覆盖对应项。建议每项只指定一次，避免面板初值与渲染值不同。',
    code: `import { runtimeOptions, sourceScenario } from 'cesium-geospatial/examples'

export const daySky = sourceScenario({
  sourceFile: 'day-sky.ts',
  sourceExport: 'daySky',
  story: 'Sky / Day',
  caseId: '34-day-sky',
  title: '白天天空',
  description: '调整曝光，观察天空亮度。',
  controls: ['exposure'],
  exposure: 8
})
const options = runtimeOptions(daySky)
console.log(options.caseId, options.atmosphere?.exposure) // 34-day-sky 8`
  },
  {
    id: 'case-catalog',
    title: '内置案例目录',
    kind: 'values',
    description: '目录按 01～33 的顺序排列。建议用完整 caseId 查找，再检查 find 是否命中。下文的两位编号都指这个目录中的案例。',
    rows: [
      ['scenarios', 'SourceCaseScenario[]', '33 个内置案例', '每项描述一个场景。需要改标题、曝光或资源路径时复制配置，并分别复制要改动的嵌套对象，避免影响后续挂载。', "scenarios.find(item => item.caseId === '18-stars-basic')"]
    ],
    code: `import { scenarios, type SourceCaseScenario } from 'cesium-geospatial/examples'

const stars = scenarios.find(item => item.caseId === '18-stars-basic')
if (!stars) throw new Error('未找到星空案例')
export const dimStars: SourceCaseScenario = {
  ...stars,
  exposure: 20,
  runtime: {
    ...stars.runtime,
    atmosphere: { ...stars.runtime.atmosphere, starIntensity: 2 }
  }
}`
  },
  {
    id: 'case-scenario',
    title: '案例配置',
    description: 'SourceCaseScenario 的顶层属性均为只读。下表按 sourceScenario(input) 的入参列出默认值。直接构造完整对象时还须提供全部有默认值的字段，包括 sourceCommit。ScenarioInput 可用 Parameters<typeof sourceScenario>[0] 取得。',
    rows: [
      ['caseId', 'string', '必填', '两位数字、一个连字符，再接至少一个小写英文字母、数字或连字符。匹配 ^[0-9]{2}-[a-z0-9-]+$。内置编号和名称会决定渲染流程，修改现有案例时保留原 ID。', "'18-stars-basic'"],
      ['title', 'string', '必填', '案例标题，显示在加载提示和参数面板顶部。', "'星空'"],
      ['description', 'string', '必填', '参数面板中的说明文本，建议写明观察目标。', "'调整曝光，观察暗星的变化。'"],
      ['sourceFile', 'string', '必填', '记录案例来源的文件路径，仅用于说明，不会据此下载或执行文件。', "'storybook/src/atmosphere/Stars-Basic.tsx'"],
      ['sourceExport', 'string', '必填', '来源文件中的导出名称，用于定位原始示例。', "'Basic'"],
      ['story', 'string', '必填', '示例在来源目录中的名称或分组路径。', "'atmosphere/Stars / Basic'"],
      ['sourceCommit', 'string', '自动写入 SOURCE_COMMIT', 'SDK 固定的来源提交号，共 40 位。input 不接受此字段，面板显示其前 12 位。', "'b012ad06d858fc035d88aacfd73f092f93c994e4'"],
      ['camera', 'GeodeticCamera | EcefCamera', '默认地理坐标相机', '根据 kind 选择下文两种结构之一。传入时提供该分支的全部必填字段。', "{ kind: 'geodetic', longitude: 0, latitude: 35, height: 2000, heading: 0, pitch: -20, distance: 5000 }"],
      ['utc', 'string', "'2025-01-01T09:00:00Z'", 'Viewer 时钟和天文时间的初始时刻。请传可被 Date 解析、带时区的 ISO 8601 字符串，Z 表示 UTC。', "'2026-08-31T01:00:00Z'"],
      ['exposure', 'number', '10', '面板曝光初值和色调映射的亮度倍数。建议在 1～100 之间调整。', '8'],
      ['prewarmFrames', 'number', '32', '记录预热帧数，建议填非负整数。控制器不会等待这些帧才调用 onReady，截图时需自行等待画面稳定。', '64'],
      ['runtime', "Omit<GeospatialEnvironmentOptions, 'caseId'>", "{ qualityPreset: 'high' }", '底层渲染参数，包含资源 URL。传入时整个对象替换默认对象。案例控制器自行管理 signal，debugView 和 environmentOrigin 由案例生成。', "{ qualityPreset: 'medium', clouds: { enabled: true, coverage: 0.3 } }"],
      ['initialDebugView', 'DebugView', "'final'", '初始输出和恢复默认值时的输出。需匹配案例能提供的纹理，运行时可查询 controller.debugViews()。', "'normal'"],
      ['controls', 'readonly string[]', '[]', '用于判定哪些面板控件可见。部分控件另由案例 ID 或 coreVisualization 决定。这里写控件名称，实际更新键见 CaseControls。', "['toneMappingMode', 'exposure', 'dayOfYear']"],
      ['passes', 'readonly string[]', '[]', '按顺序描述预期渲染步骤。实际执行情况读取快照中的 diagnostics.passNames。', "['HDR Stars buffer', 'Tone Mapping']"],
      ['assets', 'readonly string[]', '[]', '资源说明清单。实际下载地址由 runtime 的资源配置和案例类型决定。', "['atmosphere/stars.bin']"],
      ['assertions', 'readonly string[]', '[]', '供读者核对的预期效果，面板只展示文本，不会自动执行测试。', "['星表包含 9096 条记录']"],
      ['coreVisualization', "'point-of-view' | 'enu' | 'osculating-sphere' | 'gbuffer-story'", '可选，默认无', '依次安装 01 观察视角、02 东北天坐标系、03 密切球或 05 材质球阵列。', "'osculating-sphere'"],
      ['model', "'iss' | 'littlest-tokyo'", '可选，默认无', '从资源目录 demos/ 加载国际空间站 iss.glb 或东京街景 littlest_tokyo_cesium.glb。', "'iss'"],
      ['tiles', "'google-photorealistic' | 'local-carrier-test'", '可选，默认无', '13、19、20、31～33 使用 Google 实景三维瓦片，需要 ion 资产 2275207 的读取权限。local-carrier-test 仅供浏览器 GPU 测试。', "'google-photorealistic'"],
      ['terrainIonAssetId', 'number', '可选，默认无', 'Cesium ion 地形资产的整数 ID。12 使用全球地形并请求顶点法线。须在创建前配置有读取权限的 ion 浏览器令牌。', '1'],
      ['useEnvironmentRuntime', 'boolean', '可选，默认 true', '设为 false 时只创建案例场景，跳过环境渲染初始化。01～03 采用此模式，无法取得环境诊断或执行 GPU 回读。', 'false'],
      ['showGlobe', 'boolean', '可选，默认 true', '控制 Cesium 地球表面的可见性。局部模型和星空案例可隐藏地球，独立添加的模型与瓦片仍可见。', 'false']
    ],
    note: 'sourceScenario 只在顶层合并默认值。相机类型可通过 Extract<SourceCaseScenario[\'camera\'], { kind: \'geodetic\' }> 或对应的 ecef 分支取得。'
  },
  {
    id: 'case-geodetic',
    title: '地理坐标相机',
    description: 'GeodeticCamera 以经纬度和椭球高定位目标。下表的必填项同时列出省略整个 camera 时采用的值。角度用度，长度用米。ENU 三元组依次代表东、北、上。',
    rows: [
      ['kind', "'geodetic'", "必填，'geodetic'", '选择地理坐标和目标距离来定位相机。', "'geodetic'"],
      ['longitude', 'number', '必填，0', '目标原点经度，东经为正，建议 −180～180°。', '138.5'],
      ['latitude', 'number', '必填，35', '目标原点纬度，北纬为正，取 −90～90°。', '36.2'],
      ['height', 'number', '必填，2000', '原点相对 WGS84 椭球面的高度，单位为米。相机的实际高度还取决于姿态和距离。', '5000'],
      ['heading', 'number', '必填，0', '通常按 Cesium HeadingPitchRange 设置航向角。19、20、31～33 使用观察视角的约定，从正东向正北为正。', '-90'],
      ['pitch', 'number', '必填，-20', '俯仰角，水平为 0°，负数表示向下看，建议 −90～90°。', '-35'],
      ['distance', 'number', '必填，5000', '相机到目标的距离，建议使用正数。这里用米，01 的控件 povDistance 用千米。', '3000'],
      ['localOffset', '[number, number, number]', '可选，按角度和距离计算', '相机相对目标的 ENU 偏移，单位为米。普通定位流程中优先于 heading、pitch 和 distance。', '[9, 5, 1.2]'],
      ['targetLocalOffset', '[number, number, number]', '可选，无偏移', '目标点相对原点的 ENU 偏移，单位为米。改变注视点，保留原始环境原点。', '[0, 0, 1.8]'],
      ['fov', 'number', '可选，沿用相机设置', '垂直视场角，建议大于 0° 且小于 180°。控制器会按视口宽高比转换。', '75'],
      ['near', 'number', '可选，沿用相机设置', '透视相机近裁剪距离，单位为米，建议大于 0 且小于 far。', '0.1'],
      ['far', 'number', '可选，沿用相机设置', '远裁剪距离，单位为米。12 会保留至少能覆盖地球的原始远裁剪距离，瓦片案例会动态调整裁剪面。', '1000000']
    ],
    note: '01 由 pov 系列控件决定姿态。19、20、31～33 按椭球表面的经纬度、角度和距离初始化视角，忽略两个局部偏移。'
  },
  {
    id: 'case-ecef',
    title: '地心地固相机',
    description: 'EcefCamera 直接给出相机在地心地固坐标系中的位置。成对提供 direction 与 up 时优先用这两个向量，否则使用航向、俯仰和滚转角。26 的体积预览需要同时提供两个向量。',
    rows: [
      ['kind', "'ecef'", '必填', '选择笛卡尔坐标定位。', "'ecef'"],
      ['position', '[number, number, number]', '必填', '相机位置 [x, y, z]，单位为米，兼作环境原点。18 隐藏地球，在原点附近观察星空。', '[0, 0, 5]'],
      ['heading', 'number', '必填', '相机航向角，单位为度。即使提供了方向向量，类型仍要求填写。', '0'],
      ['pitch', 'number', '必填', '俯仰角，单位为度。水平为 0°，向下为负。', '-28'],
      ['roll', 'number', '0', '绕视线的滚转角，单位为度，仅在用角度定位时生效。', '0'],
      ['direction', '[number, number, number]', '可选，按角度计算', '从相机向前的方向向量 [x, y, z]。建议传单位向量，并同时传 up。', '[0, 0, -1]'],
      ['up', '[number, number, number]', '可选，按角度计算', '指向画面上方的向量 [x, y, z]。建议与 direction 正交且长度为 1。', '[0, 1, 0]'],
      ['fov', 'number', '可选，沿用相机设置', '垂直视场角，单位为度，建议取 0～180° 之间且不含端点的值。', '75'],
      ['near', 'number', '可选，沿用相机设置', '透视相机近裁剪距离，单位为米，建议大于 0。', '0.1'],
      ['far', 'number', '可选，沿用相机设置', '远裁剪距离，单位为米，应大于 near。', '1000']
    ]
  },
  {
    id: 'case-props',
    title: '案例属性与回调',
    description: 'CasePageProps 同时用于 createCaseController 的第二个参数和 React 的 GeospatialCasePage。WebGL 上下文恢复时，控制器会重建 Viewer，两个生命周期回调可能再次收到新实例。',
    rows: [
      ['scenario', 'SourceCaseScenario', '必填', '完整的案例对象，可从目录查找。切换案例时，手动创建的控制器需先销毁再重新创建。', "scenarios.find(item => item.caseId === '18-stars-basic')!"],
      ['locale', "'zh-CN' | 'en'", '可选', '本仓库 React 组件的面板语言。切换语言会保留场景状态。npm 0.2.0 尚不支持此属性。', "'en'"],
      ['development', 'boolean', 'false', '发布包默认关闭。设为 true 后，案例 19 会在相机停止移动时向控制台输出位置、姿态和画面参数。', 'true'],
      ['onSceneCreated', '(viewer: Viewer) => void', '可选，无回调', 'Viewer 创建并绑定上下文事件后调用，此时还未设置案例相机或加载场景内容。可用来注册场景事件。', 'viewer => console.log(viewer.scene.canvas)'],
      ['onReady', '(viewer: Viewer) => void', '可选，无回调', '场景和所需渲染流程就绪后调用。此时可以执行 setControl，瓦片细节仍可能继续加载。', 'viewer => viewer.scene.requestRender()'],
      ['gpuDiagnostics', '(runtime: GeospatialEnvironmentRuntime) => unknown', '可选，无回调', '按需读取当前运行时。调用 queueGpuReadback 后在就绪场景的下一次 postRender 同步执行，建议返回可序列化为 JSON 的值。不会等待 Promise。', 'runtime => ({ frame: runtime.diagnostics.frameNumber })'],
      ['gpuDiagnosticsLabel', 'string', "'Read Stars HDR'", 'React 面板的回读按钮文案。仅提供 gpuDiagnostics 时才显示按钮。', "'读取帧号'"]
    ],
    note: '运行下例前按快速开始配置 Cesium 静态资源。将有宽高的空 div 传给 mountStars，星空就绪后曝光变为 40。离开页面时调用返回的清理函数。',
    code: `import 'cesium/Build/Cesium/Widgets/widgets.css'
import { createCaseController, scenarios } from 'cesium-geospatial/examples'

export function mountStars(host: HTMLDivElement) {
  const scenario = scenarios.find(item => item.caseId === '18-stars-basic')
  if (!scenario) throw new Error('未找到星空案例')

  const controller = createCaseController(host, {
    scenario,
    onReady: () => controller.setControl('exposure', 40)
  })
  const unsubscribe = controller.subscribe(() => {
    const { state, errorMessage, actionError } = controller.getSnapshot()
    if (state === 'error') console.error(errorMessage)
    else if (actionError) console.warn(actionError)
  })
  return () => {
    unsubscribe()
    controller.destroy()
  }
}`
  },
  {
    id: 'case-controller',
    title: '控制器属性',
    description: 'CaseController 由 createCaseController 返回。下文的 controller 均指这个实例。读取当前值用 getSnapshot，读取案例初始配置用 scenario。',
    rows: [
      ['scenario', 'SourceCaseScenario', '创建时传入的对象', '保留案例原始配置。修改控件不会重写这里的初始值。', 'controller.scenario.caseId'],
      ['flags', "CaseController['flags']", '创建时计算', '根据案例 ID 和 controls 生成的面板选项。用于决定显示哪些控件，不保证对应资源已加载。', 'controller.flags.hasDateControls']
    ]
  },
  {
    id: 'case-methods',
    title: '订阅与修改案例',
    description: '先读取快照，再订阅后续变化。变更控件请等待 state 为 ready。切换案例或删除容器前释放控制器，避免残留渲染循环。',
    kind: 'methods',
    rows: [
      ['getSnapshot', '()', 'CaseSnapshot', '同步取得当前界面快照。按只读方式使用，状态更新后重新读取。CaseSnapshot 是下文对返回类型的简称。', 'const ui = controller.getSnapshot()'],
      ['subscribe', '(listener: () => void)', '() => void', '传无参监听函数，每次快照更新时调用，注册时不会立即触发。调用返回的函数取消订阅。', 'const unsubscribe = controller.subscribe(() => console.log(controller.getSnapshot().state))'],
      ['getScene', '()', 'Scene | undefined', '返回当前 Cesium 场景。Viewer 创建前或释放后返回 undefined，恢复 WebGL 上下文后需重新读取。', 'controller.getScene()?.requestRender()'],
      ['debugViews', '()', 'DebugView[]', '按场景配置列出候选视图，诊断数据可用时再按 availableDebugViews 筛选。绘制后查询结果更准确。', 'controller.debugViews().includes(\'cloud-depth\')'],
      ['setControl', '<K extends keyof CaseControls>(key: K, value: CaseControls[K])', 'void', '两个参数必填。按字段名传入对应类型的值，先更新快照再应用效果。未就绪或已销毁时忽略调用。应用失败查看 actionError，快照可能仍保留传入值。', "controller.setControl('exposure', 12)"],
      ['resetHistory', '()', 'void', '清除跨帧累积的历史数据，保留相机和当前参数。没有环境运行时时无操作。', 'controller.resetHistory()'],
      ['restoreSource', '()', 'void', '恢复案例的相机、时钟、云层和控件初值，清除历史并重置日期与云面板。调色和 EXR 预览可能稍后完成。', 'controller.restoreSource()'],
      ['destroy', '()', 'void', '清除订阅，取消加载并释放运行时和控制器创建的 Viewer。可重复调用。宿主 div 由调用方管理。', 'controller.destroy()']
    ],
    note: 'CaseControls 是快照中可传给 setControl 的字段集合。控件值出现在快照里并不保证当前案例有对应效果。后面的控件表列出了适用案例、初值和面板范围。',
    code: `// controller 为已创建的案例控制器。只在状态变化时记录一次。
let previous = ''
function reportState() {
  const { state, errorMessage } = controller.getSnapshot()
  if (previous === state) return
  previous = state
  if (state === 'error') console.error(errorMessage)
  else console.log(state)
}
reportState()
export const stopReporting = controller.subscribe(reportState)
// 无需继续观察时调用 stopReporting()`
  },
  {
    id: 'case-actions',
    title: '时间、云层与导出',
    description: '以下均为 CaseController 方法。请在案例就绪后调用。日期、云参数、云层和调试盒各有专用方法，无需把这些数据传给 setControl。',
    kind: 'methods',
    rows: [
      ['applyCelestialDate', '(date: Date)', 'void', '传有效的 Date，更新 Viewer 时钟、天体时间及相关模型的光照或姿态。每次直接设置时刻都会关闭运行时自身的时间动画。', "controller.applyCelestialDate(new Date('2026-06-01T01:00:00Z'))"],
      ['applyCloudParameters', "(parameters: Partial<Omit<CloudParameters, 'layers'>>)", 'void', '为已加载体积云的案例局部更新参数，如 21、27～33。省略项保持原值，分层参数另用 applyCloudLayers。', 'controller.applyCloudParameters({ coverage: 0.45 })'],
      ['applyCloudLayers', '(layers: Partial<CloudLayerParameters>[])', 'void', '按数组下标更新前四层，省略的层或字段保留原值。用 {} 跳过一层。传 densityProfile 时要写齐四个字段。', 'controller.applyCloudLayers([{}, { altitude: 2000, height: 800 }])'],
      ['applySourceCloudQuality', '(preset: QualityPreset)', 'void', "取 'low'、'medium'、'high' 或 'ultra'。更新快照 quality，并覆盖云预设涉及的参数。自定义这些参数时先切换预设。", "controller.applySourceCloudQuality('medium')"],
      ['applyCloudDebugBox', '(show: boolean)', 'void', '仅 27 显示或隐藏调试盒，默认隐藏。调用还会重置环境的跨帧历史。', 'controller.applyCloudDebugBox(true)'],
      ['copySourcePointOfView', '()', 'Promise<void>', '复制视线与椭球交点的经纬度、航向、俯仰和距离，角度用度、距离用米。无交点或剪贴板不可用时读取 copyMessage。', 'await controller.copySourcePointOfView()'],
      ['saveLut', "(format: 'binary' | 'exr')", 'Promise<void>', '07～11 下载当前大气查找表。binary 为半精度浮点 .bin，exr 为 .exr，三维切片沿高度展开。失败信息写入 actionError。', "await controller.saveLut('exr')"],
      ['saveProceduralCloud', '()', 'Promise<void>', '22、25 下载天气或湍流 PNG，23、24 下载形状或细节的单通道 8 位体纹理 .bin。失败信息写入 proceduralExportError。', 'await controller.saveProceduralCloud()'],
      ['queueGpuReadback', '()', 'void', '请求下一帧执行 gpuDiagnostics，结果写入 gpuReadbackResult。需先配置该回调并启用环境运行时，否则 gpuReadbackPending 会一直为 true。', 'controller.queueGpuReadback()']
    ],
    note: '下载方法在没有运行时或同类下载进行中时直接返回。Promise 完成后请检查对应的错误字段。下例在已就绪的 27 中调节云量和第一层云底高度。',
    code: `if (controller.scenario.caseId === '27-clouds-basic' &&
    controller.getSnapshot().state === 'ready') {
  controller.applySourceCloudQuality('medium')
  controller.applyCloudParameters({ coverage: 0.55 })
  controller.applyCloudLayers([{ altitude: 1000 }])
  controller.applyCloudDebugBox(true)
}`
  },
  {
    id: 'case-snapshot',
    title: '界面快照',
    description: "这里用 CaseSnapshot 表示 ReturnType<CaseController['getSnapshot']>，包内没有单独导出该类型。快照顶层同时包含下列状态和全部 CaseControls 字段。表中给出刚创建时的初值。",
    rows: [
      ['state', "'loading' | 'ready' | 'error'", "'loading'", '加载或恢复中、可交互、出错。WebGL 上下文丢失时可由 ready 重新进入 loading。', "controller.getSnapshot().state === 'ready'"],
      ['controlsMounted', 'boolean', 'false', '首次就绪时变为 true。恢复过程中面板可保持挂载但暂时隐藏，判断能否写入仍须看 state。', 'ui.controlsMounted'],
      ['statusMessage', 'string', "'正在验证 WebGL2 能力并加载场景资源…'", '加载、恢复或失败阶段的提示。就绪后可能保留上一条消息，仅在未就绪时展示。', 'ui.statusMessage'],
      ['errorMessage', 'string', "''", '初始化、渲染或恢复失败的详细信息。结合 statusMessage 检查 WebGL2 能力、资源路径或瓦片访问权限。', 'ui.errorMessage'],
      ['actionError', 'string', "''", '控件应用、LUT 导出或 EXR 预览失败的信息。下一次有效的 setControl 会先清空它。', 'ui.actionError'],
      ['copyMessage', 'string', "''", '复制成功或无交点时显示提示。剪贴板写入失败时保存可手动复制的视角文本。', 'ui.copyMessage'],
      ['lutExporting', 'boolean', 'false', '查找表导出期间为 true，可据此禁用两种格式的保存按钮。', 'ui.lutExporting'],
      ['proceduralExporting', 'boolean', 'false', '程序生成的云纹理正在导出。', 'ui.proceduralExporting'],
      ['proceduralExportError', 'string', "''", '云纹理导出失败详情，下一次开始导出或恢复默认值时清除。', 'ui.proceduralExportError'],
      ['colorGradingMessage', 'string', "''", '胶片目录或调色表加载提示。目录读取失败时检查 clutBaseUrl 和 index.json。', 'ui.colorGradingMessage'],
      ['colorGradingFilms', 'Array<{ label: string; path: string }>', '[]', '按显示名称排序的胶片选项。label 是去掉 .png 的名称，path 是相对目录的厂商名和文件名，传给 colorGradingFilm。', 'ui.colorGradingFilms[0]?.path'],
      ['sourceControlRevision', 'number', '0', '每次 restoreSource 后加 1，React 用它重新挂载日期和云层控件。', 'ui.sourceControlRevision'],
      ['diagnostics', 'RuntimeDiagnostics | undefined', 'undefined', '环境运行时的诊断数据。就绪后随绘制更新，采样间隔至少 250 毫秒。01～03 不创建环境运行时。', 'ui.diagnostics?.passNames'],
      ['cameraDiagnostics', '{ height: number; near: number; far: number }', '{ height: 0, near: 0, far: 0 }', '相机椭球高 height、近裁剪距离 near 和远裁剪距离 far，单位均为米。首次渲染采样后才有实际值。', 'ui.cameraDiagnostics.height'],
      ['gpuReadbackPending', 'boolean', 'false', '已排队等待回读。回调执行或抛错后恢复为 false。', 'ui.gpuReadbackPending'],
      ['gpuReadbackResult', 'string', "'No readback requested'", '最近一次回读结果的 JSON 文本或错误消息。回调建议返回普通对象，避免 undefined 和循环引用。', 'ui.gpuReadbackResult']
    ],
    note: '示例中的 ui 由 const ui = controller.getSnapshot() 取得。面板订阅的是更新后生成的新快照，不要直接修改旧对象或其中的数组。'
  },
  {
    id: 'case-flags',
    title: '面板显示条件',
    description: 'controller.flags 在创建时生成。除标明按 ID 判定的项外，以下匹配规则都使用转换为小写的 controls 名称。表中列出内置案例中匹配的编号。',
    kind: 'values',
    rows: [
      ['normalizedControls', 'string[]', 'controls 转小写', '保留原顺序和空格，供面板判断控件名称。', "controller.flags.normalizedControls.includes('depth')"],
      ['hasLutControls', 'boolean', '07～11', '按 ID 匹配大气查找表案例，显示来源、预览与保存选项。', 'controller.flags.hasLutControls'],
      ['hasProceduralCloudControls', 'boolean', '22～25', '按 ID 匹配程序纹理案例，显示伽马校正和保存选项。', 'controller.flags.hasProceduralCloudControls'],
      ['hasSourceCloudControls', 'boolean', '27、29、31～33', '按 ID 显示完整云面板。21、28、30 也有云，但未提供此面板。', 'controller.flags.hasSourceCloudControls'],
      ['hasSourceLocationControl', 'boolean', '13、14、16、17、27～29', '按 ID 显示经度、纬度和高度控件。', 'controller.flags.hasSourceLocationControl'],
      ['sourceLocationMaxHeight', 'number', '13 为 408000，其余为 30000', '位置面板的高度滑块上限，单位为米。', 'controller.flags.sourceLocationMaxHeight'],
      ['hasDateControls', 'boolean', '12～14、16～20、27～29、31～33', '名称包含 date 或 time，或等于 dayofyear，显示本地日期面板。', 'controller.flags.hasDateControls'],
      ['dateUsesLongitude', 'boolean', '除 12、18 外为 true', '地理坐标相机且此项为 true 时，以经度除以 15 得到本地时差小时数。否则面板按浏览器本地年初换算。', 'controller.flags.dateUsesLongitude'],
      ['hasToneMappingModeControl', 'boolean', '12～14、16～20、27～29、31～33', '名称等于 tonemappingmode，显示色调映射曲线选项。', 'controller.flags.hasToneMappingModeControl'],
      ['hasColorGradingControl', 'boolean', '19、20、31～33', '名称包含 color grading，加载胶片目录并显示调色选项。', 'controller.flags.hasColorGradingControl'],
      ['hasOrthographicControl', 'boolean', '19、20', '名称等于 orthographic，允许切换透视和正交投影。', 'controller.flags.hasOrthographicControl'],
      ['hasPovCopyControl', 'boolean', '19、20、31～33', '名称等于 pov copy，显示复制视角按钮。', 'controller.flags.hasPovCopyControl'],
      ['hasLightingModeControl', 'boolean', '12', '名称包含 lightingmode，显示光照模式选择。', 'controller.flags.hasLightingModeControl'],
      ['hasSunLightControl', 'boolean', '12、19、20', '名称等于 sun，显示太阳直射光开关。', 'controller.flags.hasSunLightControl'],
      ['hasSkyLightControl', 'boolean', '12、19、20', '名称等于 sky，显示天空光开关。', 'controller.flags.hasSkyLightControl'],
      ['hasEnvironmentMapControl', 'boolean', '13', '名称等于 useenvmap，显示环境贴图开关。', 'controller.flags.hasEnvironmentMapControl'],
      ['hasLensFlareControl', 'boolean', '12、19、20、31～33', '名称等于 lensflare。04 另用原始名称 enabled 显示光晕开关。', 'controller.flags.hasLensFlareControl'],
      ['hasAerialEnabledControl', 'boolean', '12、19、20', '案例 12 或名称等于 aerial、以 aerial 加空格开头，显示空气透视开关。', 'controller.flags.hasAerialEnabledControl'],
      ['showDebugControl', 'boolean', '27、29、31～33', '名称包含 debug view 或 all debug，显示调试视图列表。13 另有独立的阴影视图选项。', 'controller.flags.showDebugControl'],
      ['showQualityControl', 'boolean', '内置案例均为 false', '名称等于 quality 或包含 quality preset，显示通用质量选择。完整云面板另有自己的预设选择。', 'controller.flags.showQualityControl'],
      ['showExposureControl', 'boolean', '12～14、16～20、27～29、31～33', '名称包含 exposure，显示曝光滑块。', 'controller.flags.showExposureControl'],
      ['sourceToneMappingControls', "CaseController['flags']['sourceToneMappingControls']", '固定配置', '提供色调映射曲线列表、曝光范围和过渡动画参数，具体字段见下一节。', 'controller.flags.sourceToneMappingControls.modes']
    ]
  },
  {
    id: 'case-tone',
    title: '曝光控件配置',
    description: 'controller.flags.sourceToneMappingControls 是只读配置。修改当前曝光或曲线请调用 setControl。下表的 mass 和 damping 位于 spring 内。',
    rows: [
      ['defaultMode', "'agx'", "'agx'", '未配置 runtime.toneMappingMode 时使用的曲线。', 'controller.flags.sourceToneMappingControls.defaultMode'],
      ['modes', "readonly ['agx', 'reinhard', 'cineon', 'aces-filmic', 'linear']", '固定顺序', '可选曲线名称。将其中一个字符串传给 toneMappingMode。', 'controller.flags.sourceToneMappingControls.modes[0]'],
      ['exposureMin', '1', '1', '曝光滑块最小值。', 'controller.flags.sourceToneMappingControls.exposureMin'],
      ['exposureMax', '100', '100', '曝光滑块最大值。', 'controller.flags.sourceToneMappingControls.exposureMax'],
      ['spring', '{ readonly mass: 1; readonly damping: 20 }', '{ mass: 1, damping: 20 }', '曝光平滑过渡的弹簧参数。快照先显示目标曝光，渲染亮度随后跟随。', 'controller.flags.sourceToneMappingControls.spring'],
      ['mass', '1', '1', '弹簧模拟中的质量参数。', 'controller.flags.sourceToneMappingControls.spring.mass'],
      ['damping', '20', '20', '弹簧模拟中的阻尼参数，影响曝光过渡的衰减。', 'controller.flags.sourceToneMappingControls.spring.damping']
    ]
  },
  {
    id: 'case-controls-pov',
    title: '视角与线框',
    description: '以下各节均为 CaseControls 字段。用 controller.setControl(字段名, 值) 更新，用 controller.getSnapshot() 读取。数值范围和步长来自 React 面板，直接调用时请自行检查。pov 开头的字段用于 01。',
    rows: [
      ['povLongitude', 'number', '90', '椭球表面目标的经度，−180～180°，步长 1°，东经为正。', "controller.setControl('povLongitude', 120)"],
      ['povLatitude', 'number', '40', '目标纬度，−90～90°，步长 1°，北纬为正。', "controller.setControl('povLatitude', 32)"],
      ['povDistance', 'number', '1000', '相机到目标的距离，0～1000 千米，步长 1 千米。建议大于 0，避免与目标重合。', "controller.setControl('povDistance', 500)"],
      ['povHeading', 'number', '-90', '水平视线从正东转向正北的角度，−180～180°，步长 1°。', "controller.setControl('povHeading', 90)"],
      ['povPitch', 'number', '-45', '俯仰角，−90～90°，步长 1°。负值俯视，接近竖直时会留出极小偏差。', "controller.setControl('povPitch', -30)"],
      ['povRoll', 'number', '0', '绕视线旋转画面的角度，−180～180°，步长 1°。', "controller.setControl('povRoll', 15)"],
      ['povEnableControls', 'boolean', 'false', '允许绕目标旋转和缩放。开启后仍禁止平移。', "controller.setControl('povEnableControls', true)"],
      ['coreWireframe', 'boolean', 'true', '03 同时切换椭球和密切球的线框显示。', "controller.setControl('coreWireframe', false)"]
    ]
  },
  {
    id: 'case-controls-location',
    title: '场景位置与投影',
    description: '位置初值取自地理坐标相机。16、17、27、28 调整目标位置并转动相机以保持相对距离。13、14、29 会一起移动局部坐标系与相机。位置更新同时重置跨帧历史。',
    rows: [
      ['locationLongitude', 'number', 'camera.longitude，ECEF 为 0', '场景原点经度，−180～180°，步长 0.1°。使用经度换算时间的日期面板会随之更新。', "controller.setControl('locationLongitude', 121.5)"],
      ['locationLatitude', 'number', 'camera.latitude，ECEF 为 35', '场景原点纬度，−90～90°，步长 0.1°。', "controller.setControl('locationLatitude', 31.2)"],
      ['locationHeight', 'number', 'camera.height，ECEF 为 2000', '场景原点的椭球高，单位为米。滑块从 0 到 flags.sourceLocationMaxHeight，步长 1 米。', "controller.setControl('locationHeight', 1500)"],
      ['orthographic', 'boolean', 'false', '19、20 中设为 true 切换到正交投影，false 返回透视投影。切换会重置跨帧历史。', "controller.setControl('orthographic', true)"]
    ]
  },
  {
    id: 'case-controls-color',
    title: '曝光、调色与画质',
    description: '曝光和色调映射面板见 12～14、16～20、27～29、31～33。下表的 runtime 指 scenario.runtime。带有 ?? 的默认值表示优先采用左侧配置，省略时回退到右侧值。',
    rows: [
      ['exposure', 'number', 'scenario.exposure', '曝光倍数，面板范围 1～100，允许小数。通过弹簧动画平滑更新。18 初始为 50。', "controller.setControl('exposure', 30)"],
      ['toneMappingMode', 'ToneMappingMode', "runtime.toneMappingMode ?? 'agx'", "选择色调曲线，可传 'agx'、'reinhard'、'cineon'、'aces-filmic'、'linear'。需要案例启用色调映射。", "controller.setControl('toneMappingMode', 'aces-filmic')"],
      ['lensFlareEnabled', 'boolean', 'runtime.lensFlare ?? true', '04、12、19、20、31～33 可切换镜头光晕。04 面板上显示为 Enabled。', "controller.setControl('lensFlareEnabled', false)"],
      ['colorGradingEnabled', 'boolean', 'runtime.colorGrading?.enabled ?? false', '19、20、31～33 应用所选 Hald 胶片。先配置 clutBaseUrl，面板在无可选胶片时禁用开关。', "controller.setControl('colorGradingEnabled', true)"],
      ['colorGradingFilm', 'string', "runtime.colorGrading?.film ?? ''", '使用胶片目录项的 path，格式为厂商名/文件名.png。初始为空时目录加载成功后选第一项。调色失败时读取 colorGradingMessage。', "controller.setControl('colorGradingFilm', 'Demo/Warm.png')"],
      ['quality', 'QualityPreset', "runtime.qualityPreset ?? 'high'", "取 'low'、'medium'、'high' 或 'ultra'。切换云渲染质量，适用于已加载体积云的 21、27～33。完整云面板通过 applySourceCloudQuality 更新同一项。", "controller.setControl('quality', 'medium')"],
      ['debugView', 'DebugView', 'scenario.initialDebugView', "27、29、31～33 提供通用调试菜单，用 debugViews() 获取当前可选项。13 的阴影菜单另提供 'final' 和 'source-directional-shadow'。", "controller.setControl('debugView', 'cloud-depth')"]
    ],
    code: `// controller 已挂载支持调色的案例，并已配置胶片目录
const { state, colorGradingFilms } = controller.getSnapshot()
const film = colorGradingFilms[0]
if (state === 'ready' && film) {
  controller.setControl('colorGradingFilm', film.path)
  controller.setControl('colorGradingEnabled', true)
}`
  },
  {
    id: 'case-controls-light',
    title: '大气与光照控件',
    description: '下表的初值取自 scenario.runtime.atmosphere 的对应字段。用 setControl 改动任意一项时，控制器会一起应用本组的当前值并重置跨帧历史。',
    rows: [
      ['aerialEnabled', 'boolean', 'enabled ?? true', '12、19、20 的空气透视开关，对应大气参数 enabled。', "controller.setControl('aerialEnabled', false)"],
      ['lightingMode', "'post-process' | 'light-source'", "lightingMode ?? 'post-process'", '12 选择后期光照或独立光源。切换时同步调整演示物体的材质。', "controller.setControl('lightingMode', 'light-source')"],
      ['atmosphereSunLight', 'boolean', 'sunLight ?? true', '12、19、20 控制太阳直射光对表面的照明，太阳圆盘单独配置。', "controller.setControl('atmosphereSunLight', false)"],
      ['atmosphereSkyLight', 'boolean', 'skyLight ?? true', '12、19、20 控制天空散射光对表面的照明，影响阴影区亮度。', "controller.setControl('atmosphereSkyLight', false)"],
      ['environmentMapEnabled', 'boolean', 'environmentMapEnabled ?? false', '13 控制模型是否使用天空环境贴图照明。该案例显式设置为 true。', "controller.setControl('environmentMapEnabled', false)"],
      ['correctAltitude', 'boolean', 'correctAltitude ?? true', '12～14、16、17、19、20、27、29、31～33 修正椭球与大气模型之间的高度偏差。', "controller.setControl('correctAltitude', false)"],
      ['correctGeometricError', 'boolean', 'correctGeometricError ?? true', '19、20、31～33 补偿瓦片几何表面与椭球之间的偏差，减少近地面伪影。', "controller.setControl('correctGeometricError', false)"],
      ['atmosphereTransmittance', 'boolean', 'transmittance ?? true', '12、19、20 控制光沿视线传播时的衰减。', "controller.setControl('atmosphereTransmittance', false)"],
      ['atmosphereInscatter', 'boolean', 'inscatter ?? true', '12、19、20 控制沿视线散射进相机的光，可独立观察其对远景的影响。', "controller.setControl('atmosphereInscatter', false)"],
      ['atmosphereNormals', 'boolean', 'normals ?? true', '19、20 控制空气透视计算是否使用法线。直接查看法线图请用 normalOutput。', "controller.setControl('atmosphereNormals', false)"],
      ['albedoScale', 'number', 'albedoScale ?? 1', '19、20 缩放表面反照率，两例初始均为 0.6。面板范围 0.1～1，步长 0.05。', "controller.setControl('albedoScale', 0.75)"]
    ]
  },
  {
    id: 'case-controls-mask',
    title: '光照遮罩',
    description: '仅 13 提供这三个控件。默认值取自 scenario.runtime.atmosphere，面板中的 showMask、invertMask 和 disableMask 分别对应下列三个写入键。',
    rows: [
      ['showLightingMask', 'boolean', 'lightingMaskDebug ?? false', '显示遮罩的调试结果，需同时启用遮罩。', "controller.setControl('showLightingMask', true)"],
      ['invertLightingMask', 'boolean', 'lightingMaskInverted ?? false', '交换遮罩的选中区域和未选中区域。', "controller.setControl('invertLightingMask', true)"],
      ['disableLightingMask', 'boolean', '!(lightingMaskEnabled ?? true)', '设为 true 时关闭遮罩。该键与底层 lightingMaskEnabled 的含义相反。', "controller.setControl('disableLightingMask', true)"]
    ]
  },
  {
    id: 'case-controls-gbuffer',
    title: '法线、深度与材质',
    description: '12、19、20、31～33 通过 normalOutput 和 depthOutput 查看几何信息。05 使用另外三个 gbuffer 字段。想单独看深度时，先关闭法线输出。',
    rows: [
      ['normalOutput', 'boolean', 'false', '开启法线图，关闭时恢复常规颜色输出或已开启的深度图。', "controller.setControl('normalOutput', true)"],
      ['depthOutput', 'boolean', 'false', '开启深度图。12 同时开启两个输出时优先展示法线。', "controller.setControl('depthOutput', true)"],
      ['gbufferOutput', 'GBufferOutput', "runtime.gbufferOutput ?? 'render'", "05 初始为 'normal'。'render' 显示常规渲染，'normal' 显示法线，'pbr' 显示金属度和粗糙度等材质信息。", "controller.setControl('gbufferOutput', 'pbr')"],
      ['gbufferMaterial', "'basic' | 'lambert' | 'phong' | 'standard' | 'physical'", "'physical'", '05 切换球阵列材质，依次为基础、Lambert 漫反射、Phong 高光、标准物理材质和扩展物理材质。', "controller.setControl('gbufferMaterial', 'phong')"],
      ['gbufferDepth', 'boolean', 'runtime.gbufferDepth ?? false', '05 以伪彩色显示深度，开启后覆盖 gbufferOutput，关闭后恢复此前选择。', "controller.setControl('gbufferDepth', true)"]
    ]
  },
  {
    id: 'case-controls-lut',
    title: '查找表与纹理预览',
    description: '前五项用于 07～11 的大气查找表查看器。最后一项用于 22～25 的云纹理查看器。预览的缩放、亮度和伽马校正不会写入导出的纹理。',
    rows: [
      ['lutSource', 'LutSource', "runtime.lutSource ?? 'generator'", "选取数据来源。'generator' 在 GPU 上计算，'binary' 加载二进制，'exr' 加载 EXR。切换会重置历史。", "controller.setControl('lutSource', 'binary')"],
      ['lutPreviewExr', 'boolean', 'false', '在内存中预览 EXR 编解码后的结果。失败时自动关闭并写入 actionError，下载文件需另调 saveLut。', "controller.setControl('lutPreviewExr', true)"],
      ['lutGammaCorrect', 'boolean', 'true', '开启时把线性颜色转换为显示颜色，关闭可对照原始线性值。', "controller.setControl('lutGammaCorrect', false)"],
      ['lutZoom', 'number', '07 为 2，09 为 8，其余为 1', '纹理显示倍率，面板范围 0.5～10，步长 0.1。', "controller.setControl('lutZoom', 3.5)"],
      ['lutValueScaleLog10', 'number', '07 为 0，09 为 2，其余为 Math.log10(0.5)', '将显示值乘以 10 的指定次方。面板范围 −5～5，步长 0.05。设为 1 即放大 10 倍。', "controller.setControl('lutValueScaleLog10', 1)"],
      ['proceduralGammaCorrect', 'boolean', 'false', '22～25 对天气、形状、细节或湍流纹理的显示结果应用伽马校正。', "controller.setControl('proceduralGammaCorrect', true)"]
    ]
  },
  {
    id: 'case-controls-volume',
    title: '体积形状预览',
    description: '仅 26 使用这些参数预览单位盒中的三维噪声。每次调用 setControl 都会重新应用本组所有当前值。完整场景的体积云使用 applyCloudParameters 和 applyCloudLayers。',
    rows: [
      ['volumeTarget', "'shape' | 'shapeDetail'", "'shape'", "选择主体形状纹理 'shape' 或细节纹理 'shapeDetail'。", "controller.setControl('volumeTarget', 'shapeDetail')"],
      ['volumeThreshold', 'number', '0.5', '密度过渡的中心阈值，范围 0～1，步长 0.01。增大后保留的高密度区域通常更少。', "controller.setControl('volumeThreshold', 0.6)"],
      ['volumeOpacity', 'number', '0.25', '每次采样的不透明度倍数，范围 0～1，步长 0.01。', "controller.setControl('volumeOpacity', 0.3)"],
      ['volumeRange', 'number', '0.25', '密度过渡区的半宽，范围 0～1，步长 0.01。过渡从阈值减半宽到阈值加半宽，建议使用正数。', "controller.setControl('volumeRange', 0.15)"],
      ['volumeSteps', 'number', '100', '控制射线采样间隔。面板允许 0～200 的整数，着色器会用此值作除数，建议至少为 1。', "controller.setControl('volumeSteps', 120)"],
      ['volumeScale', 'number', '1', '纹理采样坐标的缩放倍数，范围 0.1～5，步长 0.1。增大后相同空间内重复更多细节。', "controller.setControl('volumeScale', 1.5)"]
    ]
  },
  {
    id: 'case-react',
    title: 'React 组件与样式',
    description: 'cesium-geospatial/react 面向 React 19，同时导出主入口和 /examples 的 API。请在客户端渲染。组件自行创建控制器，在卸载、scenario 引用变化或 development 改变时释放旧实例。',
    kind: 'methods',
    rows: [
      ['GeospatialCasePage', '(props: CasePageProps)', 'React.JSX.Element', '通过 JSX 传入必填的 scenario 及可选回调，渲染 Cesium 视图、加载提示和参数面板。只改变回调引用不会重建场景。视口宽度不超过 700 像素时面板初始收起。', '<GeospatialCasePage scenario={scenario} />']
    ],
    note: '请分别导入 Cesium 的 widgets.css 和组件样式 cesium-geospatial/react.css。组件根元素使用绝对定位并铺满父容器。若画面高度为零，检查父容器高度和定位。下例展开 GPU 诊断后点击“读取帧号”，会显示当前帧号的 JSON 文本。',
    code: `'use client'

import 'cesium/Build/Cesium/Widgets/widgets.css'
import { GeospatialCasePage, scenarios } from 'cesium-geospatial/react'
import 'cesium-geospatial/react.css'

const stars = scenarios.find(item => item.caseId === '18-stars-basic')

export default function StarsWithDiagnostics() {
  if (!stars) return <p>未找到星空案例</p>
  return (
    <div style={{ position: 'relative', height: '80vh' }}>
      <GeospatialCasePage
        scenario={stars}
        gpuDiagnosticsLabel="读取帧号"
        gpuDiagnostics={runtime => ({ frame: runtime.diagnostics.frameNumber })}
      />
    </div>
  )
}`
  }
]
