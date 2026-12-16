# 33 组源码案例与 SDK 案例

[中文指南](../README.zh-CN.md) · [English](examples.md) · [v0.2.0](https://github.com/TQtong/cesium-geospatial/releases/tag/v0.2.0)

每个场景都有两种运行方式。点击编号查看场景定义，点击标题打开带完整调参面板的源码案例。SDK 一栏可运行对应的 npm 示例，或打开独立的 TypeScript 文件。用法和资源配置见 [SDK 文档](https://tqtong.github.io/cesium-geospatial/sdk/#examples)。

| 数据 | 运行条件 |
| --- | --- |
| 本地 | 完整资源包或 Git LFS 检出的本地数据 |
| STBN | 运行时加载噪声数据，需要 HTTPS 或 localhost |
| 地形 | 可访问全球地形的 ion 令牌 |
| 实景瓦片 | 有权读取 Google 实景三维瓦片（资产 `2275207`）的 Cesium ion 令牌 |

**暂时没有密钥？** 可先试试 14 的街区光照、18 的星空或 26 的体渲染。

## 相机与几何

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [01](../packages/geospatial/src/scenarios/01-point-of-view.ts) | [视点与相机](https://tqtong.github.io/cesium-geospatial/examples/01-point-of-view/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/01-point-of-view/) · [源码](../examples/sdk/01-point-of-view.ts) | 固定目标点，转动相机航向。 | 本地 |
| [02](../packages/geospatial/src/scenarios/02-east-north-up.ts) | [东、北、天坐标系](https://tqtong.github.io/cesium-geospatial/examples/02-east-north-up/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/02-east-north-up/) · [源码](../examples/sdk/02-east-north-up.ts) | 沿椭球移动，观察局部坐标轴的方向。 | 本地 |
| [03](../packages/geospatial/src/scenarios/03-osculating-sphere.ts) | [密切球](https://tqtong.github.io/cesium-geospatial/examples/03-osculating-sphere/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/03-osculating-sphere/) · [源码](../examples/sdk/03-osculating-sphere.ts) | 观察球面与椭球面在切点附近的曲率。 | 本地 |

## 后期处理

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [04](../packages/geospatial/src/scenarios/04-lens-flare.ts) | [HDR 镜头光晕](https://tqtong.github.io/cesium-geospatial/examples/04-lens-flare/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/04-lens-flare/) · [源码](../examples/sdk/04-lens-flare.ts) | 开关镜头光晕，比较高亮区域周围的光环。 | 本地 |
| [05](../packages/geospatial/src/scenarios/05-gbuffer.ts) | [几何缓冲区](https://tqtong.github.io/cesium-geospatial/examples/05-gbuffer/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/05-gbuffer/) · [源码](../examples/sdk/05-gbuffer.ts) | 切换材质模型，查看同一组球体的法线和深度。 | 本地 |

## 大气与查找表

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [06](../packages/geospatial/src/scenarios/06-atmosphere-minimal.ts) | [基础大气散射](https://tqtong.github.io/cesium-geospatial/examples/06-atmosphere-minimal/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/06-atmosphere-minimal/) · [源码](../examples/sdk/06-atmosphere-minimal.ts) | 从天空光照追踪到色调映射，理解最小渲染流程。 | 本地 |
| [07](../packages/geospatial/src/scenarios/07-lut-transmittance.ts) | [透射率查找表](https://tqtong.github.io/cesium-geospatial/examples/07-lut-transmittance/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/07-lut-transmittance/) · [源码](../examples/sdk/07-lut-transmittance.ts) | 对比 GPU 实时生成、二进制文件和 EXR 三种数据源。 | 本地 |
| [08](../packages/geospatial/src/scenarios/08-lut-scattering.ts) | [散射查找表](https://tqtong.github.io/cesium-geospatial/examples/08-lut-scattering/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/08-lut-scattering/) · [源码](../examples/sdk/08-lut-scattering.ts) | 放大查看三维散射纹理的切片排列。 | 本地 |
| [09](../packages/geospatial/src/scenarios/09-lut-irradiance.ts) | [辐照度查找表](https://tqtong.github.io/cesium-geospatial/examples/09-lut-irradiance/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/09-lut-irradiance/) · [源码](../examples/sdk/09-lut-irradiance.ts) | 调整数值缩放，查看较暗的间接天空光。 | 本地 |
| [10](../packages/geospatial/src/scenarios/10-lut-single-mie.ts) | [单次米氏散射](https://tqtong.github.io/cesium-geospatial/examples/10-lut-single-mie/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/10-lut-single-mie/) · [源码](../examples/sdk/10-lut-single-mie.ts) | 查看乘以相函数前的气溶胶散射贡献。 | 本地 |
| [11](../packages/geospatial/src/scenarios/11-lut-higher-order.ts) | [高阶散射](https://tqtong.github.io/cesium-geospatial/examples/11-lut-higher-order/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/11-lut-higher-order/) · [源码](../examples/sdk/11-lut-higher-order.ts) | 将二至四阶散射的累积结果与单次散射对比。 | 本地 |
| [12](../packages/geospatial/src/scenarios/12-atmosphere-lighting.ts) | [地形与大气光照](https://tqtong.github.io/cesium-geospatial/examples/12-atmosphere-lighting/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/12-atmosphere-lighting/) · [源码](../examples/sdk/12-atmosphere-lighting.ts) | 固定时间，对比后处理和光源两种地形照明模式。 | 地形 |
| [13](../packages/geospatial/src/scenarios/13-atmosphere-lighting-mask.ts) | [空间站光照遮罩](https://tqtong.github.io/cesium-geospatial/examples/13-atmosphere-lighting-mask/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/13-atmosphere-lighting-mask/) · [源码](../examples/sdk/13-atmosphere-lighting-mask.ts) | 显示或反转遮罩，分离空间站与背景。 | 实景瓦片 |
| [14](../packages/geospatial/src/scenarios/14-atmosphere-origin-rebasing.ts) | [小东京 · 原点重定位](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/14-atmosphere-origin-rebasing/) · [源码](../examples/sdk/14-atmosphere-origin-rebasing.ts) | 改变时间，观察微缩街区的阴影移动。 | 本地 |
| [15](../packages/geospatial/src/scenarios/15-atmosphere-vanilla.ts) | [原生大气渲染](https://tqtong.github.io/cesium-geospatial/examples/15-atmosphere-vanilla/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/15-atmosphere-vanilla/) · [源码](../examples/sdk/15-atmosphere-vanilla.ts) | 查看大气场景的初始化、缩放、渲染与释放。 | 本地 |

## 天空与星辰

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [16](../packages/geospatial/src/scenarios/16-sky-basic.ts) | [物理天空](https://tqtong.github.io/cesium-geospatial/examples/16-sky-basic/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/16-sky-basic/) · [源码](../examples/sdk/16-sky-basic.ts) | 改变高度和时间，观察太阳与月亮相对地平线的变化。 | 本地 |
| [17](../packages/geospatial/src/scenarios/17-sky-environment-map.ts) | [天空环境贴图](https://tqtong.github.io/cesium-geospatial/examples/17-sky-environment-map/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/17-sky-environment-map/) · [源码](../examples/sdk/17-sky-environment-map.ts) | 比较天空和物体表面反射的环境光。 | 本地 |
| [18](../packages/geospatial/src/scenarios/18-stars-basic.ts) | [星表与天球](https://tqtong.github.io/cesium-geospatial/examples/18-stars-basic/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/18-stars-basic/) · [源码](../examples/sdk/18-stars-basic.ts) | 推进时间，观察星表中 9,096 颗恒星的视运动。 | 本地 |

## 空气透视

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [19](../packages/geospatial/src/scenarios/19-atmosphere-tiles-manhattan.ts) | [曼哈顿 · 空气透视](https://tqtong.github.io/cesium-geospatial/examples/19-atmosphere-tiles-manhattan/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/19-atmosphere-tiles-manhattan/) · [源码](../examples/sdk/19-atmosphere-tiles-manhattan.ts) | 让太阳靠近地平线，在街谷中开关内散射。 | 实景瓦片 |
| [20](../packages/geospatial/src/scenarios/20-atmosphere-tiles-fuji.ts) | [富士山 · 大气散射](https://tqtong.github.io/cesium-geospatial/examples/20-atmosphere-tiles-fuji/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/20-atmosphere-tiles-fuji/) · [源码](../examples/sdk/20-atmosphere-tiles-fuji.ts) | 比较透射率和内散射对远处山脊的影响。 | 实景瓦片 |

## 体积云与纹理

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [21](../packages/geospatial/src/scenarios/21-clouds-minimal.ts) | [基础体积云](https://tqtong.github.io/cesium-geospatial/examples/21-clouds-minimal/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/21-clouds-minimal/) · [源码](../examples/sdk/21-clouds-minimal.ts) | 观察体积云如何与空气透视、色调映射合成。 | STBN |
| [22](../packages/geospatial/src/scenarios/22-cloud-local-weather.ts) | [局部天气纹理](https://tqtong.github.io/cesium-geospatial/examples/22-cloud-local-weather/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/22-cloud-local-weather/) · [源码](../examples/sdk/22-cloud-local-weather.ts) | 分别查看天气纹理的四个通道。 | 本地 |
| [23](../packages/geospatial/src/scenarios/23-cloud-shape.ts) | [云形状纹理](https://tqtong.github.io/cesium-geospatial/examples/23-cloud-shape/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/23-cloud-shape/) · [源码](../examples/sdk/23-cloud-shape.ts) | 比较 Perlin–Worley 噪声体的相邻切片。 | 本地 |
| [24](../packages/geospatial/src/scenarios/24-cloud-shape-detail.ts) | [云细节纹理](https://tqtong.github.io/cesium-geospatial/examples/24-cloud-shape-detail/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/24-cloud-shape-detail/) · [源码](../examples/sdk/24-cloud-shape-detail.ts) | 查看侵蚀云层边缘的细节噪声。 | 本地 |
| [25](../packages/geospatial/src/scenarios/25-cloud-turbulence.ts) | [湍流纹理](https://tqtong.github.io/cesium-geospatial/examples/25-cloud-turbulence/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/25-cloud-turbulence/) · [源码](../examples/sdk/25-cloud-turbulence.ts) | 查看可平铺的旋度噪声位移场各通道。 | 本地 |
| [26](../packages/geospatial/src/scenarios/26-cloud-volumetric-shape.ts) | [体积形状](https://tqtong.github.io/cesium-geospatial/examples/26-cloud-volumetric-shape/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/26-cloud-volumetric-shape/) · [源码](../examples/sdk/26-cloud-volumetric-shape.ts) | 切换主体与细节纹理，调整密度阈值及采样次数。 | 本地 |
| [27](../packages/geospatial/src/scenarios/27-clouds-basic.ts) | [体积云与光柱](https://tqtong.github.io/cesium-geospatial/examples/27-clouds-basic/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/27-clouds-basic/) · [源码](../examples/sdk/27-clouds-basic.ts) | 调整云量，观察光柱在什么位置出现。 | STBN |
| [28](../packages/geospatial/src/scenarios/28-clouds-custom-layers.ts) | [自定义云层](https://tqtong.github.io/cesium-geospatial/examples/28-clouds-custom-layers/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/28-clouds-custom-layers/) · [源码](../examples/sdk/28-clouds-custom-layers.ts) | 改变光照，比较四种云层密度分布。 | STBN |
| [29](../packages/geospatial/src/scenarios/29-clouds-origin-rebasing.ts) | [云层原点重定位](https://tqtong.github.io/cesium-geospatial/examples/29-clouds-origin-rebasing/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/29-clouds-origin-rebasing/) · [源码](../examples/sdk/29-clouds-origin-rebasing.ts) | 改变观察高度，查看云影与地面的相对位置。 | STBN |
| [30](../packages/geospatial/src/scenarios/30-clouds-vanilla.ts) | [原生体积云渲染](https://tqtong.github.io/cesium-geospatial/examples/30-clouds-vanilla/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/30-clouds-vanilla/) · [源码](../examples/sdk/30-clouds-vanilla.ts) | 追踪云层颜色、阴影与阴影长度的更新。 | STBN |

## 实景瓦片与云层

| 源码 | 在线运行 | SDK 案例 | 观察要点 | 数据 |
| --- | --- | --- | --- | --- |
| [31](../packages/geospatial/src/scenarios/31-clouds-tiles-tokyo.ts) | [东京 · 城市云影](https://tqtong.github.io/cesium-geospatial/examples/31-clouds-tiles-tokyo/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/31-clouds-tiles-tokyo/) · [源码](../examples/sdk/31-clouds-tiles-tokyo.ts) | 推进清晨时间，观察云影掠过建筑。 | 实景瓦片 + STBN |
| [32](../packages/geospatial/src/scenarios/32-clouds-tiles-fuji.ts) | [富士山 · 云海](https://tqtong.github.io/cesium-geospatial/examples/32-clouds-tiles-fuji/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/32-clouds-tiles-fuji/) · [源码](../examples/sdk/32-clouds-tiles-fuji.ts) | 调整云底高度，观察山顶穿出云层。 | 实景瓦片 + STBN |
| [33](../packages/geospatial/src/scenarios/33-clouds-tiles-london.ts) | [伦敦 · 体积云](https://tqtong.github.io/cesium-geospatial/examples/33-clouds-tiles-london/) | [运行](https://tqtong.github.io/cesium-geospatial/sdk/examples/33-clouds-tiles-london/) · [源码](../examples/sdk/33-clouds-tiles-london.ts) | 在冬季低太阳高度角下比较薄雾和光柱。 | 实景瓦片 + STBN |

[数据与凭证](setup.zh-CN.md) · [第三方声明](../THIRD_PARTY_NOTICES.zh-CN.md)
