// Keep the original scenario data intact for the renderer and standalone examples.
// Only translate complete strings that belong to the built-in scenarios.
const english: Record<string, string> = {
  '移植 PointOfView.decompose：以大地坐标表面点为 target 设置摄像机位置、旋转和 up。':
    'PointOfView.decompose sets the camera position, orientation and up vector relative to a point on the ellipsoid.',
  '移植 Ellipsoid.getEastNorthUpFrame：鼠标拾取 10×10×9 椭球后更新东、北、天三轴。':
    'Pick a point on the 10×10×9 ellipsoid to update the east, north and up axes with Ellipsoid.getEastNorthUpFrame.',
  '移植 projectOnSurface/getSurfaceNormal/getOsculatingSphereCenter，用鼠标更新半径 9.5 的密切球。':
    'Move the pointer to update the osculating sphere of radius 9.5 using projectOnSurface, getSurfaceNormal and getOsculatingSphereCenter.',
  'Tone Mapping 前的 threshold、ghost、halo 与 chromatic composite。':
    'Apply a brightness threshold, generate ghosts and a halo, then composite the color channels before tone mapping.',
  '移植 GBuffer-Basic：10×10 球阵列、五种 ShaderLib 材质与 Geometry/Depth Effect。':
    'Explore geometry and depth effects on a 10×10 grid of spheres with five ShaderLib materials from GBuffer-Basic.',
  '物理天空、太阳/天空重光照、Aerial、Lens 与 AgX 的来源最小链。':
    'Combine a physical sky, sun and sky relighting, aerial perspective, lens flare and AgX in a minimal pipeline.',
  '256×64 Bruneton transmittance LUT：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。':
    'Compare the generated 256×64 Bruneton transmittance LUT with half-float binary and EXR data expanded to RGBA32F.',
  '256×128×32 packed scattering Texture3D：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。':
    'Compare the generated 256×128×32 packed scattering texture with half-float binary and EXR data expanded to RGBA32F.',
  '64×16 间接天空 irradiance LUT；direct 仅作为 delta 依赖，不进入最终纹理。':
    'Inspect a 64×16 indirect sky irradiance LUT. Direct irradiance is only an intermediate input and is excluded from the final texture.',
  '256×128×32 未乘相函数的单次 Mie 散射 Texture3D；独立于 combined scattering。':
    'Inspect a separate 256×128×32 single Mie scattering texture before the phase function is applied.',
  '严格执行 2/3/4 阶散射密度、间接辐照度、多次散射与累加。':
    'Compute scattering density, indirect irradiance and multiple scattering for orders 2, 3 and 4, then accumulate the results.',
  'post-process/light-source 两类太阳与天空重光照及完整 Aerial 控制。':
    'Switch between post-processing and direct light sources for sun and sky relighting, with full aerial perspective controls.',
  '双深度几何遮罩、invert/disable/show 与天空环境 cubemap。':
    'Show, invert or disable the dual-depth geometry mask and experiment with the sky environment cubemap.',
  '把来源 North-Up-East 局部世界映射到 Cesium ECEF/RTE，并保留完整天空、灯光、阴影与模型材质。':
    'Map the original north-up-east frame to Cesium ECEF/RTE while preserving the sky, lights, shadows and model materials.',
  '不依赖组件副作用的命令式 init/resize/render/destroy 装配。':
    'Manage initialization, resizing, rendering and cleanup explicitly, independent of component effects.',
  '直接移植 SkyMaterial：不经过 Aerial/GBuffer 的物理天空、太阳、月亮与黑色地表。':
    'SkyMaterial renders a physical sky, sun, moon and black ground without aerial perspective or a G-buffer.',
  '六面 64² HDR 物理天空 cubemap 驱动自定义 PBR/sky light。':
    'A physical sky HDR cubemap with six 64×64 faces drives custom PBR and sky lighting.',
  '固定星表、星等、线性颜色与来源 astronomy-engine ECI→ECEF 日期旋转。':
    'Render a fixed star catalog with magnitudes and linear colors, using astronomy-engine for time-dependent ECI-to-ECEF rotation.',
  '城市 Tiles 多视锥 GBuffer、Fade、低角晨光与完整 Aerial。':
    'View city tiles in low morning light with a multi-frustum G-buffer, tile fading and aerial perspective.',
  '山体远景、多视锥连续距离、低角光与长距离散射。':
    'Explore distant mountains in low-angle light with continuous distances across frustums and long-range scattering.',
  'Clouds→Aerial→Lens→AgX 的完整 high 质量最小组合。':
    'Combine clouds, aerial perspective, lens flare and AgX with the high quality preset.',
  '512² RGBA8 程序天气纹理及四层通道象限查看器。':
    'Inspect each channel of a procedural 512×512 RGBA8 weather texture in its own quadrant.',
  '128³ R8 Perlin-Worley 主云形状的逐 Z slice GPU 生成与查看。':
    'Generate and inspect a 128³ R8 Perlin-Worley cloud shape on the GPU, one Z slice at a time.',
  '32³ R8 Worley FBM 侵蚀细节逐层生成、平铺与数值验收。':
    'Generate, tile and validate a 32³ R8 Worley FBM erosion texture slice by slice.',
  '128² RGBA8 tileable curl-noise 位移场及四通道查看器。':
    'Inspect the four channels of a tileable 128×128 RGBA8 curl-noise displacement field.',
  '单位盒 ray-box、密度阈值、抖动步进与前向 alpha 合成。':
    'Intersect rays with a unit box, apply a density threshold and combine jittered samples with front-to-back alpha compositing.',
  '默认四层、三层 BSM、MRT、TAAU、Shape Detail、Turbulence、Light Shafts 与 Haze。':
    'Explore four default cloud layers, three Beer shadow map cascades, MRT, TAAU, shape detail, turbulence, light shafts and haze.',
  '禁用默认云层并以 LocalWeather RGBA 明确配置四层 density profile。':
    'Disable the default cloud layers and assign four density profiles to the RGBA channels of LocalWeather.',
  '把来源 North-Up-East 局部世界直接映射到 Cesium ECEF/RTE，云、云影、天空与星空共用同一固定地理锚点。':
    'Map the local north-up-east frame to Cesium ECEF/RTE so clouds, shadows, sky and stars share a fixed geographic anchor.',
  '命令式 CloudsEffect 事件联动 overlay、shadow 与 shadowLength。':
    'Use CloudsEffect events to synchronize overlay, shadow and shadowLength in an imperative setup.',
  '城市低空云、建筑云影、晨光、TAAU 与 Aerial 全链。':
    'View low clouds and shadows on city buildings in morning light with TAAU and aerial perspective.',
  '山体穿云、长距离级联云影、夕照与多视锥 TAAU 遮挡。':
    'See the mountain rise through clouds at sunset with long-range cascaded cloud shadows and multi-frustum TAAU occlusion.',
  '冬季低太阳、高曝光、城市云影、Light Shafts 与 Haze。':
    'Explore a low winter sun, high exposure, cloud shadows over the city, light shafts and haze.',

  '默认 target 为 (90°, 40°)': 'Default target: (90°, 40°)',
  '默认 distance 为 1000 km': 'Default distance: 1000 km',
  '启用控制时禁止平移': 'Panning is disabled while controls are active',
  'East 红色、North 绿色、Up 蓝色': 'East is red, north is green and up is blue',
  '三轴长度 1，箭头长宽 0.2': 'Axes are 1 unit long, with arrowheads 0.2 units long and wide',
  '椭球线框颜色为黄色': 'The ellipsoid wireframe is yellow',
  '椭球黄色，密切球青色': 'The ellipsoid is yellow and the osculating sphere is cyan',
  '表面点和法线为红色': 'The surface point and normal are red',
  '椭球与球共享 wireframe 开关': 'A single wireframe toggle controls both surfaces',
  'enabled 只切换 LensFlare': 'The enabled switch affects only LensFlare',
  'intensity/ghost/halo 均为 0.1': 'Intensity, ghost and halo are all 0.1',
  '最后且仅执行一次 ACES Filmic': 'ACES Filmic runs exactly once at the end',
  '默认 output=normal/material=physical/depth=false': 'Defaults: output=normal, material=physical, depth=false',
  'PBR 显示 metalness 与 roughness 梯度': 'PBR displays metalness and roughness gradients',
  'depth 开启时 Turbo 覆盖其他 output': 'When depth is enabled, Turbo overrides other outputs',
  '来源 shader 直接生成': 'Generated directly by the original shader'
}

