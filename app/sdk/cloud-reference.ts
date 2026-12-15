import type { ReferenceSection } from './reference-model'

export const cloudReference: ReferenceSection[] = [
  {
    id: 'cloud-options',
    title: '体积云与渲染开关',
    description: '在 attachGeospatial 的 clouds 对象中按需填写 CloudParameters 字段。接入后用 setCloudParameters 更新普通字段，用 setCloudLayers 更新云层。下文默认值采用 high 画质，建议范围取自云案例的调节面板，SDK 不会统一检查或截断数值。',
    rows: [
      ['enabled', 'boolean', 'false', '省略 clouds 时关闭。attachGeospatial 收到 true 或配置对象时开启，除非对象显式关闭。普通接入时切换开关会清除历史帧，并把累计位移重置为配置中的偏移量。', 'true'],
      ['coverage', 'number', '0.3', '建议 0～1。调节所有云层的云量，越大越容易成云。实际覆盖面积还取决于天气纹理和各层形状。', '0.45'],
      ['resolutionScale', 'number', '1', '建议 0.5～1。云输出的宽、高分别乘此比例并四舍五入，最少各 1 像素。设为 0.5 时像素数约为原来的四分之一。', '0.75'],
      ['temporalUpscale', 'boolean', 'true', '每帧按输出宽、高各约四分之一采样，用历史帧重建。关闭后改为全尺寸采样并保留时间抗锯齿。', 'false'],
      ['lightShafts', 'boolean', 'true', '沿视线累计云影长度，模拟云隙光。关闭后仍可计算云阴影。', 'false'],
      ['shapeDetail', 'boolean', 'true', '采样三维细节纹理，表现近处云边缘的细碎变化。关闭后各层的 shapeDetailAmount 不生效。', 'false'],
      ['turbulence', 'boolean', 'true', '用湍流纹理扰动云形和细节的采样位置，影响集中在云底附近。', 'false'],
      ['haze', 'boolean', 'true', '叠加随相机高度衰减的薄雾，强度也受 coverage 影响。', 'false'],
      ['layers', 'Partial<CloudLayerParameters>[]', 'DEFAULT_CLOUD_LAYERS', '按下标传入 0～4 层。初始化和 setCloudLayers 都只处理前四项。解析后的 CloudParameters.layers 是含四个完整对象的 CloudLayerParameters[]。', '[{ altitude: 900, height: 700 }]'],
      ['disableDefaultLayers', 'boolean', 'false', '仅用于初始化。设为 true 时先将四层都设为空层，再按下标应用 layers。至少为一层指定正的 height 才有云体。', 'true']
    ],
    code: `import { attachGeospatial } from 'cesium-geospatial'

// viewer 是尚未接入 SDK 的 Cesium Viewer
const sky = await attachGeospatial(viewer, {
  qualityPreset: 'high',
  clouds: {
    coverage: 0.45,
    localWeatherVelocity: [0.001, 0],
    disableDefaultLayers: true,
    layers: [
      { channel: 'r', altitude: 900, height: 500, shadow: true },
      { channel: 'g', altitude: 1800, height: 600 }
    ]
  }
})

// 加大云量，保留风速和其他设置
sky.setCloudParameters({ coverage: 0.6 })`,
    note: '后续示例中的 sky 均已启用体积云。已加载云资源时可用 setCloudParameters({ enabled: false }) 暂时隐藏。若首次接入未加载，直接开启会抛错，需先调用 sky.destroy()，再带上 clouds: true 重新接入。'
  },
  {
    id: 'cloud-quality',
    title: '画质预设与覆盖顺序',
    description: 'qualityPreset 与 clouds 同级，类型为 QualityPreset，默认选 high。初始化按默认值、画质预设、显式 clouds 字段的顺序合并。下表列出各档相对 high 的差异。',
    kind: 'values',
    rows: [
      ["'low'", 'QualityPreset', '可选', '2 级阴影，边长 256 像素。关闭光束、细节、湍流和精确光照。主光线最多 200 步，基础步长 100 米，距离上限 100000 米，向太阳和地面的步数分别为 1、0。阴影最多 25 步。两路密度与消光阈值均为 1e-4，透射率阈值分别为 0.1 和 0.01。', "sky.setQualityPreset('low')"],
      ["'medium'", 'QualityPreset', '可选', '3 级阴影，边长 256 像素。关闭光束、湍流和精确光照，保留形状细节。向地面采样 1 步，主光线与阴影的密度和消光阈值均为 1e-4。', "sky.setQualityPreset('medium')"],
      ["'high'", 'QualityPreset', '默认', '3 级阴影，边长 512 像素。主光线最多 500 步，基础步长 50 米。开启光束、细节、湍流、薄雾和精确光照。其余设置见各字段默认值。', "sky.setQualityPreset('high')"],
      ["'ultra'", 'QualityPreset', '可选', '3 级阴影，边长 1024 像素。将 minStepSize 减至 10 米，其余设置与 high 相同。', "sky.setQualityPreset('ultra')"]
    ],
    code: `// 切换到 medium 后恢复自定义分辨率，并单独打开光束
sky.setQualityPreset('medium')
sky.setCloudParameters({ resolutionScale: 0.75, lightShafts: true })`,
    note: '每次 setQualityPreset 都会重写 resolutionScale（四档均为 1）、lightShafts、shapeDetail、turbulence、haze、shadowCascadeCount、shadowMapSize、multiScatteringOctaves、accurateSunSkyLight、accuratePhaseFunction 和主光线、光束、阴影的步进与阈值参数。云量、云层、偏移和速度保持原值。'
  },
  {
    id: 'cloud-layers',
    title: '分层与天气通道',
    description: 'CloudLayerParameters 的默认值按第 0～3 层排列，单个值代表四层相同。setCloudLayers 按索引更新已传字段，空对象跳过该层，短数组保留后续层，传 [] 不会清空已有云层。',
    rows: [
      ['channel', "'r' | 'g' | 'b' | 'a'", "'r', 'g', 'b', 'a'", '从本地天气纹理选择红、绿、蓝或透明度通道。仅用小写字母，多层可复用同一通道。', "'g'"],
      ['altitude', 'number', '750, 1000, 7500, 0', '云底相对大气模型地表的高度，建议 0～10000 米。地形起伏不会自动抬高云底。', '1200'],
      ['height', 'number', '650, 1200, 500, 0', '云层厚度，建议 0～4000 米。云顶高度为 altitude + height。设为 0 可停用该层。', '800'],
      ['densityScale', 'number', '0.2, 0.2, 0.003, 0.2', '建议 0～1。按比例缩放本层密度，值越大通常越不透光。', '0.15'],
      ['shapeAmount', 'number', '1, 1, 0.4, 1', '建议 0～1。控制基础形状纹理对天气分布的削减程度，0 保留原始分布。', '0.8'],
      ['shapeDetailAmount', 'number', '1, 1, 0, 1', '建议 0～1。在 shapeDetail 开启时调节细节纹理对本层轮廓的影响。', '0.6'],
      ['weatherExponent', 'number', '1', '建议 0～3。对天气通道值取幂，1 保持原值，大于 1 会压低中间值，使云区收窄。', '1.2'],
      ['shapeAlteringBias', 'number', '0.35', '面板范围 0～1。用作层内相对高度的指数，建议取正值。值越大，云层最宽处越靠近云顶。', '0.5'],
      ['coverageFilterWidth', 'number', '0.6, 0.6, 0.5, 0.6', '面板范围 0～1。调节天气值跨越成云阈值时的过渡宽度。建议用正值，避免过渡区间宽度为零。', '0.7'],
      ['shadow', 'boolean', 'true, true, false, false', '控制该层是否参与生成云阴影贴图。关闭投影仍可看到云层。', 'true'],
      ['densityProfile', "CloudLayerParameters['densityProfile']", '{ expTerm: 0, exponent: 0, linearTerm: 0.75, constantTerm: 0.25 }', '控制密度随高度的变化。可以省略整个对象，传入时须写齐下节四个数值。', '{ expTerm: 0, exponent: 0, linearTerm: 0, constantTerm: 1 }']
    ],
    code: `// 只更改索引 1 的云层，使它覆盖 1500～2300 米
sky.setCloudLayers([{}, { altitude: 1500, height: 800 }])`,
    note: "disableDefaultLayers 为 true 时，四层初始 channel 均为 'r'，altitude 和 height 均为 0，shadow 均为 false，其他字段沿用第 0 层的默认值。"
  },
  {
    id: 'cloud-density',
    title: '垂直密度曲线',
    description: '用 h 表示归一化高度，云底为 0，云顶为 1。densityProfile 给出的倍率为 expTerm × exp(exponent × h) + linearTerm × h + constantTerm。着色器将形状密度乘以该倍率和 densityScale，再把每层结果限制在 0～1。',
    rows: [
      ['expTerm', 'number', '0', '指数项系数，建议 0～1。设为 0 时仅使用直线部分。', '0.8'],
      ['exponent', 'number', '0', '指数项的变化率，建议 −10～10。正值让该项随高度增加，负值让它衰减。', '-2'],
      ['linearTerm', 'number', '0.75', '线性项斜率，建议 −2～2。正值使线性部分自下而上增加。', '0'],
      ['constantTerm', 'number', '0.25', '整条曲线的偏移量，建议 −2～2。云底倍率为 expTerm + constantTerm。', '0.2']
    ],
    code: `// 第 0 层的密度倍率从云底的 1 衰减到云顶的约 0.31
sky.setCloudLayers([{
  densityProfile: { expTerm: 0.8, exponent: -2, linearTerm: 0, constantTerm: 0.2 }
}])`,
    note: 'Partial<CloudLayerParameters> 只让云层的顶层字段可选。更新 densityProfile 时四个系数会一起复制，遗漏的系数不会继承先前的值。'
  },
  {
    id: 'cloud-motion',
    title: '纹理、位移与风速',
    description: '天气纹理用二维坐标 [u, v]，形状纹理用三维坐标 [x, y, z]。偏移量以纹理周期为单位，速度是每秒的偏移增量，可正可负。速度设为零可停在当前位置，直接设置偏移量会替换累计偏移。',
    rows: [
      ['localWeatherRepeat', 'number', '100', '天气纹理在球面映射的两个方向上的重复倍数，建议 1～200。值越大，单片云区越小。', '80'],
      ['localWeatherOffset', '[number, number]', '[0, 0]', '天气纹理的采样偏移，每项建议 0～1。偏移向量的长度还会影响基础云形的演变。', '[0.2, 0.1]'],
      ['localWeatherVelocity', '[number, number]', '[0, 0]', '天气图案的移动速度。示例每秒将 u 偏移增加 0.001 个纹理周期，v 保持不变。', '[0.001, 0]'],
      ['shapeRepeat', 'number', '0.0003', '基础形状纹理在三个轴上每米的重复次数，建议 1e-4～1e-3。值越大，云团越小。', '0.0004'],
      ['shapeOffset', '[number, number, number]', '[0, 0, 0]', '基础形状纹理的三轴采样偏移，每项建议 0～1。', '[0.2, 0, 0.1]'],
      ['shapeVelocity', '[number, number, number]', '[0, 0, 0]', '每秒沿三轴改变基础形状的采样偏移，使云团在天气图案内移动。', '[0.001, 0, -0.0005]'],
      ['shapeDetailRepeat', 'number', '0.006', '细节纹理在三个轴上每米的重复次数，建议 1e-3～1e-2，需开启 shapeDetail。', '0.004'],
      ['shapeDetailOffset', '[number, number, number]', '[0, 0, 0]', '细节纹理的三轴采样偏移，每项建议 0～1，可单独改变云边纹理。', '[0, 0.3, 0]'],
      ['shapeDetailVelocity', '[number, number, number]', '[0, 0, 0]', '每秒沿三轴改变细节纹理偏移，可与基础云形设置不同速度。', '[0, -0.002, 0]'],
      ['turbulenceRepeat', 'number', '20', '湍流纹理相对 localWeatherRepeat 的额外重复倍数，建议 1～50。', '30'],
      ['turbulenceDisplacement', 'number', '350', '湍流对三维采样位置的位移系数，建议 1～1000 米。实际扰动还受云层密度和高度影响。', '200']
    ],
    code: `// 天气图案沿 u 方向移动，云边细节独立变化
sky.setCloudParameters({
  localWeatherVelocity: [0.001, 0],
  shapeDetail: true,
  shapeDetailVelocity: [0, -0.002, 0]
})`,
    note: '速度按渲染帧之间的实际秒数累计，独立于 celestialTime.animate 和 timeScale。请传完整数字数组，按需渲染时需持续产生新帧才能看到动画。'
  },
  {
    id: 'cloud-scattering',
    title: '云体散射与光照',
    description: '散射决定有多少光进入视线，吸收会削弱穿过云体的光。着色器将各层密度之和乘以散射与吸收系数之和，得到消光系数。',
    rows: [
      ['scatteringCoefficient', 'number', '1', '云体散射系数，建议 0～5。增大后散射光和消光都会增强。', '1.2'],
      ['absorptionCoefficient', 'number', '0', '云体吸收系数，建议 0～5。增大后穿透云体的光减少，云体通常变暗。', '0.1'],
      ['scatterAnisotropy1', 'number', '0.7', '第一项散射的方向性，面板范围 0～1。正值越大，散射越集中在前向，建议小于 1。', '0.8'],
      ['scatterAnisotropy2', 'number', '-0.2', '第二项散射的方向性，面板范围 −1～0。负值越小，后向散射越集中，建议大于 −1。', '-0.3'],
      ['scatterAnisotropyMix', 'number', '0.5', '第二项的权重，建议 0～1。0 仅用第一项，1 仅用第二项。', '0.35'],
      ['skyLightScale', 'number', '1', '天空散射光的强度倍数，建议 0～5。影响背光侧的亮度和薄雾颜色。', '1.3'],
      ['groundBounceScale', 'number', '1', '地面反射光的强度倍数，建议 0～10。调节云底亮度，设为 0 可去掉这部分光照。', '0.7'],
      ['powderScale', 'number', '0.8', '建议 0～1。增大时更强地压暗稀薄区域，拉开云边与厚云的明暗差。0 关闭此效果。', '0.6'],
      ['powderExponent', 'number', '150', '建议 1～1000。控制压暗效果随消光增大而减弱的速度。值越大，压暗越集中在稀薄处。', '200'],
      ['multiScatteringOctaves', 'number', '8', '近似多重散射的累加次数，建议用 1～12 的整数。着色器最多计算 12 次。', '6'],
      ['accurateSunSkyLight', 'boolean', 'true', '在采样位置计算太阳和天空的辐照度。关闭则使用预先计算的光照值，云内按高度插值。', 'false'],
      ['accuratePhaseFunction', 'boolean', 'false', '启用固定参数的散射相函数。此时 scatterAnisotropy1、scatterAnisotropy2 和 scatterAnisotropyMix 不再参与计算。', 'true']
    ]
  },
  {
    id: 'cloud-march',
    title: '视线与光照采样',
    description: '主光线从相机沿视线采样，遇到云后再向太阳和地面估算光照。步长与距离按米传入。阈值请传实际数值，例如面板上 log10 为 −5 时填 1e-5。',
    rows: [
      ['maxIterationCount', 'number', '500', '每条主光线的最大步数，建议整数 10～1000。达到上限即停止，过低可能漏掉远处的云。', '320'],
      ['minStepSize', 'number', '50', '主光线的基础步长，建议 10～200 米。实际起始值还会随云层入口距离增长。', '60'],
      ['maxStepSize', 'number', '1000', '穿过空白区域时的目标大步长，建议 200～2000 米。云内的步长仍按 perspectiveStepScale 增长。', '800'],
      ['maxRayDistance', 'number', '200000', '从云层下方向天空观察时限制主光线的最远采样距离，建议 10000～1000000 米。也用作前缘深度调试的颜色标尺。', '150000'],
      ['perspectiveStepScale', 'number', '1.01', '逐步放大主光线和阴影长度采样步长的倍数，建议 1～1.1。设为 1 可取消按步增长。', '1.02'],
      ['minDensity', 'number', '1e-5', '天气密度阈值，建议 1e-7～1e-1。四层都不超过它时跳过精细形状采样。', '1e-4'],
      ['minExtinction', 'number', '1e-5', '消光阈值，建议 1e-7～1e-1。仅在采样点的消光系数超过它时计算光照并累计颜色。', '1e-4'],
      ['minTransmittance', 'number', '1e-2', '剩余透射率阈值，建议 1e-7～1e-1。低于或等于它时提前结束，增大可减少厚云内的计算。', '0.05'],
      ['maxIterationCountToSun', 'number', '2', '向太阳估算局部光学深度的采样步数，建议整数 0～10。可补足阴影贴图缺失的小尺度遮挡。', '3'],
      ['maxIterationCountToGround', 'number', '3', '向地面估算反射光衰减的采样步数，建议整数 0～10。只想去掉地面反射光时将 groundBounceScale 设为 0。', '1']
    ]
  },
  {
    id: 'cloud-shafts',
    title: '云隙光与阴影长度',
    description: 'lightShafts 为 true 时，沿视线采样云阴影贴图，累计被挡住的光程。若使用 low 或 medium，需手动开启 lightShafts。',
    rows: [
      ['maxShadowLengthIterationCount', 'number', '500', '每条视线估算阴影长度的最大步数，建议整数 10～1000。降低可节省计算，过低会截断远处光束。', '300'],
      ['minShadowLengthStepSize', 'number', '50', '阴影长度采样的起始步长，建议 50～200 米。后续步长按 perspectiveStepScale 放大。', '80'],
      ['maxShadowLengthRayDistance', 'number', '200000', '估算阴影长度时的最远采样距离，建议 10000～1000000 米。场景遮挡可能让采样提前结束。', '100000']
    ],
    code: `// 打开光束并让第 0 层参与投影
sky.setCloudParameters({ lightShafts: true, maxShadowLengthRayDistance: 100000 })
sky.setCloudLayers([{ shadow: true }])`
  },
  {
    id: 'cloud-haze',
    title: '近地薄雾',
    description: '开启 haze 后，coverage 从 0.2 增至 0.4 时，薄雾强度从零逐渐达到设定值。若低空仍看不到雾，先检查云量和相机高度。',
    rows: [
      ['hazeDensityScale', 'number', '3e-5', '薄雾的基础密度系数，建议 1e-6～1e-3。值越大，远处景物越容易被雾遮蔽。', '5e-5'],
      ['hazeExponent', 'number', '1e-3', '随高度指数衰减的速率，单位为每米，建议 1e-3～1e-1。值越大，薄雾越贴近地面。请用正数以避免除零。', '0.002'],
      ['hazeScatteringCoefficient', 'number', '0.9', '薄雾散射系数，建议 0～5。吸收系数固定且大于 0 时，增大此值会提高散射光占比。', '1.2'],
      ['hazeAbsorptionCoefficient', 'number', '0.5', '薄雾吸收系数，建议 0～5。增大会削弱雾中的散射光。两项系数之和作为分母，请勿同时设为 0。', '0.3']
    ]
  },
  {
    id: 'cloud-shadows',
    title: '级联阴影贴图',
    description: '沿相机视距分段，每段使用一张方形阴影贴图。每层的 shadow 决定该层是否投影，shadowCascadeCount 决定分段数量。增加级数或分辨率都会增加显存占用。',
    rows: [
      ['shadowCascadeCount', 'number', '3', '使用整数 1～4。当前渲染管线为四级预留资源，级数越多，越便于兼顾近景精度和远景覆盖。', '2'],
      ['shadowMapSize', 'number', '512', '每级方形贴图的边长，单位为像素。传正整数，面板提供 256、512、1024 三档，实际可用尺寸还受显卡限制。', '1024'],
      ['shadowSplitMode', "'practical' | 'uniform' | 'logarithmic'", "'practical'", 'uniform 按距离均分，logarithmic 按对数划分以细化近处，practical 混合两种划分。', "'uniform'"],
      ['shadowSplitLambda', 'number', '0.6', '仅 practical 使用。建议 0～1，0 等同于均分，1 等同于对数划分。', '0.75'],
      ['shadowTemporalPass', 'boolean', 'true', '把上一帧阴影重投影到当前帧并混合，减轻闪烁。关闭后直接使用本帧阴影贴图。', 'false'],
      ['shadowTemporalJitter', 'boolean', 'true', '每帧扰动阴影光线的采样起点。与 shadowTemporalPass 独立，关闭历史混合后可一并关闭以减少噪点变化。', 'false']
    ]
  },
  {
    id: 'cloud-shadow-march',
    title: '阴影贴图采样',
    description: '从光源一侧穿过投影云层，估算遮挡日光的程度。以下参数只调节阴影贴图生成过程，独立于相机视线的采样设置。',
    rows: [
      ['shadowMaxIterationCount', 'number', '50', '每条阴影光线的最大步数，建议整数 10～100。渲染时也用它估算采样间距。', '40'],
      ['shadowMinStepSize', 'number', '100', '阴影采样间距的下限，建议 10～200 米。较小的间距有助于保留薄层投影。', '80'],
      ['shadowMaxStepSize', 'number', '1000', '阴影采样间距的上限，建议 200～2000 米。应大于或等于 shadowMinStepSize。', '800'],
      ['shadowMinDensity', 'number', '1e-5', '天气密度阈值，建议 1e-7～1e-1。仅在有投影层超过它时采样详细云形。', '1e-4'],
      ['shadowMinExtinction', 'number', '1e-5', '消光阈值，建议 1e-7～1e-1。忽略未超过阈值的采样点对阴影光学深度的贡献。', '1e-4'],
      ['shadowMinTransmittance', 'number', '1e-4', '剩余透射率阈值，建议 1e-7～1e-1。低于或等于它时停止采样并估算剩余光学深度。', '0.001'],
      ['shadowOpticalDepthTailScale', 'number', '2', '提前停止时，估算未采样部分光学深度的倍率，建议 0～4。设为 0 可关闭这项补偿。', '1.5']
    ]
  },
  {
    id: 'cloud-debug',
    title: '云渲染调试',
    description: '这些开关通过 sky.setCloudParameters 设置，直接改变云渲染。建议一次只开一项，检查后把同一字段设为 false。切回 setDebugView(\'final\') 不会重置这些开关。',
    rows: [
      ['debugShowSampleCount', 'boolean', 'false', '用红、绿、蓝分别表示天气、基础形状和细节的采样次数。三个通道的显示值分别除以 500、5、5。', 'true'],
      ['debugMarchIntervals', 'boolean', 'false', '让主光线与阴影光线也采样云层间的空隙，用于比较跳过空隙前后的差异。可配合 debugShowSampleCount。', 'true'],
      ['debugShowFrontDepth', 'boolean', 'false', '用伪彩显示云前缘深度，按 maxRayDistance 归一化。未命中云时使用场景深度或远裁剪距离。', 'true'],
      ['debugShowShadowMap', 'boolean', 'false', '用四宫格查看各级阴影贴图，红、绿、蓝分别编码前缘深度、平均消光和光学深度。显示时暂停时间升采样。', 'true'],
      ['debugShowCascades', 'boolean', 'false', '在投影云顶以下用红、绿、蓝、黄区分四级阴影覆盖范围，便于检查级联切换位置。', 'true'],
      ['debugShowUv', 'boolean', 'false', '用棋盘格显示云层入口处的球面纹理坐标，检查映射方向和接缝。', 'true'],
      ['debugShowShadowLength', 'boolean', 'false', '用伪彩显示视线穿过云影的长度。需同时开启 lightShafts。', 'true'],
      ['debugShowVelocity', 'boolean', 'false', '将重投影位移的水平、垂直分量绝对值放大后叠加到红、绿通道，方便排查镜头移动时的拖影。', 'true']
    ],
    code: `sky.setCloudParameters({ debugShowShadowMap: true })
// 查看后恢复正常画面
// sky.setCloudParameters({ debugShowShadowMap: false })`,
    note: '显示采样次数、前缘深度、UV、阴影贴图或阴影长度时会暂停色调映射等后处理。通过 attachGeospatial 接入时，暂停或恢复这组后处理也会重置历史帧和累计云偏移。'
  }
]
