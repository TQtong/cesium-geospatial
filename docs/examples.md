# 33 examples · 案例索引

[English guide](../README.md) · [中文指南](../README.zh-CN.md) · [v0.1.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.1.0)

Each title opens its TypeScript scene definition. Look for `sourceFile` to find the corresponding [three-geospatial Story](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/storybook/src). To run a scene, start the [local gallery](http://localhost:3000/) and search for its two-digit number.

点击案例名查看 TypeScript 场景定义，`sourceFile` 指向参考项目的原始 Story。按[中文指南](../README.zh-CN.md)启动网站后，在首页搜索两位编号即可运行。

| Data · 数据 | What you need | 运行条件 |
| --- | --- | --- |
| Local | Files included with the asset ZIP or Git LFS checkout | 完整资源包或 Git LFS 检出的本地数据 |
| STBN | Noise data fetched at runtime over HTTPS or localhost | 运行时加载噪声数据，需要 HTTPS 或 localhost |
| Terrain | Cesium ion access to World Terrain | 可访问全球地形的 ion 令牌 |
| Tiles | Google Map Tiles API key or authorized ion token | Google 实景瓦片密钥或已授权的 ion 令牌 |

**No keys yet?** Try 14 for lighting, 18 for stars or 26 for volume rendering.

**暂时没有密钥？** 可先试试 14 的街区光照、18 的星空或 26 的体渲染。

## Camera and geometry · 相机与几何

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 01 | [Camera and viewpoint](../packages/geospatial/src/scenarios/01-point-of-view.ts)<br>视点与相机 | Change heading while keeping the target fixed.<br>固定目标点，转动相机航向。 | Local |
| 02 | [East, north and up](../packages/geospatial/src/scenarios/02-east-north-up.ts)<br>东、北、天坐标系 | Move across the ellipsoid and follow the three local axes.<br>沿椭球移动，观察局部坐标轴的方向。 | Local |
| 03 | [Osculating sphere](../packages/geospatial/src/scenarios/03-osculating-sphere.ts)<br>密切球 | Compare the sphere and ellipsoid near their contact point.<br>观察球面与椭球面在切点附近的曲率。 | Local |

## Post-processing · 后期处理

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 04 | [HDR lens flare](../packages/geospatial/src/scenarios/04-lens-flare.ts)<br>HDR 镜头光晕 | Switch the flare on and off and compare the halos around bright sources.<br>开关镜头光晕，比较高亮区域周围的光环。 | Local |
| 05 | [G-buffer](../packages/geospatial/src/scenarios/05-gbuffer.ts)<br>几何缓冲区 | Switch material models and inspect the normals and depth of the same spheres.<br>切换材质模型，查看同一组球体的法线和深度。 | Local |

## Atmosphere and lookup tables · 大气与查找表

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 06 | [Atmospheric scattering](../packages/geospatial/src/scenarios/06-atmosphere-minimal.ts)<br>基础大气散射 | Follow the rendering passes from sky lighting to tone mapping.<br>从天空光照追踪到色调映射，理解最小渲染流程。 | Local |
| 07 | [Transmittance](../packages/geospatial/src/scenarios/07-lut-transmittance.ts)<br>透射率查找表 | Compare the GPU-generated table with the binary and EXR versions.<br>对比 GPU 实时生成、二进制文件和 EXR 三种数据源。 | Local |
| 08 | [Scattering](../packages/geospatial/src/scenarios/08-lut-scattering.ts)<br>散射查找表 | Zoom into the packed slices of the 3D scattering texture.<br>放大查看三维散射纹理的切片排列。 | Local |
| 09 | [Irradiance](../packages/geospatial/src/scenarios/09-lut-irradiance.ts)<br>辐照度查找表 | Change the value scale to reveal dim regions of indirect skylight.<br>调整数值缩放，查看较暗的间接天空光。 | Local |
| 10 | [Single Mie scattering](../packages/geospatial/src/scenarios/10-lut-single-mie.ts)<br>单次米氏散射 | Inspect the aerosol contribution before the phase function is applied.<br>查看乘以相函数前的气溶胶散射贡献。 | Local |
| 11 | [Higher-order scattering](../packages/geospatial/src/scenarios/11-lut-higher-order.ts)<br>高阶散射 | Compare the accumulated second to fourth orders with single scattering.<br>将二至四阶散射的累积结果与单次散射对比。 | Local |
| 12 | [Terrain lighting](../packages/geospatial/src/scenarios/12-atmosphere-lighting.ts)<br>地形与大气光照 | Compare post-processing and light-source modes at the same time of day.<br>固定时间，对比后处理和光源两种地形照明模式。 | Terrain |
| 13 | [ISS lighting mask](../packages/geospatial/src/scenarios/13-atmosphere-lighting-mask.ts)<br>空间站光照遮罩 | Show or invert the mask to isolate the space station from the background.<br>显示或反转遮罩，分离空间站与背景。 | Tiles |
| 14 | [Littlest Tokyo](../packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts)<br>小东京 · 原点重定位 | Change the time of day and follow the shadows across the miniature streets.<br>改变时间，观察微缩街区的阴影移动。 | Local |
| 15 | [Atmosphere lifecycle](../packages/geospatial/src/scenarios/15-atmosphere-vanilla.ts)<br>原生大气渲染 | Trace how the example initializes, resizes, renders and releases resources.<br>查看大气场景的初始化、缩放、渲染与释放。 | Local |

## Sky and stars · 天空与星辰

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 16 | [Physical sky](../packages/geospatial/src/scenarios/16-sky-basic.ts)<br>物理天空 | Vary altitude and time to follow the Sun and Moon across the horizon.<br>改变高度和时间，观察太阳与月亮相对地平线的变化。 | Local |
| 17 | [Sky environment map](../packages/geospatial/src/scenarios/17-sky-environment-map.ts)<br>天空环境贴图 | Compare the sky and its reflection on a lit surface.<br>比较天空和物体表面反射的环境光。 | Local |
| 18 | [Star catalog](../packages/geospatial/src/scenarios/18-stars-basic.ts)<br>星表与天球 | Advance the clock and track the apparent rotation of 9,096 stars.<br>推进时间，观察星表中 9,096 颗恒星的视运动。 | Local |

## Aerial perspective · 空气透视

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 19 | [Manhattan at sunrise](../packages/geospatial/src/scenarios/19-atmosphere-tiles-manhattan.ts)<br>曼哈顿 · 空气透视 | Toggle in-scattering along a street with the Sun close to the horizon.<br>让太阳靠近地平线，在街谷中开关内散射。 | Tiles |
| 20 | [Mount Fuji at a distance](../packages/geospatial/src/scenarios/20-atmosphere-tiles-fuji.ts)<br>富士山 · 大气散射 | Compare transmittance and in-scattering over distant ridges.<br>比较透射率和内散射对远处山脊的影响。 | Tiles |

## Clouds and volume textures · 体积云与纹理

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 21 | [Cloud rendering](../packages/geospatial/src/scenarios/21-clouds-minimal.ts)<br>基础体积云 | Follow cloud composition through aerial perspective and tone mapping.<br>观察体积云如何与空气透视、色调映射合成。 | STBN |
| 22 | [Local weather](../packages/geospatial/src/scenarios/22-cloud-local-weather.ts)<br>局部天气纹理 | Inspect the four channels of the weather texture.<br>分别查看天气纹理的四个通道。 | Local |
| 23 | [Cloud shape](../packages/geospatial/src/scenarios/23-cloud-shape.ts)<br>云形状纹理 | Compare adjacent slices of the Perlin–Worley noise volume.<br>比较 Perlin–Worley 噪声体的相邻切片。 | Local |
| 24 | [Cloud detail](../packages/geospatial/src/scenarios/24-cloud-shape-detail.ts)<br>云细节纹理 | Inspect the finer noise used to erode cloud edges.<br>查看侵蚀云层边缘的细节噪声。 | Local |
| 25 | [Turbulence](../packages/geospatial/src/scenarios/25-cloud-turbulence.ts)<br>湍流纹理 | Inspect the channels of the tileable curl-noise displacement field.<br>查看可平铺的旋度噪声位移场各通道。 | Local |
| 26 | [Volume rendering](../packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts)<br>体积形状 | Switch between shape and detail, then vary threshold and sample count.<br>切换主体与细节纹理，调整密度阈值及采样次数。 | Local |
| 27 | [Clouds and light shafts](../packages/geospatial/src/scenarios/27-clouds-basic.ts)<br>体积云与光柱 | Vary cloud coverage and observe where the light shafts appear.<br>调整云量，观察光柱在什么位置出现。 | STBN |
| 28 | [Custom cloud layers](../packages/geospatial/src/scenarios/28-clouds-custom-layers.ts)<br>自定义云层 | Compare the four density profiles as the lighting changes.<br>改变光照，比较四种云层密度分布。 | STBN |
| 29 | [Cloud origin rebasing](../packages/geospatial/src/scenarios/29-clouds-origin-rebasing.ts)<br>云层原点重定位 | Change observer altitude and track cloud shadows relative to the ground.<br>改变观察高度，查看云影与地面的相对位置。 | STBN |
| 30 | [Cloud lifecycle](../packages/geospatial/src/scenarios/30-clouds-vanilla.ts)<br>原生体积云渲染 | Trace the updates to cloud color, shadow and shadow length.<br>追踪云层颜色、阴影与阴影长度的更新。 | STBN |

## Clouds over 3D Tiles · 实景瓦片与云层

| # | Example · 案例 | What to try · 观察要点 | Data · 数据 |
| --- | --- | --- | --- |
| 31 | [Tokyo cloud shadows](../packages/geospatial/src/scenarios/31-clouds-tiles-tokyo.ts)<br>东京 · 城市云影 | Advance the morning light and watch cloud shadows cross buildings.<br>推进清晨时间，观察云影掠过建筑。 | Tiles + STBN |
| 32 | [Mount Fuji above the clouds](../packages/geospatial/src/scenarios/32-clouds-tiles-fuji.ts)<br>富士山 · 云海 | Change the cloud base and watch the summit emerge.<br>调整云底高度，观察山顶穿出云层。 | Tiles + STBN |
| 33 | [London in winter](../packages/geospatial/src/scenarios/33-clouds-tiles-london.ts)<br>伦敦 · 体积云 | Compare haze and light shafts with a low winter Sun.<br>在冬季低太阳高度角下比较薄雾和光柱。 | Tiles + STBN |

[Data requirements](../README.md#data-and-access) · [数据与凭证](../README.zh-CN.md#数据与凭证) · [Third-party notices · 第三方声明](../THIRD_PARTY_NOTICES.md)
