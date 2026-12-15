# 第三方代码、图像与数据

[中文指南](README.zh-CN.md) · [English](THIRD_PARTY_NOTICES.md)

## 参考实现

本项目从 EffectList 独立，按 [takram-design-engineering/three-geospatial](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4) 的算法和案例组织移植。Copyright (c) 2024 Shota Matsuda。保留 [MIT 许可证全文](packages/geospatial/src/vendor/three-geospatial/LICENSE)。

- [移植源码及许可证](packages/geospatial/src/source-port) 包含 Cesium、3d-tiles-renderer、Three.js、three-stdlib 的许可声明，数值转换代码另见 [float16 许可](packages/geospatial/src/source-port/codecs/FLOAT16-LICENSE.txt)。
- [详细声明](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md) 列出了大气预计算、SMAA、阴影、降噪、云与其他算法的来源。代码已针对 Cesium 的 GPU 资源、渲染命令、坐标系和生命周期改写。
- [资源登记](packages/geospatial/src/assets/license-register.json) 与 [资产清单](public/textures/EffectList/three-geospatial/asset-manifest.json) 保留各项来源、哈希和授权状态。历史记录中的 `src/pages/EffectList/CesiumEffects/_shared` 对应本项目的 `packages/geospatial/src`。

## 案例封面与场景数据

[封面目录](public/covers) 中的 JPG 和 shadows.webp 来自上游 [atmosphere 文档](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/packages/atmosphere/docs) 和 [clouds 文档](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/packages/clouds/docs)，保留原始图像及图中署名。其余 SVG 与 WebP 是几何示意、数据可视化或根据体积数据生成的预览。

- 实景城市和地形图像包含 Google Maps 及其数据提供方的内容。运行中的瓦片和地形由用户使用自己的凭证加载，保留服务提供方的署名。
- [**Littlest Tokyo**](https://sketchfab.com/3d-models/littlest-tokyo-0b2a66f246a2407aa2d356b6d2f9fbdb) 由 Glen Fox（glenatron）创作，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。[README 截图](docs/images/littlest-tokyo.jpg)取自[案例 14](https://tqtong.github.io/cesium-geospatial/examples/14-atmosphere-origin-rebasing/)，展示了由原 GLB 和发光贴图转换的 Cesium 版本，截图未包含工具栏和参数面板。
- **International Space Station** 模型来自 [NASA](https://science.nasa.gov/resource/international-space-station-3d-model/)。**Wooden Lounge** HDR 来自 Poly Haven。星表依据 Hoffleit 与 Warren 的 [Bright Star Catalogue 第五版](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50)。
- NVIDIA STBN 与 RawTherapee 胶片调色集不随仓库分发。云案例按需读取上游 STBN，胶片调色由使用者另行配置。具体限制见[详细声明的待解决条目](public/textures/EffectList/three-geospatial/THIRD_PARTY_NOTICES.md#待解决条目禁止资产引用)。

站点使用 [Manrope](https://github.com/sharanda/manrope) 字体和 [Lucide](https://lucide.dev/) 图标。依赖包各自的许可证保存在对应发行包中。上游 MIT 许可仅适用于其覆盖的内容。
