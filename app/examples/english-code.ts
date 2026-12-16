import { scenarioText } from '../../packages/geospatial/src/components/scenario-text'
import { actionEn } from './actions'

const comments: Record<string, string> = {
  "将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。": "Mount in a container with a width and height. Call adjust(controller) when controller.getSnapshot().state === 'ready'.",
  "卸载时调用 controller.destroy() 释放 Viewer。": "Call controller.destroy() on unmount to release the Viewer.",
  "请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。": "Check the NVIDIA STBN license. Use HTTPS or localhost for data verification.",
  "挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。": "Before mounting, set a Cesium ion browser token with access to Google Photorealistic 3D Tiles (asset 2275207).",
  "挂载前请配置可读取 Cesium World Terrain（资产 1）的 Cesium ion 浏览器令牌。": "Before mounting, set a Cesium ion browser token with access to Cesium World Terrain (asset 1).",
  "围绕东经 90°、北纬 40° 的地表目标移动相机，保持朝向和俯仰角不变。": "Move the camera relative to a target at 90° E, 40° N while keeping heading and pitch fixed.",
  "povDistance 接受千米，场景配置里的 camera.distance 则使用米。": "povDistance is in kilometers. The camera.distance setting uses meters.",
  "在椭球上移动指针，查看拾取点的东、北、天方向，依次对应红、绿、蓝三轴。": "Move the pointer over the ellipsoid. Red, green and blue show east, north and up at the selected point.",
  "0.2.0 重建 WebGL 上下文时会重新创建线框，按控制器保留的选择恢复实体。": "Version 0.2.0 rebuilds the wireframe on WebGL context recovery. Restore the solid surface if selected.",
  "填充椭球表面后，移动指针仍会重新计算局部坐标轴。": "The local axes still follow the pointer when the ellipsoid is solid.",
  "在黄色椭球上移动指针，观察半径为 9.5 个场景单位的青色密切球及红色法线。": "Move over the yellow ellipsoid to see its red normal and a cyan osculating sphere with radius 9.5.",
  "这个开关同时控制两个几何体，便于查看相切处的轮廓。": "One switch fills both surfaces so you can see where they touch.",
  "在木质休息室的 HDR 全景中，对比高亮区域周围的光晕与鬼影。": "Compare halos and ghost images around bright areas in an HDR panorama of a wood-paneled lounge.",
  "保留原始 HDR 光照和 ACES Filmic 色调映射，只关闭镜头效果。": "Keep the HDR lighting and ACES Filmic tone mapping while disabling the lens effect.",
  "查看 10 × 10 球阵列写入几何缓冲区的法线与物理材质数据。": "Inspect normals and physical material data in the geometry buffer for a 10 × 10 sphere grid.",
  "默认显示法线。切换到 PBR 输出后，沿球阵列比较材质参数的渐变。": "Switch from normals to PBR output to compare material gradients across the grid.",
  "用固定的地心地固坐标相机观察物理天空和太阳附近的散射亮度。": "Observe the physical sky and scattered light near the sun from a fixed Earth-centered, Earth-fixed camera.",
  "曝光是线性倍率。保留默认 AgX 色调映射，把初始倍率从 10 降到 2。": "Exposure is a linear multiplier. Reduce it from 10 to 2 while keeping AgX tone mapping.",
  "预览 256 × 64 的大气透射率查找表，观察沿不同路径传播后保留的光。": "Preview the 256 × 64 atmospheric transmittance LUT to see how much light survives different paths.",
  "缩放从 2 倍变为 4 倍，仅改变预览尺寸，查找表分辨率保持不变。": "Zoom from 2× to 4× without changing the resolution of the LUT.",
  "将 256 × 128 × 32 的散射查找表按深度切片平铺，比较相邻切片。": "Tile depth slices of the 256 × 128 × 32 scattering LUT to compare neighboring slices.",
  "预览默认按原尺寸显示。放大后每张切片占 512 × 256 个 CSS 像素。": "Double the native preview size to display each slice at 512 × 256 CSS pixels.",
  "查看 64 × 16 的间接天空辐照度查找表，比较不同显示倍率下的亮部。": "Compare highlights in the 64 × 16 indirect sky irradiance LUT at different display scales.",
  "显示倍率为 10 的指定次幂。指数从 2 降到 1，对应从 100 倍降到 10 倍。": "The scale is a power of 10. Reducing the exponent from 2 to 1 changes 100× to 10×.",
  "检查单次米氏散射的 32 张切片，纹理中保存的是尚未乘相函数的散射值。": "Inspect 32 slices of single Mie scattering before multiplication by the phase function.",
  "直接查看线性数值的明暗分布。这个开关只影响预览。": "Display the linear values directly. This setting affects only the preview.",
  "查看二至四阶散射的累加结果，比较散射较弱区域的纹理细节。": "Inspect accumulated second- to fourth-order scattering in regions of weak scattering.",
  "显示倍率按 10 的幂计算。指数设为 1 后，预览倍率从 0.5 提高到 10。": "Set the base-10 exponent to 1 to raise the preview scale from 0.5× to 10×.",
  "在全球地形上对比后处理光照与场景光源对地表和环面纽结的影响。": "Compare post-process and scene lighting on World Terrain and the torus knot.",
  "控制器会同步切换环面纽结的材质，让太阳光与天空光参与表面着色。": "The controller changes the torus knot material so sunlight and skylight shade its surface.",
  "从距地表 408 千米的空间站附近观察光照遮罩。SDK 从 demos/iss.glb 加载模型。": "Inspect the lighting mask near the space station at 408 km altitude. The SDK loads demos/iss.glb.",
  "显示由两次深度采样生成的遮罩，检查模型轮廓是否与遮罩吻合。": "Compare the two-depth-sample mask with the outline of the model.",
  "用小东京模型演示局部原点重定位。自托管时需提供 demos/littlest_tokyo_cesium.glb 和配套纹理。": "Explore origin rebasing in Littlest Tokyo. Self-host demos/littlest_tokyo_cesium.glb with its textures.",
  "经度以度为单位，向西为负。相机和模型一起移动，固定 UTC 下的日照随经度改变。": "West longitudes are negative degrees. Move the model and camera together to change sunlight at a fixed UTC time.",
  "以每秒 5000 秒的模拟速度观察北纬 67° 的昼夜光照，按 24 小时循环。": "Watch a 24-hour lighting cycle at 67° N with 5,000 simulated seconds per second.",
  "指定 UTC 时刻会暂停天体时间动画。调用 restoreSource() 可恢复循环。": "Setting a UTC time pauses the animation. Call restoreSource() to restart the cycle.",
  "在固定经纬度观察物理天空中太阳、月亮和地平线的位置关系。": "Observe the sun, moon and horizon from a fixed latitude and longitude.",
  "locationHeight 使用米。将目标从 2000 米移到 25000 米，相机会随目标移动。": "locationHeight is in meters. The camera follows the target from 2,000 to 25,000 m.",
  "观察天空环境贴图对环面纽结的照明，贴图的六个面共用同一时刻。": "See how the sky environment lights the torus knot. All six faces use the same time.",
  "将 UTC 从 09:00 调到 16:30，观察天空和环面纽结的明暗同步变化。": "Change UTC from 09:00 to 16:30 and compare the sky and torus knot lighting.",
  "通过固定星表中的 9096 颗恒星观察天球随时间的转动。自托管时需提供 atmosphere/stars.bin。": "Watch 9,096 catalog stars rotate over time. Self-hosting requires atmosphere/stars.bin.",
  "相机不动，观测时刻由 UTC 01:00 改为 07:00，可比较六小时内的星位变化。": "Keep the camera still and advance from 01:00 to 07:00 UTC to compare star positions.",
  "在曼哈顿的晨光下，对比街区在透视投影和正交投影中的远近比例。": "Compare perspective and orthographic views of Manhattan in the morning light.",
  "等街区瓦片加载后切换投影，观察平行楼边在远处的走向。": "Switch projections once the tiles load and follow parallel building edges into the distance.",
  "从距目标约 7 千米的位置观察富士山远景，用山脊轮廓比较空气透视。": "View Mount Fuji from about 7 km away and compare aerial perspective along the ridges.",
  "保留沿视线的透射衰减，单独去掉散射进入视线的光。": "Keep transmittance attenuation and remove light scattered into the line of sight.",
  "在高质量预设下，观察云量对天空覆盖和云影的影响。": "See how coverage changes clouds and shadows at the high quality preset.",
  "coverage 的取值范围为 0 到 1。把默认值 0.3 调大，观察云团如何连成片。": "Coverage ranges from 0 to 1. Increase the default of 0.3 and watch clouds merge.",
  "预览 GPU 生成的 512 × 512 天气纹理。四个象限按左上、右上、左下、右下依次显示 R、G、B、A。": "Preview the GPU-generated 512 × 512 weather texture. Quadrants show R, G, B, A in reading order.",
  "对四个通道的灰度预览应用 sRGB 转换，保留原始天气数据。": "Convert the grayscale previews to sRGB while preserving the original weather data.",
  "按深度切片查看 GPU 生成的 128³ 单通道 Perlin-Worley 云形状纹理。": "Inspect depth slices of the GPU-generated 128³ single-channel Perlin-Worley cloud shape.",
  "以 sRGB 显示各切片，便于观察低密度区域在相邻切片之间的变化。": "Use sRGB to compare low-density regions across neighboring slices.",
  "查看 32³ 单通道 Worley 噪声切片，了解侵蚀云边缘时使用的细节纹理。": "Examine slices of the 32³ single-channel Worley texture used to erode cloud edges.",
  "只改变预览的亮度映射，便于检查切片中的暗部细节。": "Adjust only preview brightness to reveal details in dark areas.",
  "查看 128 × 128 的可平铺湍流纹理，四个象限分别显示 RGBA 通道。": "Inspect the 128 × 128 tileable turbulence texture with one quadrant per RGBA channel.",
  "以 sRGB 显示不同通道的明暗差异，原始位移数据保持线性。": "Show channel intensities in sRGB while keeping displacement data linear.",
  "在单位立方体中沿视线采样云密度，比较主形状与侵蚀细节的空间分布。": "Sample density along view rays in a unit cube to compare the main shape and erosion detail.",
  "改用 32³ 细节纹理作为采样目标，保留 0.5 的密度阈值和 100 步采样设置。": "Sample the 32³ detail texture with the same 0.5 density threshold and 100 steps.",
  "在默认四层体积云中加入参照物，观察云层和几何体之间的遮挡。": "Add a reference object to the four default layers to inspect occlusion by clouds and geometry.",
  "此案例内置了一个边长 2000 米的立方体，初始状态下隐藏。": "The built-in cube measures 2,000 m on each side and starts hidden.",
  "用天气纹理的 RGBA 四个通道分别驱动四层云，只有第一层投射云影。": "Drive four cloud layers with the RGBA weather channels. Only the first layer casts shadows.",
  "按数组下标更新第一层。altitude 表示云底高度，单位为米，原值为 1000。": "Update the first layer by index. Its base altitude starts at 1,000 m.",
  "移动局部世界原点，观察球体、云影与天空在新位置的关系。": "Move the local origin to see how the sphere, clouds and sky relate at the new position.",
  "高度以米为单位。球体与相机从 300 米处一起上移，彼此间的局部位置保持不变。": "Raise the sphere and camera together from 300 m, preserving their relative positions.",
  "用 EXR 大气查找表渲染动态云层，观察天气纹理平移时云与云影的联动。": "Render moving clouds with EXR atmosphere LUTs and watch shadows follow the weather texture.",
  "速度单位是每秒移动的纹理坐标量。将水平方向从 0.001 调到 0.005。": "Increase horizontal motion from 0.001 to 0.005 texture coordinates per second.",
  "查看东京上空的体积云和建筑云影，比较云量变化前后的地表明暗。": "Compare illumination and cloud shadows over Tokyo as coverage changes.",
  "coverage 是 0 到 1 的云量参数。默认值为 0.35，瓦片加载后更容易观察云影。": "Coverage ranges from 0 to 1 and starts at 0.35. Shadows are easiest to see once tiles load.",
  "俯瞰富士山与周围的云海，观察山体在不同云量下的轮廓。": "Look down at Mount Fuji and compare the silhouette at different cloud coverage levels.",
  "coverage 取值为 0 到 1。由 0.4 降到 0.1，保留原有太阳位置与相机角度。": "Reduce coverage from 0.4 to 0.1 within the 0–1 range, keeping the sun and camera fixed.",
  "观察冬季伦敦低角度阳光下的体积云、穿云光束和城市云影。": "Observe winter sunlight, light shafts and cloud shadows over London.",
  "将观测时刻从 UTC 09:24 左右改到同日 12:00，云层和地表共用新的太阳方向。": "Advance from about 09:24 UTC to noon on the same day. Clouds and terrain share the new sun direction."
}

// Only translate known comments and text literals in the bundled TypeScript files.
// Keep the same imports and executable statements as the source on GitHub.
export function englishCode(code: string) {
  return code
    .replace(/^(\s*(?:\/\/|\*) )([^\r\n]+)/gm, (_, prefix, comment) => prefix + (comments[comment] ?? comment))
    .replace(/'([^'\r\n]*\p{Script=Han}[^'\r\n]*)'/gu, (_, value) => {
      const translated = actionEn[value] ?? scenarioText(value, 'en').replace(/^SDK 缺少 (\S+) 案例$/, 'SDK is missing example $1')
      return "'" + translated.replaceAll("'", "\\'") + "'"
    })
}
