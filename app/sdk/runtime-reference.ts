import type { ReferenceSection } from './reference-model'

export const runtimeReference: ReferenceSection[] = [
  {
    id: 'runtime-api',
    title: '运行实例',
    description: 'GeospatialEnvironmentRuntime 是两个创建函数共同返回的实例。下文用 sky 表示已经 await 得到的实例。三个属性均为只读引用，调节效果请调用实例方法。',
    rows: [
      ['ready', 'Promise<void>', '只读', '初始化完成时兑现。两个入口返回前都已等待它，创建失败请捕获入口的异常。它不会在销毁时重新变为等待状态。', 'await sky.ready'],
      ['viewer', 'Viewer', '只读', '接入时传入的 Cesium Viewer。实例只接管相关渲染流程，Viewer 的生命周期仍由应用管理。', 'sky.viewer.scene.requestRender()'],
      ['diagnostics', 'RuntimeDiagnostics', '只读', 'SDK 持续更新同一对象。要比较两帧，请先保存所需数值或复制数组。判断实例现在是否可用，读取 diagnostics.ready。', 'sky.diagnostics.frameNumber']
    ],
    code: `// 等待一帧实际执行后读取结果，适用于按需渲染的 Viewer
const scene = sky.viewer.scene
const before = sky.diagnostics.frameNumber
const remove = scene.postRender.addEventListener(() => {
  const d = sky.diagnostics
  if (d.ready && d.frameNumber === before) return
  remove()
  if (d.ready) console.log(d.frameNumber, d.availableDebugViews)
})
scene.requestRender()`,
    note: '如果在下一帧前卸载页面，也要调用 remove() 解除监听。就绪时首帧可能尚未执行，纹理查询可以返回 undefined。'
  },
  {
    id: 'runtime-environment',
    title: '更新大气、云和时间',
    description: '这些同步方法会请求重绘，画面在后续帧更新。Partial 表示只传要改的字段。传数组时给出完整分量，省略字段才能保留原值。',
    kind: 'methods',
    rows: [
      ['setAtmosphereParameters', '(parameters: Partial<AtmosphereParameters>)', 'void', '按顶层字段更新大气、光照、星点或曝光。groundAlbedo 传完整 RGB 三元组。专用查看器只读取其渲染流程用到的字段。', 'sky.setAtmosphereParameters({ exposure: 8, stars: true })'],
      ['setCloudParameters', "(parameters: Partial<Omit<CloudParameters, 'layers'>>)", 'void', '更新云量、速度、采样等全局参数。偏移量会替换当前值。普通接入时若未加载云资源，传 enabled: true 会同步抛错，需销毁后带 clouds: true 重新接入。', 'sky.setCloudParameters({ coverage: 0.5, shapeVelocity: [0.001, 0, 0] })'],
      ['setCloudLayers', '(layers: Partial<CloudLayerParameters>[])', 'void', '按下标更新前四层，忽略多余项。用 {} 跳过某层，传 [] 不清空云层。将 height 设为 0 可停用一层。传 densityProfile 时必须写全四个系数。', 'sky.setCloudLayers([{}, { altitude: 1400, height: 900 }])'],
      ['setQualityPreset', '(preset: QualityPreset)', 'void', "取 'low'、'medium'、'high' 或 'ultra'。用该档参数覆盖分辨率、步进、阴影等设置，保留云量和云层。不会加载或开启云。", "sky.setQualityPreset('medium')"],
      ['setCelestialTime', '(time: CelestialTime)', 'void', '用 time.utc 的 Date 或 JulianDate 重设天文时间和循环起点。省略播放参数会停止动画、恢复 1 倍速并取消循环。不会调整 Viewer 时钟。案例 16～18 读取设定时刻，但不在专用流程中自动推进。', 'sky.setCelestialTime({ utc: sky.viewer.clock.currentTime })'],
      ['setEnvironmentOrigin', '(origin: Cartesian3)', 'void', '传入地心地固坐标 XYZ，单位为米。更新支持此原点的环境贴图、局部光照、阴影或案例 29 的云坐标变换。通用环境流程会重置历史，相机位置不变。', 'sky.setEnvironmentOrigin(sky.viewer.camera.positionWC)']
    ],
    code: `// sky 已在初始化时加载云资源。先选预设，再覆盖需要定制的字段
sky.setQualityPreset('high')
sky.setCloudParameters({ enabled: true, resolutionScale: 0.75 })
sky.setCloudLayers([{}, { height: 0 }])
sky.setCelestialTime({
  utc: new Date('2026-06-01T08:00:00Z'), animate: true, timeScale: 60
})`
  },
  {
    id: 'runtime-output',
    title: '后处理和画面输出',
    description: '普通接入使用通用环境渲染流程。按案例创建时，有些专用流程只展示一种结果，修改其他设置可能不影响画面。',
    kind: 'methods',
    rows: [
      ['setLensFlareEnabled', '(enabled: boolean)', 'void', 'true 启用镜头光晕，false 跳过该效果。强度等参数在创建时传入。部分云调试模式会跳过光晕，案例 16、17 的专用天空流程固定开启。', 'sky.setLensFlareEnabled(false)'],
      ['setToneMappingMode', '(mode: ToneMappingMode)', 'void', "切换 'agx'、'reinhard'、'cineon'、'aces-filmic' 或 'linear' 曲线。普通接入若已关闭 toneMapping，切换曲线不会启用它。案例 30 固定使用 AgX。", "sky.setToneMappingMode('aces-filmic')"],
      ['setColorGrading', '(parameters: Partial<ColorGradingParameters>)', 'Promise<void>', '合并 enabled 和 film。开启时需要非空的 Hald 图片相对路径和已配置的 clutBaseUrl。禁用时保留路径。加载出错会关闭当次调色并拒绝 Promise，过期请求不会覆盖新选择。', "await sky.setColorGrading({ enabled: true, film: 'Demo/Warm.png' })"],
      ['setGBufferView', '(output: GBufferOutput, depth: boolean)', 'void', "output 取 'render'（正常画面）、'normal'（解码法线）或 'pbr'（红通道金属度、绿通道粗糙度）。depth 独立控制深度伪彩色。普通接入和案例 05 中深度优先，案例 12 同开时法线优先。", "sky.setGBufferView('normal', false)"],
      ['setDebugView', '(view: DebugView)', 'void', "设置调试输出并清空原警告。下一帧以实际可用纹理为准，缺失时通用选择器退回 'final' 并记录 debugViewWarning。此方法不生成缺失的纹理。", "sky.setDebugView('scene-hdr')"]
    ],
    code: `// 退出几何缓冲区和原始纹理调试，恢复正常合成
sky.setGBufferView('render', false)
sky.setDebugView('final')
sky.setLensFlareEnabled(true)
sky.setToneMappingMode('agx')`,
    note: '开启调色前应准备对应的方形 Hald 图片。示例 Demo/Warm.png 需要替换为自己目录中的文件。加载成功后还要等下一帧才能从 diagnostics.colorGrading 核实当前选择。'
  },
  {
    id: 'runtime-lut',
    title: '大气查找表预览与导出',
    description: '适用于案例 07～11 的大气查找表（LUT）查看器。普通接入即使使用了大气纹理，也没有这个查看器。查看器参数和 EXR 预览都不会修改源数据。',
    kind: 'methods',
    rows: [
      ['setLutSource', '(source: LutSource)', 'void', "在已加载的 'generator'、'binary'、'exr' 间切换，重置历史。已开启 EXR 预览时会异步重建预览。场景不匹配或源未就绪会同步抛错。", "sky.setLutSource('binary')"],
      ['setLutViewerParameters', '(parameters: Partial<LutViewerParameters>)', 'void', '只改显示倍率、亮度或 sRGB 转换，未提供的字段保持原值。没有查看器时只记录设置并请求重绘。', 'sky.setLutViewerParameters({ zoom: 2, gammaCorrect: true })'],
      ['setLutPreviewExr', '(enabled: boolean)', 'Promise<void>', 'true 将当前源编码为半浮点 EXR 再解码显示，false 恢复当前源。场景不匹配、编码失败或解码尺寸不符会拒绝 Promise。过期结果会被丢弃。', 'await sky.setLutPreviewExr(true)'],
      ['saveLut', "(format: 'binary' | 'exr')", 'Promise<void>', '导出当前源。binary 为 RGBA 半浮点 .bin，exr 为半浮点 .exr，三维切片沿高度拼接。资源未就绪、场景不匹配、读回或编码失败会拒绝 Promise。', "await sky.saveLut('exr')"]
    ],
    code: `// sky 对应 07-lut-transmittance。可在用户点击按钮时调用此函数
async function exportTransmittance() {
  await sky.setLutPreviewExr(false)
  sky.setLutSource('generator')
  await sky.saveLut('binary') // 触发下载 transmittance.bin
}`,
    note: '两个导出方法 saveLut 和 saveProceduralCloudTexture 都由浏览器发起下载。Promise 兑现时下载已触发，文件是否保存取决于浏览器设置。'
  },
  {
    id: 'runtime-lut-viewer',
    title: '查找表显示参数',
    description: 'LutViewerParameters 通过 setLutViewerParameters 局部更新。案例 07 和 09 显示二维纹理，08、10 和 11 平铺三维切片。下列调节范围来自示例面板，运行时不会自动限制输入。',
    rows: [
      ['gammaCorrect', 'boolean', 'true', '先计算每个 RGB 分量的显示值。true 再从线性颜色转为 sRGB，false 直接显示线性值。', 'false'],
      ['zoom', 'number', '07 为 2，09 为 8，其余为 1', '显示倍率，建议 0.5～10。1 表示每个纹素占一个 CSS 像素。三维查看器按画布 CSS 宽度除以 256 向下取整排列每行切片，宽度不足 256 时没有可见列。', '1.5'],
      ['valueScaleLog10', 'number', '07 为 0，09 为 2，其余为 log10(0.5)', '每个 RGB 分量乘以 10 的该次方。面板范围为 −5～5。0 表示原值，2 表示放大 100 倍，负数用于压低亮度。', '-1']
    ]
  },
  {
    id: 'runtime-procedural',
    title: '程序化云纹理',
    description: '案例 22～25 展示程序生成的纹理，案例 26 在单位立方体中预览三维云形。这组设置不改变普通地球场景中的体积云。',
    kind: 'methods',
    rows: [
      ['setVolumetricShapeParameters', '(parameters: Partial<VolumetricShapeParameters>)', 'void', '更新案例 26 的采样目标、密度映射和步进。其他场景也会记录传入的设置供恢复，但没有对应的立方体预览。', "sky.setVolumetricShapeParameters({ target: 'shapeDetail', steps: 120 })"],
      ['setProceduralCloudViewerGamma', '(enabled: boolean)', 'void', '案例 22～25 默认 false。传 true 时将预览从线性值转为 sRGB。只影响显示，原始纹理与导出结果保持不变。', 'sky.setProceduralCloudViewerGamma(true)'],
      ['saveProceduralCloudTexture', '()', 'Promise<void>', '按案例导出原始纹理。22 为 local_weather.png（512²），23 为 shape.bin（128³），24 为 shape_detail.bin（32³），25 为 turbulence.png（128²）。不支持的案例、资源未就绪、读回或 PNG 编码失败会拒绝 Promise。', 'await sky.saveProceduralCloudTexture()']
    ],
    note: 'PNG 保存四通道 RGBA8。三维 .bin 按切片写入单通道 R8，每个体素占 1 字节。案例 26 使用两种三维纹理做预览，导出时应分别使用案例 23、24。'
  },
  {
    id: 'runtime-volume',
    title: '立方体云形预览',
    description: 'VolumetricShapeParameters 由 setVolumetricShapeParameters 接收，字段均可单独更新。示例假定已运行 26-cloud-volumetric-shape，并且相机对准世界原点处的单位立方体。',
    rows: [
      ['target', "'shape' | 'shapeDetail'", "'shape'", 'shape 采样 128³ 基础云形，shapeDetail 改采样 32³ 细节纹理。两者均使用红通道作为密度输入。', "'shapeDetail'"],
      ['threshold', 'number', '0.5', '密度过渡区的中心，建议 0～1。增大阈值会保留更密的部分，云体通常变薄。', '0.6'],
      ['opacity', 'number', '0.25', '每一步采样的不透明度乘数，建议 0～1。沿视线从前向后累积，最终不透明度也受步数影响。', '0.2'],
      ['range', 'number', '0.25', '密度平滑过渡的半宽。过渡区为 threshold ± range。建议取大于 0 且不超过 1 的值，0 会让平滑函数两端重合。', '0.15'],
      ['steps', 'number', '100', '沿主要方向穿过单位盒的采样步数，建议用 1～200 的整数。着色器用它作除数，避免 0 和负数。累计不透明度超过 0.99 时提前退出。', '120'],
      ['scale', 'number', '1', '三维采样坐标的乘数，建议 0.1～5。增大后相同空间内纹理重复更多，立方体本身尺寸不变。', '2']
    ],
    code: `sky.setVolumetricShapeParameters({
  target: 'shapeDetail', threshold: 0.6, range: 0.15,
  opacity: 0.2, steps: 120, scale: 2
})`
  },
  {
    id: 'runtime-lifecycle',
    title: '读取纹理、恢复和销毁',
    description: '同一个 Scene 同时只能有一个运行实例。如需重建，先保存 CPU 状态，销毁旧实例，再用快照中的 options 创建新实例。恢复后需要重新积累历史帧。',
    kind: 'methods',
    rows: [
      ['getPassTexture', '(name: string)', 'CesiumTexture | undefined', "按区分大小写的纹理名查询。'final' 表示当前选中的输出。没有对应纹理、尚未绘制、正在处理致命错误或已销毁时可能返回 undefined。按帧借用，不能自行销毁或跨帧缓存。", "sky.getPassTexture('cloud-raymarch-color')"],
      ['resetTemporalHistory', '()', 'void', '适用于相机瞬移等画面突变。清除历史有效标记，在通用流程中撤销旧纹理并重置云历史，随后请求绘制。已销毁时直接返回，重置失败会同步抛错并进入致命错误处理。', 'sky.resetTemporalHistory()'],
      ['captureRecoveryState', '()', 'GeospatialRecoveryState', '复制当前配置、查看器设置和可用的 CPU 帧状态。请在销毁前调用。相机、Viewer、GPU 纹理和历史画面均不包含在内。', 'const state = sky.captureRecoveryState()'],
      ['restoreRecoveryState', '(state: GeospatialRecoveryState)', 'Promise<void>', '在已用 state.options 新建的实例上恢复查看器、云偏移及可用的帧状态，按需重建 EXR 预览并重置历史。此方法不会重新应用 options。预览或重置失败会拒绝 Promise。', 'await next.restoreRecoveryState(state)'],
      ['destroy', '()', 'void', '取消加载、移除渲染接入、释放 SDK 资源并交还 Scene。应在销毁 Viewer 前调用。重复调用无效，清理失败的模块记录在 diagnostics.cleanupFailures。', 'sky.destroy()']
    ],
    code: `// 在完成渲染后查询当前输出，直接绘制到屏幕的分支可能没有纹理
const output = sky.getPassTexture('final')
if (output) console.log(output.width, output.height)`,
    note: '纹理名与 DebugView 并非一一对应。例如 cloud-color 对应 cloud-raymarch-color。案例 22～25 的同名纹理是预览画面，加上 -generated 可取原始纹理，例如 cloud-shape-generated。'
  },
  {
    id: 'runtime-debug',
    title: '调试视图',
    description: "DebugView 是传给 debugView 或 setDebugView 的字符串。先检查上一帧的 availableDebugViews。普通接入可用 setGBufferView('render', false) 退出几何缓冲区预览，再选下列输出。案例编号对应各自的 caseId。",
    kind: 'values',
    rows: [
      ['final', 'DebugView', '默认', '恢复当前流程的最终画面，保留单独设置的 GBuffer 查看模式。', "'final'"],
      ['scene-hdr', 'DebugView', '场景输入', '查看进入 SDK 前的 Cesium 高动态范围场景颜色。它是直接输入，不保证能用同名 getPassTexture 取得。', "'scene-hdr'"],
      ['normal', 'DebugView', 'GBuffer', "查看打包的几何缓冲区，RG 为编码法线，BA 携带材质数据。要查看解码后的法线，调用 setGBufferView('normal', false)。", "'normal'"],
      ['distance', 'DebugView', 'GBuffer', '查看相机到表面的距离，红通道为视空间长度，单位为米。需要深度伪彩色时改用 setGBufferView 的 depth 开关。', "'distance'"],
      ['albedo', 'DebugView', 'GBuffer', '查看几何表面送入光照计算的基础颜色。具体内容取决于地形、模型等绘制命令提供的数据。', "'albedo'"],
      ['emissive', 'DebugView', 'GBuffer', '查看材质的自发光分量。地表或没有自发光输入的区域通常为黑色。', "'emissive'"],
      ['source-directional-shadow', 'DebugView', '案例 13～15', '查看方向光投射的场景阴影贴图。只有创建了方向光阴影流程的案例才会输出。', "'source-directional-shadow'"],
      ['lighting-mask', 'DebugView', '案例 13', '查看参与光照的对象遮罩。该案例中即使关闭 lightingMaskEnabled，选择此项仍会绘制遮罩。', "'lighting-mask'"],
      ['transmittance', 'DebugView', '案例 07', '透射率查找表，256 × 64。按高度和方向查看穿过大气后保留的光。普通接入没有此预览输出。', "'transmittance'"],
      ['scattering', 'DebugView', '案例 08', '散射查找表，256 × 128 × 32。专用查看器平铺三维切片。', "'scattering'"],
      ['irradiance', 'DebugView', '案例 09', '辐照度查找表，64 × 16。查看不同高度和太阳方向下的入射光照。', "'irradiance'"],
      ['single-mie', 'DebugView', '案例 10', '单次米氏散射查找表，256 × 128 × 32。合并散射纹理的场景没有独立的 single-mie 表。', "'single-mie'"],
      ['higher-order', 'DebugView', '案例 11', '高阶散射查找表，256 × 128 × 32。查看多次散射的贡献。', "'higher-order'"],
      ['stars', 'DebugView', '星表输出', '查看星点单独绘制的纹理。要求存在星表绘制阶段，案例 27、28 和 30～33 没有该阶段。', "'stars'"],
      ['environment-map', 'DebugView', '环境合成', '对应 environment-hdr，显示后续光晕和色调映射前的环境画面。预过滤环境贴图使用另一个纹理名 environment-pmrem。', "'environment-map'"],
      ['local-weather', 'DebugView', '案例 22', '查看局部天气纹理，按左上、右上、左下、右下显示 R、G、B、A 四个云层通道。', "'local-weather'"],
      ['cloud-shape', 'DebugView', '案例 23', '平铺显示 128³ 基础云形噪声的切片，可用于检查大尺度结构。', "'cloud-shape'"],
      ['cloud-shape-detail', 'DebugView', '案例 24', '平铺显示 32³ 细节噪声的切片，用于检查云边缘细节。', "'cloud-shape-detail'"],
      ['cloud-turbulence', 'DebugView', '案例 25', '分通道显示 128 × 128 湍流纹理，用于检查采样位置扰动。', "'cloud-turbulence'"],
      ['cloud-shadow', 'DebugView', '需启用云', '查看第一级云影 cloud-shadow-0。其他级联可按实际级数使用 cloud-shadow-1 等纹理名读取。', "'cloud-shadow'"],
      ['cloud-color', 'DebugView', '需启用云', '查看当前帧光线步进得到的云颜色 cloud-raymarch-color，尚未融合历史帧。', "'cloud-color'"],
      ['cloud-depth', 'DebugView', '需启用云', '取 cloud-raymarch-aux 红通道的前沿深度，除以 maxRayDistance 后限制在 0～1，并映射为 Turbo 伪彩色。', "'cloud-depth'"],
      ['cloud-velocity', 'DebugView', '需启用云', '取 cloud-raymarch-aux 的 G、B 两个屏幕坐标位移分量，显示绝对值的 10 倍。图中红绿分别反映水平、垂直位移大小。', "'cloud-velocity'"],
      ['cloud-history', 'DebugView', '需启用云', '查看时间滤波后的云颜色 cloud-history-color，可与 cloud-color 对比排查运动拖影。', "'cloud-history'"],
      ['cloud-shadow-length', 'DebugView', '需启用光束', '查看时间滤波后的云影长度 cloud-history-shadow-length。要求启用云并且 lightShafts 为 true。', "'cloud-shadow-length'"],
      ['lens', 'DebugView', '需合成光晕', '查看合成光晕后的画面，包含原始输入。关闭光晕或跳过此合成步骤时无独立输出。', "'lens'"],
      ['smaa-edges', 'DebugView', 'SMAA', '查看抗锯齿阶段检测出的颜色边缘。通用流程即使关闭最后的 SMAA 混合，也可能保留此纹理。', "'smaa-edges'"],
      ['smaa-weights', 'DebugView', 'SMAA', '查看由边缘计算的邻域混合权重。无 SMAA 阶段的专用流程不会生成。', "'smaa-weights'"],
      ['ray-direction', 'DebugView', '当前无独立输出', '表示每个像素的视线方向。当前通用渲染流程未提供该纹理，选择后会回到 final。', "'ray-direction'"],
      ['sky-transmittance', 'DebugView', '当前无独立输出', '表示沿屏幕视线的天空透射率。当前通用流程未单独输出，预计算透射率表见案例 07。', "'sky-transmittance'"],
      ['sky-radiance', 'DebugView', '当前无独立输出', '表示沿屏幕视线的天空辐亮度。当前通用流程未单独输出，查看合成后的环境可选 environment-map。', "'sky-radiance'"]
    ],
    code: `// 普通接入完成一帧后，优先查看云深度
const views = sky.diagnostics.availableDebugViews ?? []
sky.setGBufferView('render', false)
sky.setDebugView(views.includes('cloud-depth') ? 'cloud-depth' : 'final')`,
    note: '案例 04、07～11、16～18、22～26 使用独立流程，通常不提供 availableDebugViews。指定调试值不会切换案例。案例 05 优先使用 GBuffer 输出，案例 30 和部分瓦片调试流程只展示 final。'
  },
  {
    id: 'runtime-fatal',
    title: '监听致命错误',
    description: '从包根导入 CESIUM_EFFECTS_RUNTIME_FATAL_EVENT，值为 cesium-effects-runtime-fatal。在 sky.viewer.scene.canvas 上监听 CustomEvent，下面是 event.detail 的字段。创建阶段失败由创建函数的 Promise 拒绝通知。',
    rows: [
      ['message', 'string', '必有', '错误消息，与 diagnostics.fatalError 一致。来自 Error.message 或原始异常的字符串表示。', 'detail.message'],
      ['error', 'unknown', '必有', '原始抛出值。使用 instanceof Error 等检查类型后再读取具体属性。', 'detail.error instanceof Error']
    ],
    code: `import { CESIUM_EFFECTS_RUNTIME_FATAL_EVENT } from 'cesium-geospatial'

const canvas = sky.viewer.scene.canvas
function onFatal(event: Event) {
  const { detail } = event as CustomEvent<{ message: string, error: unknown }>
  console.error(detail.message)
}
canvas.addEventListener(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, onFatal, { once: true })
// 页面卸载或主动重建实例前解除旧监听
// canvas.removeEventListener(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, onFatal)`,
    note: '渲染或历史重置发生致命错误时，实例立即标记为不可用。随后在微任务中派发一次事件并销毁实例。若提前销毁，则跳过事件。需重建时请等本次事件处理结束后再创建新实例。'
  },
  {
    id: 'runtime-diagnostics',
    title: '运行诊断',
    description: '从 sky.diagnostics 读取 RuntimeDiagnostics。能力信息在创建时确定，部分可选字段要在渲染流程执行后才出现。下面的初始值描述实例内部开始记录时的状态。',
    rows: [
      ['caseId', 'string', '必有', '当前渲染流程的标识。attachGeospatial 使用 environment，案例使用带编号的完整标识。', "'environment'"],
      ['ready', 'boolean', 'false', '安装完成后为 true。销毁或发生致命错误时立即变回 false。', 'sky.diagnostics.ready'],
      ['frameNumber', 'number', '0', '当前实例成功执行渲染流程的累计次数。每次执行后加 1，resetTemporalHistory 不会清零这个公开计数。', 'sky.diagnostics.frameNumber'],
      ['historyValid', 'boolean', 'false', '通用流程在内部重置后执行超过一帧时为 true。专用查看器等无历史的流程始终为 false。它不保证每个云历史纹理都存在。', 'sky.diagnostics.historyValid'],
      ['debugView', 'DebugView', '创建时的选项或 final', '当前选项。setDebugView 立即写入，通用流程退出无效选择后改回 final。某些专用流程只显示固定输出。', 'sky.diagnostics.debugView'],
      ['availableDebugViews', 'DebugView[]', '可选', '上一帧公布的调试选项。首帧前或专用流程没有列表时为 undefined。更改云、光晕或 GBuffer 后需重新读取。', "sky.diagnostics.availableDebugViews?.includes('cloud-depth')"],
      ['debugViewWarning', 'string', '可选', '调试输出不可用、退回 final 时的说明。再次调用 setDebugView 会清空，不会因此销毁实例。', 'sky.diagnostics.debugViewWarning'],
      ['capabilityReport', 'CapabilityReport', '必有', '当前 Cesium 版本、WebGL 能力和硬件限制。初始化未通过检查时从创建错误中查看原因。', 'sky.diagnostics.capabilityReport.supported'],
      ['passNames', 'string[]', '[]', '当前渲染流程列出的阶段名。可能包含未执行的阶段，也可能缺少可借用的纹理名。实际可读性请用 getPassTexture 核实。', 'sky.diagnostics.passNames'],
      ['multisampling', 'Record<string, ComposerSampling | undefined>', '可选', '按目标名记录多重采样情况。没有记录的目标或整个字段都可能为 undefined。', "sky.diagnostics.multisampling?.['environment-hdr']?.color"],
      ['unsupportedCommands', 'string[]', '[]', '几何缓冲区或光照遮罩无法处理的绘制命令。严格模式下可能终止渲染，发生致命错误时也会加入对应消息。', 'sky.diagnostics.unsupportedCommands.length'],
      ['cleanupFailures', 'string[]', '[]', '清理失败的顶层模块名，例如 gateway、graph 或 assets。即使已销毁仍可检查。数组长度不能用于估算 GPU 泄漏量。', 'sky.diagnostics.cleanupFailures'],
      ['fatalError', 'string', '可选', '致命错误消息，发生时可结合画布事件读取原始异常。主动销毁不会产生该消息。', 'sky.diagnostics.fatalError'],
      ['lutValidation', 'Record<string, LutValidationMetrics>', '{}', '按查找表名记录 GPU 生成结果相对基准的误差。每项包含下文的 8 个数值字段。未运行生成器时为空对象。', 'sky.diagnostics.lutValidation.transmittance?.normalizedRmse'],
      ['lutSource', 'LutSource', '可选', '记录大气查找表的来源。生成器尚未完成时，或在星点、程序纹理等无需大气表的流程中，可能没有此值。', 'sky.diagnostics.lutSource'],
      ['colorGrading', '{ enabled: boolean, requestedFilm?: string, publishedFilm?: string, lutSize?: number }', '可选', '当前调色开关、请求路径和已加载的查找表信息。首次执行前和销毁后为 undefined。', 'sky.diagnostics.colorGrading?.publishedFilm']
    ],
    code: `const d = sky.diagnostics
if (d.fatalError) console.error(d.fatalError)
else if (d.debugViewWarning) console.warn(d.debugViewWarning)
console.log(d.frameNumber, d.passNames, d.unsupportedCommands)`
  },
  {
    id: 'runtime-sampling',
    title: '多重采样明细',
    description: 'diagnostics.multisampling 中每个已分配的目标对应一条 ComposerSampling。案例 04 可查看 environment-hdr 和开启光晕时的 lens，案例 26 可查看 source-volumetric-shape。下列数字以一次可能的分配为例。',
    rows: [
      ['requested', 'number', '必有', '渲染目标请求的每像素样本数。案例 04 请求 8，案例 26 请求 4。', '8'],
      ['allocated', 'number', '必有', '请求值与 WebGL MAX_SAMPLES 上限的较小值。少于 2 时目标创建失败。', '4'],
      ['color', 'number', '必有', '驱动报告的颜色缓冲区每像素实际样本数。必须至少达到 allocated。', '4'],
      ['depth', 'number', '必有', '驱动报告的深度缓冲区每像素实际样本数。与 color 不一致时目标创建失败。', '4'],
      ['resolves', 'number', '0', '该目标成功将多重采样结果合并为单采样结果的累计次数。重建目标后重新计数。', '12']
    ]
  },
  {
    id: 'runtime-validation',
    title: '大气查找表误差',
    description: 'diagnostics.lutValidation 以 transmittance、irradiance、scattering、single-mie、higher-order 为键。合并散射的流程省略 single-mie。下列字段属于每张表的指标对象，按展开后的分量逐项比较 GPU 读回值与半浮点基准。',
    rows: [
      ['normalizedRmse', 'number', '≤ 0.002', '均方根误差除以基准值域宽度。分母最小取 1e-8。', '0.0002'],
      ['maxAbsoluteError', 'number', '≤ 0.005', '所有分量中实际值与基准值之差的最大绝对值。', '0.001'],
      ['actualMinimum', 'number', '必有', '读回数据的最小分量。透射率表不得小于 0。', '0'],
      ['actualMaximum', 'number', '必有', '读回数据的最大分量。透射率表不得大于 1。', '1'],
      ['actualMean', 'number', '必有', '读回数据所有分量的算术平均值。', '0.45'],
      ['maxErrorIndex', 'number', '无误差时为 −1', '首次出现最大误差的分量下标，从 0 开始。定位时按展开的数组索引读取。', '42'],
      ['expectedAtMaxError', 'number', '无误差时为 0', '最大误差位置的基准值。', '0.5'],
      ['actualAtMaxError', 'number', '无误差时为 0', '同一位置的实际 GPU 读回值。', '0.501']
    ],
    note: "出现非有限数值、长度不匹配、任一误差超限或透射率越界时，创建函数会拒绝 Promise。示例数值仅说明字段格式。LutValidationMetrics 是内部类型，在应用中可写 RuntimeDiagnostics['lutValidation'][string]。"
  },
  {
    id: 'runtime-grading',
    title: '调色加载状态',
    description: 'diagnostics.colorGrading 在每次成功执行后更新。切换胶片时可能仍能读到上一张已加载的表。通用调色流程只在开启且请求路径与已加载路径相符时使用该表。',
    rows: [
      ['enabled', 'boolean', '必有', '当前调色开关。为 true 时仍可能正在加载图片。', 'true'],
      ['requestedFilm', 'string', '可选', '当前请求的相对路径。只关闭开关时可以保留这个值。', "'Demo/Warm.png'"],
      ['publishedFilm', 'string', '可选', '最近一次成功加载并交给渲染流程的图片路径。首次加载完成前可能缺失。', "'Demo/Warm.png'"],
      ['lutSize', 'number', '可选', '三维颜色查找表每轴的纹素数，等于原图像素总数的立方根。512 × 512 图片对应 64³。', '64']
    ]
  },
  {
    id: 'runtime-capabilities',
    title: '设备能力检查',
    description: 'CapabilityReport 记录当前上下文的检查结果。以下要求用于创建阶段。检查失败会导致创建被拒绝，即使 strict 为 false 也不会跳过。示例数值只说明格式，实际值取决于设备和浏览器。',
    rows: [
      ['supported', 'boolean', '须为 true', '全部要求通过时为 true，等价于 failures 为空。', 'true'],
      ['cesiumVersion', 'string', '1.133.1', '运行中 Cesium 的 VERSION。当前渲染接入依赖精确版本。', "'1.133.1'"],
      ['webgl2', 'boolean', '须为 true', 'Cesium 已启用 WebGL 2 且底层对象确实是 WebGL2RenderingContext。', 'true'],
      ['depthTexture', 'boolean', '须为 true', '支持把深度缓冲区作为纹理采样。', 'true'],
      ['mrt', 'boolean', '须为 true', '能同时向至少 5 个绘制缓冲区输出，用于写入多张几何数据纹理。', 'true'],
      ['maxDrawBuffers', 'number', '≥ 5', 'WebGL MAX_DRAW_BUFFERS，单次绘制可同时输出的缓冲区数量上限。', '8'],
      ['floatTexture', 'boolean', '须为 true', 'Cesium 上下文支持浮点纹理。', 'true'],
      ['halfFloatTexture', 'boolean', '须为 true', 'Cesium 上下文支持半浮点纹理。', 'true'],
      ['floatLinear', 'boolean', '须为 true', '可用 OES_texture_float_linear 扩展对浮点纹理做线性过滤。', 'true'],
      ['halfFloatLinear', 'boolean', '同 floatLinear', '当前实现沿用 floatLinear 的检测结果，没有单独探测半浮点过滤扩展。', 'true'],
      ['colorBufferFloat', 'boolean', '须为 true', '可用 EXT_color_buffer_float 扩展向浮点颜色缓冲区写入渲染结果。', 'true'],
      ['texture3D', 'boolean', '须为 true', '三维纹理上限达到所需尺寸。首次启用云时还会根据阴影贴图边长和级联数量检查。', 'true'],
      ['max3DTextureSize', 'number', '≥ 256', 'WebGL MAX_3D_TEXTURE_SIZE，三维纹理每轴的最大纹素数。创建时若启用云，最低要求为 max(256, shadowMapSize, shadowCascadeCount)。', '2048'],
      ['maxTextureImageUnits', 'number', '≥ 16', '片元着色器可使用的纹理单元数量上限。', '16'],
      ['maxCombinedTextureImageUnits', 'number', '≥ 32', '各着色阶段合计可使用的纹理单元数量上限。', '32'],
      ['renderer', 'string', '允许空字符串', '通过 WEBGL_debug_renderer_info 获取的渲染器名称。浏览器未提供该扩展时为空，不影响支持判断。', "''"],
      ['failures', 'string[]', '通过时为 []', '未满足的能力或版本要求列表。初始化失败可在错误消息中看到对应检查项。', "['MRT (>= 5 draw buffers)']"]
    ],
    code: `const gpu = sky.diagnostics.capabilityReport
console.log(gpu.cesiumVersion, gpu.maxDrawBuffers, gpu.max3DTextureSize)`
  },
  {
    id: 'runtime-recovery',
    title: '保存与恢复状态',
    description: 'GeospatialRecoveryState 是 captureRecoveryState 返回的内存快照。下面的示例会在同一有效 Viewer 上重建实例，适用于需要重建渲染资源的场合。后续操作请使用新的 next 实例。',
    rows: [
      ['options', "Omit<GeospatialEnvironmentOptions, 'signal'>", '必有', '创建新实例所需的配置，包括 caseId、资源地址、当前天文时刻和已解析的云层。原 AbortSignal 不会复制，若需要取消机制请另传新信号。', 'state.options.caseId'],
      ['lutViewer', 'LutViewerParameters', '必有', '三项查找表显示参数的独立副本。恢复时写入新实例。', 'state.lutViewer.zoom'],
      ['lutPreviewExr', 'boolean', '必有', '是否请求 EXR 预览。为 true 时新实例会重新编码和解码原始数据。', 'state.lutPreviewExr'],
      ['volumetricShape', 'Partial<VolumetricShapeParameters>', '可选', '历次 setVolumetricShapeParameters 调用合并得到的字段。未调用时为 undefined。', 'state.volumetricShape?.target'],
      ['proceduralGamma', 'boolean', '可选', '最近显式设置的程序化云纹理预览开关。false 表示显式关闭，undefined 表示未设置。', 'state.proceduralGamma'],
      ['frame', 'GeospatialRecoveryFrameState', '可选', '通用渲染流程额外保存的时间起点、当前云偏移和云计算状态。专用查看器没有此字段。', 'state.frame?.cloudOffsets']
    ],
    code: `import { createGeospatialEnvironmentRuntime } from 'cesium-geospatial'

const currentViewer = sky.viewer
const state = sky.captureRecoveryState()
sky.destroy()

const next = await createGeospatialEnvironmentRuntime(currentViewer, state.options)
try {
  await next.restoreRecoveryState(state)
} catch (error) {
  next.destroy()
  throw error
}
console.log(next.diagnostics.ready) // 正常恢复后为 true`,
    note: '快照中含 Cesium.JulianDate 实例，直接 JSON 往返会丢失类型。快照也不会记住曾经加载但当前已关闭的云资源。普通接入若要在恢复后再次开云，可在创建新实例时显式开启，再按需暂时隐藏。'
  },
  {
    id: 'runtime-frame',
    title: '时间起点与云状态',
    description: 'state.frame 的结构为 GeospatialRecoveryFrameState。下文的帧状态、云状态和采样记录等内部类型不从包根导出。可通过公开类型的索引访问相应字段。',
    rows: [
      ['celestialTimeOrigin', 'JulianDate', '必有', '天文时间循环的起点。当前天文时刻另存在 state.options.celestialTime.utc，二者可能相差多个渲染帧。', 'state.frame?.celestialTimeOrigin'],
      ['cloudOffsets', "Pick<CloudParameters, 'localWeatherOffset' | 'shapeOffset' | 'shapeDetailOffset'>", '必有', '当前实际采样偏移，包含逐帧运动产生的累计位移。恢复时会覆盖创建时的偏移。', 'state.frame?.cloudOffsets.shapeOffset'],
      ['cloudSource', 'SourceCloudPersistentState', '可选', '存在云渲染流程时保存材质开关和高度边界。恢复时需要新实例也具备该流程。', 'state.frame?.cloudSource']
    ],
    code: `import type { GeospatialRecoveryState } from 'cesium-geospatial'

type Frame = NonNullable<GeospatialRecoveryState['frame']>
function readOffset(frame: Frame) {
  return frame.cloudOffsets.localWeatherOffset
}
const frame = sky.captureRecoveryState().frame
if (frame) console.log(readOffset(frame))`
  },
  {
    id: 'runtime-offsets',
    title: '云纹理累计偏移',
    description: 'state.frame.cloudOffsets 使用纹理坐标。每分量按上一帧偏移加上对应速度乘以经过的秒数更新。给 setCloudParameters 传新偏移会直接替换当时的累计值。',
    rows: [
      ['localWeatherOffset', '[number, number]', '必有', '局部天气二维纹理的 U、V 偏移。', '[0.1, 0]'],
      ['shapeOffset', '[number, number, number]', '必有', '基础云形三维纹理的 X、Y、Z 偏移。', '[0.02, 0, 0]'],
      ['shapeDetailOffset', '[number, number, number]', '必有', '细节云形三维纹理的 X、Y、Z 偏移，独立于基础云形。', '[0, 0.05, 0]']
    ]
  },
  {
    id: 'runtime-source',
    title: '云材质与边界快照',
    description: 'state.frame.cloudSource 的两个字段共同构成 SourceCloudPersistentState。它们保存此前绘制留下的 CPU 状态，建议原样传回 restoreRecoveryState。',
    rows: [
      ['materialDefines', 'SourceCloudMaterialDefines', '必有', '云材质着色器上一次使用的条件编译开关。没有启用任何开关时为空对象。', "{ POWDER: '1' }"],
      ['layerBounds', 'SourceCloudLayerBounds', '必有', '参与计算的所有云层和投射阴影的云层各自的高度范围，单位为米。', 'state.frame?.cloudSource?.layerBounds']
    ]
  },
  {
    id: 'runtime-defines',
    title: '云材质开关',
    description: "state.frame.cloudSource.materialDefines 使用字符串 '1' 表示着色器宏已定义。未定义时省略相应属性，不能传布尔值。",
    rows: [
      ['POWDER', "'1'", '可选', '云的粉末散射近似已启用。绘制时随 powderScale 是否大于 0 更新。', "'1'"],
      ['GROUND_BOUNCE', "'1'", '可选', '地面反射光分支已启用。保留快照里的实际状态，避免只按当前 groundBounceScale 推算。', "'1'"]
    ]
  },
  {
    id: 'runtime-bounds',
    title: '云层高度范围',
    description: 'state.frame.cloudSource.layerBounds 中的 SourceCloudLayerBounds 只统计 height 大于 0 的云层。四项均以米计，首次计算前为 0。',
    rows: [
      ['minHeight', 'number', '必有', '所有有效云层中最低的云底高度。没有有效云层时归零。', '750'],
      ['maxHeight', 'number', '必有', '最高的云顶高度，取各层 altitude + height 的最大值。所有层都停用时保留上次上限。', '8000'],
      ['shadowBottomHeight', 'number', '必有', '启用 shadow 的有效云层中最低的云底高度。没有投影云层时归零。', '750'],
      ['shadowTopHeight', 'number', '必有', '启用 shadow 的有效云层中最高的云顶高度。没有投影云层时保留上次上限。', '2200']
    ]
  }
]