const chinese: Record<string, string> = {
  '移植 PointOfView.decompose：以大地坐标表面点为 target 设置摄像机位置、旋转和 up。':
    '通过 PointOfView.decompose 以椭球表面的大地坐标点为目标，设置相机位置、朝向和向上向量。',
  'Tone Mapping 前的 threshold、ghost、halo 与 chromatic composite。':
    '在色调映射前提取高亮区域，生成鬼影和光环，再合成各颜色通道。',
  '移植 GBuffer-Basic：10×10 球阵列、五种 ShaderLib 材质与 Geometry/Depth Effect。':
    '在 10×10 的球体阵列上切换五种 ShaderLib 材质，观察几何与深度效果。',
  '物理天空、太阳/天空重光照、Aerial、Lens 与 AgX 的来源最小链。':
    '组合物理天空、太阳与天空重光照、空气透视、镜头光晕和 AgX 色调映射。',
  '256×64 Bruneton transmittance LUT：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。':
    '对比实时生成的 256×64 Bruneton 透射率查找表与半精度二进制文件、EXR 文件展开后的 RGBA32F 数据。',
  '256×128×32 packed scattering Texture3D：generator 与 HALF 文件展开后的 RGBA32F binary/EXR 对照。':
    '对比实时生成的 256×128×32 散射三维纹理与半精度二进制文件、EXR 文件展开后的 RGBA32F 数据。',
  '64×16 间接天空 irradiance LUT；direct 仅作为 delta 依赖，不进入最终纹理。':
    '查看 64×16 间接天空辐照度查找表。直接辐照度只参与中间计算，不写入最终纹理。',
  '256×128×32 未乘相函数的单次 Mie 散射 Texture3D；独立于 combined scattering。':
    '查看 256×128×32 的单次米氏散射三维纹理。它独立于合并散射纹理，尚未乘以相函数。',
  'post-process/light-source 两类太阳与天空重光照及完整 Aerial 控制。':
    '切换后期处理与直接光源两种太阳和天空重光照方式，并调节空气透视参数。',
  '双深度几何遮罩、invert/disable/show 与天空环境 cubemap。':
    '显示、反转或禁用双深度几何遮罩，并切换天空立方体环境贴图。',
  '把来源 North-Up-East 局部世界映射到 Cesium ECEF/RTE，并保留完整天空、灯光、阴影与模型材质。':
    '将北、天、东局部坐标系映射到 Cesium ECEF/RTE，保留天空、灯光、阴影与模型材质。',
  '不依赖组件副作用的命令式 init/resize/render/destroy 装配。':
    '通过命令式调用完成初始化、尺寸调整、渲染和销毁，不依赖组件副作用。',
  '直接移植 SkyMaterial：不经过 Aerial/GBuffer 的物理天空、太阳、月亮与黑色地表。':
    '使用 SkyMaterial 渲染物理天空、太阳、月亮和黑色地表，跳过空气透视与几何缓冲区。',
  '六面 64² HDR 物理天空 cubemap 驱动自定义 PBR/sky light。':
    '通过六面 64×64 的 HDR 物理天空立方体贴图驱动自定义 PBR 材质与天空光照。',
  '城市 Tiles 多视锥 GBuffer、Fade、低角晨光与完整 Aerial。':
    '在低角度晨光下观察城市瓦片的多视锥几何缓冲区、瓦片渐变和空气透视。',
  'Clouds→Aerial→Lens→AgX 的完整 high 质量最小组合。':
    '采用高画质预设，依次组合体积云、空气透视、镜头光晕和 AgX 色调映射。',
  '128³ R8 Perlin-Worley 主云形状的逐 Z slice GPU 生成与查看。':
    '在 GPU 上沿 Z 轴逐层生成并查看 128³ R8 Perlin-Worley 云形状纹理。',
  '128² RGBA8 tileable curl-noise 位移场及四通道查看器。':
    '查看 128×128 RGBA8 可平铺旋度噪声位移场的四个通道。',
  '单位盒 ray-box、密度阈值、抖动步进与前向 alpha 合成。':
    '计算射线与单位包围盒的交点，设置密度阈值并抖动步进，按从前到后的顺序合成透明度。',
  '默认四层、三层 BSM、MRT、TAAU、Shape Detail、Turbulence、Light Shafts 与 Haze。':
    '查看默认四层云、三级级联云影、MRT、TAAU、形状细节、湍流、光柱和薄雾。',
  '禁用默认云层并以 LocalWeather RGBA 明确配置四层 density profile。':
    '禁用默认云层，通过局部天气纹理的 RGBA 通道分别配置四层云的密度曲线。',
  '把来源 North-Up-East 局部世界直接映射到 Cesium ECEF/RTE，云、云影、天空与星空共用同一固定地理锚点。':
    '将北、天、东局部坐标系映射到 Cesium ECEF/RTE，让云、云影、天空与星空共用固定地理锚点。',
  '命令式 CloudsEffect 事件联动 overlay、shadow 与 shadowLength。':
    '通过 CloudsEffect 事件同步云层叠加、阴影和阴影长度。',
  '城市低空云、建筑云影、晨光、TAAU 与 Aerial 全链。':
    '观察晨光下的城市低空云与建筑云影，结合 TAAU 和空气透视。',
  '冬季低太阳、高曝光、城市云影、Light Shafts 与 Haze。':
    '在冬季低角度日照和高曝光下查看城市云影、光柱与薄雾。',

  // Scenario pass descriptions. Actual GPU identifiers remain available in diagnostics.
  'WGS84 wireframe ellipsoid': 'WGS84 椭球线框',
  'PointOfView.decompose': '视点分解（PointOfView.decompose）',
  'Cesium camera adapter': 'Cesium 相机适配',
  'pointer ray carrier': '指针拾取射线',
  'Ellipsoid.getEastNorthUpFrame port': '东、北、天坐标系计算',
  'axis DrawCommands': '坐标轴绘制命令',
  'Ellipsoid.projectOnSurface port': '椭球表面投影',
  'osculating sphere DrawCommand': '密切球绘制命令',
  'wooden_lounge HDR environment': 'wooden_lounge HDR 环境贴图',
  'threshold + mipmap blur': '阈值筛选与多级纹理模糊',
  'Kawase pre-blur': 'Kawase 预模糊',
  '9 ghost + 1 halo features': '9 个鬼影与 1 个光环',
  'chromatic composite': '颜色通道合成',
  '10×10 source sphere draw': '绘制 10×10 球体阵列',
  'PVS GeometryPass replay': '重放 PVS 几何通道',
  'normal/pbr GeometryEffect': '法线与 PBR 几何效果',
  'optional Turbo DepthEffect': '可选 Turbo 深度效果',
  'render-only AgX': '仅对渲染结果应用 AgX',
  'PVS GBuffer': 'PVS 几何缓冲区',
  'Aerial Perspective': '空气透视',
  'Lens Flare': '镜头光晕',
  'transmittance GPU precompute/load': 'GPU 预计算或加载透射率',
  'LUT viewer': '查找表查看器',
  'baseline readback metrics': '基准数据回读指标',
  'single scattering': '单次散射',
  '2D slice scratch': '二维切片临时缓冲区',
  'slice viewer': '切片查看器',
  'direct irradiance delta / final zero-init': '计算直接辐照度增量，清零最终纹理',
  'indirect irradiance orders 1–3': '一至三阶间接辐照度',
  'final accumulation': '最终累加',
  viewer: '查看器',
  'transmittance dependency': '读取透射率',
  'single Mie integration': '单次米氏散射积分',
  'Texture3D copy': '复制三维纹理',
  'order 2 density/irradiance/scattering': '二阶密度、辐照度与散射',
  'order 3': '三阶散射',
  'order 4': '四阶散射',
  'ping-pong accumulation': '双缓冲交替累加',
  Aerial: '空气透视',
  Lens: '镜头光晕',
  Tone: '色调映射',
  Dither: '抖动',
  'PVS double depth': 'PVS 双深度',
  LightingMask: '光照遮罩',
  '64² sky cubemap': '64×64 天空立方体贴图',
  'Lens/Tone/SMAA/Dither': '镜头光晕、色调映射、SMAA 与抖动',
  'Cesium DOUBLE/RTE carrier': 'Cesium 双精度与相对视点坐标',
  'DirectionalLightShadow 2048² PCF': '2048×2048 PCF 平行光阴影',
  'Stars/Sky/Sun/SkyLight': '星空、天空、太阳与天空光',
  'Littlest Tokyo point/LTC lights': '小东京点光源与 LTC 光源',
  'Lens/Tone/Dither': '镜头光晕、色调映射与抖动',
  'imperative Render/GBuffer': '命令式渲染与几何缓冲区',
  Stars: '星空',
  'Sun/Sky lighting': '太阳与天空光照',
  'Lens/AgX/Dither': '镜头光晕、AgX 与抖动',
  'source SkyMaterial': '原始天空材质',
  'source LensFlare': '原始镜头光晕',
  'source ToneMapping': '原始色调映射',
  'source Dithering': '原始抖动',
  'six 64x64 source SkyMaterial faces (sunAngularRadius 0.1)': '六面 64×64 天空材质（太阳角半径 0.1）',
  'source MeshPhysicalMaterial torus knot': '使用物理材质绘制环面纽结',
  'catalog vertex DrawCommand': '星表顶点绘制命令',
  'source ECI→ECEF': 'ECI 至 ECEF 坐标变换',
  'HDR Stars buffer': 'HDR 星光缓冲区',
  'Tone Mapping': '色调映射',
  'Google Tiles': 'Google 实景瓦片',
  'Tiles Fade': '瓦片渐变',
  'long-range Aerial': '远距离空气透视',
  'cloud shadows': '云影',
  'cloud raymarch MRT': '体积云光线步进与多渲染目标',
  'TAAU/shadow length': 'TAAU 与阴影长度',
  'LocalWeather GPU generator': 'GPU 局部天气生成器',
  'RGBA texture': 'RGBA 纹理',
  'four-channel viewer': '四通道查看器',
  '2D scratch slice': '二维临时切片',
  'Texture3D viewer': '三维纹理查看器',
  'Perlin/tileable GPU generator': 'GPU 可平铺 Perlin 噪声生成器',
  'Shape/Detail generation': '生成形状和细节',
  'unit ray-box': '射线与单位包围盒求交',
  'density raymarch': '密度光线步进',
  'front-to-back composite': '从前到后合成',
  '3×512² Beer shadows': '三级 512×512 Beer 阴影',
  'full-res Cloud MRT': '全分辨率体积云多渲染目标',
  'TAAU/shadow-length': 'TAAU 与阴影长度',
  'RGBA weather routing': '天气纹理 RGBA 通道分配',
  'four layer density profiles': '四层云的密度曲线',
  'layer 0 shadow': '第 0 层阴影',
  'Cloud MRT/TAAU': '体积云 MRT 与 TAAU',
  'Aerial/post': '空气透视与后期处理',
  'Sky/Stars/Lights': '天空、星空与光照',
  'Cloud shadow/MRT/TAAU': '云影、MRT 与 TAAU',
  'Clouds change events': '云层变化事件',
  'Aerial sync': '同步空气透视',
  'Tiles/PVS GBuffer': '瓦片与 PVS 几何缓冲区',
  '3× cloud shadows': '三级云影',
  'Aerial overlay/shadow/length': '空气透视叠加、阴影与阴影长度',
  post: '后期处理',
  'long-range cascades': '远距离级联阴影',
  'Beer cascades': 'Beer 级联阴影',
  'Cloud MRT/TAAU/shafts/Haze': '体积云 MRT、TAAU、光柱与薄雾',

  // Scenario assertions.
  '默认 target 为 (90°, 40°)': '默认目标点为 (90°, 40°)',
  '默认 distance 为 1000 km': '默认距离为 1000 km',
  'East 红色、North 绿色、Up 蓝色': '东轴红色，北轴绿色，天轴蓝色',
  '椭球与球共享 wireframe 开关': '椭球和密切球共用线框开关',
  'enabled 只切换 LensFlare': '启用开关只影响镜头光晕',
  'intensity/ghost/halo 均为 0.1': '强度、鬼影和光环均为 0.1',
  '默认 output=normal/material=physical/depth=false': '默认输出法线，使用物理材质，关闭深度显示',
  'PBR 显示 metalness 与 roughness 梯度': 'PBR 显示金属度与粗糙度梯度',
  'depth 开启时 Turbo 覆盖其他 output': '开启深度显示后，Turbo 覆盖其他输出',
  'continuous horizon': '地平线连续',
  'custom celestial disks': '自定义日月圆盘',
  'no Cesium native atmosphere/fog/tone mapping': '停用 Cesium 原生大气、雾和色调映射',
  'normalized RMSE ≤ 2e-3': '归一化均方根误差 ≤ 2e-3',
  'max absolute error ≤ 5e-3': '最大绝对误差 ≤ 5e-3',
  'linear float/half-float data': '线性浮点或半浮点数据',
  'slice 0/15/31 orientation': '第 0、15、31 张切片方向正确',
  'Texture3D is real WebGL2 resource': '三维纹理是实际的 WebGL2 资源',
  'no gamma conversion': '不进行伽马转换',
  'phase-free single Mie LUT': '单次米氏散射查找表不含相函数',
  'no scattering texture alias': '不与散射纹理共用存储',
  'orders 2/3/4 exist': '包含二、三、四阶散射',
  'no same-texture read/write': '不同时读写同一纹理',
  'no double lighting': '光照不重复计算',
  'terrain normals are real': '使用真实地形法线',
  'horizon and surface lighting share sun direction': '地平线和地表光照使用同一太阳方向',
  'mask follows geometry': '遮罩随几何体变化',
  'invert and disable have distinct semantics': '反转和禁用遮罩效果不同',
  'environment map is custom physical sky': '环境贴图使用自定义物理天空',
  'rebase jump ≤ 0.5 px': '原点重定位跳变 ≤ 0.5 px',
  'history invalid on rebase frame': '重定位当帧的历史数据失效',
  'stars do not drift': '星空无漂移',
  'shadow map 2048²; orthographic ±4; near/far 0/600': '阴影贴图 2048×2048，正交范围 ±4，近远裁剪面为 0 和 600',
  'directional PCF = 5 Vogel × 4 linear comparison taps': '平行光 PCF 使用 5 个 Vogel 采样点，每点做 4 次线性比较采样',
  'deterministic after resize/remount': '调整尺寸或重新挂载后结果一致',
  'no second canvas/context': '不创建额外画布或上下文',
  'destroy is idempotent': '可重复调用销毁方法',
  'no Cesium SkyBox/Sun/Moon': '停用 Cesium 原生天空盒、太阳与月亮',
  'fixed UTC determines both disks': '固定 UTC 时间确定日月位置',
  'six faces share time': '六个面使用相同时间',
  'no cube seams': '立方体贴图无接缝',
  'does not read Cesium SkyBox': '不读取 Cesium 天空盒',
  'record count = 9096': '星表共 9096 条记录',
  'magnitude order retained': '保持星等顺序',
  'finite scale-2 star sphere follows source model-view projection and ECI rotation': '缩放系数为 2 的有限星球面遵循原始模型视图投影与 ECI 旋转',
  'wait tilesLoaded + 32 stable frames': '等待瓦片加载完毕，再稳定渲染 32 帧',
  'frustum seam ≤ 1 px': '视锥接缝 ≤ 1 px',
  'real Model material semantics': '保留模型材质的实际含义',
  'continuous mountain silhouette': '山体轮廓连续',
  'no final-depth shortcut': '不直接使用最终深度代替计算',
  'all high features enabled': '开启高画质预设的全部效果',
  'no stationary shimmer': '静止时无闪烁',
  'history reset has no ghost': '重置历史后无残影',
  '来源 shader 直接生成': '由原始着色器直接生成',
  'PNG is not used as generator input': '生成器不使用 PNG 作为输入',
  'slices 0/31/63/95/127': '检查第 0、31、63、95、127 张切片',
  'three-axis tiling': '沿三个坐标轴平铺',
  '128² RGBA8 linear data': '128×128 RGBA8 线性数据',
  'opposite edges tile': '相对边可无缝平铺',
  'channels are not aliases': '各通道相互独立',
  'box exterior discards': '丢弃包围盒外的片元',
  'target changes frequency': '切换目标会改变频率',
  'steps=0 preserves the source shader floating-point behavior': '步数为 0 时保留原始着色器的浮点行为',
  'high means all features on': '高画质预设开启所有效果',
  'stationary stability': '静止时画面稳定',
  'motion history rejection': '剔除运动时失效的历史数据',
  'default layers disabled': '禁用默认云层',
  'R/G/B/A independently visible': 'RGBA 各通道可独立显示',
  'only layer 0 casts shadow': '仅第 0 层投射阴影',
  'source local sphere stays anchored': '局部球体保持锚定',
  'camera motion reprojection remains stable': '相机移动时重投影保持稳定',
  'cloud shadow and atmosphere use the same ECEF frame': '云影与大气使用同一 ECEF 坐标系',
  'three properties update independently': '三个属性独立更新',
  'no one-frame lag': '无单帧延迟',
  'idempotent destroy': '可重复调用销毁方法',
  'wait tilesLoaded/LOD': '等待瓦片加载和细节层次稳定',
  'no building-edge ghost': '建筑边缘无残影',
  'cloud shadow lands on buildings': '云影投射到建筑上',
  'mountain correctly intersects clouds': '山体与云层正确相交',
  'frustum/cascade seam ≤ 1 px': '视锥与级联阴影接缝 ≤ 1 px',
  'no silhouette ghost': '轮廓无残影',
  'one shared sun direction': '共用同一太阳方向',
  'no HDR hard clamp': 'HDR 亮度不作硬截断',
  'cloud shadow reaches city': '云影投射到城市中'
}

export function scenarioText(text: string, locale: 'zh-CN' | 'en'): string {
  const dictionary = locale === 'en' ? english : chinese
  return Object.hasOwn(dictionary, text) ? dictionary[text] : text
}
